/* node tests/sizing-matrix.js [解压目录]
 * 固定网格衡量推荐连续性。每个组合等权，不能当作真实试滑命中率。
 */
const assert = require('node:assert/strict');
const path = require('node:path');
const specs = require('../data/jones-specs.json');
const folder = path.resolve(process.argv[2] || 'minitool', 'assets');
globalThis.window = globalThis;
require(path.join(folder, 'data.js'));
require(path.join(folder, 'recommend.js'));
const { JONES_DATA: data, JonesFit: fit } = globalThis;
const counts = { tested: 0, matched: 0, multiple: 0, nearEnd: 0, largePreference: 0, largeShoe: 0,
  edges: 0, largeWeight: 0, measuredChange: 0, measuredWorse: 0 };

function validSizes(model, weight, eu) {
  return model.sizes.filter(s => weight >= s.weight_kg_min && (s.weight_kg_open || weight <= s.weight_kg_max) &&
    eu >= s.boot_eu_min && (s.boot_eu_open || eu <= s.boot_eu_max) && s.waist_cm >= (fit.minWaistForEU(eu) || 0));
}

function margin(s, weight) {
  return Math.min(weight - s.weight_kg_min, s.weight_kg_open ? Infinity : s.weight_kg_max - weight);
}

function checkChoices(model, input, best, valid) {
  const key = `${model.name} ${input.W}kg EU${input.EU}`;
  const current = valid.find(s => s.size === best.size);
  if (margin(current, input.W) <= 1 && valid.some(s => margin(s, input.W) >= 5)) counts.nearEnd++;
  const short = fit.sizeFor(model, { ...input, pref: 'short' }).best.s;
  const long = fit.sizeFor(model, { ...input, pref: 'long' }).best.s;
  if (best.len - short.len > 4 || long.len - best.len > 4) counts.largePreference++;
  assert.ok(short.len <= best.len && best.len <= long.len, key);
  assert.ok(short.waist <= best.waist, `${key} 灵活偏好额外加宽`);
  const setup = { fa: 15, ba: -9, span: 54, length: Math.round(input.EU * 20 / 3) + 21, offset: 0 };
  const measured = fit.sizeFor(model, { ...input, setup });
  const flexible = fit.sizeFor(model, { ...input, setup, pref: 'short' }).best.s;
  assert.ok(flexible.waist <= measured.best.s.waist, `${key} 填写站姿后灵活偏好额外加宽`);
  for (const candidate of [short, long, measured.best.s, flexible]) {
    assert.ok(valid.some(s => s.size === candidate.size), `${key} ${candidate.size}`);
  }
  if (measured.best.s !== best) {
    counts.measuredChange++;
    const previous = fit.stance(best, input.EU, setup);
    if (measured.stanceInfo.max > previous.max + 1e-6) counts.measuredWorse++;
  }
}

function checkEdges(model, eu) {
  const edges = new Set(model.sizes.flatMap(s => s.wOpen ? [s.wMin] : [s.wMin, s.wMax + 0.1]));
  for (const W of edges) {
    const pick = weight => fit.sizeFor(model, { W: weight, EU: eu, H: 175, level: 'mid', pref: 'none' }).best;
    const before = pick(W - 0.1), after = pick(W);
    if (before.fit !== 'match' || after.fit !== 'match') continue;
    counts.edges++;
    const step = after.s.len - before.s.len;
    if (Math.abs(step) > 4) counts.largeWeight++;
    assert.ok(step >= 0, `${model.name} EU${eu} ${W}kg 反向跳码`);
  }
}

for (const spec of specs.filter(m => m.audience !== '儿童')) {
  const model = data.find(m => m.name === spec.name);
  for (let EU = 35; EU <= 49; EU += 0.5) {
    checkEdges(model, EU);
    for (let W = 40; W <= 110; W++) {
      counts.tested++;
      const input = { W, EU, H: 175, level: 'mid', pref: 'none' };
      const valid = validSizes(spec, W, EU);
      const r = fit.sizeFor(model, input);
      const key = `${model.name} ${W}kg EU${EU}`;
      assert.equal(r.best.fit === 'match', valid.length > 0, key);
      if (!valid.length) continue;
      counts.matched++;
      assert.ok(valid.some(s => s.size === r.best.s.size), key);
      if (EU < 49) {
        const next = fit.sizeFor(model, { ...input, EU: EU + 0.5 }).best;
        if (next.fit === 'match' && Math.abs(next.s.len - r.best.s.len) >= 6) counts.largeShoe++;
      }
      if (valid.length > 1) {
        counts.multiple++;
        checkChoices(model, input, r.best.s, valid);
      }
    }
  }
}
console.log(counts);
assert.equal(counts.tested, 82360);
assert.equal(counts.largePreference, 0);
assert.equal(counts.largeWeight, 0);
assert.equal(counts.measuredWorse, 0);
assert.ok(counts.measuredChange > 0);
