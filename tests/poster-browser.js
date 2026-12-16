/* Verify the actual JPGs sent by the share sheet without calling the platform. */
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');
const url = pathToFileURL(path.resolve(process.argv[2] || 'minitool/index.html')).href;
const output = process.env.JONES_POSTER_DIR;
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
async function test(browser) {
  const page = await browser.newPage({viewport: {width:390,height:844},deviceScaleFactor:2,hasTouch:true,isMobile:true,offline:true});
  page.setDefaultTimeout(6500);
  const errors = [];
  page.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()); });
  page.on('pageerror', err => errors.push(err.message));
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
  await page.selectOption('#modelSelect', 'Men’s Howler');
  await page.fill('#heightVal','177');
  await page.fill('#weightVal','78');
  await page.selectOption('#bootSelect','42.5');
  await page.tap('[data-style=freeride]');
  await page.tap('[data-pref=none]');
  await page.tap('#matchBtn');
  await hit('#saveBtn');
  assert.equal(await page.locator('#shareScenes button').count(),6);
  const checksums = new Set();
  for (const variant of ['single','compare','private']) {
    if (variant === 'compare') await hit('#multiPoster');
    if (variant === 'private') await hit('#privacyMode');
    for (const scene of ['balanced','stable','moon','lagoon','flexible','wind']) {
      await hit(`[data-scene=${scene}]`);
      const card = await page.locator('#shareCanvas canvas').evaluate(c => ({
        size:[c.width,c.height], labels:c.lines.join(' '), jpg:window.JonesSocial.jpeg(c)
      }));
      assert.deepEqual(card.size,[1080,1440]);
      assert.match(card.labels,/Howler 158/);
      if (variant === 'compare') assert.match(card.labels,/Howler 158 cm Stratos 159 cm Flagship 164 cm/);
      else assert.doesNotMatch(card.labels,/Stratos|Flagship/);
      if (variant === 'private') {
        assert.doesNotMatch(card.labels,/177 cm|78 kg|EU 42.5|道外|均衡|身高|鞋码|站姿/);
        assert.match(card.labels,/规格来源/);
      } else assert.match(card.labels,/177 cm.*78 kg.*EU 42.5/);
      assert.ok(card.jpg.length < 1024 * 1024);
      await page.tap('#albumAction');
      assert.equal(await page.evaluate(() => window.saved),card.jpg);
      const bytes = Buffer.from(card.jpg.split(',')[1], 'base64');
      checksums.add(require('node:crypto').createHash('sha256').update(bytes).digest('hex'));
      if (output) fs.writeFileSync(path.join(output, `${scene}-${variant}.jpg`), bytes);
      if (scene === 'stable') {
        await hit('[data-scene=moon]');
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
  assert.equal(checksums.size,18);
  await hit('#privacyMode');
  assert.equal(await page.getAttribute('#multiPoster','aria-pressed'),'true');
  assert.equal(await page.getAttribute('[data-scene=wind]','aria-pressed'),'true');
  await page.tap('#closeShare');
  await page.tap('#backBtn');
  await page.fill('#weightVal','20');
  await page.selectOption('#bootSelect','29');
  await page.tap('.shop-nav [data-tool=models]');
  await page.locator('.compare-empty img').evaluate(im => im.decode());
  await shot('empty');
  assert.deepEqual(errors,[]);
  console.log('PASS · 六种背景、单板与多板、隐私切换、18 张实际导出 JPEG、笔记和评论草稿、空状态插画');
}
(async () => {
  const b = await chromium.launch({channel:process.env.BROWSER_CHANNEL || 'msedge',args:['--allow-file-access-from-files']});
  try { await test(b); } finally { await b.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
