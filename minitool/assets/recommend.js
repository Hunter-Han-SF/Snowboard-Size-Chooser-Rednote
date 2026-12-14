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
    // 先保留体重合格的尺码。无解时保留最近档作为规格参考，状态仍为 reject。
    var pool = closest(rows, "wGap");
    if (EU == null) return prefer(pool, function (b) { return !b.s.variant; });
    // 大脚优先保留板腰达标项，再按目录鞋码选。无达标项时先比较实际宽差。
    pool = closest(closest(pool, "widthGap"), "euGap");
    if (EU < 44) pool = prefer(pool, regular);
    return pool;
  }

  function byLength(a, b) { return a.s.len - b.s.len || a.s.waist - b.s.waist; }
  function centerDistance(s, W) {
    // 开放上限的印刷数字仅用于档位比较，绝不用于排除尺码。
    return Math.abs((s.wMax + s.wMin) / 2 - W);
  }

  function pickBest(rows, W, EU, H, pref, model, level) {
    var pool = candidatePool(rows, EU).sort(byLength);
    // 同长的 N、W 是宽度选项，不应消耗一个长度档位。
    var lengths = pool.filter(function (b, i) { return !i || pool[i - 1].s.len !== b.s.len; });
    var index = Math.floor((lengths.length - 1) / 2);
    var last = lengths.length - 1;
    // 两个临界款都需试装。到达两档中心之间时，优先保留与下一体重档连续的选择。
    if (lengths[index].fit === "border" && lengths.length % 2 === 0) {
      const lower = lengths[index].s, upper = lengths[index + 1].s;
      if (W >= Math.floor((lower.wMin + lower.wMax + upper.wMin + upper.wMax) / 4)) index++;
    }
    var base = lengths[index].s;
    var pos = (W - base.wMin) / (base.wMax - base.wMin);
    if (H && model.audience !== "儿童" && !compactBoard(model)) {
      if (base.len > H - 15 && pos < 0.35) index = Math.max(0, index - 1);
      if (base.len < H - 25 && pos > 0.35) index = Math.min(last, index + 1);
    }
    // 显式玩法优先，均衡时才由水平轻推，二者不会叠加跨档。
    var direction = { short: -1, long: 1 }[pref] || 0;
    if (!direction && level === "new") direction = -1;
    if (!direction && level === "pro" && model.audience !== "儿童") direction = 1;
    var next = Math.max(0, Math.min(last, index + direction));
    // 稀疏尺码表中只因水平就跳到远处的另一长度并不合理。
    if (pref === "none" && Math.abs(lengths[next].s.len - lengths[index].s.len) > 4) next = index;
    var best = lengths[next];
    var ranked = [best].concat(pool.filter(function (b) { return b !== best; }).sort(function (a, b) {
      return Math.abs(a.s.len - best.s.len) - Math.abs(b.s.len - best.s.len) || byLength(a, b);
    }));
    ranked.widthStatus = best.widthIn ? "ok" : "fallback";
    ranked.adjustment = next - index;
    return ranked;
  }

  function sizeFor(model, input, manualSize) {
    var rows = scoreSizes(model, input.W, input.EU);
    var ranked = pickBest(rows, input.W, input.EU, input.H, input.pref, model, input.level);
    var auto = ranked[0];
    var best = rows.find(function (b) { return b.s.size === manualSize; }) || auto;
    var alts = ranked.filter(function (b) { return b !== best && eligible(b); }).slice(0, 2);
    // 典型例子是 EU 44，常规板够宽但很长，邻近 W 的最佳鞋码从 44.5 起。
    var near = rows.filter(function (b) {
      return b !== best && b.fit === "border" && (input.EU >= 44 || regular(b));
    }).sort(function (a, b) {
      return centerDistance(a.s, input.W) - centerDistance(b.s, input.W) || byLength(a, b);
    });
    return Object.assign({}, input, {
      model: model, best: best, rows: rows, auto: auto, autoSize: auto.s.size,
      manual: best !== auto, alts: alts, border: near[0] || null,
      adjustment: best === auto ? ranked.adjustment : 0,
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
    return score - Math.min(2, centerDistance(s, r.W) / 10);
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
    return results;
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
    sizeFor: sizeFor, eligible: eligible, rankModels: rankModels, terrainRating: terrainRating, stance: stance };
})(window);
