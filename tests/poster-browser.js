/* Verify the actual JPGs sent by the share sheet without calling the platform. */
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');
const url = pathToFileURL(path.resolve(process.argv[2] || 'minitool/index.html')).href;
const output = process.env.JONES_POSTER_DIR;
const scenes = ['balanced','stable','flexible','alpine','carve','dusk','air','polar',
  'leap','pixel','felt','raven','cable','ibex'];
const sceneTitles = ['追雪','黑白山脊','山野地图','日照金山','刃线','逐日','镜中焰','月下狼影',
  '凌空','像素雪浪','绒雪','鸦羽','霓虹缆车','岩角'];
const variants = ['single','compare','private'];
const countFor = scene => String(scenes.indexOf(scene) + 1).padStart(2,'0') + ' / ' + scenes.length;
function setup() {
  const original = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function (word, ...rest) {
    if (!this.canvas.lines) this.canvas.lines = [];
    this.canvas.lines.push(String(word));
    return original.call(this, word, ...rest);
  };
  window.xhs = {miniTool: {
    getLaunchOptions: async () => ({miniToolEnv: {buildVersion: 9551000}}),
    saveImageToPhotosAlbum: async data => { window.saved = data.filePath; },
    postNote: async data => { window.note = data; },
    interactionOpenApi: async data => { window.draft = data; return {routed:true}; },
    share: async () => ({})
  }};
}
// 验证实际绘制的字形。比较时一列只能使用自己的宽度，缩略图的缩放、斜体与旋转也要计入。
async function titleMatrix(scenes) {
  const input = {H:177,W:78,EU:42.5,level:'mid',pref:'none',style:'freeride'};
  const cards = JONES_DATA.map(m => JonesFit.sizeFor(m,input,m.sizes[m.sizes.length-1].size));
  const name = card => card.model.displayName.replace(/^(Men|Women)['’]s /,'');
  const longest = cards.slice().sort((a,b) => name(b).length - name(a).length).slice(0,2);
  const compact = str => String(str).toUpperCase().replace(/\s+/g,'');
  const drawImage = CanvasRenderingContext2D.prototype.drawImage;
  // 凌空中近乎横向的那一块必须是首款的真实板底，不应与右侧竖板或包装混淆。
  CanvasRenderingContext2D.prototype.drawImage = function (img,...args) {
    if (img instanceof HTMLImageElement && /\/(boards|tops)\//.test(img.src)) {
      const t = this.getTransform();
      if (Math.abs(t.b) > Math.abs(t.a)) this.canvas.riderBase = img.getAttribute('src');
    }
    return drawImage.call(this,img,...args);
  };
  const original = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function(word,x,y,maxWidth) {
    const m = this.measureText(word);
    const scale = maxWidth < m.width ? maxWidth / m.width : 1;
    const matrix = this.getTransform().translate(x,y).scale(scale,1);
    const corners = [];
    for (const u of [-m.actualBoundingBoxLeft,m.actualBoundingBoxRight]) {
      for (const v of [-m.actualBoundingBoxAscent,m.actualBoundingBoxDescent]) {
        corners.push(matrix.transformPoint({x:u,y:v}));
      }
    }
    if (!this.canvas.runs) this.canvas.runs = [];
    if (matrix.a * matrix.d !== matrix.b * matrix.c && m.width > 0) {
      this.canvas.runs.push({word:compact(word),corners});
    }
    return original.apply(this,arguments);
  };
  let count = 0;
  async function check(scene,list,thumbnail) {
    const canvas = await JonesPoster.make(list[0],{rows:[]},{scene,thumbnail,lineup:list});
    const {width,height,runs} = canvas;
    if (scene === 'leap') {
      const expected = JonesUI.boardFaces(list[0].model)[1];
      if (!expected || canvas.riderBase !== expected) throw Error('凌空板底与所选型号不一致 ' + name(list[0]));
    }
    if (width !== (thumbnail ? 216 : 1080) || height !== (thumbnail ? 288 : 1440)) throw Error('海报尺寸异常');
    list.forEach((card,col) => {
      const left = col * width / list.length, right = (col+1) * width / list.length;
      // 同一行在霓虹字体中会叠画多次。合并相邻重复描绘，保留所有词与数字。
      const words = runs.filter(r => r.corners.every(p => p.x>=left && p.x<=right && p.y>=0 && p.y<=height))
        .map(r => r.word).filter((w,i,a) => w!==a[i-1]).join('');
      if (!words.includes(compact(name(card))) || !words.includes(compact(card.best.s.size))) {
        const variant = card.privateCard ? '隐私' : list.length + ' 板';
        throw Error(`${scene} ${width}×${height} ${variant} 第 ${col+1} 列型号或板长缺失、越界：${name(card)} ${card.best.s.size}，实际可见 ${words}`);
      }
    });
    canvas.width = 0;
    count++;
  }
  try {
    for (const scene of scenes) {
      for (const thumbnail of [false,true]) {
        for (const card of cards) {
          await check(scene,[card],thumbnail);
          await check(scene,[JonesSocial.privateResult(card)],thumbnail);
        }
        for (let i=0; i<cards.length; i+=3) await check(scene,cards.slice(i,i+3),thumbnail);
        await check(scene,longest,thumbnail);
      }
    }
    return {models:cards.length,count};
  } finally {
    CanvasRenderingContext2D.prototype.fillText = original;
    CanvasRenderingContext2D.prototype.drawImage = drawImage;
  }
}
async function test(browser) {
  const page = await browser.newPage({viewport: {width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true,offline:true});
  page.setDefaultTimeout(6500);
  const errors = [];
  page.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()); });
  page.on('pageerror', err => errors.push(err.message));
  page.on('requestfailed', req => errors.push(req.url()));
  await page.addInitScript(setup);
  await page.goto(url);
  if (output) fs.mkdirSync(output, {recursive:true});
  const shot = async name => {
    if (output) await page.screenshot({path:path.join(output, `${name}.png`)});
  };
  const hit = async selector => {
    await page.tap(selector);
    await page.waitForSelector('#shareCanvas canvas');
    await page.waitForSelector('#albumAction:enabled');
  };
  await page.tap('#modelTrigger');
  await page.fill('#finderQuery','Howler');
  await page.tap('.finder-row[data-model="Men’s Howler"]');
  await page.tap('#enterFit');
  await page.fill('#heightVal','177');
  await page.fill('#weightVal','78');
  await page.selectOption('#bootSelect','42.5');
  await page.tap('#bodyStep [data-step=preferenceStep]');
  await page.tap('[data-style=freeride]');
  await page.tap('[data-pref=none]');
  await page.tap('#matchBtn');
  await hit('#saveBtn');
  const last = scenes[scenes.length - 1];
  assert.equal(await page.textContent('#sceneCount'), countFor(scenes[0]));
  await hit('#prevScene');
  assert.equal(await page.textContent('#sceneCount'), countFor(last));
  await hit('#nextScene');
  assert.equal(await page.textContent('#sceneCount'), countFor(scenes[0]));
  assert.deepEqual(await page.locator('#shareScenes button').evaluateAll(list => list.map(button=>button.dataset.scene)),scenes);
  assert.deepEqual(await page.locator('#shareScenes button').allTextContents(), sceneTitles);
  const checksums = new Set();
  for (const variant of variants) {
    if (variant === 'compare') await hit('#multiPoster');
    if (variant === 'private') await hit('#privacyMode');
    await page.tap('#allScenes');
    await page.waitForSelector('#shareView.scene-grid');
    const key = {single:'rider',compare:'lineup',private:'gear'}[variant];
    await page.waitForFunction(({key,total}) => {
      const thumbs = Array.from(document.querySelectorAll('#shareScenes canvas'));
      return thumbs.length === total && thumbs.every(c => c.dataset.key===key && c.width===216 && c.height===288);
    }, {key,total:scenes.length});
    assert.equal(await page.locator('#shareScenes button:visible').count(), scenes.length);
    await shot('grid-' + variant);
    await hit(`[data-scene=${last}]`);
    assert.equal(await page.isVisible('#shareView.scene-grid'),false);
    assert.equal(await page.textContent('#sceneCount'), countFor(last));
    for (const scene of scenes) {
      await hit(`[data-scene=${scene}]`);
      assert.equal(await page.textContent('#sceneCount'), countFor(scene));
      const card = await page.locator('#shareCanvas canvas').evaluate(c => ({
        size:[c.width,c.height], labels:c.lines.join(' '), jpg:window.JonesSocial.jpeg(c)
      }));
      assert.deepEqual(card.size,[1080,1440]);
      const compact = card.labels.toUpperCase().replace(/\s+/g,'');
      assert.match(compact,/HOWLER158/);
      if (variant === 'compare') {
        assert.match(compact,/LINEUP.*TOP03.*HOWLER158.*STRATOS159.*FLAGSHIP164.*按推荐顺序排列/);
      } else assert.doesNotMatch(compact,/STRATOS|FLAGSHIP/);
      if (variant === 'single') assert.match(card.labels,/177 cm.*78 kg.*EU 42.5.*道外野雪 · 均衡/);
      else assert.doesNotMatch(card.labels,/177 cm|78 kg|EU 42.5|道外|均衡|身高|鞋码|站姿/);
      assert.doesNotMatch(card.labels,/规格来源|手册|\bP\s*\.?\s*\d+\b/);
      if (variant === 'private') assert.match(card.labels,/板腰宽度.*有效边刃.*侧切半径/);
      assert.ok(card.jpg.length < 1024 * 1024);
      await page.tap('#albumAction');
      assert.equal(await page.evaluate(() => window.saved),card.jpg);
      const bytes = Buffer.from(card.jpg.split(',')[1], 'base64');
      checksums.add(require('node:crypto').createHash('sha256').update(bytes).digest('hex'));
      if (output) fs.writeFileSync(path.join(output, `${scene}-${variant}.jpg`), bytes);
      if (scene === 'stable') {
        await hit('[data-scene=balanced]');
        await hit('[data-scene=stable]');
        await shot(variant);
      }
    }
    await page.tap('#commentAction');
    const draft = await page.innerText('#commentDraft');
    if (variant === 'compare') assert.match(draft, /Howler 158.*Stratos 159.*Flagship 164/);
    else assert.doesNotMatch(draft, /Stratos|Flagship/);
    await page.tap('#cancelComment');
    await page.tap('#noteAction');
    await page.waitForSelector('#noteAction:enabled');
    const text = await page.evaluate(() => window.note.content);
    if (variant === 'compare') assert.match(text,/Stratos/);
    else assert.doesNotMatch(text,/Stratos|Flagship/);
  }
  assert.equal(checksums.size, scenes.length * variants.length);
  assert.ok(await page.isDisabled('#multiPoster'));
  await hit('#privacyMode');
  assert.equal(await page.getAttribute('#singlePoster','aria-pressed'),'true');
  assert.ok(await page.isEnabled('#multiPoster'));
  await hit('#multiPoster');
  assert.equal(await page.getAttribute('#multiPoster','aria-pressed'),'true');
  assert.equal(await page.getAttribute(`[data-scene=${last}]`,'aria-pressed'),'true');
  await page.tap('#closeShare');
  assert.ok(await page.locator('#shareScenes canvas').evaluateAll(list =>
    list.every(c => !c.dataset.key && c.width*c.height<=12)));
  await page.tap('#resultBack');
  await page.tap('#enterFit');
  await page.fill('#weightVal','20');
  await page.selectOption('#bootSelect','29');
  await page.tap('#bodyStep .step-footer [data-step=homeStep]');
  await page.tap('.shop-nav [data-tool=models]');
  await page.locator('.compare-empty img').evaluate(im => im.decode());
  await shot('empty');
  assert.deepEqual(errors,[]);
  console.log(`PASS · ${scenes.length} 种背景、单板与多板、隐私切换、${checksums.size} 张实际导出 JPEG、笔记和评论草稿、空状态配图`);
  const matrix = await page.evaluate(titleMatrix,scenes);
  assert.equal(matrix.models,48);
  assert.deepEqual(errors,[]);
  console.log(`PASS · ${matrix.models} 款、${matrix.count} 张海报与缩略图，逐列检查完整型号和板长`);
}
(async () => {
  const b = await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge',args:['--allow-file-access-from-files']});
  try { await test(b); } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
