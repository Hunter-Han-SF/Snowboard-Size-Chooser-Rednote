/* node tests/quiz-matrix.js [解压目录]
 * 独立检查前三名的规格、顺序和补位。各输入等权，不代表真实滑手分布。
 */
const assert = require('node:assert/strict');
const path = require('node:path');
const models = require('../data/jones-specs.json');
const priorities = require('../data/quiz-priorities.json');
const assets = path.resolve(process.argv[2] || 'minitool', 'assets');
globalThis.window = globalThis;
require(path.join(assets, 'data.js'));
require(path.join(assets, 'recommend.js'));
const { JONES_DATA: data, JonesFit: fit } = globalThis;
assert.deepEqual(globalThis.JONES_QUIZ_PRIORITIES, priorities);
assert.equal(Object.keys(priorities).length, 159);
assert.equal(Object.values(priorities).flat().length, 459);

function candidates(who, split, W, EU) {
  const minWidth = fit.minWaistForEU(EU) || 0;
  const found = new Map();
  for (const m of models) {
    if (m.is_split !== split) continue;
    if (m.audience !== who && !(m.audience === '通用' && who !== '儿童')) continue;
    for (const s of m.sizes) {
      if (W < s.weight_kg_min || (!s.weight_kg_open && W > s.weight_kg_max)) continue;
      if (EU !== null && (EU < s.boot_eu_min || (!s.boot_eu_open && EU > s.boot_eu_max))) continue;
      if (s.waist_cm >= minWidth) {
        if (!found.has(m.name)) found.set(m.name, new Set());
        found.get(m.name).add(s.size);
      }
    }
  }
  return found;
}

function checkTop({ first, shortlist: top }, allowed, scene, eu) {
  const names = top.map(r => r.model.name);
  assert.equal(top.length, Math.min(3, allowed.size), scene);
  assert.equal(new Set(names).size, top.length, scene);
  for (const r of top) {
    assert.ok(allowed.get(r.model.name).has(r.autoSize), `${scene} ${r.model.name} ${r.autoSize}`);
    assert.equal(r.best.fit, eu === null ? 'unknown' : 'match');
  }
  const expected = priorities[scene].filter(name => allowed.has(name));
  assert.deepEqual(names.slice(0, expected.length), expected, scene);
  assert.equal(fit.eligible(first.best), allowed.size > 0, scene);
  if (top.length) assert.equal(first, top[0]);
}

function check(group) {
  const totals = { tested: 0, match: 0, unknown: 0, border: 0, reject: 0 };
  for (const who of group.people) for (const split of [false, true]) {
    const terrains = group.terrains || (split ? ['all', 'freeride', 'carve'] : ['piste', 'freeride']);
    for (const W of group.weight) for (const EU of group.boots) {
      const allowed = candidates(who, split, W, EU);
      for (const H of group.height) for (const level of ['new', 'mid', 'pro']) {
        for (const pref of group.prefs) for (const terrain of terrains) {
          const style = split && terrain === 'carve' ? 'steep' : terrain;
          const input = { W, EU, H, level, pref, style };
          const result = fit.recommendationList(data, input, who, split, terrain);
          const route = split && ({ park: 'all', surf: 'freeride' })[terrain] || terrain;
          const scene = [who, split ? 'split' : 'solid', route, level, pref].join('/');
          checkTop(result, allowed, scene, EU);
          totals[result.first.best.fit]++;
          totals.tested++;
        }
      }
    }
  }
  return totals;
}

const adult = {
  people: ['男款', '女款'], height: [148, 155, 165, 175, 185, 192], weight: [38, 45, 55, 65, 75, 85, 95, 105],
  boots: Array.from({ length: 15 }, (_, i) => i + 35), prefs: ['none', 'short', 'long'],
  terrains: ['all', 'freeride', 'surf', 'park', 'carve']
};
console.log('成人（含额外地形组合）', check(adult));
console.log('成人跳过鞋码', check({ ...adult, boots: [null] }));
console.log('儿童', check({
  people: ['儿童'], height: [90, 105, 120, 135, 150, 165], weight: [11, 15, 20, 25, 30, 35, 40, 45, 55, 65],
  boots: [null, 24, 25, 27, 30.5, 31, 32.5, 33, 34, 35, 35.5, 37, 38, 39.5, 40.5], prefs: ['none']
}));
