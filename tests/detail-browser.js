/* 详情独立展开，不影响首页或后续选码。用同一入口检查源码与解压包。 */
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');

function catalog() {
  const $ = s => document.querySelector(s);
  const all = s => Array.from(document.querySelectorAll(s));
  let sizes = 0;
  for (const model of window.JONES_DATA) {
    const check = (ok, reason) => { if (!ok) throw Error(innerWidth + 'px ' + model.name + ' ' + reason); };
    $('#modelSelect').value = model.name;
    $('#modelSelect').dispatchEvent(new Event('change', { bubbles: true }));
    $('#boardDetail').click();
    check(!$('#boardMore').open && !$('#designStory').open, '切换板款须重置展开状态');
    $('#boardMore > summary').click();
    check($('#boardMore').open && !$('#boardMore').innerText.includes('可选尺码'), '展开区不重复尺码表');
    for (const id of ['#bpTagline', '#bpPitch']) check($(id).innerText.trim(), id + ' 为空');
    for (const size of model.newSizes || []) check($('#bpTags').innerText.includes(size), '遗漏新增尺码 ' + size);
    const buttons = all('#detailSizes button');
    check(buttons.length === model.sizes.length, '尺码数量');
    buttons.forEach((button, i) => {
      check(button.textContent === model.sizes[i].size, '尺码与后缀');
      button.click();
      check($('#detailSizes button[aria-pressed=true]') === button, '尺码选择');
      sizes++;
    });
    const scores = model.scores || [];
    const rows = all('#detailScores .bp-score');
    check(!!$('#detailTerrain').offsetHeight === !!scores.length, '无评分时隐藏地形栏');
    check(rows.length === scores.length, '地形评分数量');
    const best = Math.max(...scores.map(s => s.v));
    rows.forEach((row, i) => {
      check(row.classList.contains('is-best') === (scores[i].v === best), '最高分与并列高亮');
      check(row.querySelector('.bs-val').textContent === scores[i].v + '/10', '地形分值');
      check(row.querySelector('.bs-fill').style.width === scores[i].v * 10 + '%', '评分条比例');
    });
    check(!$('#bpScores .is-best'), '首页不应出现详情高亮');
    const features = all('#bpBullets .bp-bullet');
    check(features.length === (model.bullets || []).length, '滑行特点数量');
    check(!!$('#bpHighlights').offsetHeight === !!features.length, '无亮点时隐藏整组');
    features.forEach((row, i) => {
      check(row.querySelector('.bp-number').textContent === '0' + (i + 1), '特点编号');
      check(row.querySelector('h4').innerText.trim() && row.querySelector('p').innerText.trim(), '特点标题与说明');
    });
    const specs = all('#bpSpecs .bp-spec dd').map(el => el.textContent);
    check(specs.join('|') === [model.shape, model.profile].filter(Boolean).join('|'), '板型与轮廓');
    check(!!$('#bpSpecs').offsetHeight === !!specs.length, '无规格时隐藏参数条');
    if (model.intro) {
      $('#designStory > summary').click();
      check($('#designStory').open && $('#bpDesc').innerText.trim(), '设计故事');
    } else check(!$('#designStory').offsetHeight, '缺少介绍时隐藏故事');
    check(!/undefined|null|NaN/.test($('#boardSheet').innerText), '存在缺失字段');
    for (const el of all('#boardSheet, #boardMore, #boardMore *, #detailScores, #detailSizes')) {
      if (el.clientWidth) check(el.scrollWidth <= el.clientWidth + 1, '横向溢出 ' + (el.id || el.className));
    }
    $('#detailBack').click();
  }
  return [window.JONES_DATA.length, sizes];
}

async function run() {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
  try {
    const page = await browser.newPage({ hasTouch: true, isMobile: true, offline: true, reducedMotion: 'reduce' });
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.resolve(process.argv[2] || 'minitool/index.html')).href);
    await page.evaluate(() => document.fonts.ready);
    for (const [width, height] of [[320, 568], [390, 844]]) {
      await page.setViewportSize({ width, height });
      assert.deepEqual(await page.evaluate(catalog), [48, 276]);
    }
    await page.selectOption('#modelSelect', 'Men’s Howler');
    await page.tap('#boardDetail');
    await page.tap('#detailSizes button:has-text("158")');
    assert.match(await page.innerText('#detailSpecs'), /25\.7.*122\.5.*8\.4/s);
    await page.tap('#boardMore > summary');
    assert.equal(await page.innerText('#bpTagline'), '野雪里的自由式');
    assert.match(await page.innerText('#bpTags'), /新增 164 cm/);
    assert.deepEqual(await page.locator('#bpBullets h4').allTextContents(), ['力量与控制', '粉雪浮力', '抓刃与落地']);
    const colors = await page.locator('#detailScores .bs-fill').evaluateAll(bars => bars.map(bar => getComputedStyle(bar).backgroundColor));
    assert.notEqual(colors[0], colors[1]);
    assert.equal(colors[1], colors[2]);
    await page.tap('#designStory > summary');
    assert.match(await page.innerText('#bpDesc'), /Victor De Le Rue.*Elena Hight/s);
    await page.tap('#designStory > summary');
    assert.ok(await page.isHidden('#bpDesc'));
    await page.tap('#boardMore > summary');
    assert.ok(await page.isHidden('#bpPitch'));
    await page.tap('#sizeBoard');
    assert.ok(await page.isVisible('#bodyStep'));
    assert.equal(await page.inputValue('#modelSelect'), 'Men’s Howler');
    assert.deepEqual(errors, []);
    console.log('PASS · 320/390 px 详情、48 款 276 码、并列高亮、套装缺项、设计故事与选码入口');
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
