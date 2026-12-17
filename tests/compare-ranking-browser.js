/* node tests/compare-ranking-browser.js [解压目录/index.html]
 * 用同一套输入走首页、精确选码、问卷转精确调参，逐列核对实际型号与尺码。
 */
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');
const priorities = require('../data/quiz-priorities.json');
const url = pathToFileURL(path.resolve(process.argv[2] || 'minitool/index.html')).href;
const profiles = { 男款: [177, 78, 42.5], 女款: [163, 55, 38], 儿童: [148, 48, 38] };

function scenarios(skip) {
  return Object.entries(priorities).map(([key, names], index) => {
    const [audience, kind, terrain, level, pref] = key.split('/');
    const [H, W, eu] = profiles[audience];
    const split = kind === 'split';
    const style = split && terrain === 'carve' ? 'steep' : terrain;
    return { key, names, audience, split, terrain, level, pref, style, H, W, EU: skip ? null : eu, index };
  });
}

// 选一款有超出体重范围尺码的板，优先选前三名以外的型号。问卷返回时优先选通用款。
function runGroup(group) {
  const $ = id => document.getElementById(id);
  const tap = selector => document.querySelector(selector).click();
  const enter = (id, value, event) => {
    $(id).value = value;
    $(id).dispatchEvent(new Event(event, { bubbles: true }));
  };
  const read = selector => {
    tap(selector);
    const cards = [...document.querySelectorAll('#shopContent [id^=compareSize]')].map((field, i) => [
      $(`compareModel${i}`).value, field.value
    ]);
    $('shopClose').click();
    return cards;
  };
  const readRanking = (id, prefix) => [...$(id).children].map(card => {
    const name = card.querySelector(`.${prefix}-name`).textContent;
    // 新版使用短名称。同时用人群文字和板图核对同名的男款、女款。
    const images = [...card.querySelectorAll('.duo img')].map(img => img.getAttribute('src'));
    const model = window.JONES_DATA.find(m => window.JonesUI.name(m) === name &&
      card.textContent.includes(m.audience) && images.includes(m.img));
    if (!model) throw new Error(id + ' 卡片内容与板款不一致 ' + card.textContent);
    return [model.name, card.querySelector(`.${prefix}-size`).textContent];
  });
  const selectSource = c => {
    const pool = window.JONES_DATA.filter(m => m.isSplit === c.split &&
      (m.audience === c.audience || (c.audience !== '儿童' && m.audience === '通用')) &&
      m.sizes.some(s => c.W < s.wMin || (!s.wOpen && c.W > s.wMax)));
    const other = pool.find(m => !c.names.includes(m.name)) || pool[0];
    tap(`[data-aud="${c.audience}"]`);
    if (other.audience === '通用') { tap('[data-aud="通用"]'); }
    enter('modelSelect', other.name, 'change');
    return other.name;
  };
  const home = '.shop-nav [data-tool=models]';
  const result = '.result-tools [data-tool=models]';
  const output = [];
  for (const c of group) {
    const source = selectSource(c);
    enter('heightVal', c.H, 'input');
    enter('weightVal', c.W, 'input');
    enter('bootSelect', c.EU || '', 'change');
    tap(`[data-level="${c.level}"]`);
    const style = `[data-style="${c.style}"]`;
    if (!document.querySelector(style).classList.contains('is-on')) { tap(style); }
    tap(`[data-pref="${c.pref}"]`);
    const direct = read(home);
    $('matchBtn').click();
    tap('#rSizePick .fit-reject');
    const alternatives = readRanking('crossList', 'rc-alt');
    const hidden = $('crossModels').hidden;
    const precise = read(result);
    $('backBtn').click();
    $('quizEntry').click();
    const choose = id => tap(`#quizBody [data-opt-id="${id}"]`);
    choose(({ 男款: 'male', 女款: 'female', 儿童: 'kid' })[c.audience]);
    for (const id of ['H', 'W']) {
      $(`quiz${id}`).value = c[id];
      tap('#quizBody .btn-primary');
    }
    if (c.EU) {
      enter('quizEU', c.EU, 'change');
      tap('#quizBody .btn-primary');
    } else { tap('#quizBody .btn-ghost'); }
    choose(c.level);
    choose(c.split ? 'yes' : 'no');
    choose(c.terrain);
    if (c.audience !== '儿童') { choose(c.pref); }
    const refs = readRanking('rqaList', 'rqa');
    const unisex = refs.findIndex(([key]) => window.JONES_DATA.find(m => m.name === key).audience === '通用');
    const selected = unisex >= 0 ? unisex : (c.index % refs.length);
    $('rqaList').children[selected].click();
    const inQuiz = read($('rankCompare').hidden ? result : '#rankCompare');
    $('quizToHome').click();
    const selectedName = $('modelSelect').value;
    // 儿童问卷的末页先进入完整规格，需退出结果再测试首页，避免沿用上一次结果。
    if (c.audience === '儿童') $('backBtn').click();
    else tap('#bodyStep .step-footer [data-step=homeStep]');
    const fromQuiz = read(home);
    output.push({ direct, precise, refs, inQuiz, fromQuiz, selected, selectedName, source, alternatives, hidden });
  }
  return output;
}

async function compareAll(page, skip) {
  const cases = scenarios(skip);
  let slots = 0;
  for (let i = 0; i < cases.length; i += 9) {
    await page.goto(url);
    const batch = cases.slice(i, i + 9);
    const output = await page.evaluate(runGroup, batch);
    for (const [j, r] of output.entries()) {
      const c = batch[j];
      assert.deepEqual(r.refs.map(([name]) => name), c.names, c.key);
      assert.equal(r.selectedName, r.refs[r.selected][0], c.key);
      const expected = r.refs.filter(([name]) => name !== r.source);
      assert.deepEqual(r.alternatives, expected, `其他符合条件的型号 ${c.key} EU=${c.EU}`);
      assert.equal(r.hidden, !expected.length, c.key);
      for (const origin of ['direct', 'precise', 'inQuiz', 'fromQuiz']) {
        assert.deepEqual(r[origin], r.refs, `${origin} ${c.key} EU=${c.EU}`);
      }
      slots += r.refs.length;
    }
  }
  console.log('PASS', skip ? '跳过鞋码' : '填写鞋码', cases.length, '组，核对', slots, '个名次及排除当前款后的其他型号');
}

async function checkTransitions(page) {
  await page.goto(url);
  const home = '.shop-nav [data-tool=models]';
  const result = '.result-tools [data-tool=models]';
  const cards = () => page.locator('#shopContent [id^=compareSize]').evaluateAll(els =>
    els.map((field, i) => [document.getElementById(`compareModel${i}`).value, field.value]));
  await page.tap(home);
  assert.deepEqual(await cards(), [['Men’s Howler', '155'], ['Men’s Aviator 2.0', '154'], ['Men’s Stratos', '156']]);
  await page.tap('#shopClose');
  await page.selectOption('#modelSelect', 'Men’s Mountain Twin');
  await page.tap('#enterFit');
  await page.fill('#heightVal', '177');
  await page.fill('#weightVal', '78');
  await page.selectOption('#bootSelect', '42.5');
  await page.tap('#bodyStep [data-step=preferenceStep]');
  await page.tap('[data-style=freeride]');
  await page.tap('[data-pref=none]');
  await page.tap('#matchBtn');
  await page.tap('#rSizePick [aria-label^="157 "]');
  await page.tap('#moreChoices');
  await page.tap(result);
  assert.deepEqual(await cards(), [['Men’s Howler', '158'], ['Men’s Stratos', '159'], ['Men’s Flagship', '164']]);
  await page.tap('[data-tab=sizes]');
  assert.equal(await page.inputValue('#compareModel0'), 'Men’s Mountain Twin');
  assert.equal(await page.inputValue('#compareSize0'), '157');
  await page.tap('[data-tab=reverse]');
  assert.equal(await page.inputValue('#compareSize0'), '157');
  await page.tap('#shopClose');
  await page.tap('#resultMore [aria-label=返回结果]');
  await page.tap('#resultBack');
  await page.tap('#enterFit');
  await page.fill('#weightVal', '60');
  await page.selectOption('#bootSelect', '41');
  await page.tap('#bodyStep .step-footer [data-step=homeStep]');
  await page.tap(home);
  assert.deepEqual(await cards(), [['Men’s Stratos', '153'], ['Men’s Flagship', '154'], ['Hovercraft 2.0', '152']]);
  await page.tap('#shopClose');
  await page.tap('#enterFit');
  await page.fill('#weightVal', '20');
  await page.selectOption('#bootSelect', '29');
  await page.tap('#bodyStep .step-footer [data-step=homeStep]');
  await page.tap(home);
  assert.deepEqual(await cards(), []);
  assert.match(await page.innerText('#shopContent'), /没有同时符合条件的板款/);
  await page.locator('.compare-empty img').evaluate(img => img.decode());
  await page.tap('.add-board .model-target');
  await page.fill('#finderQuery', 'men howler');
  await page.locator('.finder-row:enabled').first().tap();
  assert.equal((await cards()).length, 1);
  assert.ok(await page.isVisible('.size-pick .mark-reject'));
  await page.tap('#shopClose');
  console.log('PASS 首次打开、手动选码隔离、换参补位、空结果手动添加');
}

async function checkUnisex(page) {
  // 从默认首页直接做女款问卷，再从第三名通用板进入调参，不能退回男款或通用款单独排序。
  await page.goto(url);
  const choose = opt => page.tap(`#quizBody [data-opt-id="${opt}"]`);
  const compare = async () => {
    await page.tap('.shop-nav [data-tool=models]');
    const models = await page.locator('.lineup [id^=compareModel]').evaluateAll(els => els.map(e => e.value));
    await page.tap('#shopClose');
    return models;
  };
  await page.tap('#quizEntry');
  await choose('female');
  for (const [key, value] of [['H', '163'], ['W', '55']]) {
    await page.fill(`#quiz${key}`, value);
    await page.tap('#quizBody .btn-primary');
  }
  await page.selectOption('#quizEU', '38');
  await page.tap('#quizBody .btn-primary');
  for (const choice of ['mid', 'no', 'carve', 'none']) await choose(choice);
  await page.tap('#rqaList button:nth-child(3)');
  await page.tap('#quizToHome');
  assert.equal(await page.inputValue('#modelSelect'), 'Freecarver 6000s');
  await page.tap('#bodyStep .step-footer [data-step=homeStep]');
  const expected = priorities['女款/solid/carve/mid/none'];
  assert.deepEqual(await compare(), expected);
  await page.tap('#switchRider');
  await page.tap('#guestRoute');
  await page.tap('.guest-routes .rroute:last-of-type');
  await page.locator('#finderAudience button').filter({ hasText: '男款' }).tap();
  await page.locator('.finder-row:enabled').first().tap();
  await page.tap('#bodyStep .step-footer [data-step=homeStep]');
  await page.tap('#switchRider');
  assert.deepEqual(await compare(), expected);
  await page.tap('#enterFit');
  await page.tap('#bodyStep [data-step=preferenceStep]');
  await page.tap('[data-pref=long]');
  await page.tap('[data-level=pro]');
  await page.tap('#preferenceStep .step-footer [data-step=bodyStep]');
  await page.tap('#bodyStep .step-footer [data-step=homeStep]');
  assert.deepEqual(await compare(), priorities['女款/solid/carve/pro/long']);
  console.log('PASS 通用板保留问卷人群、访客返回、调参后按新组合重算');
}

(async () => {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    const errors = [];
    page.setDefaultTimeout(5000);
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()); });
    await checkTransitions(page);
    await checkUnisex(page);
    await compareAll(page, false);
    await compareAll(page, true);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
