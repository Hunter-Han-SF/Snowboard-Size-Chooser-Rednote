/* 只在本地浏览器检查小工具。通过拦截容器接口验证分享卡，不发送笔记。 */
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');

async function quiz(page, who, height, weight, boot, split, terrain, pref = 'none') {
  const choose = id => page.click(`[data-opt-id="${id}"]`);
  await choose(who);
  for (const [field, value] of [['H', height], ['W', weight]]) {
    await page.fill(`#quiz${field}`, String(value));
    await page.click('.quiz-number button');
  }
  if (boot) {
    await page.selectOption('#quizEU', String(boot));
    await page.click('.quiz-number .btn-primary');
  } else await page.click('.quiz-number .btn-ghost');
  await choose('mid');
  await choose(split ? 'yes' : 'no');
  if (!split && who !== 'kid') {
    const order = ['全山', '道内刻滑', '道外野雪', '粉雪', '公园自由式'];
    const options = page.locator('.quiz-terrain .qopt-label');
    assert.deepEqual(await options.allTextContents(), order);
    assert.deepEqual(await options.evaluateAll(list =>
      list.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map(item => item.textContent)
    ), order, '第七题的屏幕排列与键盘顺序一致');
    assert.ok(await page.locator('#quizBody').evaluate(body => body.scrollHeight <= body.clientHeight + 1),
      '320 px 竖屏应能同时看全五个地形选项');
  }
  await choose(terrain);
  if (who !== 'kid') await choose(pref);
  await page.waitForSelector('#quizResult.is-show');
  assert.equal(await page.locator('#resultBoards img').count() > 0, true);
}

async function body(page) {
  if (await page.isVisible('#enterFit')) await page.click('#enterFit');
  await page.waitForSelector('#bodyStep.is-active');
}
async function prefs(page) {
  if (await page.isVisible('#preferenceStep')) return;
  await body(page);
  await page.click('#bodyStep [data-step=preferenceStep]');
}
async function submit(page) {
  await prefs(page);
  await page.click('#matchBtn');
}
async function home(page) {
  if (await page.isVisible('#resultMore')) await page.click('#resultMore [data-step=resultView]');
  await page.click(await page.isVisible('#backBtn') ? '#backBtn' : '#resultBack');
}
async function preview(page) {
  if (!await page.isVisible('#saveBtn')) await page.click('#moreChoices');
  await page.click('#saveBtn');
  await page.waitForSelector('#shareCanvas canvas');
}
async function checkCard(page, theme, heading) {
  await page.waitForSelector('#shareCanvas canvas');
  const card = await page.locator('#shareCanvas canvas').evaluate(c => ({
    bg: document.querySelector('#shareScenes [aria-pressed=true]').dataset.scene,
    lines: c.lines, width: c.width, height: c.height,
    painted: c.getContext('2d').getImageData(40,40,1,1).data[3]
  }));
  assert.equal(card.bg, theme);
  assert.equal(card.painted,255);
  assert.deepEqual([card.width, card.height], [1080, 1440]);
  assert.ok(card.lines.some(line => line.includes(heading || '规格匹配')), card.lines.join(' '));
}

async function reviewCard(page) {
  await page.click('#quizEntry');
  await quiz(page, 'male', 177, 78, 42.5, false, 'all', 'long');
  assert.match(await page.textContent('#qrEvidence'), /建议复核/);
  await preview(page);
  await checkCard(page, 'stable', '建议复核');
  assert.match(await page.getAttribute('#shareCanvas canvas', 'aria-label'), /Flagship 167.*建议复核/);
  await page.click('#privacyMode');
  await checkCard(page, 'balanced', '建议复核');
  await page.click('#closeShare');
  await page.click('#rqaList button:nth-child(2)');
  await preview(page);
  await checkCard(page, 'stable');
  assert.ok(!await page.locator('#shareCanvas canvas').evaluate(c => c.lines.includes('建议复核')));
  await page.click('#closeShare');
}

async function homeLayout(page) {
  const logo = page.locator('.hero-brand img');
  await logo.evaluate(img => img.decode());
  for (const [width, height] of [[390, 844], [844, 390], [320, 640]]) {
    await page.setViewportSize({ width, height });
    const layout = await page.evaluate(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect();
      const title = box('.hero-title');
      const mark = box('.hero-brand img');
      const firstCard = box('.content .card');
      const overflow = Array.from(document.querySelectorAll('.home-tools, .hero, .bp-summary, .model-meta, .step-head'))
        .filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.className);
      return { overflow, height: box('.hero').height, start: firstCard.top, titleHeight: title.height,
        separate: title.top >= mark.bottom || title.left > mark.right,
        search: box('#modelTrigger').top, badge: box('#xrayOpen').bottom };
    });
    assert.deepEqual(layout.overflow, []);
    assert.ok(layout.separate && layout.titleHeight <= 39, `首页标题在 ${width}px 需保持一行`);
    assert.ok(layout.height <= 60 && layout.start <= 375 && layout.search < 495, `首页首屏过高 ${width}px`);
    if (width === 390) assert.ok(layout.badge <= height, '常规竖屏可直接点按结构透视');
  }
  for (const audience of ['女款', '儿童', '通用', '男款', '全部']) {
    await page.click(`[data-aud="${audience}"]`);
    const count = await page.locator('#modelSelect option').count();
    assert.equal(await page.innerText('#modelCount'), `${count} 款雪板`);
    const sizes = await page.evaluate(() => window.JONES_DATA.find(m => m.name === document.getElementById('modelSelect').value).sizes.map(s => s.size));
    await page.click('#boardDetail');
    assert.deepEqual(await page.locator('#detailSizes button').allTextContents(), sizes);
    await page.click('#detailBack');
  }
}

async function catalogLabels(page) {
  const pick = size => page.click(`#rSizePick [aria-label^="${size} "]`);
  await page.selectOption('#modelSelect', 'Men’s Stratos');
  await body(page);
  await page.fill('#weightVal', '96');
  await page.selectOption('#bootSelect', '45');
  await submit(page);
  assert.equal(await page.textContent('#rSizeNum'), '164W');
  assert.match(await page.textContent('#rMatchRows .check-ok'), /73–95\+ kg符合/);
  assert.equal(await page.locator('#rEvidence .fit-rail i').count(), 2);
  assert.match(await page.getAttribute('#rEvidence .fit-weight', 'aria-label'), /73–95\+ kg.*上限开放/);
  assert.ok(await page.locator('.fit-weight .fit-extension').evaluate(tick =>
    tick.getBoundingClientRect().left < tick.parentElement.querySelector('i').getBoundingClientRect().left + 5.5));
  assert.match(await page.textContent('#rEvidence'), /规格匹配/);
  await home(page);
  await page.selectOption('#modelSelect', 'Men’s Rally Cat');
  await body(page);
  await page.fill('#weightVal', '70');
  await submit(page);
  await pick('155W');
  assert.match(await page.innerText('#rBadges'), /BIG HORN/);
  assert.doesNotMatch(await page.innerText('#rBadges'), /手动|不建议|对照/);
  assert.match(await page.textContent('#rEvidence'), /手动对照.*不建议.*高于上限 0.5 码.*建议窄 5 mm/s);
  assert.equal(await page.locator('#rEvidence .fit-weight .fit-rail i').count(), 1);
  await page.click('#rBadges .horn-badge');
  assert.match(await page.innerText('#rHornInfo'), /25\.8 cm.*EU 42\.5–44\.5/);
  await pick('154');
  assert.equal(await page.isVisible('#rHornInfo'), false);
  assert.doesNotMatch(await page.innerText('#rBadges'), /BIG HORN/);
  await home(page);
  await page.selectOption('#modelSelect', 'Women’s Flagship');
  await page.click('#boardDetail');
  await page.click('#boardMore > summary');
  assert.match(await page.innerText('#bpTags'), /新增 143/);
  await page.click('#detailBack');
  await submit(page);
  await pick('143');
  assert.match(await page.innerText('#rBadges'), /新增尺码/);
  await pick('146');
  assert.doesNotMatch(await page.innerText('#rBadges'), /新增尺码/);
  await home(page);
}

async function heightAndRanges(page) {
  const pick = size => page.click(`#rSizePick [aria-label^="${size} "]`);
  const panel = page.locator('#rEvidence');
  const position = kind => panel.locator(`.fit-${kind} .fit-rail i`).evaluate(dot => {
    const rail = dot.parentElement.getBoundingClientRect(), box = dot.getBoundingClientRect();
    return (box.left + box.width / 2 - rail.left) / rail.width;
  });
  await page.selectOption('#modelSelect', 'Men’s Howler');
  await body(page);
  await page.fill('#heightVal', '177');
  await page.fill('#weightVal', '78');
  await page.selectOption('#bootSelect', '42.5');
  await submit(page);
  assert.equal(await page.innerText('#rSizeNum'), '158');
  assert.match(await panel.textContent(), /规格匹配.*两码接近.*距下限 5 kg.*距下限 1 码/s);
  await page.click('#moreChoices');
  assert.match(await page.innerText('#moreSizes'), /雪板对比/);
  assert.equal(await page.locator('#moreSizes + #sizeGuide').count(), 1);
  await page.click('#openFitDetails');
  assert.equal(await page.isVisible('#fitDetails'), true);
  assert.match(await page.innerText('#fullReason'), /体重和鞋码.*155 比 158 短 3 cm，板腰窄 3 mm.*换刃.*有效刃/);
  assert.match(await page.innerText('#fitWidths'), /板尾宽.*29\.4 cm.*板腰宽.*25\.7 cm.*板头宽.*30\.2 cm/s);
  assert.match(await page.innerText('#fitMetrics'), /122\.5 cm.*8\.4 m.*56 cm/s);
  assert.equal(await page.locator('#rMatchRows .check-ok').count(), 2);
  assert.doesNotMatch(await page.innerText('#fitDetails'), /手册第|取自|P\.\d+|undefined/);
  assert.equal(await page.locator('#fitBoard img').evaluate(async img => {await img.decode(); return img.naturalWidth>0;}),true);
  await page.click('#fitBack');
  assert.equal(await page.isVisible('#resultMore'), true);
  await page.click('#resultMore [data-step=resultView]');
  assert.doesNotMatch(await page.innerText('#resultCard'), /身高|参考值|比参考/);
  assert.ok(Math.abs(await position('boot') - 1 / 3) < 0.01);
  await pick('155');
  assert.ok(Math.abs(await position('weight') - 14 / 22) < 0.01);
  assert.match(await panel.textContent(), /手动对照.*距上限 8 kg/s);
  assert.match(await page.innerText('#rWhy'), /155 比首选 158 短 3 cm，板腰窄 3 mm/);
  assert.doesNotMatch(await page.innerText('#resultCard'), /身高|参考值|比参考/);
  await pick('157W');
  assert.match(await page.innerText('#rWhy'), /157W 比首选 158 短 1 cm，板腰宽 7 mm.*换刃可能更费力/);
  assert.doesNotMatch(await page.innerText('#rWhy'), /更灵活|更容易换刃/);
  assert.match(await page.innerText('#rAlt [data-alt-size="158"]'), /比当前长 1 cm · 板腰窄 7 mm/);
  await page.click(await page.isVisible('#compareSizes') ? '#compareSizes' : '#manualCompare');
  assert.match(await page.innerText('.pair-summary'), /长 1 cm.*窄 7 mm.*157W.*换刃可能更费力/s);
  await page.click('#shopClose');
  await pick('160W');
  await page.click('#moreChoices');
  await page.click('#openFitDetails');
  assert.equal(await page.innerText('#fitSize'), '160W');
  assert.match(await page.innerText('#rMatchRows .check-fail'), /差 2 码/);
  await page.click('#fitDetails [data-step=resultView]');
  assert.match(await panel.textContent(), /手动对照.*不建议.*距下限 5 kg.*低于下限 2 码/s);
  assert.match(await page.innerText('#rBadges'), /BIG HORN/);
  assert.doesNotMatch(await page.innerText('#rBadges'), /手动|不建议/);
  assert.equal(await panel.locator('.fit-weight .fit-rail i').count(), 1);
  assert.equal(await panel.locator('.fit-boot .below > i').count(), 1);
  assert.deepEqual(await page.locator('#crossList .rc-alt-name').allTextContents(), ['Aviator 2.0', 'Stratos']);
  assert.deepEqual(await page.locator('#crossList .rc-alt-size').allTextContents(), ['158', '159']);
  await pick('158');
  assert.equal(await page.isVisible('#crossModels'), false);
  await page.click('#moreChoices');
  assert.equal(await page.isVisible('#crossModels'), true);
  await page.click('#resultMore [data-step=resultView]');
  assert.doesNotMatch(await panel.textContent(), /手动|不建议|外底估算|已填鞋码/);
  await home(page);
  await body(page);
  await page.fill('#weightVal', '70');
  await submit(page);
  await pick('158');
  assert.match(await panel.textContent(), /不建议.*低于下限 3 kg/s);
  assert.ok(Math.abs(await position('boot') - 1 / 3) < 0.01);
  await home(page);
  await page.selectOption('#modelSelect', 'Men’s Mountain Twin');
  await body(page);
  await page.fill('#heightVal', '185');
  await page.fill('#weightVal', '65');
  await page.selectOption('#bootSelect', '42');
  await submit(page);
  assert.equal(await page.innerText('#rSizeNum'), '157');
  assert.match(await page.innerText('#rWhy'), /160.*67 kg.*轻 2 kg/);
  await home(page);
  await page.selectOption('#modelSelect', 'Hovercraft 2.0');
  await body(page);
  await page.fill('#weightVal', '52');
  await page.selectOption('#bootSelect', '39.5');
  await submit(page);
  assert.match(await page.innerText('#rWhy'), /短宽设计/);
  assert.doesNotMatch(await page.innerText('#resultCard'), /身高|参考值|比参考/);
  await pick('144');
  assert.equal(await panel.locator('.fit-boot .open-left').count(), 1);
  assert.match(await panel.textContent(), /区间正中.*正好在上限/s);
  assert.match(await page.innerText('#rWhy'), /144 比首选 148 短 4 cm/);
  assert.doesNotMatch(await page.innerText('#resultCard'), /身高|参考值|比参考/);
}

async function sizing(page) {
  const choose = value => page.selectOption('#bootSelect', value);
  await page.selectOption('#modelSelect', 'Men’s Frontier 2.0');
  await body(page);
  await page.fill('#weightVal', '76');
  await choose('44');
  await submit(page);
  assert.equal(await page.textContent('#rSizeNum'), '158W');
  assert.match(await page.innerText('#rWhy'), /155W.*上限 1 kg/);
  assert.match(await page.textContent('#rEvidence'), /首选明确/);
  assert.equal(await page.locator('#rEvidence .fit-rail').count(), 2);
  await home(page);
  await prefs(page);
  await page.click('[data-pref=short]');
  await submit(page);
  assert.equal(await page.textContent('#rSizeNum'), '155W');
  assert.match(await page.innerText('#rWhy'), /158W 短 3 cm/);
  assert.match(await page.textContent('#rEvidence'), /建议复核/);
  await preview(page);
  await checkCard(page, 'flexible', '建议复核');
  await page.click('#privacyMode');
  await page.waitForFunction(() => !document.getElementById('closeShare').disabled);
  const description = await page.getAttribute('#shareCanvas canvas', 'aria-label');
  assert.match(description, /155W.*建议复核/);
  assert.doesNotMatch(description, /76 kg|175 cm|EU 44|外底/);
  await page.click('#closeShare');
  await home(page);
  await body(page);
  await choose('43.5');
  await page.fill('#weightVal', '75');
  await prefs(page);
  await page.click('[data-pref=none]');
  await submit(page);
  assert.equal(await page.textContent('#rSizeNum'), '159');
  await page.click('#rSizePick [aria-label^="156 "]');
  await home(page);
  await body(page);
  await page.selectOption('#frontAngle', '15');
  await page.selectOption('#backAngle', '-9');
  await page.click('.setup-extra summary');
  await page.fill('#soleLength', '311');
  await page.fill('#stanceSpan', '54');
  await submit(page);
  assert.equal(await page.textContent('#rSizeNum'), '158W');
  assert.doesNotMatch(await page.textContent('#rEvidence'), /已填鞋码|外底估算|实测外底/);
  assert.match(await page.innerText('#rWhy'), /实测外底.*1\.8 cm/);
  await page.click('#moreChoices');
  await page.click('#moreSizes');
  assert.equal(await page.getAttribute('[data-tab=models]', 'aria-pressed'), 'true');
  await page.click('[data-tab=sizes]');
  assert.equal(await page.inputValue('#compareSize0'), '158W');
  assert.equal(await page.inputValue('#compareSize1'), '159');
  await page.click('#shopClose');
  await home(page);
  await body(page);
  await choose('');
  await submit(page);
  assert.match(await page.textContent('#rEvidence'), /待补鞋码/);
  assert.equal(await page.locator('#rEvidence .fit-boot i').count(), 0);
  assert.equal(await page.locator('#rEvidence .fit-weight i').count(), 1);
  assert.doesNotMatch(await page.innerText('#rBadges'), /鞋码/);
}

async function exercise(page) {
  assert.equal(await page.locator('#modelSelect option').count(), 48);
  const missing = await page.evaluate(async () => {
    const failures = [];
    for (const m of window.JONES_DATA) for (const face of window.JonesUI.faces(m)) {
      const img = new Image();
      img.src = face;
      try { await img.decode(); } catch { failures.push(m.name); }
    }
    return failures;
  });
  assert.deepEqual(missing, []);
  await page.click('#quizEntry');
  assert.equal(await page.locator('.qopt .qopt-icon svg').count(), 3);
  await page.click('[data-opt-id="female"]');
  await page.click('#quizPrev');
  assert.deepEqual(await page.locator('.qopt.is-on[aria-pressed="true"]').evaluateAll(items =>
    items.map(item => item.dataset.optId)), ['female']);
  await quiz(page, 'male', 175, 75.5, 44.5, false, 'all');
  await page.click('#qrAdditional summary');
  assert.match(await page.innerText('#qrMatchRows'), /75\.5 kg/);
  assert.equal(await page.locator('#qrEvidence .fit-track i').count(), 2);
  assert.doesNotMatch(await page.textContent('#rqwText'), /已填鞋码|外底估算|身高|参考值|比参考/);
  const ranked = await page.locator('#rqaList .rqa-name').allTextContents();
  assert.equal(new Set(ranked).size, 3);
  await page.click('#rqaList button:nth-child(2)');
  await page.waitForSelector('#quizResult.is-show');
  assert.equal(await page.locator('#resultBoards img').count() > 0, true);
  const alt = await page.textContent('#rqwText');
  assert.ok(alt.includes(ranked[1]));
  await preview(page);
  assert.ok((await page.getAttribute('#shareCanvas canvas', 'aria-label')).includes(ranked[1]));
  assert.equal(await page.isVisible('#resultBoards'), false);
  await page.click('#closeShare');
  assert.deepEqual(await page.locator('#rqaList .rqa-name').allTextContents(), ranked);
  await page.click('#rankCompare');
  assert.deepEqual(await page.locator('[id^=compareModel]').evaluateAll(fields => fields.map(el =>
    window.JonesUI.name(window.JONES_DATA.find(m => m.name === el.value)))), ranked);
  assert.equal(await page.locator('.spec-grid .mark-match').count(), 3);
  await page.click('#shopClose');
  await page.click('#quizToHome');
  assert.equal(await page.inputValue('#weightVal'), '75.5');
  assert.equal(await page.inputValue('#bootSelect'), '44.5');
  assert.ok(alt.includes(await page.inputValue('#modelSelect')));
  await page.click('#bodyStep [data-step=homeStep]');
  await page.click('#quizEntry');
  await quiz(page, 'kid', 96, 15, 24.5, false, 'piste');
  await page.click('#qrAdditional summary');
  assert.doesNotMatch(await page.innerText('#qrAdditional'), /手册第|取自|P\.\d+/);
  assert.match(await page.innerText('#qrMatchRows'), /15 kg/);
  assert.match(await page.innerText('#qrStatus'), /规格匹配/);
  await page.click('#quizRetest');
  await quiz(page, 'kid', 148, 48, 38, true, 'all');
  assert.match(await page.textContent('#rqwText'), /Solution Junior/);
  assert.equal(await page.locator('.ranked').count(), 1);
  assert.equal(await page.isVisible('#rankCompare'), false);
  await page.click('#quizRetest');
  await quiz(page, 'female', 165, 50, null, false, 'park');
  assert.match(await page.innerText('#qrStatus'), /待确认鞋码/);
  await preview(page);
  await checkCard(page, 'balanced', '待确认鞋码');
  await page.click('#closeShare');
  assert.match(await page.textContent('#qrEvidence'), /待补鞋码/);
  await page.click('#quizRetest');
  await quiz(page, 'kid', 105, 15, 25, true, 'all');
  assert.match(await page.innerText('#qrRider'), /没有合适尺码/);
  await preview(page);
  await checkCard(page, 'balanced', '不建议 · 仅供对照');
  await page.click('#closeShare');
  assert.equal(await page.isVisible('#rQuizAlts'), false);
  await page.click('#quizToHome');
  assert.equal(await page.isVisible('#guestResult'),true);
  await page.click('#leaveGuest');
  await page.selectOption('#modelSelect', 'Men’s Solution');
  await body(page);
  await page.fill('#weightVal', '105');
  await page.selectOption('#bootSelect', '46');
  await submit(page);
  assert.match(await page.textContent('#rMatchRows .check-ok'), /77–100\+ kg符合/);
  await preview(page);
  assert.equal(await page.getAttribute('#privacyMode', 'aria-checked'), 'false');
  await page.click('#albumAction');
  assert.equal(await page.evaluate(() => window.draft), undefined);
  await page.click('#noteAction');
  await page.waitForFunction(() => window.draft);
  assert.ok(await page.locator('#shareCanvas canvas').evaluate(c => c.lines.some(t => t.includes('77–100+ kg ✓'))));
  assert.ok(await page.evaluate(() => window.savedPath.startsWith('data:image/jpeg;base64,') &&
    window.savedPath.length < 1024 * 1024));
  assert.equal(await page.evaluate(() => window.draft.mediaInfo.image_resources[0].url), 'mock-card.jpg');
  assert.ok(await page.evaluate(() => window.validImage));
  await page.click('#closeShare');
  await home(page);
  await page.selectOption('#modelSelect', 'Men’s Flagship');
  await body(page);
  await page.fill('#heightVal', '50');
  await page.click('#bodyStep [data-step=preferenceStep]');
  assert.match(await page.innerText('#formError'), /75–205 cm/);
  await body(page);
  await page.fill('#heightVal', '182');
  assert.equal(await page.inputValue('#heightInput'), '182');
  await page.locator('#heightInput').evaluate(el => {
    el.value = '180';
    el.dispatchEvent(new Event('input'));
  });
  assert.equal(await page.inputValue('#heightVal'), '180');
  await body(page);
  await page.fill('#weightVal', '72');
  await page.selectOption('#bootSelect', '44');
  await submit(page);
  assert.equal(await page.innerText('#rSizeNum'), '159W');
  assert.match(await page.textContent('#rEvidence'), /临界.*低于下限 0.5 码/s);
  await preview(page);
  await checkCard(page, 'balanced', '临界尺码 · 需试装');
  await page.click('#closeShare');
  await home(page);
  await body(page);
  await page.fill('#weightVal', '73');
  await submit(page);
  assert.equal(await page.innerText('#rSizeNum'), '167');
  assert.match(await page.innerText('#rWhy'), /159W.*半码/);
  const alternative = page.locator('#rAlt .rc-alt-item[data-alt-size="159W"]');
  await page.click('#moreChoices');
  const artwork = alternative.locator('.duo img');
  assert.equal(await artwork.count(),2);
  assert.ok((await artwork.evaluateAll(list => list.map(el=>el.getAttribute('src')))).includes(await page.getAttribute('#bpImg','src')));
  assert.equal(await alternative.locator('.duo').getAttribute('aria-hidden'),'true');
  await alternative.click();
  assert.equal(await page.innerText('#rSizeNum'), '159W');
  await page.click('#moreChoices');
  await page.click('#rAlt .rc-alt-item[data-alt-size="167"]');
  assert.equal(await page.innerText('#rSizeNum'), '167');
  await home(page);
  await body(page);
  await page.fill('#weightVal', '70');
  await page.selectOption('#bootSelect', '45');
  await page.click('.setup-extra summary');
  await page.click('[data-f="15"]');
  await page.fill('#soleLength', '315');
  await page.fill('#stanceSpan', '52');
  await page.fill('#bootOffset', '5');
  await submit(page);
  assert.equal(await page.innerText('#rSizeNum'), '159W');
  await page.click('#openSpecs');
  assert.match(await page.innerText('.slegend'), /外底 315 mm/);
  assert.ok((await page.innerText('.shint')).trim().length > 0);
  assert.equal(await page.locator('.sfeet .sdetail').count(), 2);
  assert.match(await page.textContent('.sfeet'), /鞋尖[\s\S]*鞋跟/);
  assert.ok(await page.locator('.sboard svg').evaluate(c => c.clientWidth > 0 && c.clientHeight > 0));
  await page.click('#stanceView [data-action=sole]');
  assert.equal(await page.locator('.sfeet .sdetail svg').count(), 2);
  await page.click('#stanceView [data-action=more]');
  assert.equal(await page.isVisible('#resultMore'), true);
  assert.equal(await page.isVisible('#rAlt'), false);
  await page.click('#sizeGuide');
  assert.equal(await page.isVisible('.q-guide-text'), true);
  await page.keyboard.press('Escape');
  await page.click('#resultMore [data-step=resultView]');
  await page.click('[aria-label^="158 "]');
  assert.match(await page.textContent('#rEvidence'), /建议窄 14 mm/);
  assert.match(await page.innerText('#rWhy'), /同款 159W/);
  await page.evaluate(() => {
    window.draft = null;
    window.xhs.miniTool.writeTempFile = async () => { throw new Error('unavailable'); };
  });
  await preview(page);
  assert.equal(await page.getAttribute('#privacyMode', 'aria-checked'), 'false');
  await page.click('#privacyMode');
  await page.waitForFunction(() => !document.getElementById('albumAction').disabled);
  assert.equal(await page.getAttribute('#privacyMode', 'aria-checked'), 'true');
  await checkCard(page, 'balanced', '手动对照');
  await page.click('#albumAction');
  await page.click('#noteAction');
  await page.waitForFunction(() => window.draft);
  assert.match(await page.evaluate(() => window.draft.content), /不建议/);
  assert.ok(await page.evaluate(() => window.savedPath.startsWith('data:image/jpeg;base64,') &&
    window.savedPath === window.draft.mediaInfo.image_resources[0].url && window.savedPath.length < 1024 * 1024));
  assert.ok(await page.locator('#shareCanvas canvas').evaluate(c => c.lines.some(t => t.includes('板腰低于建议'))));
  await page.click('#closeShare');
  await home(page);
  await body(page);
  await page.selectOption('#bootSelect', '46');
  await submit(page);
  assert.match(await page.textContent('#rEvidence'), /不建议/);
  assert.equal(await page.locator('#rSizePick .is-rec').count(), 0);
  const alternatives = await page.locator('#crossList button').evaluateAll(cards => cards.map(card => {
    const art = card.querySelector('.duo');
    const model = window.JONES_DATA.find(m => m.name === card.dataset.alternative);
    return { name: model.name, size: card.querySelector('.rc-alt-size').textContent,
      correctArt: Array.from(art.children).some(img => img.getAttribute('src') === model.img) && art.getAttribute('aria-hidden') === 'true' };
  }));
  assert.deepEqual(alternatives.map(entry => [entry.name, entry.size]), [
    ['Men’s Mountain Twin', '158UW'], ['Freecarver 9000s', '156'], ['Storm Chaser', '152']
  ]);
  assert.ok(alternatives.every(entry => entry.correctArt));
  await page.click('#moreChoices');
  await page.click('#crossList button:first-child');
  assert.equal(await page.inputValue('#modelSelect'), alternatives[0].name);
  assert.equal(await page.innerText('#rSizeNum'), alternatives[0].size);
  assert.match(await page.textContent('#rEvidence'), /规格匹配/);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
}

async function main() {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge', args: ['--allow-file-access-from-files'] });
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 640 }, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(5000);
    await page.addInitScript(() => {
      const original = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (...args) {
        if (!this.canvas.lines) this.canvas.lines = [];
        this.canvas.lines.push(String(args[0]));
        return original.apply(this, args);
      };
      window.xhs = { launchOptions: { miniToolEnv: { buildVersion: '9420000' } }, miniTool: {
        saveImageToPhotosAlbum: async ({ filePath }) => { window.savedPath = filePath; },
        writeTempFile: async ({ data }) => {
          window.validImage = data.startsWith('data:image/jpeg;base64,') && data.length < 1024 * 1024;
          return { filePath: 'mock-card.jpg' };
        },
        postNote: async draft => { window.draft = draft; }
      } };
    });
    await page.goto(pathToFileURL(path.resolve(process.argv[2] || 'minitool/index.html')).href);
    await reviewCard(page);
    await page.reload();
    await homeLayout(page);
    await catalogLabels(page);
    await page.reload();
    await heightAndRanges(page);
    await page.reload();
    await sizing(page);
    await page.reload();
    await exercise(page);
    assert.deepEqual(errors, []);
    console.log('PASS · 首页布局与筛选计数、48 款双面图与套装、成人与儿童问卷、分离板、缺省鞋码、临界与无解、手动改码、跨型号切换、三种偏好与海报状态标题、模拟分享');
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
