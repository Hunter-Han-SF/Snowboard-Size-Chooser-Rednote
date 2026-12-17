/* 在真实 DOM 和 Canvas 上模拟宿主接口，不会连接小红书。 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');
const url = pathToFileURL(path.resolve(process.argv[2] || 'minitool/index.html')).href;
const shots = process.env.V22_SCREEN_DIR;
const errors = [];
async function picture(page, name) {
  if (!shots) return;
  fs.mkdirSync(shots, { recursive: true });
  await page.screenshot({ path: path.join(shots, name + '.png') });
}
function mock(version) {
  const original = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
    const list = this.canvas.lines || (this.canvas.lines = []);
    list.push(String(text));
    return original.call(this, text, ...args);
  };
  if (!version) return;
  const logs = window.logs = { shares: [], files: [], drafts: [], albums: [], comments: [], launches: 0, measures: 0 };
  // 捕获阶段保留事件，检查调用相册时按钮是否仍在处理这次点击。
  let albumClick;
  document.addEventListener('click', event => {
    if (event.target.id === 'albumAction') albumClick = event;
  }, true);
  function windowInfo() {
    return { windowHeight: innerHeight, windowWidth: innerWidth, safeArea: { left: 0, top: 38, bottom: innerHeight - 23, right: innerWidth },
      gestureArea: { width: 0, height: 0, right: 0, bottom: 0 },
      menuButtons: { capsule: { width: 72, height: 36, bottom: innerWidth > innerHeight ? 48 : 79 },
        back: { width: 34, height: 34, bottom: 60 } } };
  }
  const mt = {
    getWindowInfo: async () => { logs.measures++; return windowInfo(); },
    getLaunchOptions: async () => {
      logs.launches++;
      return { miniToolEnv: { buildVersion: version, windowInfo: windowInfo() },
        miniToolSnapshotInfo: JSON.stringify({ v: 1, name: 'Men’s Solution', size: '169W', H: 199 }) };
    },
    writeTempFile: async ({ data }) => {
      if (window.cancelWrite) throw new Error('user cancel');
      const actual = document.querySelector('#shareCanvas canvas');
      logs.files.push({ length: data.length, valid: data.startsWith('data:image/jpeg;base64,'),
        same: actual.toDataURL('image/jpeg', 0.92) === data, text: actual.lines });
      // 模拟原生文件写入跨任务返回，避免已完成的 Promise 掩盖手势丢失。
      await new Promise(resolve => setTimeout(resolve, 20));
      return { filePath: window.badPath || 'xhsfile://tmp/card.jpg' };
    },
    share: async options => {
      logs.shares.push(options);
      if (window.shareError) throw Object.assign(new Error('fail'), { errCode: window.shareError });
      await new Promise(resolve => { window.releaseShare = resolve; });
      return { errMsg: 'share:ok' };
    },
    saveImageToPhotosAlbum: async ({ filePath }) => {
      const preview = document.querySelector('#shareCanvas canvas');
      logs.albums.push({ trusted: albumClick && albumClick.isTrusted,
        direct: !!albumClick && albumClick.currentTarget === document.getElementById('albumAction') &&
          albumClick.eventPhase === Event.AT_TARGET,
        current: filePath === preview.toDataURL('image/jpeg', 0.92), size: filePath.length });
      if (window.holdAlbum) await new Promise(resolve => { window.releaseAlbum = resolve; });
      if (window.cancelAlbum) throw new Error('user cancel');
      if (window.denied) throw new Error('permission');
      return { errMsg: 'saveImageToPhotosAlbum:ok' };
    },
    postNote: async input => { logs.drafts.push(input); },
    interactionOpenApi: async input => { logs.comments.push(input); return { routed: !window.routeFailure }; }
  };
  window.xhs = { miniTool: mt };
}
async function load(browser, version, viewport) {
  const page = await browser.newPage({ viewport: viewport || { width: 375, height: 765 }, hasTouch: true, reducedMotion: 'reduce' });
  page.setDefaultTimeout(5000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()); });
  await page.addInitScript(mock, version);
  await page.goto(url);
  return page;
}
async function preview(page) {
  await page.click('#saveBtn');
  await page.waitForSelector('#shareCanvas canvas');
  assert.equal(await page.getAttribute('#privacyMode', 'aria-checked'), 'false');
  assert.equal(await page.isVisible('#page'), false);
  assert.equal(await page.isVisible('#toast'), false);
}
async function active(page, id) {
  await page.waitForFunction(key => !document.getElementById(key).disabled, id);
}
async function ready(page) {
  await active(page, 'closeShare');
}
const text = page => page.locator('#shareCanvas canvas').evaluate(canvas => canvas.lines.join(' '));
const personal = /70\.5|175 cm|EU 45|身高|滑行偏好|站姿角度|左脚前|15°|鞋码|\bkg\b/;
async function layout(page) {
  await page.waitForFunction(() => window.logs.measures > 0);
  assert.equal(await page.evaluate(() => window.logs.launches), 1);
  const mark = await page.locator('.hero-brand img').boundingBox();
  assert.ok(Math.round(mark.y) >= 79 + 18, 'Jones 标志需避开胶囊并保留净空');
  assert.ok(mark.width >= 95 && Math.abs(mark.width / mark.height - 5) < .02);
  assert.ok((await page.locator('.hero-title').boundingBox()).y >= mark.y + mark.height + 16);
  await picture(page, 'launch');
  await page.click('#commentBoard .ui-primary');
  assert.equal(await page.inputValue('#compareModel0'), 'Men’s Solution');
  assert.equal(await page.inputValue('#compareSize0'), '169W');
  assert.doesNotMatch(await page.innerText('.rider-line'), /199/);
  assert.ok((await page.locator('#shopClose').boundingBox()).y >= 79);
  await page.click('#shopClose');
  await page.click('#quizEntry');
  assert.ok((await page.locator('#quizClose').boundingBox()).y >= 79);
  await page.click('#quizClose');
  await page.selectOption('#modelSelect', 'Men’s Flagship');
  await page.click('#enterFit');
  await page.fill('#weightVal', '70.5');
  await page.selectOption('#bootSelect', '45');
  await page.click('#advancedSetup');
  await page.click('[data-preset="0"]');
  await page.click('#stanceView [data-action=apply]');
  await page.click('[data-step=preferenceStep]');
  await page.click('#matchBtn');
  assert.equal(await page.innerText('#rSizeNum'), '159W');
  for (const btn of ['#resultBack', '#favoriteSize']) {
    assert.ok((await page.locator(btn).boundingBox()).y >= 79);
  }
  await preview(page);
  assert.ok((await page.locator('#closeShare').boundingBox()).y >= 79);
  assert.match(await text(page), /175 cm · 70\.5 kg.*EU 45.*站姿角度/);
  await page.click('#privacyMode');
  await active(page, 'albumAction');
  assert.equal(await page.getAttribute('#privacyMode', 'aria-checked'), 'true');
  assert.doesNotMatch(await text(page), personal);
  assert.match(await text(page), /板腰宽度.*有效边刃.*侧切半径.*规格匹配/);
  assert.doesNotMatch(await text(page), /规格来源|手册|\bP\s*\.?\s*\d+\b/);
  assert.deepEqual(await page.evaluate(() => [window.logs.files.length, window.logs.shares.length, window.logs.comments.length]), [0, 0, 0]);
  await picture(page, 'private');
  await page.click('#shareCanvas');
  assert.equal(await page.isVisible('#shareActions'), false);
  await page.keyboard.press('Escape');
  assert.equal(await page.isVisible('#shareActions'), true);
}
async function share(page, tool) {
  const count = await page.evaluate(() => window.logs.shares.length);
  const button = tool ? '#shareTool' : '#shareImage';
  await page.click(button);
  await page.waitForFunction(() => !!window.releaseShare);
  await page.evaluate(sel => document.querySelector(sel).click(), button);
  assert.equal(await page.evaluate(() => window.logs.shares.length), count + 1);
  assert.equal(await page.isVisible('#page'), false);
  assert.equal(await page.isVisible('#shareActions'), false);
  assert.equal(await page.isVisible('#shareCanvas'), !tool);
  assert.equal(await page.isVisible('#toolPoster'), tool);
  const visible = await page.locator(tool ? '#toolPoster' : '#shareCanvas').boundingBox();
  assert.ok(visible.y >= 0 && visible.y + visible.height <= page.viewportSize().height);
  const args = await page.evaluate(() => window.logs.shares.slice(-1)[0]);
  if (tool) assert.deepEqual(args, { type: 'card' });
  else assert.deepEqual(args, { type: 'image', image_resource: 'xhsfile://tmp/card.jpg' });
  await picture(page, (tool ? 'tool' : 'poster') + page.viewportSize().width);
  await page.evaluate(() => { window.releaseShare(); window.releaseShare = null; });
  await ready(page);
  assert.equal(await page.isVisible('#page'), false);
  assert.equal(await page.innerText('#shareStatus'), '');
}
async function actions(page) {
  await share(page, false);
  await page.click('#noteAction');
  await ready(page);
  const draft = await page.evaluate(() => window.logs.drafts[0]);
  assert.equal(draft.mediaInfo.image_resources[0].url, 'xhsfile://tmp/card.jpg');
  assert.match(draft.content, /Flagship 159W/);
  assert.doesNotMatch(draft.content, personal);
  assert.ok(draft.title.length <= 20);
  assert.equal('tags' in draft, false);
  assert.equal(await page.evaluate(() => window.logs.albums.length), 0);
  await page.click('#commentAction');
  await picture(page, 'comment');
  assert.equal(await page.evaluate(() => window.logs.comments.length), 0);
  await page.click('#cancelComment');
  assert.equal(await page.evaluate(() => window.logs.comments.length), 0);
  await page.click('#commentAction');
  await page.click('#imageComment');
  await ready(page);
  const log = await page.evaluate(() => window.logs);
  assert.equal(log.comments.length, 1);
  assert.equal(log.albums.length, 0);
  const { payload, saveToAlbum } = log.comments[0];
  assert.equal(saveToAlbum, false);
  assert.equal(payload.action, 'post_comment');
  assert.deepEqual(payload.media_bean, [{ media_type: 'image', cover_image_url: 'xhsfile://tmp/card.jpg' }]);
  assert.doesNotMatch(payload.content, personal);
  assert.deepEqual(JSON.parse(payload.miniToolSnapshotInfo), { v: 1, name: 'Men’s Flagship', size: '159W' });
  assert.ok(log.files.length === 3 && log.files.every(f => f.valid && f.same && f.length < 1024 * 1024));
  for (const f of log.files) assert.doesNotMatch(f.text.join(' '), personal);
  await page.click('#privacyMode');
  await active(page, 'albumAction');
  assert.match(await text(page), /175 cm · 70.5 kg.*EU 45.*站姿角度/);
  await picture(page, 'personal');
  await page.evaluate(() => {
    const button = document.getElementById('albumAction');
    button.click();
    button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  assert.equal(await page.evaluate(() => window.logs.albums.length), 0);
  await page.evaluate(() => { window.holdAlbum = true; });
  await page.tap('#albumAction');
  await page.waitForFunction(() => !!window.releaseAlbum);
  assert.equal(await page.isDisabled('#albumAction'), true);
  assert.doesNotMatch(await page.innerText('#shareStatus'), /已保存/);
  await page.evaluate(() => { window.holdAlbum = false; window.releaseAlbum(); });
  await ready(page);
  assert.match(await page.innerText('#shareStatus'), /已保存/);
  const saved = await page.evaluate(() => window.logs.albums[0]);
  assert.ok(saved.trusted && saved.direct && saved.current && saved.size < 1024 * 1024);
  assert.equal(await page.evaluate(() => window.logs.files.length), 3);
  assert.deepEqual(await page.evaluate(() => [window.logs.albums.length, window.logs.drafts.length]), [1, 1]);
  await share(page, true);
  assert.doesNotMatch(await text(page), personal);
  await page.evaluate(() => { for (let i = 0; i < 8; i++) document.getElementById('privacyMode').click(); });
  await active(page, 'noteAction');
  assert.equal(await page.locator('#shareCanvas canvas').count(), 1);
  assert.doesNotMatch(await text(page), personal);
}
async function failures(page) {
  for (const [code, hint] of [[15501, /图片/], [15502, /全屏/], [15503, /10 次/]]) {
    await page.evaluate(n => { window.shareError = n; }, code);
    await page.click('#shareImage');
    await ready(page);
    assert.match(await page.innerText('#shareStatus'), hint);
    assert.equal(await page.isVisible('#shareCanvas'), true);
  }
  await page.evaluate(() => { window.cancelAlbum = true; });
  await page.focus('#albumAction');
  await page.keyboard.press('Enter');
  await ready(page);
  assert.equal(await page.innerText('#shareStatus'), '');
  await page.evaluate(() => { window.cancelAlbum = false; window.denied = true; });
  await page.click('#albumAction');
  await ready(page);
  assert.match(await page.innerText('#shareStatus'), /相册权限/);
  const attempts = await page.evaluate(() => window.logs.albums);
  assert.equal(attempts.length, 3);
  assert.ok(attempts.every(a => a.direct && a.trusted && a.current));
  await page.evaluate(() => { window.cancelWrite = true; });
  await page.click('#noteAction');
  await ready(page);
  assert.equal(await page.innerText('#shareStatus'), '');
  assert.equal(await page.evaluate(() => window.logs.drafts.length), 1);
  await page.evaluate(() => { window.cancelWrite = false; window.badPath = 'https://example.org/no.jpg'; });
  await page.click('#commentAction');
  await page.click('#imageComment');
  await ready(page);
  assert.match(await page.innerText('#shareStatus'), /仅带文字/);
  assert.equal(await page.evaluate(() => window.logs.comments.length), 1);
  await page.evaluate(() => { window.routeFailure = true; });
  await page.click('#textComment');
  await ready(page);
  assert.match(await page.innerText('#shareStatus'), /未能打开/);
  assert.equal(await page.evaluate(() => 'media_bean' in window.logs.comments[1].payload), false);
  await page.click('#cancelComment');
  await page.evaluate(() => { window.shareError = null; window.badPath = null; });
}
async function small(page) {
  await page.setViewportSize({ width: 320, height: 568 });
  await picture(page, 'narrow');
  const area = await page.locator('#shareCanvas').boundingBox();
  await page.click('#shareCanvas');
  assert.ok((await page.locator('#shareCanvas').boundingBox()).height > area.height);
  await picture(page, 'zoom');
  await page.click('#shareCanvas');
  await page.setViewportSize({ width: 690, height: 320 });
  await page.waitForFunction(() => document.documentElement.style.getPropertyValue('--host-top') === '48px');
  await picture(page, 'landscape');
  await page.click('#shareCanvas');
  assert.ok((await page.locator('#shareCanvas canvas').boundingBox()).width >= 400);
  await page.locator('#shareView').evaluate(view => { view.scrollTop = view.scrollHeight; });
  await picture(page, 'landscape-zoom');
  await page.click('#shareCanvas');
  await share(page, true);
  await share(page, false);
  await page.click('#closeShare');
  assert.equal(await page.isVisible('#page'), true);
  assert.equal(await page.locator('#shareCanvas canvas').count(), 0);
  assert.match(await page.textContent('#rMatchRows'), /70\.5 kg/);
}
async function older(browser) {
  for (const version of [null, '9.55', 9419999, 9480000, 9490000, 9529999]) {
    const page = await load(browser, version, { width: 320, height: 620 });
    await page.click('#enterFit');
    await page.click('[data-step=preferenceStep]');
    await page.click('#matchBtn');
    assert.equal(await page.getAttribute('#resultView', 'data-status'), 'unknown');
    await page.click('#moreChoices');
    await preview(page);
    assert.equal(await page.isVisible('#shareImage'), false);
    assert.equal(await page.isVisible('#commentAction'), version >= 9490000);
    assert.equal(await page.isVisible('#albumAction'), version >= 9420000);
    assert.equal(await page.isVisible('#noteAction'), !!version);
    if (version >= 9490000) {
      assert.equal(await page.evaluate(() => document.documentElement.style.getPropertyValue('--host-top')), '60px');
      await page.click('#closeShare');
      await page.evaluate(() => { delete window.xhs.miniTool.writeTempFile; });
      await preview(page);
      await page.click('#commentAction');
      assert.equal(await page.isVisible('#imageComment'), false);
      await page.click('#textComment');
      await ready(page);
      assert.equal(await page.evaluate(() => window.logs.comments.length), 1);
    } else if (version) assert.equal(await page.evaluate(() => window.logs.measures), 0);
    await page.close();
  }
}
async function run() {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge', args: ['--allow-file-access-from-files'] });
  try {
    const page = await load(browser, 9551000);
    await layout(page);
    await actions(page);
    await failures(page);
    await small(page);
    await older(browser);
    assert.deepEqual(errors, []);
    console.log('PASS · 隐私、放大、两类分享截图、评论草稿与回流、笔记、可信相册点击与模拟点击拦截、重复与取消、频控、老客户端和横竖屏');
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
