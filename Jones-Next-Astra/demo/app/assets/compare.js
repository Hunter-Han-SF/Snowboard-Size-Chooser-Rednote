/* 对比和反查都按当前滑手的数据重新调用 JonesFit，不保存派生的选码结论。 */
(function (root) {
  'use strict';
  const fit = root.JonesFit;
  const data = root.JONES_DATA;
  const byName = name => data.find(model => model.name === name);
  const item = r => ({ name: r.model.name, size: r.best.s.size });
  const compact = { match: '匹配', unknown: '待补鞋码', border: '需试穿', reject: '不建议' };
  const letters = ['A', 'B', 'C'];
  const flexScale = { Soft: '软', 'Med-Soft': '偏软', Medium: '中等', 'Med-Stiff': '偏硬', Stiff: '硬' };
  const round = n => Math.round(n * 10) / 10;
  const nameOf = model => model.displayName.replace(/^(Men’s|Women’s) /, '');
  const slot = i => `slot-${letters[i].toLowerCase()}`;
  const verdict = r => r.best.fit === 'match' && r.auto === r.best ? '推荐' : compact[r.best.fit];

  function neighbor(result) {
    const size = result.best.s;
    const others = result.rows.filter(b => b !== result.best);
    const distance = b => Math.abs(b.s.len - size.len);
    return result.alts[0] || result.border || others.sort((a, b) => distance(a) - distance(b))[0];
  }

  function difference(a, b, more, less, unit, scale = 1) {
    // 手册侧切半径精确到 0.01 m。先转为整数厘米再相减，保留 0.05 m 差值。
    const delta = unit === 'm' ? (Math.round(b * 100) - Math.round(a * 100)) / 100 : round((b - a) * scale);
    if (!delta) return '相同';
    return `${delta > 0 ? more : less} ${Math.abs(delta)} ${unit}`;
  }

  function scoreOf(r, label) {
    const score = (r.model.scores || []).find(s => s.l === label);
    return score && score.v;
  }

  // 每款只挑一个可核实的区别。只有全部参照板都有该项且最高值唯一，才在卡片上标出领先项。
  function highlights(results) {
    const notes = results.map(() => '');
    function mark(values, high, low) {
      function unique(value, label) {
        const index = values.indexOf(value);
        if (label && !notes[index] && index === values.lastIndexOf(value)) notes[index] = label;
      }
      unique(Math.max(...values), high);
      unique(Math.min(...values), low);
    }
    for (const score of results[0].model.scores || []) {
      const values = results.map(r => scoreOf(r, score.l));
      if (values.every(Number.isFinite)) mark(values, `${score.l}领先`);
    }
    const sizes = results.map(r => r.best.s);
    mark(sizes.map(s => Object.keys(flexScale).indexOf(s.flex)), '板身最硬', '板身最软');
    mark(sizes.map(s => s.waist), '板腰最宽', '板腰最窄');
    mark(sizes.map(s => s.effEdge), '有效边刃最长', '有效边刃最短');
    mark(sizes.map(s => s.len), '板身最长', '板身最短');
    return notes.map((note, i) => note || `板腰 ${sizes[i].waist} cm`);
  }

  root.JonesCompare = function (ui, app) {
    const { node, button, image } = ui;
    let input, picks, pair, single, tab, content;
    let baseline = 0, differencesOnly = false;
    let xray = false, depth = 59, previewPlayed = false;
    const optics = root.JonesXray;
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
      baseline = 0;
      xray = false;
      depth = 59;
      previewPlayed = false;
      differencesOnly = false;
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
      // 双码及反查保留正在查看的板。型号 A/B/C 由问卷顺序决定，手选尺码不占位。
      setSingle(origin ? item(origin) : item(fit.sizeFor(model, input)));
      const shortlist = (origin && origin.shortlist) || app.modelShortlist(input, model);
      picks = shortlist.map(item);
    }

    // 各入口仍以选择器的值和 change 事件为准，型号额外提供可搜索的列表。
    function picker(box, id, label, options, current, change) {
      const field = node(box, 'select', 'pick-overlay');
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
        if (active) (active.parentNode.querySelector('.model-target') || active).focus();
      });
      return field;
    }

    function modelPicker(box, index, current) {
      const options = data.map(m => ({
        label: `${m.displayName} · ${m.audience}${m.isSplit ? ' 分离板' : ''}`,
        value: m.name,
        disabled: tab === 'models' && picks.some((p, i) => i !== index && p.name === m.name)
      }));
      if (tab === 'models' && (index > 0 || !current)) options.unshift({ label: current ? '移除此型号' : '＋ 添加型号', value: '' });
      const field = picker(box, `compareModel${index}`, `型号 ${letters[index]}`, options, current, name => {
        if (!name) {
          picks.splice(index, 1);
          if (index === baseline) baseline = 0;
          else if (index < baseline) baseline--;
          return;
        }
        const next = item(fit.sizeFor(byName(name), input));
        if (tab === 'models') picks[index] = next;
        setSingle(next);
      });
      const trigger = node(box, 'button', 'model-target');
      trigger.type = 'button';
      const name = byName(current);
      trigger.setAttribute('aria-label', name ? `更换型号 ${letters[index]}，当前 ${name.displayName}` : `添加型号 ${letters[index]}`);
      ui.bindFinder(field, trigger);
    }

    function sizePicker(box, r, index) {
      const wrap = node(box, 'div', 'size-pick');
      const other = tab === 'sizes' && pair[1 - index];
      const options = r.rows.map(b => {
        const tag = r.auto === b && b.fit === 'match' ? '推荐' : compact[b.fit];
        return { value: b.s.size, disabled: other && other.size === b.s.size, label: `${b.s.size} · ${tag}` };
      });
      if (tab === 'sizes') node(wrap, 'b', 'slot-tag', letters[index]);
      if (tab === 'reverse') node(wrap, 'span', 'size-label', '当前尺码');
      node(wrap, 'strong', '', r.best.s.size);
      node(wrap, 'i', 'down');
      node(wrap, 'span', `fit-mark mark-${r.best.fit}`, verdict(r));
      picker(wrap, `compareSize${index}`, `尺码 ${letters[index]}`, options, r.best.s.size, size => {
        if (tab === 'models') {
          picks[index].size = size;
          setSingle(picks[index]);
        } else if (tab === 'reverse') {
          single.size = size;
          setPair(single);
        } else {
          pair[index].size = size;
          single = Object.assign({}, pair[0]);
        }
      });
    }

    function modelStage(box, model, index, highlight) {
      const wrap = node(box, 'div', 'model-pick');
      const stage = node(wrap, 'div', 'board-stage');
      image(stage, model);
      if (tab === 'models') node(stage, 'b', 'slot-tag', letters[index]);
      const copy = node(wrap, 'div', 'board-caption');
      node(copy, 'small', '', `${model.audience} · ${model.category}`);
      const title = node(copy, 'h3', 'cg-name', tab === 'models' ? nameOf(model) : model.displayName);
      if (tab === 'reverse') node(title, 'span', 'visually-hidden', ` ${single.size}`);
      if (tab !== 'models' && model.tag) node(copy, 'p', 'board-tag', model.tag);
      if (highlight) node(wrap, 'span', 'board-highlight', highlight);
      node(wrap, 'i', 'finder-icon').setAttribute('aria-hidden', 'true');
      modelPicker(wrap, index, model.name);
    }

    function detail(box, r, label) {
      button(box, label, 'open-detail', () => ui.openDetail(input, r.model, r.best.s.size));
    }

    function scanLineup(box, results, updatePreview) {
      const frame = node(box, 'div', 'xr-frame xr-comparison');
      const titles = node(frame, 'div', 'xr-columns');
      const models = results.map(r => r.model);
      models.forEach((model, i) => {
        const cell = node(titles, 'div', `model-pick ${slot(i)}`);
        node(cell, 'b', 'slot-tag', letters[i]);
        const shared = models.some(m => m !== model && nameOf(m) === nameOf(model));
        node(cell, 'h3', 'cg-name', shared ? `${model.audience} ${nameOf(model)}` : nameOf(model));
        node(cell, 'i', 'finder-icon').setAttribute('aria-hidden', 'true');
        modelPicker(cell, i, model.name);
      });
      optics.scanner(node(frame, 'div', 'xr-stage'), models, depth, value => {
        depth = value;
        updatePreview(value);
      }, true);
      const sizes = node(frame, 'div', 'xr-columns');
      results.forEach((r, i) => { sizePicker(node(sizes, 'div', slot(i)), r, i); });
      if (models.some(m => optics.packages[m.name])) node(box, 'p', 'shop-muted', '套装展示对应单板构造');
    }

    function scanToggle(box, results) {
      const title = results.length > 1 ? '结构透视对比' : '结构透视';
      const toggle = button(box, '', 'xr-toggle', () => {
        xray = !xray;
        render(tab, content);
        content.querySelector('.xr-toggle').focus();
      });
      toggle.setAttribute('role', 'switch');
      toggle.setAttribute('aria-label', title);
      toggle.setAttribute('aria-checked', String(xray));
      const sample = optics.preview(toggle, results.map(r => r.model));
      const caption = node(toggle, 'span', 'xr-caption');
      node(caption, 'strong', '', title);
      const hint = results.length > 1 ? `${results.length} 款同步扫描 · 查看板芯` : '扫描查看板芯与层压';
      const state = node(caption, 'small', '', hint);
      node(toggle, 'span', 'xr-action', xray ? '收起' : '开启');
      if (!xray && !previewPlayed) {
        toggle.classList.add('xr-intro');
        previewPlayed = true;
      }
      return value => {
        sample.style.setProperty('--cut', `${value}%`);
        state.textContent = `拖动扫描线 · ${Math.round(value)}%`;
      };
    }

    function lineup(box, results) {
      const multi = tab === 'models';
      const updatePreview = multi && scanToggle(box, results);
      if (multi && xray) scanLineup(box, results, updatePreview);
      else standardLineup(box, results, multi);
      if (multi && results.length < 3) {
        const add = node(box, 'div', 'add-board', results.length === 1 ? '＋ 添加型号开始对比' : '＋ 添加第三款');
        modelPicker(add, results.length, '');
      }
      if (!multi && results.length === 1) {
        node(box, 'p', 'shop-tip', '这款只有一个尺码，可换一个型号或在「型号对比」中比较其他雪板。');
      }
    }

    function standardLineup(box, results, multi) {
      if (!multi) modelStage(box, results[0].model, 0);
      const group = node(box, 'div', multi ? 'lineup' : 'pair-picks');
      const highlightsBySlot = multi && results.length > 1 ? highlights(results) : [];
      results.forEach((r, i) => {
        const column = node(group, 'div', `board-column ${slot(i)}`);
        if (multi) modelStage(column, r.model, i, highlightsBySlot[i]);
        sizePicker(column, r, i);
      });
    }

    function pairSummary(box, results) {
      const a = results[0].best.s, b = results[1].best.s;
      const panel = node(box, 'div', 'shop-tip pair-summary');
      node(panel, 'p', '', `B ${b.size} 相比 A ${a.size}`);
      const grid = node(panel, 'div', 'delta-grid');
      for (const [name, value] of [
        ['板长', difference(a.len, b.len, '长', '短', 'cm')],
        ['板腰', difference(a.waist, b.waist, '宽', '窄', 'mm', 10)],
        ['有效边刃', difference(a.effEdge, b.effEdge, '长', '短', 'cm')]
      ]) {
        const tile = node(grid, 'div');
        node(tile, 'small', '', name);
        node(tile, 'b', '', value);
      }
      if ((a.len - b.len) * (a.waist - b.waist) < 0 || a.len === b.len) {
        const note = app.widthTradeoff(a, b);
        if (note) node(panel, 'div', 'pair-tradeoff', `${note}。`);
      }
    }

    function meter(box, value, max) {
      const track = node(box, 'span', 'meter');
      track.setAttribute('aria-hidden', 'true');
      node(track, 'i').style.width = `${value * 100 / max}%`;
    }

    function toolbar(box, results) {
      const bar = node(box, 'div', 'compare-options');
      if (tab === 'models') {
        const source = node(bar, 'div', 'base-pick');
        node(source, 'span', '', '对比基准');
        node(source, 'b', `slot-tag ${slot(baseline)}`, letters[baseline]);
        node(source, 'i', 'down');
        const options = results.map((r, i) => ({ value: i, label: `${letters[i]} · ${r.model.displayName} ${r.best.s.size}` }));
        picker(source, 'compareBase', '对比基准', options, baseline, value => { baseline = Number(value); });
      } else node(bar, 'b', '', '双码明细');
      const toggle = button(bar, '只看差异', 'diff-toggle', () => {
        differencesOnly = !differencesOnly;
        toggle.setAttribute('aria-pressed', String(differencesOnly));
        filterRows();
      });
      toggle.setAttribute('aria-pressed', String(differencesOnly));
    }

    function filterRows() {
      const filtering = differencesOnly && content.querySelector('.diff-toggle');
      for (const section of content.querySelectorAll('.spec-section')) {
        for (const row of section.querySelectorAll('.is-equal')) row.hidden = !!filtering;
        section.hidden = !!filtering && !section.querySelector('tr.is-different');
      }
      const empty = content.querySelector('.same-specs');
      empty.hidden = !filtering || !!content.querySelector('tr.is-different');
    }

    function tableHead(table, results) {
      const multi = tab === 'models';
      const cols = node(table, 'colgroup');
      node(cols, 'col', 'spec-label');
      for (let i = 0; i < results.length; i++) node(cols, 'col');
      const head = node(table, 'thead');
      const top = node(node(head, 'tr'), 'th', 'compare-top');
      top.colSpan = results.length + 1;
      lineup(top, results);
      if (!multi && results.length > 1) pairSummary(top, results);
      if (results.length > 1) toolbar(top, results);
      const keys = node(head, 'tr', 'compare-keys');
      node(keys, 'th', '', '项目').scope = 'col';
      results.forEach((r, i) => {
        const th = node(keys, 'th', slot(i));
        th.scope = 'col';
        const key = node(th, 'div', 'col-key');
        node(key, 'b', 'slot-tag', letters[i]);
        node(key, 'span', '', r.best.s.size);
        if (multi) {
          const name = nameOf(r.model);
          const shared = results.some(other => other !== r && nameOf(other.model) === name);
          node(th, 'small', '', shared ? `${r.model.audience} ${name}` : name);
        }
      });
    }

    function specValue(td, value, index, reference, delta) {
      node(td, 'span', '', String(value));
      if (!delta || reference == null || !Number.isFinite(+value) || !Number.isFinite(+reference)) return;
      if (index === baseline) {
        node(td, 'small', 'spec-delta reference', '基准');
        return;
      }
      const change = difference(reference, value, ...delta);
      node(td, 'small', 'spec-delta', change === '相同' ? `同 ${letters[baseline]}` : change);
    }

    function specRow(body, results, label, values, options) {
      const same = new Set(values).size === 1;
      const tr = node(body, 'tr', same ? 'is-equal' : 'is-different');
      const th = node(tr, 'th', '', label);
      th.scope = 'row';
      if (options.unit) node(th, 'small', '', options.unit);
      const scores = options.score ? values.filter(Number.isFinite) : [];
      const leading = new Set(scores).size > 1 ? Math.max(...scores) : null;
      const delta = tab === 'models' && !same && options.delta;
      values.forEach((v, i) => {
        const td = node(tr, 'td', slot(i));
        if (v == null) { td.textContent = '—'; return; }
        if (options.invalid && options.invalid(results[i].best)) td.classList.add('flagged');
        if (options.score) {
          if (v === leading) td.classList.add('is-leading');
          node(td, 'span', 'score-value', `${v}/10`);
          meter(td, v, 10);
        } else if (options.flex) {
          node(td, 'span', '', flexScale[v] || v);
          if (flexScale[v]) meter(td, Object.keys(flexScale).indexOf(v) + 1, 5);
        } else specValue(td, v, i, values[baseline], delta);
      });
    }

    function structureRows(body, results) {
      body.classList.add('xr-section');
      const specs = results.map(r => optics.spec(r.model));
      function add(label, read) {
        const values = specs.map(read);
        if (values.some(Boolean)) specRow(body, results, label, values, {});
      }
      add('板头', optics.contour);
      add('板芯', s => s.core);
      add('层压', s => s.fiber);
      add('弦梁', s => s.stringer ? '碳纤 / 亚麻' : null);
      add('插片', s => s.koroyd ? 'Koroyd' : null);
      add('齿状刃', s => s.traction);
      add('锥度', s => s.taper);
      add('桥接', s => s.bridge ? '无螺栓' : null);
      add('粉雪孔', s => s.floatPack ? 'Float' : null);
      add('导流槽', s => s.hull ? 'Speed Hull' : null);
      add('底材', s => s.base);
    }

    function specSections(table, results) {
      const multi = tab === 'models';
      let body;
      function section(title, note) {
        body = node(table, 'tbody', 'spec-section');
        const th = node(node(body, 'tr'), 'th', 'spec-section-title');
        th.colSpan = results.length + 1;
        th.scope = 'rowgroup';
        node(th, 'b', '', title);
        if (note) node(th, 'span', '', note);
      }
      // 以显示值判定差异，保留带 + 的开放区间和双侧切半径原文。
      function row(label, read, options = {}) {
        specRow(body, results, label, results.map(r => read(r, r.best.s)), options);
      }

      function checks() {
        section('适配范围', input.EU ? `体重 ${input.W} kg · EU ${input.EU}` : '未填鞋码，板宽待确认');
        row('体重', (_, s) => app.wRange(s).replace(' kg', ''), { unit: 'kg', invalid: b => !b.wIn });
        row('雪鞋', (_, s) => app.euRange(s).replace('EU ', ''), { unit: 'EU', invalid: b => !b.euIn });
      }
      if (multi && xray) {
        section('构造差异速览', '示意图等高 · 尺码见下表');
        structureRows(body, results);
      }
      if (!multi) checks();
      section('板身规格', multi && results.length > 1 ? `差值相对 ${letters[baseline]} · ${results[baseline].best.s.size}` : '');
      row('板长', (_, s) => s.len, { unit: 'cm', delta: ['长', '短', 'cm'] });
      row('板腰', (_, s) => s.waist, { unit: 'cm', delta: ['宽', '窄', 'mm', 10], invalid: b => !b.widthIn });
      row('硬度', (_, s) => s.flex, { flex: true });
      row('有效边刃', (_, s) => s.effEdge, { unit: 'cm', delta: ['长', '短', 'cm'] });
      if (multi) {
        const scores = new Set();
        for (const r of results) for (const score of r.model.scores || []) scores.add(score.l);
        if (scores.size) section('地形评分', '同项高分加亮 · 满分 10');
        for (const label of scores) row(label, r => scoreOf(r, label), { score: true });
        checks();
      }
      section('设计与站姿');
      if (multi) {
        row('类型', r => r.model.isSplit ? '分离板' : '普通板');
        row('定位', r => r.model.category);
        row('板型', r => r.model.shape === '指向' ? '指向型' : r.model.shape);
        row('轮廓', r => r.model.profile && r.model.profile.replace(/^指向型?\s*/, '指向 ').replace(/\s*\/\s*/, ' / '));
      }
      row('侧切', (_, s) => s.sidecut, { unit: 'm', delta: ['大', '小', 'm'] });
      row('参考站距', (_, s) => s.stance, { unit: 'cm', delta: ['宽', '窄', 'cm'] });
      if (results[0].stanceInfo) {
        if (input.setup.span) row('填写站距', r => r.stanceInfo.span, { unit: 'cm' });
        row('单侧出界估算', r => r.assessment.uncertainSpan ? null : r.stanceInfo.max.toFixed(1), { unit: 'cm', delta: ['多', '少', 'cm'] });
      }
    }

    function tableFor(results) {
      const table = node(content, 'table', 'spec-grid');
      table.setAttribute('aria-label', '所选雪板规格与适配结果');
      tableHead(table, results);
      specSections(table, results);
      const foot = node(table, 'tfoot');
      const same = node(node(foot, 'tr'), 'td', 'same-specs', '当前可比参数均相同');
      same.colSpan = results.length + 1;
      const actions = node(foot, 'tr', 'cg-actions-row');
      node(actions, 'th', '', '详情');
      results.forEach((r, i) => { detail(node(actions, 'td', slot(i)), r, `查看 ${letters[i]}`); });
      filterRows();
    }

    function fitChecks(card, r) {
      const b = r.best, s = b.s;
      const checks = node(card, 'section', 'library-card fit-checks');
      node(checks, 'h3', '', '逐项核对');
      function check(name, value, range, status, state) {
        const line = node(checks, 'div', 'fit-check');
        node(line, 'span', '', name);
        const text = node(line, 'div');
        node(text, 'b', '', value);
        node(text, 'small', '', range);
        node(line, 'span', `fit-mark mark-${state}`, status);
      }
      const weightDirection = r.W < s.wMin ? '低' : '高';
      const weight = b.wIn ? '范围内' : `${weightDirection} ${round(b.wGap)} kg`;
      check('体重', `${r.W} kg`, `适合 ${app.wRange(s)}`, weight, b.wIn ? 'match' : 'reject');
      const range = `最佳 ${app.euRange(s)}`;
      const waist = `${s.waist} cm`;
      if (!r.EU) {
        check('雪鞋', '未填写', range, '待确认', 'unknown');
        check('板腰', waist, '需补填雪鞋欧码', '待确认', 'unknown');
        return;
      }
      let shoe = 'match';
      if (!b.euIn) shoe = b.euGap <= .5 ? 'border' : 'reject';
      check('雪鞋', `EU ${r.EU}`, range, b.euIn ? '范围内' : `差 ${b.euGap} 码`, shoe);
      if (r.widthMin) check('板腰', waist, `建议至少 ${r.widthMin} cm`, b.widthIn ? '达标' : `窄 ${round(b.widthGap * 10)} mm`, b.widthIn ? 'match' : 'reject');
      else check('板腰', waist, '按手册雪鞋范围核对', '无额外限制', 'unknown');
    }

    function reverse(r) {
      const card = node(content, 'div', 'reverse-info');
      const b = r.best, s = b.s;
      modelStage(card, r.model, 0);
      sizePicker(card, r, 0);
      const verdictBox = node(card, 'div', `rev-verdict mark-${b.fit}`);
      node(verdictBox, 'p', '', app.reason(r));
      if (r.manual && fit.eligible(r.auto)) {
        button(verdictBox, `改看同款 ${r.autoSize} · ${r.auto.fit === 'match' ? '推荐' : compact[r.auto.fit]} →`, 'rev-switch', () => {
          single.size = r.autoSize;
          setPair(single);
          render(tab, content);
        });
      }
      fitChecks(card, r);
      detail(card, r, '查看完整选码结果 →');
      const specs = node(card, 'section', 'library-card');
      node(specs, 'h3', '', '板身参数');
      const grid = node(specs, 'dl', 'rev-specs');
      for (const [key, value] of [['板身硬度', flexScale[s.flex] || s.flex], ['有效边刃', `${s.effEdge} cm`], ['侧切半径', `${s.sidecut} m`], ['参考站距', `${s.stance} cm`]]) {
        const part = node(grid, 'div');
        node(part, 'dt', '', key);
        node(part, 'dd', '', value);
      }
      for (const sc of r.model.scores || []) {
        const line = node(specs, 'div', 'rev-score-row');
        node(line, 'span', '', sc.l);
        meter(line, sc.v, 10);
        node(line, 'b', '', `${sc.v}/10`);
      }
    }

    function render(next, box) {
      if (next !== tab) { baseline = 0; differencesOnly = false; }
      tab = next;
      content = box;
      box.textContent = '';
      const tools = node(box, 'div', 'rider-line');
      node(tools, 'b', '', ui.bodyText(input));
      node(tools, 'small', '', `${app.levels[input.level]} · ${app.prefs[input.pref]}`);
      if (tab === 'reverse') return reverse(evaluate(single));
      const min = fit.minWaistForEU(input.EU);
      if (min) node(tools, 'span', '', `建议板腰至少 ${min} cm`);
      const results = (tab === 'models' ? picks : pair).map(evaluate);
      if (!results.length) {
        const empty = node(box, 'div', 'compare-empty');
        const picture = node(empty, 'img');
        picture.alt = '';
        picture.src = './assets/home/no-match.svg';
        node(empty, 'h3', '', '没有同时符合条件的板款');
        node(empty, 'p', 'shop-tip', '请核对体重、鞋码和板种，也可以手动添加型号查看规格。');
        modelPicker(node(empty, 'div', 'add-board', '＋ 手动添加型号'), 0, '');
        return;
      }
      tableFor(results);
      const notes = node(box, 'section', 'library-card compare-notes');
      node(notes, 'h3', '', '选码依据');
      const reasons = new Map();
      results.forEach((r, i) => {
        const reason = app.reason(r);
        if (!reasons.has(reason)) reasons.set(reason, []);
        reasons.get(reason).push(i);
      });
      for (const [reason, indexes] of reasons) {
        const p = node(notes, 'p', 'shop-note');
        for (const i of indexes) node(p, 'b', `slot-tag ${slot(i)}`, letters[i]);
        node(p, 'span', '', reason);
      }
      if (tab === 'models' && (xray || results.some(r => !r.model.scores || r.model.isSplit !== results[0].model.isSplit))) {
        node(box, 'p', 'shop-muted', '— 表示手册未列出该项，未参与评分比较。');
      }
    }
    function resume(rider) { if (rider) input = rider; }
    return { reset, render, resume };
  };
})(window);
