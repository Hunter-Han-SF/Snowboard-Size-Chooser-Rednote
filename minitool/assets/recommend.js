/* Jones 26–27。手册数据由 data.js 提供，本文件只负责选码、排序和估算。 */
(function (root) {
  "use strict";

  // Jones 在线尺码指南的通用建议，独立于手册 p133 的 Big Horn 名单。
  var WAISTS = [25.9, 26.1, 26.3, 26.5, 26.7, 26.7, 26.9, 27.1, 27.3, 27.5, 27.8];
  function minWaistForEU(eu) {
    if (eu == null || eu < 44) return null;
    return WAISTS[Math.min(Math.ceil((eu - 44) * 2), WAISTS.length - 1)];
  }

  function gap(value, min, max) {
    if (value < min) return min - value;
    return max != null && value > max ? value - max : 0;
  }

  function scoreSizes(model, W, EU) {
    var min = minWaistForEU(EU);
    return model.sizes.map(function (s) {
      var wGap = gap(W, s.wMin, s.wOpen ? null : s.wMax);
      var euGap = EU == null ? 0 : gap(EU, s.euMin, s.euMax);
      var widthGap = min == null ? 0 : Math.max(0, Math.round((min - s.waist) * 10)) / 10;
      var fit = EU == null ? "unknown" : "match";
      if (euGap) fit = euGap <= 0.5 ? "border" : "reject";
      if (wGap || widthGap) fit = "reject";
      return { s: s, wGap: wGap, wIn: !wGap, euGap: euGap, euIn: !euGap,
        widthGap: widthGap, widthIn: !widthGap, fit: fit };
    });
  }

  function compactBoard(m) {
    return /Storm Chaser|Hovercraft|Mind Expander|TwinCraft/.test(m.name);
  }

  function regular(b) { return b.s.variant !== "W" && b.s.variant !== "UW"; }
  function eligible(b) { return b.fit === "match" || b.fit === "unknown"; }
  function prefer(pool, condition) {
    var filtered = pool.filter(condition);
    return filtered.length ? filtered : pool;
  }
  function closest(pool, key) {
    var min = Math.min.apply(null, pool.map(function (b) { return b[key]; }));
    return pool.filter(function (b) { return b[key] === min; });
  }

  function candidatePool(rows, EU) {
    const weight = closest(rows, 'wGap');
    if (EU == null) return prefer(weight, b => !b.s.variant);
    const pool = closest(closest(weight, 'widthGap'), 'euGap');
    return EU < 44 ? prefer(pool, regular) : pool;
  }

  function byLength(a, b) { return a.s.len - b.s.len || a.s.waist - b.s.waist; }
  function centerDistance(s, W) {
    // 开放上限的印刷数字仅用于档位比较，绝不用于排除尺码。
    return Math.abs((s.wMax + s.wMin) / 2 - W);
  }

  // 同型号候选的排序系数。体重、鞋码和板腰的规格筛选先于评分。
  const basic = { weight: 60, height: 15, width: 0, level: 10, preference: 10, shape: 10 };
  const detailed = { weight: 40, height: 10, width: 15, level: 5, preference: 10, shape: 10 };
  const lengthOffset = 20;
  const clamp = (x, low, high) => Math.max(low, Math.min(high, x));
  const square = x => x * x;

  function boardPolicy(model) {
    if (model.audience === '儿童') return 'junior';
    if (compactBoard(model)) return 'compact';
    if (model.category === '自由刻滑') return 'carve';
    if (model.isSplit) return 'split';
    if (model.category === '全山自由式') return 'park';
    if (model.category === '全山野雪') return 'freeride';
    return 'all';
  }

  // 区间中部保留较大影响，靠近边界时逐渐减小。开放档不在印刷上限处失效。
  function lengthCenter(pool) {
    let sum = 0, mass = 0, edgeSum = 0, edgeMass = 0;
    for (let i = 0; i < pool.length; i++) {
      const b = pool[i];
      if (i && pool[i - 1].s.len === b.s.len) continue;
      const distance = square(2 * b.position - 1);
      const weight = b.s.wOpen && b.position > 0.5 ? Math.exp(-distance) : 1 - distance;
      sum += b.s.len * weight;
      mass += weight;
      // 所有候选恰在端点时，用从区间内趋向端点的极限权重，避免跳回简单平均。
      const slope = 1 / (b.s.wMax - b.s.wMin);
      edgeSum += b.s.len * slope;
      edgeMass += slope;
    }
    return mass ? sum / mass : edgeSum / edgeMass;
  }

  // 在鞋码分界处参考相邻半码的合格长度中心，校正幅度最多 1 cm。
  // 只平滑目标长度，最终尺码仍从本人 EU 对应的候选中选。EU 46 与 46.5 共用一档。
  function referenceLength(pool, rows, eu) {
    const center = lengthCenter(pool);
    if (pool.length < 2 || eu == null || pool[0].fit === 'reject') return center;
    const neighbors = eu === 46 || eu === 46.5 ? [45.5, 47] : [eu - 0.5, eu + 0.5];
    let total = 0, count = 0;
    for (const other of neighbors) {
      const min = minWaistForEU(other) || 0;
      const nearby = rows.filter(b => b.wIn && b.s.waist >= min && !gap(other, b.s.euMin, b.s.euMax));
      if (nearby.length) {
        total += lengthCenter(nearby.sort(byLength)) - center;
        count++;
      }
    }
    return center + clamp(total / (2 + count), -1, 1);
  }

  function targetShift(policy, pref, level, style) {
    if (policy === 'junior') {
      if (pref === 'long') return 1;
      return pref === 'short' || level === 'new' ? -1 : 0;
    }
    if (pref === 'short') return policy === 'compact' || style === 'amfs' ? -2 : -3;
    // 自由式板更重视反脚和落地控制，选长时保留约 2 cm 的微调幅度。
    if (pref === 'long') {
      if (policy === 'compact' || policy === 'carve' || policy === 'park' || style === 'carve') return 2;
      return policy === 'freeride' || policy === 'split' || style === 'freeride' ? 3 : 2.5;
    }
    if (level === 'new') return -2;
    return level === 'pro' ? 1.5 : 0;
  }

  function widthCost(s, eu, carving) {
    const min = minWaistForEU(eu);
    if (min != null) {
      // 板腰达到指南下限后，留少量余量，避免一律倾向最宽板。
      const extra = s.waist - min;
      return Math.min(1, Math.abs(extra - (carving ? 0.4 : 0.2)) / 1.5);
    }
    if (s.euMax == null || !s.euMin) return 0;
    return 0.2 * Math.abs((s.euMin + s.euMax) / 2 - eu) / Math.max(1, s.euMax - s.euMin);
  }

  function setupCost(info, carving) {
    // 只比较超过目标的部分。站距极端时只显示估算，不参与打分。
    const limit = carving ? 1.3 : 1.6;
    return clamp((info.max - limit) / 0.9, 0, 1);
  }

  function usableStance(b) {
    return b.overhang && b.overhang.span <= Math.min(b.s.len * 0.68, b.s.effEdge);
  }

  function scoringContext(model, pool, rows, H, EU, style) {
    const policy = boardPolicy(model);
    const base = EU == null ? basic : detailed;
    const weights = Object.assign({}, base);
    const center = referenceLength(pool, rows, EU);
    if (policy === 'junior' || policy === 'compact' || !H) weights.height = 0;
    const heightRef = weights.height ? H - lengthOffset : null;
    // 将辅助参数限制在当前候选范围附近，只用于内部排序。
    const heightTarget = heightRef == null ? center : clamp(heightRef, center - 2.5, center + 2.5);
    const usable = pool.every(usableStance);
    weights.setup = 0;
    if (usable) weights.setup = pool[0].overhang.measured ? 15 : 4;
    const total = Object.keys(weights).reduce((sum, key) => sum + weights[key], 0);
    const carving = policy === 'carve' || style === 'carve';
    return { policy, weights, total, carving, heightRef, heightTarget, EU, center };
  }

  function candidateScore(b, ctx, shift) {
    const { s, position, overhang } = b;
    const { weights, policy, center, carving } = ctx;
    // 灵活偏好允许同一体重在载重区间中略靠上，稳定偏好则相反。
    const target = (policy === 'junior' ? 0.57 : 0.5) - shift * 0.04;
    const load = square(2 * (position - target));
    const distance = Math.abs(s.len - center - shift);
    const lengthCost = square(distance / (policy === 'junior' ? 8 : 6));
    let cost = weights.weight * (0.65 * load + 0.35 * lengthCost);
    cost += (weights.preference + weights.level) * square(distance / 4);
    // 短宽板、儿童板只看本系列长度分布。刻滑板还比较有效刃长度。
    cost += weights.shape * square(distance / (policy === 'compact' ? 4 : 5));
    if (policy === 'carve') cost -= shift * (s.effEdge - center * 0.8) * 0.25;
    if (weights.height) cost += weights.height * Math.abs(s.len - ctx.heightTarget) / 12;
    if (weights.width) cost += weights.width * widthCost(s, ctx.EU, carving);
    if (weights.setup) cost += weights.setup * setupCost(overhang, carving);
    // 等分时按长度和板腰排序，避免浮点尾差导致等价尺码来回切换。
    return Math.round(100000 * (1 - cost / ctx.total)) / 1000;
  }

  function scorePool(pool, ctx, shift) {
    const scores = pool.map(b => candidateScore(b, ctx, shift));
    let top = 0;
    for (let i = 1; i < scores.length; i++) {
      if (scores[i] > scores[top]) top = i;
    }
    return { best: pool[top], scores };
  }

  // 只复核相邻合格长度，保留载重下限余量，且不增加估算出界。
  function checkLongerSize(pool, ctx, initial) {
    const base = initial.best;
    if (!eligible(base) || pool.length < 2 || base.s.len >= ctx.heightRef) return initial;
    const lift = Math.min(1.3, ctx.heightTarget - ctx.center);
    if (lift <= 0) return initial;
    const revised = scorePool(pool, ctx, lift);
    const next = revised.best;
    const delta = next.s.len - base.s.len;
    if (!eligible(next) || next.position < 0.2 || delta <= 0 || delta > 4) return initial;
    if (pool.some(b => b.s.len > base.s.len && b.s.len < next.s.len)) return initial;
    if (Math.abs(next.s.len - ctx.heightRef) >= ctx.heightRef - base.s.len) return initial;
    if (ctx.weights.setup && next.overhang.max > base.overhang.max) return initial;
    return revised;
  }

  function rankPool(pool, ctx, shift, pref) {
    const initial = scorePool(pool, ctx, 0);
    const balanced = ctx.heightRef == null ? initial : checkLongerSize(pool, ctx, initial);
    const base = balanced.best;
    // 只因偏好或水平改变时，不跨越 4 cm 以上的断档，也不向相反方向跳码。
    for (let i = 0; i < pool.length; i++) {
      const b = pool[i];
      b.balanced = balanced.scores[i];
      const delta = b.s.len - base.s.len;
      // 灵活优先时，不能为了缩短板长而牺牲板腰的换刃杠杆。基准已考虑鞋码和装靴空间。
      const wider = pref === 'short' && b.s.waist > base.s.waist;
      b.allowed = !shift || (!wider && delta * shift >= 0 && Math.abs(delta) <= 4);
      b.score = shift ? candidateScore(b, ctx, shift) : b.balanced;
    }
    pool.sort((a, b) => Number(b.allowed) - Number(a.allowed) || b.score - a.score || byLength(a, b));
    pool.widthStatus = pool[0].widthIn ? 'ok' : 'fallback';
    pool.adjustment = pool[0].s.len - base.s.len;
    pool.base = base;
    pool.policy = ctx.policy;
    pool.shift = shift;
    pool.setupWeight = ctx.weights.setup;
    return pool;
  }

  function pickBest(rows, W, EU, H, pref, model, level, setup, style) {
    // 仅开放上限的排序共用本款最后一个印刷体重。资格判断和界面仍使用真实体重。
    const referenceWeight = Math.min(W, Math.max(...model.sizes.map(s => s.wMax)));
    for (const b of rows) {
      const s = b.s;
      const position = ((s.wOpen ? referenceWeight : W) - s.wMin) / (s.wMax - s.wMin);
      b.position = s.wOpen ? Math.max(0, position) : clamp(position, 0, 1);
      b.overhang = stance(s, EU, setup);
    }
    const pool = candidatePool(rows, EU).sort(byLength);
    const ctx = scoringContext(model, pool, rows, H, EU, style);
    const shift = targetShift(ctx.policy, pref, level, style);
    // 实测外底下，常规板均出界偏大时，允许同样合格且确实能减少出界的宽版参与。
    // 仍沿用常规候选算出的长度中心，避免把整组尺码向更短、更窄的方向拉动。
    if (ctx.weights.setup && pool[0].overhang.measured && EU != null && EU < 44 && pool.every(b => b.overhang.max > 2)) {
      const limit = Math.min(...pool.map(b => b.overhang.max));
      for (const b of rows) {
        if (!regular(b) && eligible(b) && usableStance(b) && b.overhang.max < limit) pool.push(b);
      }
    }
    return rankPool(pool, ctx, shift, pref);
  }

  function resultLabel(best, manual, review, close, count) {
    if (!eligible(best)) return best.fit === 'border' ? '需试装' : '仅供对照';
    if (manual) return '手动对照';
    if (best.fit === 'unknown') return '待补鞋码';
    if (review) return '建议复核';
    if (close) return '两码接近';
    return count === 1 ? '单一候选' : '首选明确';
  }

  function assessment(best, ranked, input, manual) {
    const s = best.s;
    const lower = input.W - s.wMin;
    const upper = s.wOpen ? Infinity : s.wMax - input.W;
    const edge = best.wIn && Math.min(lower, upper) <= (s.wMax - s.wMin) * 0.1;
    const checkHeight = input.H && ranked.policy !== 'junior' && ranked.policy !== 'compact';
    const unusual = checkHeight && (s.len > input.H - 12 || s.len < input.H - 30);
    const risk = !!best.overhang && Math.round(best.overhang.max * 10) > 20;
    const close = !manual && eligible(best) && ranked.length > 1 && ranked[1].allowed && best.score - ranked[1].score <= 4;
    const uncertainSpan = !!best.overhang && !usableStance(best);
    const review = !!(edge || unusual || risk || uncertainSpan);
    const label = resultLabel(best, manual, review, close, ranked.length);
    return { label, edge, unusual, risk, close, review, uncertainSpan };
  }

  function sizeFor(model, input, manualSize) {
    var rows = scoreSizes(model, input.W, input.EU);
    var ranked = pickBest(rows, input.W, input.EU, input.H, input.pref, model, input.level, input.setup, input.style);
    var auto = ranked[0];
    var best = rows.find(function (b) { return b.s.size === manualSize; }) || auto;
    var alts = ranked.filter(function (b) { return b !== best && eligible(b); }).slice(0, 2);
    // 典型例子是 EU 44，常规板够宽但很长，邻近 W 的最佳鞋码从 44.5 起。
    var near = rows.filter(function (b) {
      return b !== best && b.fit === "border" && (input.EU >= 44 || regular(b));
    }).sort(function (a, b) {
      return centerDistance(a.s, input.W) - centerDistance(b.s, input.W) || byLength(a, b);
    });
    const evaluation = assessment(best, ranked, input, best !== auto);
    return Object.assign({}, input, {
      model: model, best: best, rows: rows, auto: auto, autoSize: auto.s.size,
      manual: best !== auto, alts: alts, border: near[0] || null,
      adjustment: best === auto ? ranked.adjustment : 0, base: ranked.base, policy: ranked.policy,
      targetShift: ranked.shift, setupWeight: ranked.setupWeight, stanceInfo: best.overhang,
      assessment: evaluation, needsReview: best.fit === 'match' && evaluation.review,
      widthMin: minWaistForEU(input.EU), compact: compactBoard(model)
    });
  }

  // 按玩法挑选手册中的地形维度。分离板使用独立的三项评分。
  function terrainRating(model, terrain) {
    var label = model.isSplit ? ({ surf: "深粉", freeride: "深粉", carve: "陡坡/峡湾" }[terrain] || "登滑表现") :
      ({ surf: "粉雪", freeride: "粉雪", park: "自由式" }[terrain] || "全山");
    return (model.scores || []).find(function (score) { return score.l === label; });
  }
  function styleScore(r, terrain, category) {
    var m = r.model, s = r.best.s;
    var target = { carve: "自由刻滑", park: "全山自由式", freeride: "全山野雪", surf: "冲浪系列", all: "全山", piste: "全山" }[terrain];
    var rating = terrainRating(m, terrain);
    var flex = { Soft: 1, "Med-Soft": 2, Medium: 3, "Med-Stiff": 4, Stiff: 5 }[s.flex];
    var desired = { new: 2, mid: 3, adv: 4, pro: 4 }[r.level] || 3;
    var score = rating ? rating.v * 2 : 0;
    if (m.category === target) score += 6;
    if (m.category === category) score += 5;
    if (r.level === "new" && flex >= 4) score -= 12;
    if (r.level === "new" && (/Pro\b/.test(m.name) || m.category === "自由刻滑")) score -= 10;
    score -= Math.abs(desired - flex) * 3;
    if (r.pref === "short" && flex <= 3) score += 2;
    if (r.pref === "long" && flex >= 4) score += 2;
    if (terrain === "carve" && m.category === "自由刻滑" &&
        m.name.indexOf(r.pref === "long" ? "9000" : "6000") >= 0) score += 2;
    if (terrain === "surf" && compactBoard(m)) score += 2;
    if (r.EU >= 45 && s.bigHorn) score++;
    if (r.assessment.unusual) score -= 4;
    if (r.assessment.edge) score -= 2;
    if (r.setupWeight) score -= r.setupWeight * 0.4 * setupCost(r.stanceInfo, r.policy === 'carve' || terrain === 'carve');
    return score - Math.min(2, centerDistance(s, r.W) / 10);
  }

  // 问卷和默认型号对比只重排合格型号，示例滑手的尺码不参与查表。
  function quizOrder(results, input, audience, split, terrain) {
    const pref = audience === '儿童' ? 'none' : input.pref || 'none';
    const key = [audience, split ? 'split' : 'solid', terrain, input.level, pref].join('/');
    const names = root.JONES_QUIZ_PRIORITIES && root.JONES_QUIZ_PRIORITIES[key];
    if (!names) return results;
    const front = [], rest = [];
    let beginnerLast;
    for (const r of results) {
      const name = r.model.name;
      const index = eligible(r.best) ? names.indexOf(name) : -1;
      if (index >= 0) front[index] = r;
      // 入门场景优先考虑常规价位产品，缺位时也避免优先补入 Project X。
      else if (input.level === 'new' && name === 'Men’s Ultralight Project X' && eligible(r.best)) beginnerLast = r;
      else rest.push(r);
    }
    if (beginnerLast) {
      const end = rest.findIndex(r => !eligible(r.best));
      rest.splice(end < 0 ? rest.length : end, 0, beginnerLast);
    }
    return front.filter(Boolean).concat(rest);
  }

  function rankModels(data, input, audience, split, terrain, source) {
    var results = data.filter(function (m) {
      if (m.isSplit !== split || m === source) return false;
      return m.audience === audience || (audience !== "儿童" && m.audience === "通用");
    }).map(function (m) {
      var result = sizeFor(m, input);
      result.styleScore = styleScore(result, terrain, source && source.category);
      return result;
    });
    // 排序分只决定同一适配等级内的先后，不能抵消体重或宽度冲突。
    var tier = { match: 0, unknown: 0, border: 1, reject: 2 };
    results.sort(function (a, b) {
      var x = a.best, y = b.best;
      return tier[x.fit] - tier[y.fit] || x.wGap - y.wGap || x.widthGap - y.widthGap ||
        x.euGap - y.euGap || b.styleScore - a.styleScore || a.model.name.localeCompare(b.model.name);
    });
    // 只有指定来源型号的「其他符合条件的型号」沿用同系列加分。
    return source ? results : quizOrder(results, input, audience, split, terrain);
  }

  // 首页比问卷多几种风格。归入相应的问卷场景，选码仍使用当前滑手的实际输入。
  function recommendationList(data, input, audience, split, terrain) {
    if (split) {
      if (terrain === 'surf') terrain = 'freeride';
      if (terrain !== 'freeride' && terrain !== 'carve') terrain = 'all';
    } else if (audience === '儿童') {
      terrain = terrain === 'freeride' || terrain === 'surf' ? 'freeride' : 'piste';
    } else if (terrain === 'piste') {
      terrain = 'all';
    }
    const ranked = rankModels(data, input, audience, split, terrain);
    const shortlist = ranked.filter(r => eligible(r.best)).slice(0, 3);
    return { first: ranked[0], shortlist };
  }

  function stance(size, EU, setup) {
    if (!setup || setup.fa == null || setup.ba == null || (!EU && !setup.length)) return null;
    var span = setup.span || size.stance;
    var length = setup.length ? setup.length / 10 : EU * 2 / 3;
    var width = Math.min(length, length * 0.36);
    var offset = (setup.offset || 0) / 10;
    function foot(angle, end) {
      // 圆头鞋底近似。参考站位按有效边刃和头尾宽二次插值，不代表实测孔位。
      var projection = width + (length - width) * Math.cos(Math.abs(angle) * Math.PI / 180);
      var board = size.waist + (end - size.waist) * Math.pow(Math.min(1, span / size.effEdge), 2);
      var half = (projection - board) / 2;
      return { angle: angle, board: board, projection: projection,
        toe: Math.max(0, half + offset), heel: Math.max(0, half - offset) };
    }
    var front = foot(setup.fa, size.nose), back = foot(setup.ba, size.tail);
    return { fa: setup.fa, ba: setup.ba, front: front, back: back, span: span,
      measured: !!setup.length, length: length, offset: offset,
      max: Math.max(front.toe, front.heel, back.toe, back.heel) };
  }

  root.JonesFit = { minWaistForEU: minWaistForEU, scoreSizes: scoreSizes, pickBest: pickBest,
    sizeFor: sizeFor, eligible: eligible, rankModels: rankModels, recommendationList, terrainRating: terrainRating, stance: stance };
})(window);
