/* 通过内存中的模拟小红书容器，跨页面重载验证 V2.1。 */
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');

async function validateWidths(page) {
  const clipped = await page.evaluate(() => Array.from(document.querySelectorAll(
    '#shopBody, .spec-grid, .spec-grid th, .spec-grid td, .shop-tabs, .record-row, .shop-nav'
  )).filter(el => el.offsetWidth && el.scrollWidth > el.clientWidth + 1).map(el => el.className || el.innerText));
  assert.deepEqual(clipped, []);
}

async function validateReverse(page) {
  const checked = await page.evaluate(() => {
    const input = { H: 175, W: 70.5, EU: 45, level: 'mid', pref: 'none' };
    const mismatch = [];
    let count = 0;
    function choose(id, value) {
      const field = document.getElementById(id);
      field.value = value;
      field.dispatchEvent(new Event('change'));
    }
    for (const model of window.JONES_DATA) {
      choose('compareModel0', model.name);
      for (const s of model.sizes) {
        choose('compareSize0', s.size);
        const expected = window.JonesFit.sizeFor(model, input, s.size).best.fit;
        const card = document.querySelector('.reverse-info');
        const key = `${model.displayName} ${s.size}`;
        if (card.querySelector('h3').textContent !== key || !card.querySelector(`.mark-${expected}`) ||
            document.getElementById('shopBody').scrollWidth > window.innerWidth) mismatch.push(key);
        count++;
      }
    }
    return { count, mismatch };
  });
  assert.deepEqual(checked, { count: 276, mismatch: [] });
}

async function compareDifferences(page) {
  await page.selectOption('#modelSelect', 'Men’s Howler');
  await page.click('.shop-nav [data-tool=models]');
  await page.selectOption('#compareModel1', 'Men’s Mountain Twin');
  await page.selectOption('#compareModel2', 'Men’s Ultralight Project X');
  for (const [index, size] of ['152', '154', '156'].entries()) {
    await page.selectOption(`#compareSize${index}`, size);
  }
  const row = label => page.locator('.spec-section tr').filter({ has: page.locator('th[scope=row]', { hasText: label }) });
  const deltas = label => row(label).locator('.spec-delta').allTextContents();
  assert.deepEqual(await deltas('板腰'), ['基准', '同 A', '宽 3 mm']);
  assert.deepEqual(await page.locator('.board-highlight').allTextContents(), ['自由式领先', '有效边刃最长', '板腰最宽']);
  assert.equal(await row('全山').locator('.is-leading').count(), 2);
  await page.selectOption('#compareBase', '2');
  assert.deepEqual(await deltas('板长'), ['短 4 cm', '短 2 cm', '基准']);
  assert.deepEqual(await deltas('板腰'), ['窄 3 mm', '窄 3 mm', '基准']);
  await page.click('.diff-toggle');
  assert.deepEqual(await row('板腰').locator('.diff-value:visible').allTextContents().then(items => items.slice(0, 2)), ['−3', '−3']);
  assert.equal(await row('板腰').locator('.diff-unit:visible').innerText(), 'mm');
  await page.click('.compare-switch');
  assert.ok(await page.isVisible('.compare-detail-title'));
  assert.equal(await page.inputValue('#compareBase'), '2');
  assert.equal(await page.getAttribute('.diff-toggle', 'aria-pressed'), 'true');
  await validateWidths(page);
  await page.click('.compare-switch');
  assert.ok(await row('板长').isVisible());
  assert.equal(await row('类型').isVisible(), false);
  await page.selectOption('#compareModel1', '');
  assert.equal(await page.inputValue('#compareBase'), '1');
  assert.deepEqual(await deltas('板长'), ['短 4 cm', '基准']);
  assert.equal(await page.getAttribute('.diff-toggle', 'aria-pressed'), 'true');
  await page.selectOption('#compareModel1', '');
  assert.equal(await page.locator('.diff-toggle').count(), 0);
  assert.ok(await row('类型').isVisible());
  await page.selectOption('#compareModel1', 'Mind Expander 2.0');
  await page.selectOption('#compareModel2', 'Kids Happy Mountain Package');
  assert.match(await row('侧切').innerText(), /\//);
  assert.doesNotMatch(await page.innerText('.spec-grid'), /NaN|undefined/);
  assert.equal(await row('全山').locator('td').last().textContent(), '—');
  await validateWidths(page);
  await page.selectOption('#compareModel0', 'Men’s Aviator 2.0');
  await page.selectOption('#compareSize0', '157W');
  await page.selectOption('#compareModel1', 'Men’s Tweaker');
  await page.selectOption('#compareSize1', '157W');
  assert.match(await page.locator('.compare-keys').innerText(), /Tweaker 2\.0/);
  assert.equal((await deltas('侧切'))[1], '大 0.05 m');
  await page.selectOption('#compareBase', '1');
  assert.equal((await deltas('侧切'))[0], '小 0.05 m');
  await validateWidths(page);
  await page.click('[data-tab=reverse]');
  assert.equal(await page.locator('.fit-check .mark-unknown').count(), 2);
  await page.click('[data-tab=sizes]');
  await page.selectOption('#compareModel0', 'Men’s Mountain Twin');
  await page.selectOption('#compareSize0', '158UW');
  const tops = await page.locator('.pair-picks strong').evaluateAll(items => items.map(el => el.getBoundingClientRect().top));
  assert.equal(tops.length, 2);
  assert.ok(Math.abs(tops[0] - tops[1]) <= 1, '超宽板和常规尺码应等高对齐');
  await validateWidths(page);
  await page.click('#resetComparison');
  await page.click('[data-tab=models]');
  assert.equal(await page.inputValue('#compareModel0'), 'Men’s Aviator 2.0');
  await page.click('#resetComparison');
  await page.click('#shopClose');
}

async function compare(page) {
  await page.selectOption('#modelSelect', 'Men’s Flagship');
  await page.click('#enterFit');
  await page.fill('#weightVal', '70.5');
  await page.selectOption('#bootSelect', '45');
  await page.click('#bodyStep .step-footer [data-step=homeStep]');
  await page.click('.shop-nav [data-tool=models]');
  const sizes = page.locator('.spec-grid .size-pick strong');
  assert.equal(await sizes.count(), 3);
  await page.selectOption('#compareModel1', 'Ultralight Hovercraft 2.0 Split');
  await page.selectOption('#compareModel2', 'Kids Happy Mountain Package');
  assert.equal(await page.locator('#compareModel2 option:disabled').count(), 2);
  assert.equal(await page.locator('.spec-grid th:last-child .mark-reject').count(), 1);
  await validateWidths(page);
  const align = await page.evaluate(() => {
    const imgs = Array.from(document.querySelectorAll('.spec-grid thead .tool-board')).map(el => el.getBoundingClientRect().top);
    const sizes = Array.from(document.querySelectorAll('.spec-grid thead .size-pick strong')).map(el => el.getBoundingClientRect().top);
    return {
      imgSpan: Math.max(...imgs) - Math.min(...imgs),
      sizeSpan: Math.max(...sizes) - Math.min(...sizes),
      bodyText: document.getElementById('shopBody').innerText,
      optText: Array.from(document.querySelectorAll('#shopBody option')).map(o => o.textContent).join(' ')
    };
  });
  assert.ok(align.imgSpan <= 1, `boards misaligned by ${align.imgSpan}px`);
  assert.ok(align.sizeSpan <= 1, `sizes misaligned by ${align.sizeSpan}px`);
  assert.doesNotMatch(align.bodyText, /手册页码|★/);
  assert.doesNotMatch(align.optText, /★/);
  await page.selectOption('#compareModel1', '');
  assert.equal(await sizes.count(), 2);
  await page.selectOption('#compareModel2', 'Women’s Flagship');
  assert.equal(await sizes.count(), 3);
  await page.click('[data-tab=sizes]');
  assert.equal(await page.inputValue('#compareModel0'), 'Women’s Flagship');
  await page.selectOption('#compareModel0', 'Men’s Flagship');
  assert.equal(await page.inputValue('#compareSize0'), '159W');
  await page.selectOption('#compareSize1', '158');
  assert.match(await page.innerText('.shop-tip'), /窄 14 mm/);
  assert.equal(await page.locator('.spec-grid .flagged').count(), 2);
  await page.click('.diff-toggle');
  assert.equal(await page.locator('.spec-section .is-equal:visible').count(), 0);
  assert.equal(await page.locator('.spec-grid .flagged:visible').count(), 2);
  await page.click('.diff-toggle');
  assert.equal(await page.locator('#compareSize1 option:disabled').getAttribute('value'), '159W');
  await validateWidths(page);
  await page.selectOption('#compareModel0', 'Kids Happy Mountain');
  assert.match(await page.innerText('.shop-tip'), /只有一个尺码/);
  assert.equal(await sizes.count(), 1);
  await page.click('[data-tab=reverse]');
  assert.equal(await page.inputValue('#compareModel0'), 'Kids Happy Mountain');
  await validateReverse(page);
  await page.selectOption('#compareModel0', 'Men’s Solution');
  await page.selectOption('#compareSize0', '169W');
  assert.match(await page.innerText('.reverse-info'), /77–100\+ kg/);
  await page.selectOption('#compareModel0', 'Men’s Flagship');
  await page.locator('.rev-options button').filter({ hasText: /^158$/ }).click();
  assert.equal(await page.inputValue('#compareSize0'), '158');
  assert.equal(await page.innerText('.rev-options [aria-pressed=true]'), '158');
  await page.click('.rev-check');
  assert.ok(await page.evaluate(() => document.activeElement.classList.contains('rev-verdict')));
  assert.match(await page.innerText('.reverse-info'), /建议窄 14 mm/);
  assert.deepEqual(await page.locator('.fit-check .fit-mark').allTextContents(), ['范围内', '差 3.5 码', '窄 14 mm']);
  await page.click('.rev-switch');
  assert.equal(await page.inputValue('#compareSize0'), '159W');
  assert.equal(await page.locator('.fit-check .mark-match').count(), 3);
  await page.selectOption('#compareSize0', '158');
  await page.click('[data-tab=sizes]');
  assert.equal(await page.inputValue('#compareSize0'), '158');
  assert.equal(await page.inputValue('#compareSize1'), '159W');
  await page.click('[data-tab=reverse]');
  await page.click('.reverse-info .open-detail');
  assert.equal(await page.innerText('#rSizeNum'), '158');
  assert.doesNotMatch(await page.innerText('#rBadges'), /手动|不建议/);
  assert.equal(await page.innerText('#rLabel'), '手动对照');
  assert.equal(await page.getAttribute('#resultView', 'data-status'), 'reject');
  assert.match(await page.innerText('#rEvidence'), /板腰不足.*高于上限 3.5 码.*建议窄 14 mm/s);
  assert.equal(await page.locator('#rEvidence .fit-weight .fit-rail i').count(), 1);
  await page.click('#backBtn');
  await page.click('.shop-nav [data-tool=models]');
  await page.locator('.spec-grid .open-detail').first().click();
  assert.equal(await page.isVisible('#resultReturn'), true);
  assert.match(await page.innerText('#returnShopBtn'), /返回型号对比/);
  await page.click('#returnShopBtn');
  assert.equal(await page.getAttribute('[data-tab=models]', 'aria-pressed'), 'true');
  await page.click('#shopClose');
  assert.equal(await page.isVisible('#shopView'), false);
  assert.equal(await page.isVisible('#enterFit'), true);
  assert.equal(await page.evaluate(() => document.body.classList.contains('in-result')), false);
  await page.selectOption('#modelSelect', 'Men’s Flagship');
  await page.click('#enterFit');
  await page.click('#bodyStep [data-step=preferenceStep]');
  await page.click('#matchBtn');
  assert.equal(await page.innerText('#rSizeNum'), '159W');
  assert.equal(await page.isVisible('#resultReturn'), false);
  await page.click('#moreChoices');
  await page.click('.result-tools [data-tool=models]');
  await page.locator('.spec-grid .open-detail').nth(1).click();
  assert.equal(await page.isVisible('#resultReturn'), true);
  assert.match(await page.innerText('#returnShopBtn'), /返回型号对比/);
  await page.click('#moreChoices');
  await page.click('#moreSizes');
  assert.equal(await page.getAttribute('[data-tab=models]', 'aria-pressed'), 'true');
  await page.click('[data-tab=sizes]');
  assert.equal(await page.getAttribute('[data-tab=sizes]', 'aria-pressed'), 'true');
  await page.click('#shopClose');
  assert.equal(await page.isVisible('#shopView'), false);
  assert.equal(await page.innerText('#rSizeNum'), '159W');
  assert.equal(await page.isVisible('#resultReturn'), false);
  await page.click('#resultMore [aria-label=返回结果]');
  await page.click('#backBtn');
}

async function emptyMaps(page) {
  await page.click('.shop-nav [data-tool=favorites]');
  const map = page.locator('.record-empty .record-map');
  for (const [tab, title] of [['favorites', '还没有收藏'], ['history', '暂无选板记录']]) {
    await page.click(`[data-tab=${tab}]`);
    assert.equal(await page.innerText('.record-empty h3'), title);
    const image = map.locator('img');
    assert.equal(await image.getAttribute('src'), './assets/home/jonestopia-map.webp');
    const dimensions = await image.evaluate(async img => {
      await img.decode();
      return [img.naturalWidth, img.naturalHeight];
    });
    assert.deepEqual(dimensions, [867, 1245]);
    const initial = await map.boundingBox();
    assert.equal(await map.getAttribute('aria-expanded'), 'false');
    await map.click();
    assert.equal(await map.getAttribute('aria-expanded'), 'true');
    assert.ok((await map.boundingBox()).width > initial.width);
    await validateWidths(page);
    if (tab === 'history') await map.press('Escape');
    else await map.click();
    assert.equal(await map.getAttribute('aria-expanded'), 'false');
    assert.ok(await page.isVisible('#shopView'));
  }
  await page.click('#shopClose');
}

async function personal(page, device) {
  await page.selectOption('#modelSelect', 'Men’s Flagship');
  await page.click('#enterFit');
  await page.fill('#weightVal', '70.5');
  await page.selectOption('#bootSelect', '45');
  await page.click('[data-dir=goofy]');
  await page.selectOption('#frontAngle', '0');
  await page.selectOption('#backAngle', '-9');
  await page.click('#advancedSetup');
  await page.fill('#st-length', '315');
  await page.fill('#st-span', '51.5');
  await page.fill('#st-offset', '-5');
  await page.click('#stanceView [data-action=apply]');
  await page.click('#bodyStep .step-footer [data-step=homeStep]');
  await page.click('.shop-nav [data-tool=profile]');
  await page.click('#createProfile');
  await page.click('#saveProfile');
  await page.waitForSelector('#editRider');
  await page.waitForFunction(() => document.querySelector('#toast').textContent.includes('保存到本机'));
  assert.equal(device().profile.setup.fa, 0);
  assert.equal(device().history.length, 0);
  await page.click('#enterFit');
  await page.click('[data-step=preferenceStep]');
  await page.click('#matchBtn');
  await page.click('[aria-label^="159W "]');
  await page.click('#favoriteSize');
  await page.click('[aria-label^="158 "]');
  await page.click('#favoriteSize');
  await page.click('#moreChoices');
  await page.click('#resultMore [data-tool=profile]');
  await page.click('[data-tab=favorites]');
  assert.equal(await page.locator('.record-row').count(), 2);
  assert.equal(await page.locator('.record-map').count(), 0);
  assert.equal(await page.locator('.record-stage img.tool-board').count(), 2);
  assert.equal(device().favorites.length, 2);
  assert.equal(device().history.length, 0);
  await page.locator('.record-actions [aria-pressed]').nth(0).click();
  await page.locator('.record-actions [aria-pressed]').nth(1).click();
  await page.click('#compareChosen');
  assert.equal(await page.getAttribute('[data-tab=sizes]', 'aria-pressed'), 'true');
  assert.deepEqual(await page.locator('.spec-grid .size-pick strong').allTextContents(), ['158', '159W']);
  assert.match(await page.innerText('.spec-grid'), /单侧出界估算/);
  await page.click('#shopClose');
  await page.click('#resultMore [data-tool=profile]');
  await page.click('[data-tab=history]');
  assert.equal(await page.isChecked('#rememberHistory'), false);
  await page.click('#rememberHistory');
  await page.waitForFunction(() => document.querySelector('#storeNotice').textContent.includes('加密'));
  assert.ok(device().history.length >= 2);
  await page.reload();
  await page.waitForSelector('#editRider');
  assert.match(await page.innerText('#riderTitle'), /已应用/);
  for (const [field, value] of [['weightVal', '70.5'], ['bootSelect', '45'], ['frontAngle', '0'], ['backAngle', '-9'],
    ['soleLength', '315'], ['stanceSpan', '51.5'], ['bootOffset', '-5']]) {
    assert.equal(await page.inputValue(`#${field}`), value);
  }
  assert.equal(await page.getAttribute('#stanceDir .is-on', 'data-dir'), 'goofy');
  await page.click('#quizEntry');
  await page.click('[data-opt-id=male]');
  assert.equal(await page.inputValue('#quizH'), '175');
  await page.click('.quiz-number .btn-primary');
  assert.equal(await page.inputValue('#quizW'), '70.5');
  await page.click('.quiz-number .btn-primary');
  assert.equal(await page.inputValue('#quizEU'), '45');
  await page.click('#quizClose');
  await page.click('#enterFit');
  await page.selectOption('#bootSelect', '46');
  await page.click('#bodyStep .step-footer [data-step=homeStep]');
  await page.click('.shop-nav [data-tool=favorites]');
  assert.equal(await page.locator('.record-row .mark-reject').count(), 2);
  await validateWidths(page);
  await page.click('[data-tab=history]');
  assert.equal(await page.isChecked('#rememberHistory'), true);
  await page.locator('.record-replay').first().click();
  assert.match(await page.innerText('.replay-item:first-of-type'), /Flagship[\s\S]*158/);
  await page.click('#shopBack');
  await page.locator('.record-open').first().click();
  assert.equal(await page.isVisible('#resultReturn'), true);
  assert.match(await page.innerText('#returnShopBtn'), /返回历史/);
  assert.equal(await page.innerText('#rSizeNum'), '158');
  assert.equal(await page.inputValue('#bootSelect'), '45');
  await page.click('#openSpecs');
  assert.match(await page.getAttribute('.sboard svg', 'aria-label'), /右脚在前.*51.5/);
  assert.match(await page.innerText('.slegend'), /315 mm/);
  await page.click('.sheader [data-action=back]');
  await page.click('#returnShopBtn');
  assert.equal(await page.getAttribute('[data-tab=history]', 'aria-pressed'), 'true');
  await page.click('[data-tab=favorites]');
  await page.locator('.record-open').first().click();
  assert.equal(await page.isVisible('#resultReturn'), true);
  assert.match(await page.innerText('#returnShopBtn'), /返回收藏/);
  await page.click('#returnShopBtn');
  assert.equal(await page.getAttribute('[data-tab=favorites]', 'aria-pressed'), 'true');
  assert.equal(await page.locator('.record-row').count(), 2);
  await page.click('#shopClose');
  assert.equal(await page.isVisible('#shopView'), false);
  assert.equal(await page.evaluate(() => document.body.classList.contains('in-result')), false);
  assert.equal(await page.inputValue('#bootSelect'), '46');
  await page.click('.shop-nav [data-tool=favorites]');
  await page.click('[data-tab=history]');
  await page.click('#rememberHistory');
  await page.waitForFunction(() => document.querySelector('#storeNotice').textContent.includes('加密'));
  assert.equal(device().history.length, 0);
  assert.ok(await page.locator('.record-row').count());
  await page.click('.library-card .danger');
  await page.click('.confirm-actions .danger');
  assert.equal(await page.locator('.record-row').count(), 0);
  assert.ok(await page.isVisible('.record-empty .record-map'));
  await page.click('[data-tab=profile]');
  await page.click('.profile-footer .danger');
  await page.click('.confirm-actions .danger');
  await page.waitForFunction(() => document.querySelector('#toast').textContent.includes('已删除滑手档案'));
  assert.equal(device().profile, null);
  assert.equal(device().favorites.length, 2);
}

async function run() {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge', args: ['--allow-file-access-from-files'] });
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 690 }, reducedMotion: 'reduce' });
    const errors = [];
    let saved = '';
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(5000);
    await page.exposeFunction('readCache', () => ({ data: saved }));
    await page.exposeFunction('writeCache', input => {
      assert.equal(input.encrypt, true);
      saved = input.data;
      return { errMsg: 'setStorage:ok' };
    });
    await page.addInitScript(() => {
      window.xhs = { miniTool: {
        getLaunchOptions: async () => ({ miniToolEnv: { buildVersion: '9460000' } }),
        getStorage: window.readCache, setStorage: window.writeCache
      } };
    });
    await page.goto(pathToFileURL(path.resolve(process.argv[2] || 'minitool/index.html')).href);
    await emptyMaps(page);
    await compareDifferences(page);
    await compare(page);
    await personal(page, () => JSON.parse(saved));
    await page.reload();
    await page.click('.shop-nav [data-tool=favorites]');
    await page.waitForSelector('.record-row');
    await page.click('[data-tab=history]');
    assert.equal(await page.locator('.record-row').count(), 0);
    assert.equal(await page.isVisible('#editRider'), false);
    assert.deepEqual(errors, []);
    console.log('PASS · 三款对比、双码、反查、加密存档、问卷填入、收藏、历史回放、删除及跨重载验证');
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
