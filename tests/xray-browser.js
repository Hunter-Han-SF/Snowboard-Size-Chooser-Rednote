/* 离线验收透视的全部单板、套装、真实触摸拖动、键盘和对比状态。 */
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright-core');

const url = pathToFileURL(path.resolve(process.argv[2] || 'minitool/index.html')).href;
const value = (page, selector) => page.getAttribute(`${selector} .xr-slider`, 'aria-valuenow');
const switchTo = (page, name) => page.selectOption('#modelSelect', name);

async function slide(page, selector, percent) {
  const stage = await page.locator(selector).boundingBox();
  const grip = await page.locator(`${selector} .xr-grip`).boundingBox();
  const client = await page.context().newCDPSession(page);
  const touch = (type, y) => client.send('Input.dispatchTouchEvent', {
    type, touchPoints: type === 'touchEnd' ? [] : [{ x: grip.x + grip.width / 2, y }]
  });
  const start = grip.y + grip.height / 2;
  await touch('touchStart', start);
  for (let i = 1; i <= 6; i++) await touch('touchMove', start + (stage.y + stage.height * percent / 100 - start) * i / 6);
  // 手指在终点停稳再松开，避免 Chromium 把紧随其后的点按识别为制动手势。
  await page.waitForTimeout(100);
  await touch('touchEnd');
  await client.detach();
  assert.ok(Math.abs(Number(await value(page, selector)) - percent) <= 1, `drag to ${percent}%`);
}

async function single(page) {
  await page.tap('#enterFit');
  await page.fill('#weightVal', '72.5');
  await page.tap('#bodyStep .step-footer [data-step=homeStep]');
  await switchTo(page, 'Men’s Stratos');
  assert.equal(await page.textContent('.xr-badge'), '结构透视');
  assert.equal(await page.getAttribute('#xrayOpen', 'aria-label'), 'Men’s Stratos，查看结构透视');
  await page.tap('#bpImg');
  assert.match(await page.innerText('#xrayView .shop-header small'), /结构透视/);
  assert.equal(await page.getAttribute('#xrClose', 'aria-label'), '关闭结构透视');
  const scroll = await page.evaluate(() => window.scrollY);
  assert.equal(await page.textContent('#xrName'), 'Men’s Stratos');
  assert.doesNotMatch(await page.innerText('#xrayView'), /手册\s*P\.?\d+/);
  assert.equal(await page.locator('#xrStage .lit').count(), 4);
  assert.equal(await value(page, '#xrStage'), '59');
  await slide(page, '#xrStage', 94);
  assert.equal(await page.locator('#xrStage .lit').count(), 6);
  assert.match(await page.textContent('#xrPart'), /锥度/);
  assert.ok(Number(await page.getAttribute('#xrSpot', 'cx')) > 330);
  await slide(page, '#xrStage', 14);
  assert.match(await page.textContent('#xrExplain'), /7 mm/);
  assert.equal(await page.evaluate(() => window.scrollY), scroll);
  await page.getByText('Float 孔位', { exact: true }).tap();
  assert.match(await page.textContent('#xrExplain'), /粉雪/);
  const last = await value(page, '#xrStage');
  await page.tap('[data-mode=half]');
  assert.equal(await page.locator('#xrStage .xr-slider').isVisible(), false);
  assert.match(await page.locator('.xr-blue').evaluate(el => getComputedStyle(el).clipPath), /75%/);
  await page.tap('[data-mode=full]');
  assert.equal(await page.locator('#xrStage .xr-surface').isVisible(), false);
  await page.locator('.xr-label').nth(1).tap();
  assert.match(await page.textContent('#xrPart'), /碳纤/);
  await page.tap('[data-mode=scan]');
  assert.equal(await value(page, '#xrStage'), last);
  const slider = page.locator('.xr-slider');
  await slider.press('Home');
  assert.equal(await value(page, '#xrStage'), '0');
  await slider.press('End');
  assert.equal(await value(page, '#xrStage'), '100');
  await slider.press('ArrowUp');
  assert.equal(await value(page, '#xrStage'), '98');
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'xrayOpen');
  assert.equal(await page.inputValue('#weightVal'), '72.5');
  assert.equal(await page.locator('.xr-deck').count(), 0);
}

async function catalog(page) {
  const seen = await page.evaluate(async () => {
    const images = new Set();
    const field = document.getElementById('modelSelect');
    const select = id => document.getElementById(id);
    for (const m of window.JONES_DATA) {
      field.value = m.name;
      field.dispatchEvent(new Event('change'));
      select('xrayOpen').click();
      const spec = window.JonesXray.spec(m);
      const sheet = document.querySelector('.xr-surface');
      await sheet.decode();
      if (sheet.naturalWidth !== 2 * spec.width || sheet.naturalHeight !== 1200 ||
          spec.profile.length !== 49 || !spec.profile.every(Number.isFinite)) throw new Error(m.name);
      const child = { 'Kids Prodigy Package': 'Youth Prodigy', 'Kids Happy Mountain Package': 'Kids Happy Mountain' };
      if (select('xrName').textContent !== (child[m.name] || m.displayName)) throw new Error(m.name);
      if (!!child[m.name] !== !select('xrPackage').hidden) throw new Error(m.name);
      if (/手册\s*P\.?\d+/.test(select('xrayView').innerText)) throw new Error(m.name);
      if (document.querySelectorAll('.xr-label').length !== 6 || select('xrayView').innerText.includes('undefined')) throw new Error(m.name);
      images.add(sheet.src);
      select('xrClose').click();
    }
    return images.size;
  });
  assert.equal(seen, 46);
}

async function compare(page) {
  await switchTo(page, 'Men’s Stratos');
  await page.tap('.shop-nav [data-tool=models]');
  const choose = (i, name) => page.selectOption(`#compareModel${i}`, name);
  // 首页选中 Stratos 也仍按全山进阶均衡生成前三。随后手动设定透视测试阵容。
  assert.deepEqual(await page.locator('.lineup select[id^=compareModel]').evaluateAll(els => els.map(el => el.value)),
    ['Men’s Howler', 'Men’s Aviator 2.0', 'Men’s Stratos']);
  await choose(2, 'Hovercraft 2.0');
  await choose(1, 'Men’s Flagship');
  await choose(0, 'Men’s Stratos');
  assert.equal(await page.locator('.xr-track').count(), 0);
  assert.equal(await page.getAttribute('.xr-toggle', 'aria-checked'), 'false');
  assert.match(await page.innerText('.xr-toggle'), /结构透视对比.*3 款同步扫描.*开启/s);
  const sources = await page.locator('.xr-sample-core img').evaluateAll(async images => {
    await Promise.all(images.map(img => img.decode()));
    return images.map(img => img.src.split('/').pop());
  });
  assert.deepEqual(sources, ['mens-stratos.webp', 'mens-flagship.webp', 'hovercraft-2-0.webp']);
  await page.tap('.xr-toggle');
  assert.equal(await page.getAttribute('.xr-toggle', 'aria-checked'), 'true');
  const shareColors = await page.locator('#shareLineup').evaluate(el => {
    const style = getComputedStyle(el);
    return [style.color, style.backgroundColor];
  });
  assert.deepEqual(shareColors, ['rgb(255, 255, 255)', 'rgb(35, 39, 39)']);
  assert.equal(await page.innerText('.xr-action'), '收起');
  const stage = '.xr-comparison .xr-stage';
  assert.equal(await page.locator('.xr-deck').count(), 3);
  assert.match(await page.textContent('.xr-section'), /动力板芯.*控制型板芯.*Speed Hull/);
  await slide(page, stage, 31);
  const cuts = await page.locator('.xr-blue').evaluateAll(els => els.map(el => getComputedStyle(el).clipPath));
  assert.equal(new Set(cuts).size, 1);
  assert.notEqual(cuts[0], 'none');
  const before = await value(page, stage);
  assert.equal(await page.locator('.xr-sample').evaluate(el => Math.round(parseFloat(el.style.getPropertyValue('--cut')))), Number(before));
  // 对比工具也支持半剖和全板模式，往返切换不能改变扫描位置。
  await page.tap('.xr-tabs [data-mode=half]');
  assert.equal(await page.isVisible(stage + ' .xr-slider'), false);
  assert.equal(await page.locator(stage + ' .xr-blue:visible').count(), 3);
  await page.tap('.xr-tabs [data-mode=full]');
  assert.equal(await page.locator(stage + ' .xr-surface:visible').count(), 0);
  await page.tap('.xr-tabs [data-mode=scan]');
  assert.equal(await value(page, stage), before);
  await page.selectOption('#compareSize0', '159');
  await page.selectOption('#compareBase', '1');
  await page.click('.diff-toggle');
  assert.equal(await page.locator('.xr-section .is-equal:visible').count(), 0);
  await choose(2, '');
  assert.equal(await page.locator('.xr-deck').count(), 2);
  assert.equal(await page.locator('.xr-sample-core img').count(), 2);
  assert.equal(await value(page, stage), before);
  await slide(page, stage, 75);
  const pairDepth = await value(page, stage);
  await page.locator('.xr-comparison .model-target').nth(1).click();
  await page.fill('#finderQuery', 'Kids Happy Mountain Package');
  await page.locator('.finder-row:enabled').first().tap();
  assert.match(await page.locator('.xr-blue').last().getAttribute('src'), /kids-happy-mountain\.webp/);
  assert.match(await page.locator('.xr-sample-core img').last().getAttribute('src'), /kids-happy-mountain\.webp/);
  assert.equal(await value(page, stage), pairDepth);
  await page.tap('.xr-toggle');
  assert.equal(await page.locator('.xr-deck').count(), 0);
  assert.equal(await page.inputValue('#compareSize0'), '159');
  assert.equal(await page.inputValue('#compareBase'), '1');
  assert.equal(await page.getAttribute('.diff-toggle', 'aria-pressed'), 'true');
  await page.tap('#shopClose');
}

async function fromPair(page) {
  await switchTo(page, 'Men’s Howler');
  await page.tap('.shop-nav [data-tool=models]');
  await page.tap('[data-tab=sizes]');
  await page.tap('.xr-toggle');
  assert.equal(await page.textContent('#xrName'), 'Men’s Howler');
  assert.match(await page.innerText('#xrPart'), /动力板芯/);
  await page.tap('.xr-nav:last-child');
  assert.match(await page.innerText('#xrPart'), /弦梁/);
  await page.tap('.xr-nav:first-child');
  assert.match(await page.innerText('#xrPart'), /动力板芯/);
  await page.tap('#xrBack');
  assert.equal(await page.isVisible('#xrayView'), false);
  assert.equal(await page.getAttribute('[data-tab=sizes]', 'aria-pressed'), 'true');
  assert.ok(await page.evaluate(() => document.activeElement.classList.contains('xr-toggle')));
  await page.tap('#shopClose');
}

async function layout(page) {
  await switchTo(page, 'Ultralight Hovercraft 2.0 Split');
  await page.tap('#xrayOpen');
  for (const [width, height, inset, bottom] of [[320, 568], [360, 740], [390, 844, 92, 32], [390, 700, 92, 32], [430, 932], [844, 390, 60, 16], [568, 320]]) {
    await page.setViewportSize({ width, height });
    const issues = await page.evaluate(async ([top, foot]) => {
      const root = document.documentElement;
      root.style.setProperty('--host-top', `${top}px`);
      root.style.setProperty('--host-bottom', `${foot}px`);
      await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
      const frame = document.querySelector('#xrFrame').getBoundingClientRect();
      const alerts = [];
      for (const el of document.querySelectorAll('.xr-body, .xr-label, .xr-detail, .xr-profile, #xrModes')) {
        // 左侧按钮的绝对定位引线有意伸出按钮，只检查标签内的文字。
        const lines = el.classList.contains('xr-label') ? [...el.querySelectorAll('b, small')] : [el];
        if (lines.some(line => line.scrollWidth > line.clientWidth + 1)) alerts.push(el.className);
        const box = el.getBoundingClientRect();
        if (el.classList.contains('xr-label') && (box.top < frame.top || box.bottom > frame.bottom)) alerts.push(el.innerText);
      }
      if (document.querySelector('.xr-body').scrollHeight > document.querySelector('.xr-body').clientHeight + 1) alerts.push('scroll');
      return alerts;
    }, [inset || 0, bottom || 0]);
    assert.deepEqual(issues, [], `${width}x${height} ${issues}`);
  }
  await page.tap('#xrClose');
}

async function comparePreview(page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.tap('.shop-nav [data-tool=models]');
  const banner = page.locator('.xr-toggle');
  assert.equal(await banner.evaluate(el => el.getAnimations({ subtree: true }).length), 0);
  for (const [width, height] of [[320, 568], [390, 844], [430, 932], [844, 390]]) {
    await page.setViewportSize({ width, height });
    assert.ok(await banner.evaluate(el => {
      const caption = el.querySelector('.xr-caption');
      const action = el.querySelector('.xr-action').getBoundingClientRect();
      return caption.scrollWidth <= caption.clientWidth && caption.getBoundingClientRect().right <= action.left &&
        action.right <= el.getBoundingClientRect().right && el.clientHeight >= 58;
    }), `结构透视入口 ${width}px`);
  }
  await page.tap('#shopClose');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.tap('.shop-nav [data-tool=models]');
  const cuts = await banner.evaluate(el => {
    const effects = el.getAnimations({ subtree: true });
    const layer = el.querySelector('.xr-sample-core');
    const beam = el.querySelector('.xr-beam');
    if (effects.length !== 2 || effects.some(e => e.effect.getTiming().iterations !== 2)) return [];
    return [.24, .67].map(t => {
      for (const effect of effects) {
        effect.pause();
        effect.currentTime = effect.effect.getTiming().duration * t;
      }
      return [getComputedStyle(layer).clipPath, beam.getBoundingClientRect().y];
    });
  });
  assert.equal(cuts.length, 2);
  assert.notEqual(cuts[0][0], cuts[1][0]);
  assert.ok(cuts[1][1] > cuts[0][1] + 35);
  await banner.tap({ position: { x: 35, y: 32 } });
  assert.equal(await value(page, '.xr-comparison'), '59');
  await banner.press('Space');
  assert.equal(await banner.getAttribute('aria-checked'), 'false');
  assert.equal(await banner.evaluate(el => el.getAnimations({ subtree: true }).length), 0);
  await page.tap('#shopClose');
}

async function previewMotion(page) {
  const image = page.locator('#bpImg');
  await switchTo(page, 'Men’s Flagship');
  assert.equal(await image.evaluate(img => img.getAnimations().length), 0, '减少动态效果时应直接显示板图');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await switchTo(page, 'Men’s Stratos');
  const jump = await image.evaluate(async img => {
    const intro = img.getAnimations().find(a => a.animationName === 'bpIn');
    if (!intro) throw new Error('换板时未播放入场动画');
    intro.pause();
    await img.decode();
    // 按动画时间采样板头中心，避免计时器错过最后一帧。
    const nose = () => new DOMMatrix(getComputedStyle(img).transform).transformPoint({ y: -img.offsetHeight / 2 });
    intro.currentTime = intro.effect.getComputedTiming().endTime - 10;
    const before = nose();
    intro.finish();
    const after = nose();
    return Math.hypot(after.x - before.x, after.y - before.y);
  });
  assert.ok(jump < 0.1, `入场结束时板头跳动了 ${jump.toFixed(3)} px`);
}

async function motion(page) {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.tap('#xrayOpen');
  await page.locator('#xrStage .xr-slider').press('End');
  await page.waitForTimeout(840);
  assert.equal(await value(page, '#xrStage'), '100');
  await page.tap('#xrClose');
  await page.tap('#xrayOpen');
  await page.waitForFunction(() => document.getElementById('xrState').textContent === '已透视 59%');
  await page.tap('#xrClose');
}

(async () => {
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', req => { if (/^https?:/.test(req.url())) errors.push(req.url()); });
    page.setDefaultTimeout(6000);
    for (const run of [single, catalog, compare, fromPair, layout, previewMotion, motion, comparePreview]) {
      await page.goto(url);
      await run(page);
      assert.deepEqual(errors, []);
      console.log('PASS xray', run.name);
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
