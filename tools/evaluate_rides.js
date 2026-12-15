/* 离线评估已知试滑偏好。只输出汇总，不读写档案，不包含在上传包中。
 * node tools/evaluate_rides.js 试滑记录.json [解压目录]
 */
const fs = require('node:fs');
const path = require('node:path');

function validInput(input) {
  if (!input || !Number.isInteger(input.H) || input.H < 75 || input.H > 205) return false;
  if (!Number.isFinite(input.W) || input.W < 10 || input.W > 150 || !Number.isInteger(input.W * 10)) return false;
  if (input.EU != null && (!Number.isFinite(input.EU) || input.EU < 24 || input.EU > 50 || !Number.isInteger(input.EU * 2))) return false;
  if (!['new', 'mid', 'pro'].includes(input.level) || !['none', 'short', 'long'].includes(input.pref)) return false;
  if (input.style != null && !['carve', 'freeride', 'piste', 'amfs', 'freestyle', 'park', 'butter', 'surf', 'all', 'steep'].includes(input.style)) return false;
  if (input.setup == null) return true;
  if (typeof input.setup !== 'object' || Array.isArray(input.setup)) return false;
  return [['fa', -30, 60, 3], ['ba', -30, 60, 3], ['span', 20, 80, 0.1], ['length', 120, 420, 1], ['offset', -30, 30, 1]]
    .every(([key, low, high, step]) => {
      const value = input.setup[key];
      return value == null || (Number.isFinite(value) && value >= low && value <= high &&
        Math.abs(value / step - Math.round(value / step)) < 1e-7);
    });
}

function evaluate(records, models, fit) {
  if (!Array.isArray(records) || !records.length) throw new Error('请提供非空的 JSON 记录数组');
  const totals = { samples: records.length, missingBoot: 0, outsideSpecs: 0, first: 0, alternate: 0, other: 0 };
  for (const [index, ride] of records.entries()) {
    const model = ride && models.find(m => m.name === ride.model || m.displayName === ride.model);
    if (!model || !validInput(ride.input) || !model.sizes.some(s => s.size === ride.preferred)) {
      throw new Error(`第 ${index + 1} 条记录的型号、尺码或滑手参数无效`);
    }
    const result = fit.sizeFor(model, ride.input);
    const chosen = result.rows.find(b => b.s.size === ride.preferred);
    if (ride.input.EU == null) totals.missingBoot++;
    else if (chosen.fit !== 'match') totals.outsideSpecs++;
    else if (result.auto === chosen) totals.first++;
    else if (result.alts.includes(chosen)) totals.alternate++;
    else totals.other++;
  }
  return totals;
}

if (require.main === module) {
  const source = process.argv[2];
  if (!source) throw new Error('用法 node tools/evaluate_rides.js 试滑记录.json [解压目录]');
  const folder = path.resolve(process.argv[3] || 'minitool', 'assets');
  globalThis.window = globalThis;
  require(path.join(folder, 'data.js'));
  require(path.join(folder, 'recommend.js'));
  const records = JSON.parse(fs.readFileSync(source, 'utf8'));
  console.log(evaluate(records, globalThis.JONES_DATA, globalThis.JonesFit));
}
module.exports = evaluate;
