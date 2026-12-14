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

    function select(box, id, label, options, current, change) {
      const field = node(box, 'select', 'pick-field');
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
      select(box, `compareModel${index}`, `型号 ${letters[index]}`, options, current, change);
    }

    function sizes(box, entry, index, other, change) {
      const r = evaluate(entry);
      const options = r.rows.map(b => ({ value: b.s.size, disabled: other === b.s.size,
        label: `${b.s.size} · ${compact[b.fit]}${r.auto === b && fit.eligible(b) ? ' ★' : ''}` }));
      select(box, `compareSize${index}`, `尺码 ${letters[index]}`, options, r.best.s.size, change);
    }

    function controls() {
      const fields = node(content, 'div', 'pick-list');
      if (tab === 'models') {
        for (let index = 0; index < Math.min(picks.length + 1, 3); index++) {
          const entry = picks[index];
          const row = node(fields, 'div', 'pick-row');
          node(row, 'b', 'pick-letter', letters[index]);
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
        node(group, 'b', 'pick-letter', entries.length > 1 ? letters[i] : '码');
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

    function grade(box, r) {
      const b = r.best;
      node(box, 'span', `fit-mark mark-${b.fit}`, compact[b.fit]);
    }

    function detail(box, r, label) {
      button(box, label, 'open-detail', () => {
        ui.close();
        app.details(input, r.model, r.best.s.size);
      });
    }

    function tableFor(results) {
      const area = node(content, 'div', 'compare-card');
      const table = node(area, 'table', 'spec-grid');
      table.setAttribute('aria-label', '所选雪板规格与适配结果');
      const head = node(node(table, 'thead'), 'tr');
      node(head, 'th', '', '项目');
      results.forEach((r, i) => {
        const th = node(head, 'th');
        th.scope = 'col';
        image(th, r.model);
        node(th, 'small', '', `${letters[i]} · ${r.model.name}`);
        node(th, 'strong', '', r.best.s.size);
        grade(th, r);
      });
      const body = node(table, 'tbody');
      row(body, '适合体重', results, (_, s) => app.wRange(s), b => b.wIn);
      row(body, '最佳鞋码', results, (_, s) => app.euRange(s), b => b.euIn);
      row(body, '板腰 cm', results, (_, s) => s.waist, b => b.widthIn);
      row(body, '硬度', results, (_, s) => s.flex);
      row(body, '类型', results, r => r.model.isSplit ? '分离板' : '普通板');
      row(body, '定位', results, r => r.model.category);
      row(body, '板型', results, r => r.model.shape || '—');
      row(body, '轮廓', results, r => r.model.profile || '—');
      row(body, '边刃 cm', results, (_, s) => s.effEdge);
      row(body, '侧切 m', results, (_, s) => s.sidecut);
      row(body, '站距 cm', results, (_, s) => s.stance);
      if (fit.stance(results[0].best.s, input.EU, input.setup)) {
        row(body, '单侧出界估算', results, (_, s) => `${fit.stance(s, input.EU, input.setup).max.toFixed(1)} cm`);
      }
      if (tab === 'models') {
        const scores = new Set();
        for (const r of results) for (const score of r.model.scores || []) scores.add(score.l);
        for (const label of scores) {
          row(body, label, results, r => {
            const score = (r.model.scores || []).find(s => s.l === label);
            return score ? `${score.v}/10` : '—';
          });
        }
      }
      row(body, '手册页码', results, r => r.model.page);
      const actions = node(body, 'tr');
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
      node(content, 'p', 'shop-tip', `B 与 A 相比，板长${length}，板腰${waist}，有效边刃${edge}。`);
    }

    function reverse(r) {
      const card = node(content, 'div', 'compare-card reverse-info');
      const s = r.best.s;
      const top = node(card, 'div', 'reverse-head');
      image(top, r.model);
      const summary = node(top, 'div');
      node(summary, 'small', '', `手册第 ${r.model.page} 页 · ${r.model.audience}`);
      node(summary, 'h3', '', `${r.model.name} ${s.size}`);
      grade(summary, r);
      const specs = node(card, 'dl');
      const rows = [['适合体重', app.wRange(s)], ['最佳雪鞋', app.euRange(s)], ['板腰', `${s.waist} cm`],
        ['硬度', s.flex], ['参考站距', `${s.stance} cm`]];
      for (const [key, value] of rows) {
        node(specs, 'dt', '', key);
        node(specs, 'dd', '', value);
      }
      node(card, 'p', 'shop-tip', app.reason(r));
      if (r.manual && fit.eligible(r.auto)) {
        button(card, `改看同款 ${r.autoSize} · ${compact[r.auto.fit]}`, 'text-action', () => {
          single.size = r.autoSize;
          setPair(single);
          render(tab, content);
        });
      }
      detail(card, r, '打开此尺码的完整结果');
    }

    function render(next, box) {
      tab = next;
      content = box;
      box.textContent = '';
      const tools = node(box, 'div', 'rider-line');
      node(tools, 'b', '', ui.bodyText(input));
      node(tools, 'small', '', `${app.levels[input.level]} · ${app.prefs[input.pref]}`);
      const min = fit.minWaistForEU(input.EU);
      if (min) node(box, 'p', 'shop-muted', `按当前雪鞋，指南建议板腰至少 ${min} cm。`);
      if (tab === 'reverse') node(box, 'p', 'shop-muted', '选择看到的型号和尺码，查看手册适用范围，并核对上方数据。');
      const results = controls().map(evaluate);
      if (tab === 'reverse') return reverse(results[0]);
      if (tab === 'sizes') pairSummary(results);
      if (tab === 'models' && results.length < 2) node(box, 'p', 'shop-tip', '请添加另一款型号，最多可同时比较三款。');
      tableFor(results);
      results.forEach((r, i) => {
        node(box, 'p', 'shop-note', `${letters[i]}　${app.reason(r)}`);
      });
      node(box, 'p', 'shop-muted', '★ 表示当前条件下的自动选码。手册未列出的项目用 — 表示。');
    }
    return { reset, render };
  };
})(window);
