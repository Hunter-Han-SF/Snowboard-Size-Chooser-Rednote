/* 在真实触控界面编辑 LINEUP，用本地宿主替身核对导出内容。 */
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');
const url = pathToFileURL(path.resolve(process.argv[2] || 'minitool/index.html')).href;

function setup() {
  const draw = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function (word, ...args) {
    (this.canvas.words || (this.canvas.words = [])).push(String(word));
    return draw.call(this, word, ...args);
  };
  const current = data => data === JonesSocial.jpeg(document.querySelector('#shareCanvas canvas'));
  window.xhs = { miniTool: {
    getLaunchOptions: async () => ({ miniToolEnv: { buildVersion: 9551000 } }),
    saveImageToPhotosAlbum: async data => { window.albumOK = current(data.filePath); },
    share: async data => { window.shareOK = data.type === 'image' && current(data.image_resource); },
    postNote: async data => {
      window.noteOK = current(data.mediaInfo.image_resources[0].url);
      window.noteText = data.content;
    },
    interactionOpenApi: async data => { window.comment = data.payload; return { routed: true }; }
  } };
}

async function test(page) {
  const tap = selector => page.tap(selector);
  const preview = async selector => {
    await tap(selector);
    await page.waitForSelector('#shareCanvas canvas');
    await page.waitForSelector('#albumAction:enabled');
  };
  const words = () => page.locator('#shareCanvas canvas').evaluate(c =>
    c.words.filter((w, i, all) => w !== all[i - 1]).join('').toUpperCase().replace(/\s/g, ''));
  const picks = prefix => page.locator(`select[id^=${prefix}Size]`).evaluateAll((sizes, id) =>
    sizes.map((s, i) => [document.getElementById(id + 'Model' + i).value, s.value]), prefix);
  async function choose(i, name, size) {
    await tap(`#lineupPick${i}`);
    await page.fill('#finderQuery', name);
    await tap(`.finder-row[data-model="${name}"]:enabled`);
    const field = page.locator(`#lineupSize${i}`);
    const codes = await field.evaluate((el, model) => ({
      offered: Array.from(el.options, o => o.value).sort(),
      catalog: JONES_DATA.find(m => m.name === model).sizes.map(s => s.size).sort()
    }), name);
    assert.deepEqual(codes.offered, codes.catalog);
    await field.selectOption(size);
  }
  async function thumbnails(previous) {
    await page.waitForFunction(before => {
      const keys = Array.from(document.querySelectorAll('#shareScenes canvas'), c => c.dataset.key);
      return keys.length === JonesPoster.scenes.length && keys.every(k => k === keys[0] && k !== before && k.startsWith('custom:'));
    }, previous);
    return page.getAttribute('#shareScenes canvas', 'data-key');
  }

  // 还没有选码结果，从对比表直接分享，保留手选尺码和返回位置。
  await page.goto(url);
  await tap('.shop-nav [data-tool=models]');
  await page.selectOption('#compareSize1', '163W');
  const original = await picks('compare');
  await preview('#shareLineup');
  assert.match(await words(), /HOWLER155.*AVIATOR2\.0163W.*STRATOS156/);
  await tap('#editLineup');
  assert.deepEqual(await picks('lineup'), original);
  const portrait = page.viewportSize();
  await page.setViewportSize({ width: 704, height: 354 });
  assert.ok((await page.locator('#lineupEditor').boundingBox()).width > 354);
  await tap('#shareBack');
  await page.setViewportSize(portrait);
  await tap('#closeShare');
  assert.equal(await page.getAttribute('#shopView', 'aria-hidden'), null);
  assert.deepEqual(await picks('compare'), original);
  await tap('#shopClose');

  await tap('#enterFit');
  await page.fill('#heightVal', '177');
  await page.fill('#weightVal', '78');
  await page.selectOption('#bootSelect', '42.5');
  await tap('#bodyStep [data-step=preferenceStep]');
  await tap('[data-style=freeride]');
  await tap('[data-pref=none]');
  await tap('#matchBtn');
  await preview('#saveBtn');
  await preview('#multiPoster');
  // 新输入会重算适配，但不应冲掉已选的 A/B/C。主动恢复后才使用新的推荐。
  assert.match(await words(), /HOWLER155.*AVIATOR2\.0163W.*STRATOS156.*按自选顺序排列/);
  await tap('#closeShare');
  await tap('#moreChoices');
  await tap('#moreSizes');
  assert.deepEqual(await picks('compare'), original);
  await tap('#resetComparison');
  await tap('#shopBack');
  await tap('#resultMore [aria-label=返回结果]');
  await preview('#saveBtn');
  await preview('#multiPoster');
  const recommended = await words();
  assert.match(recommended, /HOWLER158.*STRATOS159.*FLAGSHIP164.*按推荐顺序排列/);
  await tap('#editLineup');
  assert.ok(await page.isDisabled('#lineupUp0') && await page.isDisabled('#lineupDown2'));
  await tap('#lineupPick1');
  assert.ok(await page.isDisabled('.finder-row[data-model="Men’s Howler"]'));
  await page.keyboard.press('Escape');
  assert.equal(await page.getAttribute('#shareView', 'aria-hidden'), null);
  const a = ['Ultralight Hovercraft 2.0 Split', '152'];
  const b = ['Men’s Mountain Twin', '164UW'];
  const c = ['Freecarver 6000s', '158N'];
  await choose(0, ...a);
  await choose(1, ...b);
  await choose(2, ...c);
  await tap('#lineupUp2');
  await tap('#lineupDown0');
  assert.deepEqual(await picks('lineup'), [c, a, b]);
  await preview('#applyLineup');
  assert.match(await words(), /01FREECARVER6000S158N.*02ULTRALIGHTHOVERCRAFT2\.0SPLIT152.*03MOUNTAINTWIN164UW.*按自选顺序排列/);
  const firstKey = await thumbnails();
  await preview('[data-scene=leap]');
  await tap('#editLineup');
  await page.selectOption('#lineupSize2', '161UW');
  await preview('#applyLineup');
  assert.equal(await page.getAttribute('[data-scene=leap]', 'aria-pressed'), 'true');
  await thumbnails(firstKey);
  const custom = await words();
  assert.match(custom, /FREECARVER6000S158N.*ULTRALIGHTHOVERCRAFT2\.0SPLIT152.*MOUNTAINTWIN161UW/);
  assert.doesNotMatch(custom, /规格匹配|按推荐|164UW|身高|鞋码|78KG/);

  for (const action of ['albumAction', 'shareImage', 'noteAction']) await preview('#' + action);
  await tap('#commentAction');
  await preview('#textComment');
  const log = await page.evaluate(() => ({ albumOK, shareOK, noteOK, noteText, comment }));
  assert.ok(log.albumOK && log.shareOK && log.noteOK);
  for (const value of [log.noteText, log.comment.content]) {
    assert.match(value, /Freecarver 6000s 158N.*Ultralight Hovercraft 2\.0 Split 152.*Mountain Twin 161UW/s);
    assert.doesNotMatch(value, /规格匹配|按推荐|不建议|身高|鞋码|78 kg/);
  }
  assert.deepEqual(JSON.parse(log.comment.miniToolSnapshotInfo), { v: 1, name: c[0], size: c[1] });
  await preview('#privacyMode');
  assert.ok(await page.isDisabled('#multiPoster'));
  assert.doesNotMatch(await words(), /FREECARVER|MOUNTAINTWIN/);
  await preview('#privacyMode');
  await preview('#multiPoster');
  assert.equal(await words(), custom);
  await tap('#closeShare');
  await preview('#saveBtn');
  await preview('#multiPoster');
  await tap('#editLineup');
  assert.deepEqual(await picks('lineup'), [c, a, [b[0], '161UW']]);
  await tap('#lineupReset');
  await preview('#shareBack');
  assert.match(await words(), /FREECARVER6000S158N/);
  await tap('#editLineup');
  await tap('#lineupReset');
  await preview('#applyLineup');
  assert.equal(await words(), recommended);

  // 缺少合格推荐时仍能自选；只选一款不能提交，补齐两款可分享。
  await page.reload();
  await tap('#enterFit');
  await page.fill('#weightVal', '20');
  await page.selectOption('#bootSelect', '29');
  await tap('#bodyStep [data-step=preferenceStep]');
  await tap('#matchBtn');
  await tap('#moreChoices');
  await preview('#saveBtn');
  await tap('#multiPoster');
  await page.waitForSelector('#lineupEditor');
  assert.ok(await page.isDisabled('#applyLineup'));
  await choose(1, 'Women’s Howler', '142');
  await preview('#applyLineup');
  assert.match(await words(), /HOWLER.*男款.*HOWLER142.*女款.*按自选顺序排列/);
}

async function run() {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge', args: ['--allow-file-access-from-files'] });
  try {
    const errors = [];
    const page = await browser.newPage({ viewport: { width: 375, height: 750 }, hasTouch: true, isMobile: true, offline: true });
    page.setDefaultTimeout(7500);
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(setup);
    await test(page);
    assert.deepEqual(errors, []);
    console.log('PASS · 自选型号与尺码、排名、缩略图、图文导出、隐私与取消恢复、无推荐补选、对比表直达');
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
