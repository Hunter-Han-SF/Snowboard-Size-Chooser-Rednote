/* node --test tests/recommend.test.js */
const test = require('node:test');
const assert = require('node:assert/strict');
globalThis.window = globalThis;
require('../minitool/assets/data.js');
require('../minitool/assets/recommend.js');
const { JONES_DATA: data, JonesFit: fit } = globalThis;
const find = name => data.find(m => m.name === name);
const input = (W, EU, H = 175) => ({ H, W, EU, level: 'mid', pref: 'none' });
const flagship = find('Men’s Flagship');
const all = data.flatMap(m => m.sizes);

test('手册的两位数儿童板长、开放体重区间与分离板', () => {
  assert.equal(data.length, 48);
  assert.equal(all.length, 276);
  assert.equal(all.filter(s => s.wOpen).length, 39);
  assert.equal(all.filter(s => s.len < 100).length, 6);
  assert.equal(all.filter(s => s.bigHorn).length, 74);
  for (const [name, size, expected] of [
    ['Men’s Ultralight Project X', '161W', true],
    ['Men’s Rally Cat', '154', false],
    ['Men’s Rally Cat', '155W', false]
  ]) {
    assert.equal(find(name).sizes.find(s => s.size === size).bigHorn, expected);
  }
  assert.equal(find('Solution Junior').isSplit, true);
  assert.deepEqual(find('Kids Prodigy Package').sizes.map(s => s.size), ['80', '90', '100']);
  assert.equal(fit.sizeFor(find('Youth Prodigy'), input(11, 24)).best.s.size, '80');
  assert.equal(fit.sizeFor(find('Kids Happy Mountain'), input(25, 30.5)).best.fit, 'match');
  assert.equal(fit.sizeFor(find('Men’s Solution'), input(105, 46)).best.fit, 'match');
  assert.equal(fit.sizeFor(flagship, input(105, 46)).best.fit, 'match');
  assert.equal(fit.sizeFor(find('Men’s Stratos'), input(96, 45)).best.wIn, false);
});

test('EU 44 的临界 W 与手册完全匹配项分开展示', () => {
  const before = fit.sizeFor(flagship, input(72, 44, 180));
  const after = fit.sizeFor(flagship, input(73, 44, 180));
  assert.equal(before.best.fit, 'border');
  assert.equal(before.best.s.size, '159W');
  assert.equal(after.best.s.size, '167');
  assert.equal(after.best.fit, 'match');
  assert.equal(after.border.s.size, before.best.s.size);
  assert.deepEqual(after.alts, []);
});

test('手动选择保留警告，交界备选不能包含淘汰项', () => {
  const auto = fit.sizeFor(flagship, input(70, 45));
  assert.equal(auto.best.s.size, '159W');
  assert.deepEqual(auto.alts, []);
  const manual = fit.sizeFor(flagship, input(70, 45), '158');
  assert.equal(manual.best.fit, 'reject');
  assert.equal(manual.best.widthGap, 1.4);
  assert.equal(manual.alts[0].s.size, auto.best.s.size);
  assert.equal(fit.sizeFor(flagship, input(70, null)).best.fit, 'unknown');
  const large = input(70, 46);
  assert.equal(fit.sizeFor(flagship, large).best.fit, 'reject');
  const substitutes = fit.rankModels(data, large, '男款', false, 'all', flagship);
  assert.ok(substitutes.some(r => r.model.name === 'Men’s Mountain Twin' && r.best.fit === 'match'));
});

test('板腰均不足时比较实际差值，仍明确拒绝推荐', () => {
  const r = fit.sizeFor(find('Storm Wolf'), input(57, 45, 165));
  assert.equal(r.best.s.size, '154');
  assert.equal(r.best.widthGap, 0.2);
  assert.equal(r.best.fit, 'reject');
  assert.deepEqual(r.alts, []);
});

test('水平只微调均衡档，儿童与短宽板不受普通成人身高公式影响', () => {
  const settings = input(70, 41);
  const levels = ['new', 'mid', 'pro'];
  const series = pref => levels.map(level => fit.sizeFor(flagship, { ...settings, pref, level }).best.s.size);
  assert.deepEqual(series('none'), ['151', '154', '158']);
  assert.deepEqual(series('long'), ['158', '158', '158']);
  for (const m of data.filter(m => m.audience === '儿童' || /Hovercraft|Storm Chaser|Mind Expander|TwinCraft/.test(m.name))) {
    for (const W of [30, 50, 68, 80]) {
      assert.equal(fit.sizeFor(m, input(W, null, 115)).best.s.size, fit.sizeFor(m, input(W, null, 198)).best.s.size);
    }
  }
});

test('单侧出界分开计算，包含居中偏移和真实外底，不能倒置脚位', () => {
  const s = fit.sizeFor(flagship, input(70, 45)).best.s;
  assert.equal(fit.stance(s, 45, { fa: 15, ba: null }), null);
  const base = fit.stance(s, 45, { fa: 15, ba: -15 });
  assert.ok(base.max < 2);
  const centered = fit.stance(s, null, { fa: 0, ba: 15, length: 310, span: 52 });
  assert.equal(centered.front.toe, centered.front.heel);
  assert.equal(centered.front.projection, 31);
  assert.equal(centered.fa, 0);
  const shifted = fit.stance(s, 45, { fa: 0, ba: 15, length: 310, span: 52, offset: 5 });
  assert.equal(shifted.front.toe - shifted.front.heel, 1);
});

test('逐板校验所有规格边界，不能漏掉可用尺码', () => {
  for (const m of data) {
    const weights = new Set(m.sizes.flatMap(s => [s.wMin - 0.1, s.wMin, s.wMax, s.wMax + 0.1]));
    for (const W of weights) {
      for (const EU of [null, 24, 30.5, 35, 39.5, 41, 43.5, 44, 44.5, 45, 46, 46.5, 49]) {
        const r = fit.sizeFor(m, input(W, EU));
        const any = m.sizes.some(s => W >= s.wMin && (s.wOpen || W <= s.wMax) &&
          (EU === null || (EU >= s.euMin && (s.euMax === null || EU <= s.euMax) && s.waist >= (fit.minWaistForEU(EU) || 0))));
        assert.equal(fit.eligible(r.best), any, `${m.name} ${W} kg ${EU}`);
        assert.ok(r.alts.every(b => fit.eligible(b) && b !== r.best));
      }
    }
  }
});

test('问卷排序尊重人群和分离板限制，体重或宽度冲突不能被玩法加分覆盖', () => {
  for (const who of ['男款', '女款', '儿童']) {
    for (const split of [true, false]) {
      for (const W of [11, 22, 35, 48, 55, 65, 72, 73, 75.5, 85, 105]) {
        for (const EU of [null, 24, 30, 35.5, 38, 40, 43, 44, 44.5, 45, 46, 49]) {
          for (const terrain of ['all', 'carve', 'freeride', 'surf', 'park']) {
            const ranks = fit.rankModels(data, input(W, EU), who, split, terrain);
            assert.ok(ranks.length > 0);
            assert.ok(ranks.every(r => r.model.isSplit === split && (r.model.audience === who || (who !== '儿童' && r.model.audience === '通用'))));
            assert.equal(fit.eligible(ranks[0].best), ranks.some(r => fit.eligible(r.best)));
          }
        }
      }
    }
  }
  const adult = fit.rankModels(data, input(55, 40), '男款', false, 'freeride');
  assert.equal(adult[0].best.fit, 'match');
  assert.ok(adult.findIndex(r => r.model.name === 'Men’s Stratos') < adult.findIndex(r => r.model.name === 'Men’s Howler'));
  const kid = fit.rankModels(data, input(22, 30, 125), '儿童', false, 'freeride');
  assert.equal(kid[0].best.fit, 'match');
});
