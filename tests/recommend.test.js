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
  assert.equal(all.filter(s => s.wOpen).length, 40);
  assert.equal(all.filter(s => s.len < 100).length, 6);
  assert.equal(all.filter(s => s.bigHorn).length, 75);
  for (const [name, size, expected] of [
    ['Men’s Ultralight Project X', '161W', true],
    ['Men’s Rally Cat', '154', false],
    ['Men’s Rally Cat', '155W', true],
    ['Men’s Stratos', '154W', false],
    ['TwinCraft', '154', false],
    ['Storm Chaser', '142', true]
  ]) {
    assert.equal(find(name).sizes.find(s => s.size === size).bigHorn, expected);
  }
  assert.equal(find('Solution Junior').isSplit, true);
  assert.deepEqual(find('Kids Prodigy Package').sizes.map(s => s.size), ['80', '90', '100']);
  assert.equal(fit.sizeFor(find('Youth Prodigy'), input(11, 24)).best.s.size, '80');
  assert.equal(fit.sizeFor(find('Kids Happy Mountain'), input(25, 30.5)).best.fit, 'match');
  assert.equal(fit.sizeFor(find('Men’s Solution'), input(105, 46)).best.fit, 'match');
  assert.equal(fit.sizeFor(flagship, input(105, 46)).best.fit, 'match');
  const stratos = fit.sizeFor(find('Men’s Stratos'), input(96, 45)).best;
  assert.equal(stratos.s.size, '164W');
  assert.equal(stratos.fit, 'match');
  assert.deepEqual([stratos.s.wMin, stratos.s.wMax, stratos.s.wOpen, stratos.s.usMin, stratos.s.usMax], [73, 95, true, 11, null]);
  const rally = fit.sizeFor(find('Men’s Rally Cat'), input(70, 45), '155W').best;
  assert.equal(rally.s.bigHorn, true);
  assert.equal(rally.fit, 'reject', 'Big Horn 标志不应覆盖板腰限制');
  assert.equal(rally.widthGap, 0.5);
});

test('手册的板款分组、跨页冲突、名称和换行短句', () => {
  assert.equal(find('Ultralight Butterfly Split').category, '全山野雪');
  for (const name of ['Ultralight Hovercraft 2.0 Split', 'Hovercraft 2.0 Split']) {
    const m = find(name);
    assert.equal(m.character, '中等 - 3/5');
    assert.ok(m.sizes.every(s => s.flex === 'Medium'));
  }
  assert.equal(fit.terrainRating(find('Hovercraft 2.0'), 'park').v, 4);
  for (const m of data) {
    assert.equal(m.displayName, /Tweaker/.test(m.name) ? `${m.name} 2.0` : m.name);
    assert.equal(m.isNew, Boolean(m.updateType));
  }
  assert.match(find('Men’s Tweaker').intro, /而打造$/);
  assert.match(find('Women’s Twin Sister').bullets[2], /浮力与弹性$/);
  assert.equal(data.filter(m => m.updateType === '新板型').length, 4);
  assert.equal(data.filter(m => m.updateType === '新型号').length, 4);
  assert.deepEqual(Object.fromEntries(data.filter(m => m.updateType === '新增尺码').map(m => [m.name, m.newSizes])), {
    'Women’s Flagship': ['143'], 'Women’s Howler': ['142'], 'Men’s Howler': ['164'],
    'Men’s Ultralight Project X': ['161W'], 'Men’s Mountain Twin': ['158UW', '161UW', '164UW'],
    'Youth Prodigy': ['80', '90']
  });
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

test('离线试滑复核按首选、备选、缺鞋码和超规格分开汇总', () => {
  const evaluate = require('../tools/evaluate_rides.js');
  const ride = { model: 'Men’s Frontier 2.0', input: input(76, 44), preferred: '158W' };
  const samples = [ride, { ...ride, preferred: '155W' }, { ...ride, preferred: '150' }, { ...ride, input: input(76, null) }];
  assert.deepEqual(evaluate(samples, data, fit), { samples: 4, first: 1, alternate: 1, other: 0, missingBoot: 1, outsideSpecs: 1 });
  assert.throws(() => evaluate([{ ...ride, preferred: '999' }], data, fit), /无效/);
  assert.throws(() => evaluate([{ ...ride, input: { ...ride.input, W: -5 } }], data, fit), /无效/);
});

test('水平只微调均衡档，儿童与短宽板不受普通成人身高公式影响', () => {
  const settings = input(70, 41);
  const levels = ['new', 'mid', 'pro'];
  const series = pref => levels.map(level => fit.sizeFor(flagship, { ...settings, pref, level }).best.s.size);
  assert.deepEqual(series('none'), ['154', '154', '158']);
  assert.deepEqual(series('short'), ['151', '151', '151']);
  assert.deepEqual(series('long'), ['158', '158', '158']);
  assert.equal(fit.sizeFor(flagship, { ...input(65, 41), level: 'new' }).autoSize, '151');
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

test('相邻尺码的取舍服从体重、板腰、鞋码和灵活偏好', () => {
  const howler = find('Men’s Howler');
  const initial = fit.sizeFor(howler, input(78, 42, 175));
  assert.equal(initial.autoSize, '155');
  assert.equal(initial.best.fit, 'match');
  for (const EU of [null, 41.5, 42, 42.5, 43, 43.5]) {
    const rider = input(78, EU, 177);
    const r = fit.sizeFor(howler, rider);
    assert.equal(r.best.fit, EU == null ? 'unknown' : 'match');
    assert.ok(!('heightRef' in r) && !('heightFrom' in r));
    assert.equal(r.alts[0].s.size, '155');
    assert.equal(r.autoSize, '158');
    assert.equal(fit.sizeFor(howler, { ...rider, pref: 'short' }).autoSize, '155');
    const manual = fit.sizeFor(howler, rider, '155');
    assert.equal(manual.autoSize, '158');
    assert.ok(manual.manual && manual.best.wIn);
  }
  const wide = fit.sizeFor(howler, input(78, 44, 177));
  assert.equal(wide.autoSize, '157W');
  assert.equal(wide.rows.find(b => b.s.size === '158').fit, 'reject');
  const light = fit.sizeFor(find('Men’s Mountain Twin'), input(65, 42, 185));
  assert.equal(light.autoSize, '157');
  assert.equal(light.rows.find(b => b.s.size === '160').wGap, 2);
  for (const H of [177, 190, 205]) {
    const rejected = fit.sizeFor(howler, input(72.9, 42, H), '158');
    assert.equal(rejected.best.fit, 'reject');
    assert.notEqual(rejected.autoSize, '158');
    assert.ok(rejected.alts.every(b => b.wIn));
    const noMatch = fit.sizeFor(howler, input(45, 42, H));
    assert.ok(!fit.eligible(noMatch.best) && !noMatch.alts.length);
  }
});

test('灵活偏好不能仅因板长缩短而换到更宽的板腰，保留实际装靴需求', () => {
  const model = find('Men’s Howler');
  const r = fit.sizeFor(model, { ...input(82, 44), pref: 'short' });
  assert.equal(r.base.s.size, '161');
  assert.equal(r.autoSize, '161');
  const wide = r.rows.find(b => b.s.size === '157W');
  assert.ok(fit.eligible(wide) && wide.s.len < r.base.s.len && wide.s.waist > r.base.s.waist);
  assert.equal(wide.allowed, false);
  assert.equal(fit.sizeFor(model, { ...input(78, 44, 177), pref: 'short' }).autoSize, '157W');
  const manual = fit.sizeFor(model, input(78, 42.5, 177), '157W');
  assert.equal(manual.autoSize, '158');
  assert.equal(manual.best.fit, 'match');
  assert.equal(Math.round((manual.best.s.waist - manual.auto.s.waist) * 10), 7);
  assert.equal(manual.best.s.effEdge - manual.auto.s.effEdge, -1);
});

test('连续输入下选码保持稳定，复核不得跨过合格的宽版', () => {
  const pro = find('Men’s Mountain Twin Pro');
  for (const H of [180, 185, 190, 195]) assert.equal(fit.sizeFor(pro, input(75, 42, H)).autoSize, '160');
  for (const [name, H, W] of [['Men’s Frontier 2.0', 184, 82], ['Men’s Howler', 183, 88]]) {
    const sizes = [W, W + 1].map(w => fit.sizeFor(find(name), input(w, 44.5, H)).best.s.len);
    assert.ok(sizes[0] <= sizes[1], `${name} ${sizes}`);
  }
  for (const name of ['Storm Chaser', 'TwinCraft', 'Hovercraft 2.0', 'Youth Prodigy']) {
    const model = find(name);
    const r = fit.sizeFor(model, input(65, 41, 193));
    assert.equal(r.autoSize, fit.sizeFor(model, input(65, 41, 152)).autoSize);
  }
});

test('V2.4 权衡体重位置和实际长度，稳定偏好不强制跨过 8 cm', () => {
  const frontier = find('Men’s Frontier 2.0');
  const settings = input(76, 44);
  const balanced = fit.sizeFor(frontier, settings);
  assert.equal(balanced.autoSize, '158W');
  assert.equal(balanced.alts[0].s.size, '155W');
  const flexible = fit.sizeFor(frontier, { ...settings, pref: 'short' });
  assert.equal(flexible.autoSize, '155W');
  assert.equal(flexible.adjustment, -3);
  assert.ok(flexible.assessment.edge && flexible.assessment.review);
  const wolf = find('Storm Wolf');
  for (const W of [76.9, 77, 77.1]) {
    for (const pref of ['none', 'short', 'long']) {
      assert.equal(fit.sizeFor(wolf, { ...input(W, 41), pref }).autoSize, '158');
    }
  }
  const long = fit.sizeFor(flagship, input(73, 44));
  assert.ok(long.assessment.edge && long.assessment.unusual && long.assessment.review);
  assert.equal(long.best.fit, 'match');
  assert.equal(long.border.fit, 'border');
});

test('站姿信息分级参与排序，不能使未填鞋码或不合格尺码变为匹配', () => {
  const m = find('Men’s Frontier 2.0');
  const rider = input(75, 43.5);
  const setup = { fa: 15, ba: -9, length: 311, span: 54, offset: 0 };
  const bare = fit.sizeFor(m, rider);
  const partial = fit.sizeFor(m, { ...rider, setup: { ...setup, ba: null } });
  const estimated = fit.sizeFor(m, { ...rider, setup: { ...setup, length: null } });
  const measured = fit.sizeFor(m, { ...rider, setup });
  assert.deepEqual([bare, partial, estimated, measured].map(r => r.setupWeight), [0, 0, 4, 15]);
  assert.equal(bare.autoSize, '159');
  assert.equal(partial.autoSize, bare.autoSize);
  assert.equal(measured.autoSize, '158W');
  assert.ok(measured.stanceInfo.max < fit.stance(bare.best.s, rider.EU, setup).max);
  const manual = fit.sizeFor(m, { ...rider, setup }, '159');
  assert.equal(manual.autoSize, measured.autoSize);
  assert.equal(manual.assessment.risk, true);
  assert.equal(manual.stanceInfo, manual.best.overhang);
  assert.equal(fit.sizeFor(m, { ...rider, EU: null, setup }).best.fit, 'unknown');
  assert.equal(fit.sizeFor(flagship, { ...input(70, 46), setup: { ...setup, length: 270 } }).best.fit, 'reject');
  const child = fit.sizeFor(find('Youth Prodigy'), { ...input(14, 25), setup: { ...setup, span: 80 } });
  assert.ok(child.assessment.uncertainSpan && !child.setupWeight);
});

test('相同区间与开放上限不因浮点误差或超过印刷上限而反向选短', () => {
  for (const [name, EU, H, low, high] of [
    ['Men’s Frontier 2.0', 39.5, 185, 49, 73], ['Men’s Howler', 44.5, 165, 77, 120],
    ['Freecarver 6000s', 44.5, 185, 77, 110], ['Flagship Junior', 39.5, 145, 50, 68]
  ]) {
    let previous = 0;
    for (let i = low * 10; i <= high * 10; i++) {
      const r = fit.sizeFor(find(name), input(i / 10, EU, H));
      assert.equal(r.best.fit, 'match');
      assert.ok(r.best.s.len >= previous, `${name} ${i / 10} kg`);
      previous = r.best.s.len;
    }
  }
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

test('问卷采用确认的前三型号，按当前输入重算尺码，缺位只补合格项', () => {
  const quiz = (W, EU, level = 'mid', terrain = 'freeride') => {
    const r = { ...input(W, EU, 177), level, style: terrain };
    return fit.recommendationList(data, r, '男款', false, terrain).shortlist;
  };
  const picks = items => items.map(r => `${r.model.name} ${r.autoSize}`);
  assert.deepEqual(picks(quiz(78, 42.5)), ['Men’s Howler 158', 'Men’s Stratos 159', 'Men’s Flagship 164']);
  assert.deepEqual(picks(quiz(65, 42)), ['Men’s Howler 152', 'Men’s Stratos 156', 'Men’s Flagship 161']);
  assert.deepEqual(picks(quiz(70, 45)), ['Men’s Stratos 158W', 'Men’s Flagship 159W', 'Hovercraft 2.0 156']);
  assert.deepEqual(picks(quiz(50, 37)), ['Hovercraft 2.0 144']);
  assert.deepEqual(quiz(20, 29), []);
  const skipped = quiz(78, null);
  assert.deepEqual(picks(skipped), ['Men’s Howler 158', 'Men’s Stratos 159', 'Men’s Flagship 161']);
  assert.ok(skipped.every(r => r.best.fit === 'unknown'));
  assert.deepEqual(picks(quiz(78, 42.5, 'new', 'all')), ['Men’s Rally Cat 158', 'Men’s Mountain Twin 157', 'Men’s Frontier 2.0 159']);
  assert.ok(!quiz(68, 44, 'new', 'all').some(r => r.model.name === 'Men’s Ultralight Project X'));
});

test('型号对比使用问卷场景，儿童固定均衡，成人道内、分离板和儿童玩法均有对应分组', () => {
  function names(who, split, terrain, args) {
    return fit.recommendationList(data, args, who, split, terrain).shortlist.map(r => r.model.name);
  }
  const adult = input(78, 42.5, 177);
  const child = { ...input(48, 38, 148), pref: 'short' };
  assert.deepEqual(names('男款', false, 'piste', adult), ['Men’s Howler', 'Men’s Aviator 2.0', 'Men’s Stratos']);
  assert.deepEqual(names('男款', true, 'surf', adult), ['Men’s Howler Split', 'Men’s Solution', 'Hovercraft 2.0 Split']);
  assert.deepEqual(names('男款', true, 'park', adult), names('男款', true, 'all', adult));
  assert.deepEqual(names('儿童', false, 'all', child), ['Mountain Twin Junior', 'Twin Sister Junior', 'Youth Prodigy']);
  assert.deepEqual(names('儿童', false, 'surf', child), ['Flagship Junior', 'Mountain Twin Junior', 'Twin Sister Junior']);
  assert.deepEqual(names('儿童', true, 'all', child), ['Solution Junior']);
});

test('排除当前型号不改变人工顺序或补位评分，Project X 按校对场景入选', () => {
  const source = find('Men’s Howler');
  const rider = input(78, 42.5, 177);
  const rank = (args, excluded) => fit.rankModels(data, args, '男款', false, 'all', excluded);
  const others = rank(rider, source);
  assert.deepEqual(others.map(r => [r.model.name, r.styleScore]),
    rank(rider).filter(r => r.model !== source).map(r => [r.model.name, r.styleScore]));
  assert.deepEqual(others.slice(0, 2).map(r => r.model.name), ['Men’s Aviator 2.0', 'Men’s Stratos']);
  const advanced = rank({ ...rider, level: 'pro', pref: 'short' }, source);
  assert.deepEqual(advanced.slice(0, 2).map(r => r.model.name), ['Men’s Ultralight Project X', 'Men’s Stratos']);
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
