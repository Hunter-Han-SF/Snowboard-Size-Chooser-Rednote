/* V2.3 在本地容器模拟设备存储，验证个人档案、临时输入和访客之间的边界。 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');
const url = pathToFileURL(path.resolve(process.argv[2] || 'minitool/index.html')).href;
const shots = process.env.V23_SCREEN_DIR;
const errors = [];
const saved = { H: 181, W: 74.5, EU: 43.5, pref: 'long', level: 'pro', style: 'freeride', stanceDir: 'goofy',
  setup: { fa: 0, ba: -9, length: 315, span: 51.5, offset: -5 } };
const seed = () => ({ version: 1, profile: saved, remember: true, favorites: [{ name: 'Men’s Flagship', size: '159W' }], history: [] });
async function screenshot(page, name) {
  if (!shots) return;
  fs.mkdirSync(shots, { recursive: true });
  await page.waitForSelector('#toast:not(.is-show)', { state: 'attached' });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(shots, `${name}.png`) });
}
async function load(browser, initial, options = {}) {
  const page = await browser.newPage({ viewport: { width: options.width || 375, height: 780 }, reducedMotion: 'reduce' });
  page.setDefaultTimeout(5500);
  page.on('pageerror', e => errors.push(e.message));
  let data = initial ? JSON.stringify(initial) : '';
  const writes = [];
  await page.exposeFunction('readDevice', () => data);
  await page.exposeFunction('writeDevice', p => {
    assert.equal(p.key, 'jones.2627.library.v1');
    assert.equal(p.encrypt, true);
    data = p.data;
    writes.push(JSON.parse(data));
  });
  await page.addInitScript(config => {
    if (config.browser) return;
    window.xhs = { launchOptions: { miniToolEnv: { buildVersion: 9550000 } }, miniTool: {
      async getStorage() {
        if (config.delay) await new Promise(resolve => { window.releaseRead = resolve; });
        if (config.readError && !window.readFixed) throw new Error('denied');
        return { data: await window.readDevice() };
      },
      async setStorage(p) {
        if (window.fail) throw new Error('denied');
        if (window.pause) await new Promise(resolve => { window.resume = resolve; });
        await window.writeDevice(p);
        return { errMsg: 'setStorage:ok' };
      }
    } };
  }, options);
  await page.goto(url);
  if (options.delay) await page.waitForFunction(() => !!window.releaseRead);
  else await page.waitForFunction(() => !document.getElementById('riderInfo').textContent.includes('正在读取'));
  return { page, writes, device: () => data ? JSON.parse(data) : null };
}
async function confirmed(page) {
  await page.waitForFunction(() => document.getElementById('toast').textContent === '档案已保存到本机');
}
async function noClipping(page) {
  const clipped = await page.evaluate(() => Array.from(document.querySelectorAll('#shopBody,.rider-panel,.profile-field,.rider-head,.profile-footer'))
    .filter(el => el.offsetWidth && el.scrollWidth > el.clientWidth + 1).map(el => el.id || el.className));
  assert.deepEqual(clipped, []);
}
async function defaults(browser) {
  const { page, writes, device } = await load(browser);
  assert.equal(await page.isChecked('#rememberRider'), false);
  await page.selectOption('#modelSelect', 'Men’s Flagship');
  await page.click('#enterFit');
  await page.fill('#weightVal', '70.5');
  await page.selectOption('#bootSelect', '45');
  await page.click('[data-step=preferenceStep]');
  await page.click('#matchBtn');
  assert.equal(await page.innerText('#rSizeNum'), '159W');
  assert.equal(device(), null);
  await page.click('#resultBack');
  await page.click('#enterFit');
  await page.fill('#weightVal', '70.55');
  await page.click('[data-step=preferenceStep]');
  assert.equal(await page.isVisible('#matchBtn'), false);
  assert.equal(writes.length, 0);
  await page.fill('#weightVal', '70.5');
  await page.click('[data-step=preferenceStep]');
  await page.check('#rememberRider');
  await page.evaluate(() => { window.pause = true; });
  await page.click('#matchBtn');
  await page.waitForFunction(() => !!window.resume);
  assert.equal(device(), null);
  assert.doesNotMatch(await page.innerText('#toast'), /已保存/);
  await page.evaluate(() => { window.pause = false; window.resume(); });
  await confirmed(page);
  assert.equal(writes.length, 1);
  assert.equal(device().profile.W, 70.5);
  assert.equal(device().profile.EU, 45);
  assert.equal(device().remember, false);
  assert.deepEqual(device().history, []);
  assert.equal(device().profile.model, undefined);
  await page.click('#resultBack');
  await page.click('#enterFit');
  await page.fill('#weightVal', '82.5');
  await page.click('[data-step=preferenceStep]');
  assert.match(await page.innerText('#riderReminder'), /70.5 kg → 82.5 kg/);
  await page.click('#matchBtn');
  assert.match(await page.textContent('#rMatchRows'), /82.5 kg/);
  assert.equal(device().profile.W, 70.5);
  await page.click('#resultProfile .restore-rider');
  assert.equal(await page.inputValue('#weightVal'), '70.5');
  assert.equal(await page.inputValue('#modelSelect'), 'Men’s Flagship');
  await page.click('#enterFit');
  await page.fill('#weightVal', '75.5');
  await page.click('[data-step=preferenceStep]');
  await page.click('#riderReminder .update-rider');
  await page.waitForFunction(async () => JSON.parse(await window.readDevice()).profile.W === 75.5);
  assert.equal(writes.length, 2);
  await page.reload();
  await page.waitForSelector('#editRider');
  assert.equal(await page.inputValue('#weightVal'), '75.5');
  assert.equal(await page.inputValue('#modelSelect'), 'Men’s Howler');
  await page.close();
}
async function create(browser) {
  const { page, device, writes } = await load(browser, null, { width: 320, delay: true });
  await page.click('.shop-nav [data-tool=profile]');
  assert.equal(await page.isVisible('#createProfile'), false);
  await page.evaluate(() => window.releaseRead());
  await page.click('#createProfile');
  assert.equal(await page.innerText('#shopTitle'), '编辑滑手档案');
  assert.ok(await page.isVisible('#profileForm'));
  assert.equal(await page.locator('#profile-pref button').count(), 3);
  assert.equal(await page.locator('#profile-style button').count(), 10);
  assert.equal(await page.inputValue('#profile-name'), '我');
  const pref = () => page.getAttribute('#profile-pref [aria-pressed=true]', 'data-pref');
  const style = () => page.locator('#profile-style [aria-pressed=true]').count();
  assert.equal(await pref(), 'none');
  assert.equal(await style(), 0);
  await page.click('#profile-style [data-style=carve]');
  assert.equal(await pref(), 'long');
  await page.click('#profile-style [data-style=carve]');
  assert.equal(await style(), 0);
  assert.equal(await pref(), 'none');
  await page.click('#profile-style [data-style=park]');
  assert.equal(await pref(), 'short');
  await page.click('#profile-pref [data-pref=none]');
  await page.click('#profile-style [data-style=steep]');
  assert.equal(await pref(), 'none');
  assert.equal(await style(), 1);
  assert.equal(await page.locator('#styleChips .is-on').count(), 0);
  await noClipping(page);
  await screenshot(page, 'new-habits');
  await page.click('#shopBack');
  assert.ok(await page.isVisible('#createProfile'));
  assert.equal(await page.isVisible('#profileForm'), false);
  await page.click('#createProfile');
  assert.equal(await style(), 0);
  await page.fill('#profile-W', '77.5');
  await page.click('#cancelProfile');
  assert.equal(await page.isVisible('#shopView'), false);
  assert.notEqual(await page.inputValue('#weightVal'), '77.5');
  assert.equal(writes.length, 0);

  await page.click('.shop-nav [data-tool=profile]');
  await page.click('#createProfile');
  await page.fill('#profile-name', '雪友');
  await page.click('#profile-pref [data-pref=short]');
  await page.click('#profile-style [data-style=carve]');
  assert.equal(await pref(), 'short');
  assert.equal(device(), null);
  await page.click('#saveProfile');
  await confirmed(page);
  assert.equal(writes.length, 1);
  assert.equal(device().profileName, '雪友');
  assert.equal(device().profile.pref, 'short');
  assert.equal(device().profile.style, 'carve');
  await page.reload();
  await page.waitForFunction(() => !!window.releaseRead);
  await page.evaluate(() => window.releaseRead());
  await page.click('#editRider');
  assert.equal(await pref(), 'short');
  assert.equal(await page.getAttribute('#profile-style .is-on', 'data-style'), 'carve');
  await page.click('#profile-style [data-style=freeride]');
  assert.equal(await pref(), 'short');
  await page.click('#cancelProfile');
  assert.equal(writes.length, 1);
  await page.close();
}
async function edit(browser) {
  const { page, device, writes } = await load(browser, seed());
  await screenshot(page, 'home');
  await page.click('#enterFit');
  await page.fill('#weightVal', '78');
  await page.click('#bodyStep .step-footer [data-step=homeStep]');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.click('.shop-nav [data-tool=profile]');
  assert.match(await page.innerText('.rdiff'), /74.5 kg[\s\S]*78 kg/);
  await screenshot(page, 'temporary');
  await page.click('.library-footer button');
  await page.click('#editRider');
  assert.equal(await page.inputValue('#profile-W'), '74.5');
  await page.fill('#profile-H', '175');
  await page.click('#cancelProfile');
  assert.equal(await page.inputValue('#weightVal'), '78');
  assert.equal(await page.inputValue('#heightInput'), '181');
  await page.click('#editRider');
  await screenshot(page, 'editor');
  await page.fill('#profile-W', '74.55');
  await page.click('#saveProfile');
  assert.match(await page.innerText('.profile-error'), /体重/);
  assert.equal(writes.length, 0);
  await page.fill('#profile-H', '174');
  await page.fill('#profile-W', '68.5');
  await page.selectOption('#profile-EU', '42.5');
  await page.click('.profile-levels [data-value=mid]');
  await page.click('#profile-pref [data-pref=short]');
  await page.click('#profile-style [data-style=park]');
  for (const [id, v] of [['stanceDir', 'regular'], ['fa', '15'], ['ba', '0']]) {
    await page.selectOption(`#profile-${id}`, v);
  }
  await page.fill('#profile-length', '309');
  await page.fill('#profile-span', '52.5');
  await page.fill('#profile-offset', '0');
  await noClipping(page);
  await page.click('#saveProfile');
  await confirmed(page);
  assert.deepEqual(device().profile, { H: 174, W: 68.5, EU: 42.5, pref: 'short', style: 'park', level: 'mid', stanceDir: 'regular',
    setup: { fa: 15, ba: 0, length: 309, span: 52.5, offset: 0 } });
  assert.equal(await page.inputValue('#bootOffset'), '0');
  assert.equal(await page.isVisible('#riderChanges'), false);
  assert.equal(await page.getAttribute('#styleChips .is-on', 'data-style'), 'park');
  await page.click('#editRider');
  await page.click('.profile-footer .danger');
  await page.click('.confirm-actions .confirm-cancel');
  await page.click('#shopClose');
  assert.equal(writes.length, 1);
  await page.close();
}
async function quiz(page, who, prefill) {
  await page.click(await page.isVisible('.guest-start') ? '.guest-start .rroute:first-child' : '#quizEntry');
  await page.click(`[data-opt-id=${who}]`);
  const kid = who === 'kid';
  assert.equal(await page.inputValue('#quizH'), prefill ? '181' : '');
  if (!prefill) await page.fill('#quizH', kid ? '148' : '172');
  await page.click('.quiz-number .btn-primary');
  assert.equal(await page.inputValue('#quizW'), prefill ? '74.5' : '');
  await page.fill('#quizW', kid ? '48' : '71.5');
  await page.click('.quiz-number .btn-primary');
  assert.equal(await page.inputValue('#quizEU'), prefill ? '43.5' : '');
  await page.selectOption('#quizEU', kid ? '38' : '42.5');
  await page.click('.quiz-number .btn-primary');
  if (prefill) assert.equal(await page.getAttribute('.qopt.is-on', 'data-opt-id'), 'pro');
  await page.click('[data-opt-id=mid]');
  await page.click(kid ? '[data-opt-id=yes]' : '[data-opt-id=no]');
  if (prefill) assert.equal(await page.getAttribute('.qopt.is-on', 'data-opt-id'), 'freeride');
  await page.click('[data-opt-id=all]');
  if (!kid) {
    if (prefill) assert.equal(await page.getAttribute('.qopt.is-on', 'data-opt-id'), 'long');
    await page.click('[data-opt-id=none]');
  }
  await page.waitForSelector('#resultView.is-quiz #qrStatus');
}
async function quizSave(browser) {
  const { page, device } = await load(browser);
  await quiz(page, 'male', false);
  assert.equal(device(), null);
  await page.locator('#resultProfile').scrollIntoViewIfNeeded();
  await screenshot(page, 'quiz');
  await page.click('#resultProfile .rider-buttons button:first-child');
  assert.equal(await page.isVisible('#resultProfile'), false);
  assert.equal(device(), null);
  await page.reload();
  await quiz(page, 'female', false);
  await page.click('#saveQuizRider');
  await confirmed(page);
  assert.equal(device().profile.W, 71.5);
  assert.equal(device().profile.style, 'all');
  assert.equal(device().profile.setup, null);
  await page.click('#quizToHome');
  assert.equal(await page.isVisible('#riderChanges'), false);
  await page.close();
  const old = await load(browser, seed());
  await quiz(old.page, 'male', true);
  assert.deepEqual(old.device().profile, saved);
  await old.page.click('#resultProfile .update-rider');
  await confirmed(old.page);
  assert.equal(old.device().profile.W, 71.5);
  assert.deepEqual(old.device().profile.setup, saved.setup);
  assert.equal(old.device().profile.stanceDir, 'goofy');
  await old.page.close();
}
async function guest(browser) {
  const { page, device, writes } = await load(browser, seed(), { width: 320 });
  await page.selectOption('#modelSelect', 'Men’s Flagship');
  await page.click('#switchRider');
  await page.click('#guestRoute');
  assert.equal(await page.inputValue('#bootSelect'), '');
  assert.equal(await page.inputValue('#frontAngle'), '');
  assert.equal(await page.isVisible('#rememberRider'), false);
  await noClipping(page);
  await screenshot(page, 'guest');
  await page.click('.guest-start .rroute:nth-child(2)');
  await page.fill('#finderQuery', 'Flagship');
  await page.click('.finder-row[data-model="Men’s Flagship"]');
  await page.fill('#weightVal', '98');
  await page.click('[data-step=preferenceStep]');
  await page.click('#matchBtn');
  assert.equal(await page.isVisible('#favoriteSize'), false);
  await page.click('#manualCompare');
  await page.click('.open-detail');
  await page.click('#returnShopBtn');
  await page.click('#shopClose');
  await page.click('#resultBack');
  await quiz(page, 'female', false);
  assert.equal(await page.isVisible('#saveQuizRider'), false);
  await page.click('#quizToHome');
  await page.click('[data-step=preferenceStep]');
  await page.click('#matchBtn');
  await page.click('#leaveGuest');
  assert.equal(await page.inputValue('#modelSelect'), 'Men’s Flagship');
  assert.equal(await page.inputValue('#weightVal'), '74.5');
  assert.equal(await page.inputValue('#bootOffset'), '-5');
  await quiz(page, 'kid', false);
  assert.equal(await page.isVisible('#guestResult'), true);
  assert.equal(await page.isVisible('#resultProfile'), false);
  await page.click('#leaveGuest');
  await page.click('.shop-nav [data-tool=favorites]');
  await page.click('[data-tab=history]');
  assert.equal(await page.locator('.record-row').count(), 0);
  assert.equal(writes.length, 0);
  assert.deepEqual(device(), seed());
  await page.close();
}
async function presets(browser) {
  const { page, device, writes } = await load(browser, seed(), { width:320 });
  await page.click('.shop-nav [data-tool=profile]');
  await page.click('#addProfile');
  assert.equal(await page.inputValue('#profile-W'),'');
  assert.equal(await page.inputValue('#profile-fa'),'');
  await page.fill('#profile-name','我');
  await page.click('#saveProfile');
  assert.match(await page.textContent('.profile-error'), /昵称/);
  assert.equal(writes.length,0);
  await page.fill('#profile-name','阿雪');
  await page.fill('#profile-H','163');
  await page.fill('#profile-W','54.5');
  await page.selectOption('#profile-EU','37.5');
  await page.selectOption('#profile-fa','18');
  await page.selectOption('#profile-ba','-9');
  await page.fill('#profile-span','50');
  await noClipping(page);
  await page.click('#saveProfile');
  await confirmed(page);
  assert.equal(device().profileName,'阿雪');
  assert.deepEqual(device().otherProfiles,[{name:'我',input:saved}]);
  assert.equal(await page.inputValue('#weightVal'),'54.5');
  await page.reload();
  await page.waitForSelector('#editRider');
  assert.equal(await page.inputValue('#stanceSpan'),'50');
  await page.click('#quizEntry');
  await page.click('[data-opt-id=female]');
  assert.equal(await page.inputValue('#quizH'),'163');
  await page.click('#quizClose');
  await page.click('#switchRider');
  await noClipping(page);
  assert.equal(await page.locator('.preset-row').count(),2);
  await page.click('#addProfile');
  await page.click('#cancelProfile');
  assert.equal(await page.locator('.preset-row').count(),2);
  await page.click('.preset-row[aria-pressed=false]');
  assert.equal(await page.inputValue('#weightVal'),'74.5');
  assert.equal(await page.inputValue('#bootOffset'),'-5');
  await page.click('#enterFit');
  await page.click('.profile-link');
  await page.click('.preset-row[aria-pressed=false]');
  assert.equal(await page.isVisible('#weightVal'),true);
  assert.equal(await page.inputValue('#weightVal'),'54.5');
  await page.click('[data-step=preferenceStep]');
  await page.click('#matchBtn');
  await page.waitForFunction(async()=>JSON.parse(await window.readDevice()).history.length===1);
  await page.click('#moreChoices');
  await page.click('#resultMore [data-tool=profile]');
  await page.click('.preset-pick');
  await page.click('.preset-row[aria-pressed=false]');
  await page.waitForFunction(async()=>JSON.parse(await window.readDevice()).profileName==='我');
  assert.match(await page.textContent('#rMatchRows'), /74.5 kg/);
  assert.equal(device().history.length,1);
  await page.click('#resultBack');
  await page.click('#editRider');
  await page.fill('#profile-name','霜');
  await page.click('#saveProfile');
  await page.waitForFunction(async()=>JSON.parse(await window.readDevice()).profileName==='霜');
  assert.equal(device().otherProfiles[0].name,'阿雪');
  const before = writes.length;
  await page.click('#switchRider');
  await page.click('#guestRoute');
  await page.click('#switchRider');
  assert.equal(writes.length,before);
  assert.equal(await page.inputValue('#weightVal'),'74.5');
  await page.click('#editRider');
  await page.click('.profile-footer .danger');
  assert.match(await page.textContent('.confirmation h3'), /霜/);
  await page.click('.confirm-actions .danger');
  await page.waitForFunction(async()=>JSON.parse(await window.readDevice()).profileName==='阿雪');
  assert.deepEqual(device().otherProfiles,[]);
  assert.equal(await page.inputValue('#weightVal'),'54.5');
  assert.equal(device().history.length,1);
  assert.deepEqual(device().favorites,seed().favorites);
  await page.close();
}

async function storage(browser) {
  const slow = await load(browser, seed(), { delay: true });
  await slow.page.click('#enterFit');
  await slow.page.fill('#weightVal', '64.5');
  await slow.page.evaluate(() => window.releaseRead());
  await slow.page.click('#bodyStep .step-footer [data-step=homeStep]');
  await slow.page.waitForSelector('#editRider');
  assert.equal(await slow.page.inputValue('#weightVal'), '64.5');
  assert.match(await slow.page.innerText('#riderTitle'), /临时/);
  assert.equal(slow.writes.length, 0);
  await slow.page.close();
  const { page, device } = await load(browser, seed(), { readError: true });
  await page.click('.shop-nav [data-tool=profile]');
  assert.equal(await page.isVisible('#saveProfile'), false);
  await page.evaluate(() => { window.readFixed = true; window.fail = true; });
  await page.click('#storeNotice button');
  await page.waitForSelector('#saveProfile');
  await page.fill('#profile-W', '82.5');
  await page.click('#saveProfile');
  await page.waitForFunction(() => document.getElementById('riderInfo').textContent.includes('未确认'));
  assert.equal(device().profile.W, 74.5);
  await page.click('#editRider');
  await page.evaluate(() => { window.fail = false; });
  await page.click('#storeNotice button');
  await page.waitForFunction(() => document.getElementById('storeNotice').textContent.includes('已保存'));
  assert.equal(device().profile.W, 82.5);
  await page.close();
  const local = await load(browser, null, { browser: true });
  assert.match(await local.page.innerText('#rememberHint'), /仅本次/);
  await local.page.click('#enterFit');
  await local.page.click('[data-step=preferenceStep]');
  await local.page.check('#rememberRider');
  await local.page.click('#matchBtn');
  await local.page.click('#resultBack');
  assert.match(await local.page.innerText('#riderInfo'), /仅本次/);
  await local.page.reload();
  assert.equal(await local.page.isVisible('#editRider'), false);
  await local.page.close();
}
async function main() {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge', args: ['--allow-file-access-from-files'] });
  try {
    for (const check of [defaults, create, edit, quizSave, guest, storage, presets]) {
      await check(browser);
      assert.deepEqual(errors, []);
      console.log('PASS', check.name);
    }
  } finally { await browser.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
