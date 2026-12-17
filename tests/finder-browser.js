/* 验证四个选板入口共用的型号查找面板，不访问外部服务。 */
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');

const url = pathToFileURL(path.resolve(process.argv[2] || 'minitool/index.html')).href;
const names = page => page.locator('.finder-row').evaluateAll(rows => rows.map(row => row.dataset.model));
const search = (page, value) => page.fill('#finderQuery', value);
const pick = (page, name) => page.tap(`.finder-row[data-model="${name}"]`);

async function home(page) {
  await page.tap('#enterFit');
  await page.fill('#weightVal', '70.5');
  await page.tap('#bodyStep .step-footer [data-step=homeStep]');
  await page.tap('#selectedModel');
  const all = await names(page);
  assert.equal(new Set(all).size, 48);
  assert.deepEqual(all.slice(0, 2), ['Women’s Airheart 2.0', 'Men’s Aviator 2.0']);
  await page.getByRole('button', { name: '跳到 M', exact: true }).tap();
  assert.ok(await page.locator('#finderList').evaluate(list => list.scrollTop > 0));
  await page.tap('#finderClose');
  assert.equal(await page.inputValue('#modelSelect'), 'Men’s Howler');
  await page.tap('.model-search-label');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'finderQuery');
  const lookups = await page.evaluate(() => {
    const field = document.getElementById('finderQuery');
    function results(value) {
      field.value = value;
      field.dispatchEvent(new Event('input'));
      return Array.from(document.querySelectorAll('.finder-row'), row => row.dataset.model);
    }
    const wrong = [];
    const sizes = new Set();
    for (const model of window.JONES_DATA) {
      if (results(model.name)[0] !== model.name || results(model.displayName)[0] !== model.name) wrong.push(model.name);
      for (const s of model.sizes) sizes.add(s.size);
    }
    for (const size of sizes) {
      const found = new Set(results(size));
      for (const model of window.JONES_DATA) {
        const available = model.sizes.some(s => s.size === size || String(s.len) === size);
        if (found.has(model.name) !== available) wrong.push(`${model.name} ${size}`);
      }
    }
    return wrong;
  });
  assert.deepEqual(lookups, []);
  await search(page, '女款 旗舰 143');
  assert.match(await page.innerText('.finder-row'), /新增尺码/);
  await search(page, '女款 旗舰 146');
  assert.doesNotMatch(await page.innerText('.finder-row'), /新增尺码/);
  await search(page, '女款 旗舰 新增尺码 146');
  assert.deepEqual(await names(page), []);
  await search(page, '女款 旗舰 新增尺码 143');
  assert.deepEqual(await names(page), ['Women’s Flagship']);
  await search(page, '9000');
  assert.deepEqual(await names(page), ['Freecarver 9000s']);
  await search(page, 'ＭＴ');
  assert.deepEqual(await names(page), ['Men’s Mountain Twin', 'Mountain Twin Junior', 'Men’s Mountain Twin Pro']);
  await search(page, 'mt pro');
  assert.deepEqual(await names(page), ['Men’s Mountain Twin Pro']);
  await search(page, '女款旗舰');
  assert.deepEqual(await names(page), ['Women’s Flagship']);
  await search(page, "Jones Men's Flagship");
  assert.deepEqual(await names(page), ['Men’s Flagship', 'Men’s Flagship Pro']);
  await search(page, '159 w');
  const available = await page.evaluate(() => window.JONES_DATA.filter(m => m.sizes.some(s => s.size === '159W')).map(m => m.name));
  assert.deepEqual((await names(page)).sort(), available.sort());
  await search(page, 'Howler 170');
  assert.equal(await page.innerText('.finder-empty h3'), 'Howler 没有 170 cm');
  await page.tap('.finder-empty button');
  assert.equal(await page.inputValue('#finderQuery'), 'Howler');
  assert.equal((await names(page)).length, 4);
  await search(page, 'unknown model');
  assert.equal(await page.locator('.finder-row').count(), 0);
  await page.tap('.finder-empty button');
  assert.deepEqual(await names(page), all);
  await page.selectOption('#finderKind', 'split');
  await page.selectOption('#finderCategory', '全山野雪');
  await page.locator('#finderAudience button').getByText('女款', { exact: true }).tap();
  assert.equal((await names(page)).length, 4);
  await search(page, 'mountaintwin');
  await page.tap('.finder-empty button');
  assert.equal(await page.inputValue('#finderQuery'), 'mountaintwin');
  assert.equal((await names(page)).length, 3);
  await page.keyboard.press('Escape');
  assert.equal(await page.inputValue('#modelSelect'), 'Men’s Howler');
  assert.equal(await page.locator('#audienceChips .is-on').innerText(), '全部');
  await page.tap('[data-aud=男款]');
  await page.tap('#modelTrigger');
  assert.equal(await page.locator('#finderAudience [aria-pressed=true]').innerText(), '男款');
  await page.locator('#finderAudience button').getByText('女款', { exact: true }).tap();
  await search(page, 'dream weaver 2.0 split');
  await page.keyboard.press('Enter');
  assert.equal(await page.inputValue('#modelSelect'), 'Women’s Dream Weaver 2.0 Split');
  assert.equal(await page.textContent('#bpName'), 'Dream Weaver 2.0 Split');
  assert.match(await page.getAttribute('#modelTrigger', 'aria-label'), /Dream Weaver 2.0 Split/);
  assert.equal(await page.locator('#audienceChips .is-on').innerText(), '女款');
  assert.equal(await page.inputValue('#weightVal'), '70.5');
}

async function compare(page) {
  await page.tap('[data-aud=全部]');
  await page.tap('.shop-nav [data-tool=models]');
  const model = i => page.locator('.lineup .model-target').nth(i);
  const a = await page.inputValue('#compareModel0');
  await model(1).tap();
  assert.equal(await page.locator('.finder-row:disabled').count(), 2);
  assert.ok(await page.isDisabled(`.finder-row[data-model="${a}"]`));
  await page.keyboard.press('Escape');
  assert.ok(await page.isVisible('#shopView'));
  assert.equal(await page.getAttribute('#shopView', 'aria-hidden'), null);
  await model(1).tap();
  await search(page, 'freecarver 9000');
  await pick(page, 'Freecarver 9000s');
  assert.equal(await page.inputValue('#compareModel1'), 'Freecarver 9000s');
  await model(2).tap();
  await page.tap('#finderRemove');
  assert.equal(await page.locator('.lineup .board-column').count(), 2);
  await page.tap('.add-board .model-target');
  assert.equal(await page.isVisible('#finderRemove'), false);
  await search(page, 'mt');
  await pick(page, 'Men’s Mountain Twin');
  assert.equal(await page.inputValue('#compareModel0'), a);
  assert.equal(await page.inputValue('#compareModel2'), 'Men’s Mountain Twin');
  await page.tap('[data-tab=sizes]');
  assert.ok(await page.isVisible('#compareSize1'));
  await page.tap('.model-target');
  assert.equal(await page.locator('.finder-row:disabled').count(), 0);
  await search(page, '旗舰');
  await pick(page, 'Men’s Flagship');
  assert.notEqual(await page.inputValue('#compareSize0'), await page.inputValue('#compareSize1'));
  await page.tap('[data-tab=reverse]');
  await page.tap('.model-target');
  await search(page, 'airheart');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  assert.equal(await page.inputValue('#compareModel0'), 'Women’s Airheart 2.0');
  assert.ok(await page.isVisible('.reverse-info'));
  await page.tap('#shopClose');
}

async function personal(page) {
  await page.tap('#enterFit');
  await page.tap('#bodyStep [data-step=preferenceStep]');
  await page.tap('#matchBtn');
  await page.tap('#favoriteSize');
  await page.tap('#resultBack');
  await page.tap('#modelTrigger');
  assert.equal(await page.locator('.finder-group').first().innerText(), '最近与收藏');
  assert.equal((await names(page))[0], 'Men’s Howler');
  assert.equal(new Set(await names(page)).size, 48);
  await search(page, 'Howler 170');
  await page.keyboard.press('Enter');
  assert.equal(await page.inputValue('#finderQuery'), 'Howler');
  assert.equal((await names(page)).length, 4);
  await page.tap('#finderClose');
  await page.tap('#switchRider');
  await page.tap('#guestRoute');
  const guest = page.getByRole('button', {name: /按指定型号选码/});
  await guest.tap();
  await pick(page, 'Men’s Howler');
  assert.ok(await page.isVisible('#bodyStep'), '访客再次选择当前型号时进入身体数据页');
  await page.tap('#bodyStep .step-footer [data-step=homeStep]');
  await guest.tap();
  assert.equal(await page.locator('.finder-group').first().innerText(), 'A');
  await page.evaluate(() => {
    document.documentElement.style.setProperty('--host-top', '92px');
    document.documentElement.style.setProperty('--host-bottom', '32px');
  });
  await page.setViewportSize({ width: 320, height: 330 });
  await page.waitForSelector('.finder-compact');
  await search(page, 'howler');
  const first = await page.locator('.finder-row').first().boundingBox();
  assert.ok(first.y >= 92 && first.y + first.height <= 298);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.tap('#finderClear');
  assert.equal((await names(page)).length, 48);
  await page.tap('#finderClose');
}

async function run() {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge', args: ['--allow-file-access-from-files'] });
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 640 }, offline: true, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    page.setDefaultTimeout(4500);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(url);
    for (const test of [home, compare, personal]) {
      await test(page);
      assert.deepEqual(errors, []);
      console.log('PASS finder', test.name);
    }
  } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
