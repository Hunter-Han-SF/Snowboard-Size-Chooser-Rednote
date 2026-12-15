/* node tests/quiz-matrix.js
 * 固定输入网格检验是否遗漏匹配型号。各输入等权，不代表真实滑手分布。
 */
const assert = require('node:assert/strict');
const models = require('../data/jones-specs.json');
const fit = require('../tmp/gen_extract.js');
const data = globalThis.JONES_DATA;

function candidates(who, split, W, EU) {
  const minWidth = fit.minWaistForEU(EU) || 0;
  const found = new Set();
  for (const m of models) {
    if (m.is_split !== split) continue;
    if (m.audience !== who && !(m.audience === '通用' && who !== '儿童')) continue;
    for (const s of m.sizes) {
      if (W < s.weight_kg_min || (!s.weight_kg_open && W > s.weight_kg_max)) continue;
      if (EU !== null && (EU < s.boot_eu_min || (!s.boot_eu_open && EU > s.boot_eu_max))) continue;
      if (s.waist_cm >= minWidth) found.add(`${m.name} ${s.size}`);
    }
  }
  return found;
}

function check(group) {
  const totals = { tested: 0, match: 0, unknown: 0, border: 0, reject: 0 };
  for (const who of group.people) for (const split of [false, true]) {
    const terrains = group.terrains || (split ? ['all', 'freeride', 'carve'] : ['piste', 'freeride']);
    for (const W of group.weight) for (const EU of group.boots) {
      const allowed = candidates(who, split, W, EU);
      for (const H of group.height) for (const level of ['new', 'mid', 'pro']) {
        for (const pref of group.prefs) for (const terrain of terrains) {
          const input = { W, EU, H, level, pref };
          const first = fit.rankModels(data, input, who, split, terrain)[0];
          const key = `${first.model.name} ${first.best.s.size}`;
          assert.equal(allowed.has(key), allowed.size > 0, `${who} ${terrain} ${JSON.stringify(input)} → ${key}`);
          assert.equal(fit.eligible(first.best), allowed.size > 0, key);
          if (allowed.size) assert.equal(first.best.fit, EU === null ? 'unknown' : 'match', key);
          totals[first.best.fit]++;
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
