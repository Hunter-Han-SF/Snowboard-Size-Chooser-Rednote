/* 对比和反查都按当前滑手的数据重新调用 JonesFit，不保存派生的选码结论。 */
(function (root) {
  'use strict';
  const fit = root.JonesFit;
  const data = root.JONES_DATA;
  const byName = name => data.find(model => model.name === name);
  const item = r => ({ name: r.model.name, size: r.best.s.size });
  const compact = { match: '匹配', unknown: '待补鞋码', border: '需试穿', reject: '不建议' };
  const letters = ['A', 'B', 'C'];

  function neighbor(result) {
    const size = result.best.s;
    const others = result.rows.filter(b => b !== result.best);
    const distance = b => Math.abs(b.s.len - size.len);
    return result.alts[0] || result.border || others.sort((a, b) => distance(a) - distance(b))[0];
  }

  function difference(a, b, more, less, unit) {
    const delta = Math.round((b - a) * 10) / 10;
    if (!delta) return '相同';
    return `${delta > 0 ? more : less} ${Math.abs(delta)} ${unit}`;
  }

  root.JonesCompare = function (ui, app) {
    const { node, button, image } = ui;
    let input, picks, pair, single, tab, content;
    function evaluate(entry) { return fit.sizeFor(byName(entry.name), input, entry.size); }

    function setPair(entry) {
      const r = evaluate(entry);
      const second = neighbor(r);
      pair = [item(r)];
      if (second) pair.push({ name: entry.name, size: second.s.size });
    }

    // 型号对比中保留其余列。双码与反查共享最近一次选择的型号和尺码 A。
    function setSingle(entry) {
      single = Object.assign({}, entry);
      setPair(single);
    }

    function reset(rider, origin, selected) {
      input = rider;
      const model = origin ? origin.model : app.model();
      if (selected) {
        picks = selected.map(entry => Object.assign({}, entry));
        setSingle(selected[0]);
        if (selected.length === 2 && selected[0].name === selected[1].name) {
          pair = picks;
          picks = [Object.assign({}, single)];
        }
        return;
      }
      setSingle(origin ? item(origin) : item(fit.sizeFor(model, input)));
      if (origin && origin.shortlist && origin.shortlist.length) {
        picks = origin.shortlist.map(item);
        return;
      }
      const ranked = fit.rankModels(data, input, model.audience, model.isSplit, app.terrainFor(input.style), model);
      const alternatives = ranked.filter(r => fit.eligible(r.best)).slice(0, 2);
      picks = [Object.assign({}, single)].concat(alternatives.map(item));
    }

    function select(box, id, label, options, current, change, wrapCls) {
      const wrap = node(box, 'span', 'pick-wrap' + (wrapCls ? ' ' + wrapCls : ''));
      const field = node(wrap, 'select', 'pick-field');
      field.id = id;
      field.setAttribute('aria-label', label);
      for (const option of options) {
        const el = node(field, 'option', '', option.label);
        el.value = option.value;
        el.disabled = !!option.disabled;
      }
      field.value = current;
      field.addEventListener('change', () => {
        change(field.value);
        render(tab, content);
        const active = document.getElementById(id);
        if (active) active.focus();
      });
    }

    function models(box, index, current, change) {
      const options = data.map(m => ({
        label: `${m.name} · ${m.audience}${m.isSplit ? ' 分离板' : ''}`,
        value: m.name,
        disabled: tab === 'models' && picks.some((p, i) => i !== index && p.name === m.name)
      }));
      if (tab === 'models' && index > 0) {
        options.unshift({ label: current ? '移除此型号' : '＋ 添加型号', value: '' });
      }
      select(box, `compareModel${index}`, `型号 ${letters[index]}`, options, current, change, 'is-model');
    }

    function sizes(box, entry, index, other, change) {
      const r = evaluate(entry);
      const options = r.rows.map(b => {
        const tag = r.auto === b && b.fit === 'match' ? '推荐' : compact[b.fit];
        return { value: b.s.size, disabled: other === b.s.size, label: `${b.s.size} · ${tag}` };
      });
      select(box, `compareSize${index}`, `尺码 ${letters[index]}`, options, r.best.s.size, change, 'is-size');
    }

    function slotCls(index) { return 'slot-' + letters[index].toLowerCase(); }

    function controls() {
      const fields = node(content, 'div', 'pick-list');
      if (tab === 'models') {
        for (let index = 0; index < Math.min(picks.length + 1, 3); index++) {
          const entry = picks[index];
          const row = node(fields, 'div', 'pick-row');
          node(row, 'b', `pick-letter ${slotCls(index)}`, letters[index]);
          models(row, index, entry ? entry.name : '', name => {
            if (name) {
              picks[index] = item(fit.sizeFor(byName(name), input));
              setSingle(picks[index]);
            } else picks.splice(index, 1);
          });
          if (entry) sizes(row, entry, index, null, value => {
            entry.size = value;
            setSingle(entry);
          });
        }
        return picks;
      }
      const entries = tab === 'sizes' ? pair : [single];
      models(fields, 0, entries[0].name, name => {
        setSingle(item(fit.sizeFor(byName(name), input)));
      });
      const row = node(fields, 'div', 'pick-pair');
      entries.forEach((entry, i) => {
        const group = node(row, 'div', 'pick-row');
        node(group, 'b', `pick-letter ${entries.length > 1 ? slotCls(i) : 'slot-a'}`, entries.length > 1 ? letters[i] : '码');
        const other = entries[1 - i];
        sizes(group, entry, i, other && other.size, size => {
          entry.size = size;
          if (tab === 'reverse') setPair(single);
          else single = Object.assign({}, pair[0]);
        });
      });
      return entries;
    }

    function row(table, label, results, text, valid) {
      const tr = node(table, 'tr');
      node(tr, 'th', '', label).scope = 'row';
      for (const r of results) {
        const cell = node(tr, 'td', '', text(r, r.best.s));
        if (valid && !valid(r.best)) cell.className = 'flagged';
      }
    }

    function scoreRow(table, label, results) {
      const tr = node(table, 'tr');
      node(tr, 'th', '', label).scope = 'row';
      for (const r of results) {
        const cell = node(tr, 'td');
        const score = (r.model.scores || []).find(s => s.l === label);
        if (!score) {
          cell.textContent = '—';
          continue;
        }
        node(cell, 'span', 'cg-score-val', `${score.v}/10`);
        const track = node(cell, 'span', 'cg-bar');
        const fill = node(track, 'i');
        fill.style.width = `${score.v * 10}%`;
      }
    }

    function grade(box, r) {
      const b = r.best;
      const label = b.fit === 'match' && r.auto === b ? '推荐' : compact[b.fit];
      node(box, 'span', `fit-mark mark-${b.fit}`, label);
    }

    function detail(box, r, label) {
      button(box, label, 'open-detail', () => {
        ui.openDetail(input, r.model, r.best.s.size);
      });
    }

    function tableFor(results) {
      const area = node(content, 'div', 'compare-card');
      const table = node(area, 'table', 'spec-grid');
      table.setAttribute('aria-label', '所选雪板规格与适配结果');
      const head = node(node(table, 'thead'), 'tr');
      node(head, 'th', 'cg-corner', '项目');
      results.forEach((r, i) => {
        const th = node(head, 'th', 'cg-col');
        th.scope = 'col';
        node(th, 'span', `cg-badge ${slotCls(i)}`, letters[i]);
        const stage = node(th, 'div', 'cg-stage');
        image(stage, r.model);
        node(th, 'small', 'cg-name', r.model.name);
        node(th, 'strong', '', r.best.s.size);
        grade(th, r);
      });
      const body = node(table, 'tbody');
      row(body, '适合体重', results, (_, s) => app.wRange(s), b => b.wIn);
      row(body, '最佳鞋码', results, (_, s) => app.euRange(s), b => b.euIn);
      row(body, '板腰 cm', results, (_, s) => s.waist, b => b.widthIn);
      row(body, '硬度', results, (_, s) => s.flex);
      if (tab === 'models') {
        row(body, '类型', results, r => r.model.isSplit ? '分离板' : '普通板');
        row(body, '定位', results, r => r.model.category);
        row(body, '板型', results, r => r.model.shape || '—');
        row(body, '轮廓', results, r => r.model.profile || '—');
      }
      row(body, '边刃 cm', results, (_, s) => s.effEdge);
      row(body, '侧切 m', results, (_, s) => s.sidecut);
      row(body, '站距 cm', results, (_, s) => s.stance);
      if (fit.stance(results[0].best.s, input.EU, input.setup)) {
        row(body, '单侧出界估算', results, (_, s) => `${fit.stance(s, input.EU, input.setup).max.toFixed(1)} cm`);
      }
      if (tab === 'models') {
        const scores = new Set();
        for (const r of results) for (const score of r.model.scores || []) scores.add(score.l);
        for (const label of scores) scoreRow(body, label, results);
      }
      const actions = node(body, 'tr', 'cg-actions-row');
      node(actions, 'th', '', '详情');
      results.forEach((r, i) => { detail(node(actions, 'td'), r, `查看 ${letters[i]}`); });
    }

    function pairSummary(results) {
      if (results.length < 2) {
        node(content, 'p', 'shop-tip', '这款只有一个尺码，可换一个型号或在「型号对比」中比较其他雪板。');
        return;
      }
      const a = results[0].best.s, b = results[1].best.s;
      const length = difference(a.len, b.len, '长', '短', 'cm');
      const waist = difference(a.waist * 10, b.waist * 10, '宽', '窄', 'mm');
      const edge = difference(a.effEdge, b.effEdge, '长', '短', 'cm');
      const grid = node(content, 'div', 'delta-grid');
      [['板长差', length], ['板腰差', waist], ['有效边刃', edge]].forEach(pairItem => {
        const tile = node(grid, 'div', 'delta-tile');
        node(tile, 'span', '', pairItem[0]);
        node(tile, 'b', '', pairItem[1]);
      });
      node(content, 'p', 'shop-tip', `B 与 A 相比，板长${length}，板腰${waist}，有效边刃${edge}。`);
    }

    function reverse(r) {
      const card = node(content, 'div', 'compare-card reverse-info');
      const s = r.best.s;
      const top = node(card, 'div', 'reverse-head');
      const stage = node(top, 'div', 'rev-stage');
      image(stage, r.model);
      const summary = node(top, 'div', 'rev-meta');
      node(summary, 'small', '', `${r.model.category} · ${r.model.audience}${r.model.isSplit ? ' · 分离板' : ''}`);
      node(summary, 'h3', '', `${r.model.name} ${s.size}`);
      if (r.model.tag) node(summary, 'p', 'rev-tag', r.model.tag);
      grade(summary, r);
      const specs = node(card, 'dl', 'rev-specs');
      const rows = [
        ['适合体重', app.wRange(s), r.best.wIn],
        ['最佳雪鞋', app.euRange(s), r.EU ? r.best.euIn : true],
        ['板腰宽度', `${s.waist} cm`, r.best.widthIn],
        ['板身硬度', s.flex, true],
        ['有效边刃', `${s.effEdge} cm`, true],
        ['参考站距', `${s.stance} cm`, true]
      ];
      for (const [key, value, ok] of rows) {
        const itemBox = node(specs, 'div', 'rev-spec-item' + (ok ? '' : ' is-flag'));
        node(itemBox, 'dt', '', key);
        node(itemBox, 'dd', '', value);
      }
      if (r.model.scores && r.model.scores.length) {
        const scoreBox = node(card, 'div', 'rev-scores');
        for (const sc of r.model.scores) {
          const line = node(scoreBox, 'div', 'rev-score-row');
          node(line, 'span', 'rev-sk', sc.l);
          const tr = node(line, 'span', 'rev-st');
          const fl = node(tr, 'i');
          fl.style.width = `${sc.v * 10}%`;
          node(line, 'b', 'rev-sv', `${sc.v}/10`);
        }
      }
      node(card, 'p', 'shop-tip', app.reason(r));
      if (r.manual && fit.eligible(r.auto)) {
        button(card, `改看同款 ${r.autoSize} · ${r.auto.fit === 'match' ? '推荐' : compact[r.auto.fit]} →`, 'rev-switch', () => {
          single.size = r.autoSize;
          setPair(single);
          render(tab, content);
        });
      }
      detail(card, r, '打开此尺码的完整结果 →');
    }

    function render(next, box) {
      tab = next;
      content = box;
      box.textContent = '';
      const tools = node(box, 'div', 'rider-line');
      node(tools, 'b', '', ui.bodyText(input));
      node(tools, 'small', '', `${app.levels[input.level]} · ${app.prefs[input.pref]}`);
      const min = fit.minWaistForEU(input.EU);
      if (min) node(box, 'p', 'shop-muted', `按当前雪鞋，建议板腰至少 ${min} cm。`);
      if (tab === 'reverse') node(box, 'p', 'shop-muted', '选择任意型号与尺码，即可快速核对与上方滑手数据的适配情况。');
      const results = controls().map(evaluate);
      if (tab === 'reverse') return reverse(results[0]);
      if (tab === 'sizes') pairSummary(results);
      if (tab === 'models' && results.length < 2) node(box, 'p', 'shop-tip', '请添加另一款型号，最多可同时比较三款。');
      tableFor(results);
      results.forEach((r, i) => {
        const p = node(box, 'p', 'shop-note');
        node(p, 'b', `note-badge ${slotCls(i)}`, letters[i]);
        node(p, 'span', '', app.reason(r));
      });
      node(box, 'p', 'shop-muted', '未单独列出的参数以 — 表示。');
    }
    function resume(rider) { if (rider) input = rider; }
    return { reset, render, resume };
  };
})(window);
