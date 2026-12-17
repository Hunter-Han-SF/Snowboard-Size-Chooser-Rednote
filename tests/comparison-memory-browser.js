/* 通过真实页面操作对比表，模拟本机加密缓存与站内分享。 */
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');

async function setup(page) {
  const profile = { H: 177, W: 78, EU: 42.5, level: 'mid', pref: 'none', style: 'freeride' };
  // 两位滑手的身体数据相同，仍应有各自的对比选择。
  const otherProfiles = [{ name: '阿雪', input: profile }];
  const cache = { version: 2, profileName: '我', profile, otherProfiles, favorites: [], history: [], remember: false };
  const key = 'jones.2627.library.v1';
  const writes = [];
  let pendingRead;
  function holdRead() {
    let release;
    pendingRead = new Promise(resolve => { release = resolve; });
    return release;
  }
  await page.exposeFunction('readCache', async request => {
    assert.deepEqual(request, { key, encrypt: true });
    await pendingRead;
    return { data: writes.length ? writes[writes.length - 1] : JSON.stringify(cache) };
  });
  await page.exposeFunction('writeCache', request => {
    assert.equal(request.key, key);
    assert.equal(request.encrypt, true);
    writes.push(request.data);
    return { errMsg: 'setStorage:ok' };
  });
  await page.addInitScript(() => {
    window.xhs = { launchOptions: { miniToolEnv: { buildVersion: 9551000 } }, miniTool: {
      getStorage: window.readCache, setStorage: window.writeCache,
      async share(data) {
        const card = document.querySelector('#shareCanvas canvas');
        if (data.type === 'image' && data.image_resource === JonesSocial.jpeg(card)) {
          window.shared = card.getAttribute('aria-label');
        }
      }
    } };
  });
  return { writes, holdRead };
}

async function check(page, { writes, holdRead }) {
  const tap = selector => page.tap(selector);
  const home = '.shop-nav [data-tool=models]';
  const rows = () => page.locator('.lineup .board-column').evaluateAll(columns => columns.map(col =>
    [col.querySelector('[id^=compareModel]').value, col.querySelector('[id^=compareSize]').value]));
  async function pick(trigger, query, model) {
    await trigger.tap();
    await page.fill('#finderQuery', query);
    await tap(`.finder-row[data-model="Men’s ${model}"]`);
  }
  async function switchRider() {
    await tap('#switchRider');
    await tap('.preset-row[aria-pressed=false]');
    await tap(home);
  }
  async function share() {
    await tap('#resultMore [aria-label=返回结果]');
    await tap('#saveBtn');
    await tap('#multiPoster');
    const card = page.locator('#shareCanvas canvas');
    await card.waitFor();
    return card.getAttribute('aria-label');
  }

  await page.waitForSelector('#editRider');
  await tap('#enterFit');
  await tap('#bodyStep [data-step=preferenceStep]');
  await tap('#matchBtn');
  await tap('#moreChoices');
  await tap('#moreSizes');
  const original = await rows();
  assert.equal(original.length, 3);
  await pick(page.locator('.lineup .model-target').nth(1), 'mt', 'Mountain Twin');
  await page.selectOption('#compareSize1', '164UW');
  const edited = [original[0], ['Men’s Mountain Twin', '164UW'], original[2]];
  await tap('#shopBack');
  await tap('#moreSizes');
  assert.deepEqual(await rows(), edited, '返回后保留自选型号和尺码');

  await page.locator('.lineup .model-target').nth(2).tap();
  await tap('#finderRemove');
  await tap('#shopClose');
  assert.match(await share(), /Howler 158.*Mountain Twin 164UW/);
  await tap('#editLineup');
  assert.equal(await page.locator('#lineupSize2').count(), 0);
  await tap('#lineupUp1');
  await tap('#applyLineup');
  await tap('#shareImage');
  await page.waitForFunction(() => !!window.shared);
  assert.match(await page.evaluate(() => window.shared), /Mountain Twin 164UW.*Howler 158/);
  await tap('#closeShare');

  // 海报的排序只用于分享。修改对比表后，同一条结果的旧海报草稿应让位于新选择。
  await tap('#moreChoices');
  await tap('#moreSizes');
  assert.deepEqual(await rows(), edited.slice(0, 2));
  await page.selectOption('#compareSize0', '160W');
  await tap('#shopClose');
  const latest = await share();
  assert.match(latest, /Howler 160W.*Mountain Twin 164UW/);
  assert.doesNotMatch(latest, /Flagship|Howler 158/);
  await tap('#closeShare');

  const personal = [['Men’s Howler', '160W'], ['Men’s Mountain Twin', '164UW']];
  // 慢读缓存时打开型号查找器，返回后要看到保存的板款，不能停在初始推荐上。
  const release = holdRead();
  await page.reload();
  await tap(home);
  await page.locator('.lineup .model-target').nth(1).tap();
  release();
  await page.waitForFunction(() => !document.getElementById('editRider').hidden);
  await tap('#finderClose');
  assert.deepEqual(await rows(), personal);

  // 同样的慢读场景下，实际提交换板只应更新目标列，且不能丢失同型号已存的尺码。
  const finishRead = holdRead();
  await page.reload();
  await tap(home);
  await page.locator('.lineup .model-target').nth(1).tap();
  await page.fill('#finderQuery', 'mt');
  finishRead();
  await page.waitForFunction(() => !document.getElementById('editRider').hidden);
  await tap('.finder-row[data-model="Men’s Mountain Twin"]');
  assert.deepEqual(await rows(), personal);
  await tap('[data-tab=sizes]');
  await pick(page.locator('.dual-model .model-target'), 'Flagship', 'Flagship');
  await page.selectOption('#compareSize0', '151');
  await page.selectOption('#compareSize1', '169W');
  await tap('#shopClose');
  await tap(home);
  assert.deepEqual(await rows(), personal, '同款双码不覆盖型号对比');
  await tap('[data-tab=sizes]');
  assert.equal(await page.inputValue('#compareModel0'), 'Men’s Flagship');
  assert.deepEqual(await page.locator('.pair-picks select').evaluateAll(list => list.map(el => el.value)), ['151', '169W']);
  await tap('#shopClose');

  await switchRider();
  assert.deepEqual(await rows(), original, '新滑手初始使用推荐');
  await page.selectOption('#compareSize0', '152');
  await tap('#shopClose');
  await switchRider();
  assert.deepEqual(await rows(), personal, '切回本人恢复本人的型号与尺码');
  await tap('#shopClose');

  const beforeGuest = writes.length;
  await tap('#switchRider');
  await tap('#guestRoute');
  await pick(page.locator('.guest-start .rroute:nth-child(2)'), 'Howler', 'Howler');
  await page.fill('#weightVal', '78');
  await page.selectOption('#bootSelect', '42.5');
  await tap('#bodyStep [data-step=preferenceStep]');
  await tap('#preferenceStep [data-style=freeride]');
  await tap('#preferenceStep [data-pref=none]');
  await tap('#matchBtn');
  await tap('#moreChoices');
  await tap('#moreSizes');
  assert.notDeepEqual(await rows(), personal);
  await page.selectOption('#compareSize0', '152');
  const guest = await rows();
  await tap('#shopClose');
  await tap('#moreSizes');
  assert.deepEqual(await rows(), guest);
  await tap('#shopClose');
  await tap('#resultMore [aria-label=返回结果]');
  await tap('#leaveGuest');
  await tap(home);
  assert.equal(writes.length, beforeGuest, '访客不写入本机记录');
  assert.deepEqual(await rows(), personal);
  await tap('#resetComparison');
  assert.deepEqual(await rows(), original);
  await page.reload();
  await page.waitForSelector('#editRider');
  await tap(home);
  assert.deepEqual(await rows(), original);
}

async function run() {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge', args: ['--allow-file-access-from-files'] });
  try {
    const page = await browser.newPage({ viewport: { width: 375, height: 760 }, hasTouch: true, isMobile: true, offline: true });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const device = await setup(page);
    await page.goto(pathToFileURL(path.resolve(process.argv[2] || 'minitool/index.html')).href);
    await check(page, device);
    assert.deepEqual(errors, []);
    console.log('PASS · 对比自动保存、返回及重载、双码保留、分享同步与草稿隔离、多滑手及访客隔离和恢复推荐');
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
