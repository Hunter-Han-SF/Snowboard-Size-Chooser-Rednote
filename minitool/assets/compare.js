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
    const { node, button } = ui;
    const { icon, pair: faces } = root.JonesUI;
    const $ = id => document.getElementById(id);
    let input, picks, pair, single, tab, content;
    let baseline = 0, differencesOnly = false, showSpecs = false;
    let mode = 'scan', xray = false, depth = 59, previewPlayed = false;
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

    const copy = rows => rows.map(entry => ({ name: entry.name, size: entry.size }));
    let origin, initialTab, explicit, customPair, pairOrigin;
    function recommended() {
      const model = origin ? origin.model : app.model();
      return ((origin && origin.shortlist) || app.modelShortlist(input, model)).map(item);
    }
    function initialBoard() {
      return origin ? item(origin) : item(fit.sizeFor(app.model(), input));
    }
    function restoreChoices() {
      const saved = ui.savedComparison();
      picks = saved.models ? copy(saved.models) : recommended();
      // 从评论打开某款，或从结果页明确要求对照当前款时，优先使用入口指定的板。
      const requested = explicit || initialBoard();
      const specific = initialTab === 'sizes' && origin && origin !== pairOrigin;
      customPair = !!saved.sizes && !explicit && (!specific ||
        (saved.sizes[0].name === requested.name && (!origin.manual || saved.sizes.some(p => p.size === requested.size))));
      if (customPair) {
        pair = copy(saved.sizes);
        single = Object.assign({}, pair[0]);
      } else setSingle(requested);
    }
    function reset(rider, result, selected, firstTab) {
      input = rider;
      origin = result;
      initialTab = firstTab;
      explicit = selected && selected.length === 1 ? selected[0] : null;
      baseline = 0;
      xray = false;
      mode = 'scan';
      showSpecs = false;
      depth = 59;
      previewPlayed = false;
      differencesOnly = false;
      // 收藏中主动勾选的组合成为该组的新选择，评论回流的单款只用于本次反查。
      if (selected && selected.length > 1) {
        const sameBoard = selected[0].name === selected[1].name;
        if (sameBoard) pairOrigin = null;
        ui.saveComparison(sameBoard ? 'sizes' : 'models', selected);
      }
      restoreChoices();
    }
    function remember() {
      if (tab === 'models') ui.saveComparison('models', picks);
      else {
        explicit = null;
        pairOrigin = origin;
        customPair = true;
        ui.saveComparison('sizes', pair);
      }
    }
    function loaded(rider) {
      if (!content || !content.parentNode) return;
      input = rider;
      // 先恢复已存列。查找器还持有原选择器，等它提交本次改动或取消后再替换 DOM。
      const modal = [$('shareView'), $('modelFinder')].find(el => !el.hidden);
      if (modal) {
        if (modal.id === 'modelFinder' && tab === 'models') {
          restoreChoices();
          baseline = 0;
        }
        const observer = new MutationObserver(() => {
          observer.disconnect();
          loaded(input);
        });
        observer.observe(modal, { attributes: true, attributeFilter: ['hidden'] });
        return;
      }
      const focus = document.activeElement;
      const box = focus && focus.closest('.model-pick, .add-board');
      const field = box && box.querySelector('select');
      const id = field && field.id;
      restoreChoices();
      baseline = 0;
      render(tab, content.parentNode);
      if (id) {
        const target = $(id) && $(id).parentNode.querySelector('.model-target');
        (target || $('shopBack')).focus();
      }
    }
    function updateStatus() {
      const label = $('comparisonStatus');
      if (label) label.textContent = ui.comparisonStatus();
    }
    function memoryBar(box) {
      const models = tab === 'models';
      if (!(models ? ui.savedComparison().models : customPair)) return;
      const bar = node(box, 'div', 'compare-memory');
      const label = node(bar, 'span', '', ui.comparisonStatus());
      label.id = 'comparisonStatus';
      label.setAttribute('role', 'status');
      const reset = button(bar, models ? '恢复推荐' : '恢复默认', '', () => {
        ui.saveComparison(models ? 'models' : 'sizes', null);
        if (models) picks = recommended();
        else {
          customPair = false;
          pairOrigin = null;
          setSingle(initialBoard());
        }
        baseline = 0;
        differencesOnly = false;
        xray = showSpecs = false;
        render(tab, content.parentNode);
        $('shopBody').scrollTop = 0;
        const target = content.querySelector('.model-target');
        if (target) target.focus();
      });
      reset.id = 'resetComparison';
      reset.insertAdjacentHTML('afterbegin', icon('rotate-ccw', 15));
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
        if (id !== 'compareBase') remember();
        render(tab, content.parentNode);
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
        if (tab === 'models') {
          // 慢读取时，刚选的型号可能已在恢复的列表中。移动该列并保留原尺码，防止重复。
          const existing = picks.findIndex(p => p.name === name);
          if (existing >= 0) {
            const previous = picks.splice(existing, 1)[0];
            picks.splice(index, 0, previous);
            return;
          }
        }
        const next = item(fit.sizeFor(byName(name), input));
        if (tab === 'models') picks[Math.min(index, picks.length)] = next;
        if (tab !== 'models' || !customPair) setSingle(next);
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
      wrap.insertAdjacentHTML('beforeend', icon('chevron-down', 14));
      node(wrap, 'span', `fit-mark mark-${r.best.fit}`, verdict(r));
      return picker(wrap, `compareSize${index}`, `尺码 ${letters[index]}`, options, r.best.s.size, size => {
        if (tab === 'models') {
          picks[index].size = size;
          if (!customPair) setSingle(picks[index]);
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
      const decks = faces(model);
      decks.classList.add('tool-board');
      stage.appendChild(decks);
      if (tab === 'models') node(stage, 'b', 'slot-tag', letters[index]);
      const copy = node(wrap, 'div', 'board-caption');
      node(copy, 'small', '', model.audience + '　/　' + model.category);
      const name = nameOf(model);
      const title = node(copy, 'h3', 'cg-name');
      if (tab === 'reverse') node(title, 'span', 'visually-hidden', model.displayName.slice(0, -name.length));
      node(title, 'span', '', name);
      if (tab === 'reverse') node(title, 'span', 'visually-hidden', ' ' + single.size);
      if (tab !== 'models') {
        title.classList.toggle('long', name.length > 12);
        title.insertAdjacentHTML('beforeend', icon('chevron-down', 18));
        if (tab === 'reverse' && model.profile) node(copy, 'p', 'board-tag', model.profile);
      }
      if (highlight) node(wrap, 'span', 'board-highlight visually-hidden', highlight);
      modelPicker(wrap, index, model.name);
      return wrap;
    }

    function detail(box, r, label) {
      button(box, label, 'open-detail', () => ui.openDetail(input, r.model, r.best.s.size));
    }

    function scanLineup(box, results, updatePreview) {
      const frame = node(box, 'div', 'xr-frame xr-comparison');
      const stage = node(frame, 'div', 'xr-stage');
      const titles = node(frame, 'div', 'xr-columns');
      const models = results.map(r => r.model);
      models.forEach((model, i) => {
        const cell = node(titles, 'div', `model-pick ${slot(i)}`);
        node(cell, 'b', 'visually-hidden', letters[i]);
        const shared = models.some(m => m !== model && nameOf(m) === nameOf(model));
        node(cell, 'h3', 'cg-name', shared ? `${model.audience} ${nameOf(model)}` : nameOf(model));
        cell.insertAdjacentHTML('beforeend', icon('chevron-down', 13));
        modelPicker(cell, i, model.name);
      });
      const control = optics.scanner(stage, models, depth, value => {
        depth = value;
        updatePreview(value);
      }, true);
      const modes = node(box, 'div', 'xr-tabs');
      box.insertBefore(modes, frame);
      const choose = value => {
        mode = value;
        stage.dataset.mode = mode;
        control.slider.hidden = mode !== 'scan';
        for (const tab of modes.children) tab.setAttribute('aria-pressed', String(tab.dataset.mode === mode));
      };
      for (const opt of [['scan', '上下扫描'], ['half', '中缝半剖'], ['full', '全板透视']]) {
        button(modes, opt[1], '', () => choose(opt[0])).dataset.mode = opt[0];
      }
      choose(mode);
      const sizes = node(frame, 'div', 'xr-columns');
      results.forEach((r, i) => { sizePicker(node(sizes, 'div', slot(i)), r, i); });
      if (models.some(m => optics.packages[m.name])) node(box, 'p', 'shop-muted', '套装展示对应单板构造');
    }

    function scanToggle(box, results) {
      const title = results.length > 1 ? '结构透视对比' : '结构透视';
      const toggle = button(box, '', 'xr-toggle', () => {
        xray = !xray;
        render(tab, content.parentNode);
        content.querySelector('.xr-toggle').focus();
        if (xray) $('shopBody').scrollTop = 0;
      });
      toggle.setAttribute('role', 'switch');
      toggle.setAttribute('aria-label', title);
      toggle.setAttribute('aria-checked', String(xray));
      const sample = optics.preview(toggle, results.map(r => r.model));
      const caption = node(toggle, 'span', 'xr-caption');
      if (!xray) caption.innerHTML = icon('scan-line', 20);
      node(caption, 'strong', '', xray ? (results.length === 3 ? '三板同步扫描' : results.length === 2 ? '双板同步扫描' : '单板扫描') : title);
      const hint = results.length > 1 ? `${results.length} 款同步扫描 · 查看板芯` : '扫描查看板芯与层压';
      const state = node(caption, 'small', 'visually-hidden', hint);
      if (xray && results.length > 1) node(toggle, 'span', 'xr-sync').innerHTML = icon('link', 15) + '已同步';
      const action = node(toggle, 'span', 'xr-action', xray ? '收起' : '开启');
      if (!xray) action.insertAdjacentHTML('beforeend', icon('arrow-right', 17));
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
      if (multi && xray) scanLineup(box, results, scanToggle(box, results));
      else standardLineup(box, results, multi);
      if (multi && results.length < 3) {
        const add = node(box, 'div', 'add-board', results.length === 1 ? '＋ 添加型号开始对比' : '＋ 添加第三款');
        modelPicker(add, results.length, '');
      }
      memoryBar(box);
      if (multi && results.length >= 2) {
        const share = button(box, '', 'lineup-share', () => app.shareLineup(results, share));
        share.id = 'shareLineup';
        share.innerHTML = icon('share', 17) + '分享型号对比卡<span>自选排名与尺码</span>' + icon('chevron-right', 15);
      }
      if (!multi && results.length === 1) {
        node(box, 'p', 'shop-tip', '这款只有一个尺码，可换一个型号或在「型号对比」中比较其他雪板。');
      }
    }

    function standardLineup(box, results, multi) {
      const group = node(box, 'div', multi ? 'lineup' : 'dual-model');
      const pairBox = multi ? null : modelStage(group, results[0].model, 0).querySelector('.board-caption');
      const picks = multi ? group : node(pairBox, 'div', 'pair-picks');
      if (multi && results.some(r => r.best.fit !== 'match')) group.classList.add('with-verdict');
      const highlightsBySlot = multi && results.length > 1 ? highlights(results) : [];
      results.forEach((r, i) => {
        const column = node(picks, 'div', `board-column ${slot(i)}`);
        if (multi) {
          column.classList.toggle('is-reference', baseline === i);
          const wrap = modelStage(column, r.model, i, highlightsBySlot[i]);
          if (results.some(other => other !== r && nameOf(other.model) === nameOf(r.model))) {
            wrap.querySelector('.cg-name').insertAdjacentText('afterbegin', r.model.audience + ' ');
          }
        }
        sizePicker(column, r, i);
      });
    }

    function pairSummary(box, results) {
      const a = results[0].best.s, b = results[1].best.s;
      const panel = node(box, 'div', 'shop-tip pair-summary');
      const length = difference(a.len, b.len, '长', '短', 'cm');
      const waist = difference(a.waist, b.waist, '宽', '窄', 'mm', 10);
      node(panel, 'b', '', b.size + ' ' + (length === '相同' ? '板长相同' : length) + '，板腰' + waist);
      const tradeoff = app.widthTradeoff(a, b);
      const note = tradeoff || '两码板腰相同，可对照有效刃长和手册适配范围选择。';
      node(panel, 'p', '', tradeoff ? note + '。' : note);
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
        node(source, 'span', '', '基准');
        node(source, 'b', '', letters[baseline] + ' · ' + nameOf(results[baseline].model));
        source.insertAdjacentHTML('beforeend', icon('chevron-down', 15));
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
      content.classList.toggle('differences', !!filtering);
      for (const section of content.querySelectorAll('.spec-section')) {
        for (const row of section.querySelectorAll('.is-equal')) row.hidden = !!filtering;
        section.hidden = !!filtering && !section.querySelector('tr.is-different');
      }
      const empty = content.querySelector('.same-specs');
      empty.hidden = !filtering || !!content.querySelector(showSpecs ? '.spec-section:not(.primary-specs) tr.is-different' : 'tr.is-different');
    }

    function dual(results) { return tab === 'sizes' && results.length === 2; }
    function colCount(results) { return results.length + 1 + Number(dual(results)); }
    function tableHead(table, results) {
      const multi = tab === 'models';
      const cols = node(table, 'colgroup');
      node(cols, 'col', 'spec-label');
      for (let i = 0; i < results.length; i++) node(cols, 'col');
      if (dual(results)) node(cols, 'col', 'delta-column');
      const head = node(table, 'thead');
      const top = node(node(head, 'tr'), 'th', 'compare-top');
      top.colSpan = colCount(results);
      lineup(top, results);
      if (dual(results)) pairSummary(top, results);
      if (results.length > 1 && multi && !xray) toolbar(top, results);
      if (multi && !xray && showSpecs) {
        const heading = node(top, 'div', 'compare-detail-title');
        node(heading, 'b', '', '规格对照');
        toggleSpecs(heading);
      }
      if (multi && xray) node(top, 'div', 'xr-table-heading').innerHTML = '<b>构造差异</b><small>同高示意</small>';
      const keys = node(head, 'tr', 'compare-keys');
      node(keys, 'th', '', xray && multi ? '构造' : '参数').scope = 'col';
      results.forEach((r, i) => {
        const th = node(keys, 'th', slot(i));
        th.scope = 'col';
        if (multi) {
          const name = nameOf(r.model);
          const shared = results.some(other => other !== r && nameOf(other.model) === name);
          th.textContent = shared ? r.model.audience + ' ' + name : name;
          th.classList.toggle('is-reference', !xray && i === baseline);
        } else th.textContent = letters[i] + ' · ' + r.best.s.size;
      });
      if (dual(results)) node(keys, 'th', '', 'B − A').scope = 'col';
    }

    function specValue(td, value, index, reference, delta) {
      node(td, 'span', 'absolute-value', String(value));
      if (!delta || reference == null || !Number.isFinite(+value) || !Number.isFinite(+reference)) return;
      if (index === baseline) {
        node(td, 'small', 'spec-delta reference visually-hidden', '基准');
        return;
      }
      const change = difference(reference, value, ...delta);
      node(td, 'small', 'spec-delta visually-hidden', change === '相同' ? `同 ${letters[baseline]}` : change);
    }

    function signed(a, b, scale, decimal) {
      if (a == null || b == null || !Number.isFinite(+a) || !Number.isFinite(+b)) return '—';
      const delta = (Math.round(b * 100) - Math.round(a * 100)) * scale / 100;
      const n = Math.abs(delta);
      const text = decimal && delta && n === Math.floor(n) ? n.toFixed(1) : String(n);
      return (delta > 0 ? '+' : delta < 0 ? '−' : '') + text;
    }

    function specRow(body, results, label, values, options) {
      const same = new Set(values).size === 1;
      const tr = node(body, 'tr', same ? 'is-equal' : 'is-different');
      if (label === 'Koroyd') tr.classList.add('koroyd');
      const th = node(tr, 'th', '', label);
      th.scope = 'row';
      if (options.unit) node(th, 'small', 'absolute-unit', options.unit);
      if (options.waist && tab === 'models') {
        tr.classList.add('waist-row');
        node(th, 'small', 'diff-unit', 'mm');
      }
      if (options.score) tr.classList.add('terrain');
      if (options.range) tr.classList.add('range-row');
      const scores = options.score ? values.filter(Number.isFinite) : [];
      const leading = new Set(scores).size > 1 ? Math.max(...scores) : null;
      const multi = tab === 'models';
      const delta = multi && !same && options.delta;
      const numeric = values.map(v => options.flex ? Object.keys(flexScale).indexOf(v) + 1 : v);
      const canCompare = multi && !same && (options.delta || options.score || options.flex) &&
        values[baseline] != null && Number.isFinite(+numeric[baseline]);
      values.forEach((v, i) => {
        const td = node(tr, 'td', slot(i));
        if (multi && !xray && baseline === i) td.classList.add('is-reference');
        if (v == null) { td.classList.add('absent'); td.textContent = '—'; return; }
        if (options.invalid && options.invalid(results[i].best)) td.classList.add('flagged');
        if (options.score) {
          if (v === leading) td.classList.add('is-leading');
          node(td, 'span', 'absolute-value', v);
          meter(td, v, 10);
        } else if (options.flex) {
          const rating = node(td, 'span', 'absolute-value', numeric[i] || v);
          rating.title = flexScale[v] || v;
        } else specValue(td, v, i, values[baseline], delta);
        if (canCompare && Number.isFinite(+numeric[i])) {
          const scale = options.waist ? 10 : 1;
          const show = i === baseline ? Math.round(numeric[i] * scale * 100) / 100 : signed(numeric[baseline], numeric[i], scale, options.decimal);
          td.classList.add('can-compare');
          node(td, 'span', 'diff-value', show);
        }
      });
      if (dual(results)) {
        const diff = options.delta ? signed(values[0], values[1], 1, options.decimal) : '—';
        node(tr, 'td', diff !== '0' && diff !== '—' ? 'pair-delta' : 'pair-same', diff);
      }
    }

    function structureRows(body, results) {
      body.classList.add('xr-section');
      const specs = results.map(r => optics.spec(r.model));
      function add(label, read) {
        const values = specs.map(read);
        if (values.some(Boolean)) specRow(body, results, label, values, {});
      }

      add('板芯', s => s.core);
      add('Koroyd', s => s.koroyd ? '有' : null);
      add('板底', s => s.base);
      add('齿状刃', s => s.traction);
      add('板头', optics.contour);
      add('层压', s => s.fiber);
      add('弦梁', s => s.stringer ? '碳纤 / 亚麻' : null);

      add('锥度', s => s.taper);
      add('桥接', s => s.bridge ? '无螺栓' : null);
      add('粉雪孔', s => s.floatPack ? 'Float' : null);
      add('导流槽', s => s.hull ? 'Speed Hull' : null);

    }

    function toggleSpecs(parent) {
      const toggle = button(parent, showSpecs ? '返回参数' : '详细规格', 'compare-switch', () => {
        showSpecs = !showSpecs;
        render(tab, content.parentNode);
        if (showSpecs) content.querySelector('.compare-switch').focus();
        else content.querySelector('.diff-toggle').focus();
        $('shopBody').scrollTop = 0;
      });
      toggle.insertAdjacentHTML('beforeend', icon('chevron-right', 14));
    }

    function specSections(table, results) {
      const multi = tab === 'models';
      let body;
      function section(title) {
        body = node(table, 'tbody', 'spec-section');
        if (!title) return;
        const th = node(node(body, 'tr'), 'th', 'spec-section-title');
        th.colSpan = colCount(results);
        th.scope = 'rowgroup';
        node(th, 'b', '', title);
      }
      // 以显示值判定差异，保留带 + 的开放区间和双侧切半径原文。
      function row(label, read, options = {}) {
        specRow(body, results, label, results.map(r => read(r, r.best.s)), options);
      }

      function banner() {
        const section = node(table, 'tbody', 'compare-entry');
        const wrap = node(node(section, 'tr'), 'td');
        wrap.colSpan = colCount(results);
        if (multi && results.length > 1) {
          const legend = node(wrap, 'div', 'compare-hint');
          node(legend, 'span', 'normal-hint', '橙色表示该项地形评分最高');
          const ref = letters[baseline];
          const hint = node(legend, 'span', 'diff-hint');
          hint.innerHTML = icon('info', 14);
          node(hint, 'span', '', ref + ' 列为手册规格，其余列显示相对差值。');
          if (!xray) toggleSpecs(legend);
        }
        if (xray && multi) toolbar(wrap, results);
        if (multi && !xray) scanToggle(wrap, results);
        if (!multi) {
          const link = button(wrap, '', 'xr-toggle', () => {
            optics.open(results[0].model, link);
          });
          optics.preview(link, [results[0].model]);
          node(link, 'span', 'xr-caption').innerHTML = icon('scan-line', 20) + '<strong>结构透视</strong>';
          node(link, 'span', 'xr-action').innerHTML = icon('arrow-right', 18);
          if (dual(results)) toolbar(wrap, results);
        }
      }
      if (multi && xray) {
        section();
        structureRows(body, results);
        banner();
      }
      section(multi && xray ? '板身规格' : '');
      if (multi && !xray) body.classList.add('primary-specs');
      if (!multi) row('板长', (_, s) => s.len, { unit: 'cm', delta: ['长', '短', 'cm'] });
      row('板腰', (_, s) => s.waist, { unit: 'cm', delta: ['宽', '窄', 'mm', 10], waist: true, invalid: b => !b.widthIn });
      row('有效刃', (_, s) => s.effEdge, { unit: 'cm', decimal: true, delta: ['长', '短', 'cm'] });
      row('侧切', (_, s) => s.sidecut, { unit: 'm', delta: ['大', '小', 'm'] });
      if (multi) {
        row('硬度', (_, s) => s.flex, { flex: true, unit: '/ 5' });
        const scores = new Set();
        for (const r of results) for (const score of r.model.scores || []) scores.add(score.l);
        for (const label of scores) row(label, r => scoreOf(r, label), { score: true, unit: '/ 10' });
        if (!xray && !showSpecs) banner();
      } else {
        row('参考站距', (_, s) => s.stance, { unit: 'cm', delta: ['宽', '窄', 'cm'] });
        row('雪鞋', (_, s) => app.euRange(s).replace('EU ', ''), { unit: 'EU', range: true, invalid: b => !b.euIn });
        banner();
      }
      section(showSpecs && multi ? '' : '规格对照');
      body.classList.add('detail-specs');
      row('体重', (_, s) => app.wRange(s).replace(' kg', ''), { unit: 'kg', range: true, invalid: b => !b.wIn });
      if (multi) {
        row('雪鞋', (_, s) => app.euRange(s).replace('EU ', ''), { unit: 'EU', range: true, invalid: b => !b.euIn });
        row('板头', (_, s) => s.nose, { unit: 'cm', delta: ['宽', '窄', 'cm'] });
        row('板尾', (_, s) => s.tail, { unit: 'cm', delta: ['宽', '窄', 'cm'] });
        row('参考站距', (_, s) => s.stance, { unit: 'cm', delta: ['宽', '窄', 'cm'] });
        row('板型', r => r.model.shape === '指向' ? '指向型' : r.model.shape);
        if (showSpecs) {
          const hint = node(node(node(table, 'tbody'), 'tr'), 'td', 'compare-open');
          hint.colSpan = colCount(results);
          const limits = results.some(r => r.best.s.wOpen || r.best.s.euMax === null) ? '区间末尾的 + 表示上限开放。' : '';
          hint.innerHTML = icon('info', 14);
          node(hint, 'span', '', limits + '差值以当前基准列为准。');
          section('其他参数');
        }
        row('板长', (_, s) => s.len, { unit: 'cm', delta: ['长', '短', 'cm'] });
        row('类型', r => r.model.isSplit ? '分离板' : '普通板');
        row('定位', r => r.model.category);
        row('轮廓', r => r.model.profile && r.model.profile.replace(/^指向型?\s*/, '指向 ').replace(/\s*\/\s*/, ' / '));
      } else row('硬度', (_, s) => s.flex, { flex: true, unit: '/ 5' });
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
      same.colSpan = colCount(results);
      const actions = node(foot, 'tr', 'cg-actions-row');
      node(actions, 'th', '', '详情');
      results.forEach((r, i) => { detail(node(actions, 'td', slot(i)), r, `查看 ${letters[i]}`); });
      if (dual(results)) node(actions, 'td');
      if (!showSpecs && results.some(r => r.best.s.wOpen || r.best.s.euMax === null)) {
        node(content, 'p', 'shop-muted compare-open', '区间末尾的 + 表示手册没有设定上限。');
      }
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
      const hero = node(card, 'div', 'rev-header');
      modelStage(hero, r.model, 0);
      const field = sizePicker(hero, r, 0);
      memoryBar(card);
      const selectRow = node(card, 'div', 'rev-select-title');
      node(selectRow, 'b', '', '选择尺码');
      if (r.model.sizes.some(item => item.variant)) node(selectRow, 'small', '', 'W 为宽版');
      const choices = node(card, 'div', 'rev-options');
      for (const item of r.model.sizes) {
        const control = button(choices, item.size, '', () => {
          field.value = item.size;
          field.dispatchEvent(new Event('change', { bubbles: true }));
          const current = content.querySelector('.rev-options [aria-pressed=true]');
          if (current) current.focus();
        });
        control.setAttribute('aria-pressed', String(item.size === s.size));
      }
      const heading = node(card, 'div', 'rev-heading');
      node(heading, 'h3', '', '适用范围');
      const stats = node(card, 'div', 'rev-stats');
      for (const entry of [['体重 kg', app.wRange(s).replace(' kg', '')], ['雪鞋 EU', app.euRange(s).replace('EU ', '')], ['板腰 cm', s.waist]]) {
        node(node(stats, 'div', '', entry[0]), 'b', '', entry[1]);
      }
      const us = s.usMin == null ? '—' : 'US ' + (s.usMin === 0 ? '≤' + s.usMax : s.usMin + (s.usMax == null ? '+' : '–' + s.usMax));
      const grid = node(card, 'dl', 'rev-specs');
      for (const part of [['雪鞋美码', us], ['有效刃长', s.effEdge + ' cm'], ['侧切半径', s.sidecut + ' m'], ['参考站距', s.stance + ' cm']]) {
        const line = node(grid, 'div');
        node(line, 'dt', '', part[0]);
        node(line, 'dd', '', part[1]);
      }
      const limit = s.wOpen ? s.wMax + '+ 表示体重上限开放。' : '';
      node(card, 'p', 'rev-guide', limit + '鞋码合适后，仍需结合实际鞋壳和站姿核对板宽。');
      const action = button(card, '用我的数据核对', 'rev-check', () => {
        $('shopBody').scrollTop += verdictBox.getBoundingClientRect().top - $('shopBody').getBoundingClientRect().top;
        verdictBox.focus();
      });
      action.insertAdjacentHTML('beforeend', icon('arrow-right', 18));
      const tools = content.querySelector('.rider-line');
      card.appendChild(tools);
      const verdictBox = node(card, 'div', `rev-verdict mark-${b.fit}`);
      verdictBox.tabIndex = -1;
      node(verdictBox, 'p', '', app.reason(r));
      if (r.manual && fit.eligible(r.auto)) {
        button(verdictBox, `改看同款 ${r.autoSize} · ${r.auto.fit === 'match' ? '推荐' : compact[r.auto.fit]} →`, 'rev-switch', () => {
          single.size = r.autoSize;
          setPair(single);
          remember();
          render(tab, content.parentNode);
        });
      }
      fitChecks(card, r);
      detail(card, r, '查看完整选码结果 →');
      const specs = node(card, 'section', 'library-card');
      node(specs, 'h3', '', '板身硬度 · ' + (flexScale[s.flex] || s.flex));
      for (const sc of r.model.scores || []) {
        const line = node(specs, 'div', 'rev-score-row');
        node(line, 'span', '', sc.l);
        meter(line, sc.v, 10);
        node(line, 'b', '', `${sc.v}/10`);
      }
    }

    function render(next, box) {
      if (next !== tab || picks.length < 2) showSpecs = false;
      if (next !== tab) { baseline = 0; differencesOnly = false; }
      tab = next;
      box.textContent = '';
      const scanning = tab === 'models' && xray;
      $('shopView').classList.toggle('is-scanning', scanning);
      $('shopTitle').textContent = scanning ? '结构透视' : '雪板对比';
      content = node(box, 'div', 'compare-panel mode-' + tab);
      content.classList.toggle('view-specs', showSpecs);
      const tools = node(content, 'div', 'rider-line');
      node(tools, 'b', '', ui.bodyText(input));
      node(tools, 'small', '', `${app.levels[input.level]} · ${app.prefs[input.pref]}`);
      if (tab === 'reverse') return reverse(evaluate(single));
      const min = fit.minWaistForEU(input.EU);
      if (min) node(tools, 'span', '', `建议板腰至少 ${min} cm`);
      const results = (tab === 'models' ? picks : pair).map(evaluate);
      if (!results.length) {
        tools.remove();
        const empty = node(content, 'div', 'compare-empty');
        const art = node(empty, 'div', 'compare-empty-photo');
        const picture = node(art, 'img');
        node(art, 'span').innerHTML = icon('search', 26);
        picture.alt = '';
        picture.src = './assets/photos/4.webp';
        node(empty, 'h3', '', '没有同时符合条件的板款');
        node(empty, 'p', 'shop-tip', '请核对体重、鞋码和板种。\n也可以手动添加型号，先查看雪板规格。');
        const add = node(empty, 'div', 'add-board');
        add.innerHTML = icon('plus', 18) + '手动添加型号';
        modelPicker(add, 0, '');
        button(empty, '重新调整条件', 'rev-check', () => {
          $('shopClose').click();
          if (app.current()) $('backBtn').click();
          app.goStep('bodyStep');
        }).insertAdjacentHTML('beforeend', icon('arrow-right', 18));
        return;
      }
      tableFor(results);
      content.appendChild(tools);
      const notes = node(content, 'section', 'library-card compare-notes');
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
      if (root.JonesSizeGuide) {
        const guide = button(notes, '查看选码依据', 'compare-guide', () => root.JonesSizeGuide(guide));
        guide.insertAdjacentHTML('beforeend', icon('chevron-right', 15));
      }
      if (tab === 'models' && (xray || results.some(r => !r.model.scores || r.model.isSplit !== results[0].model.isSplit))) {
        node(content, 'p', 'shop-muted', '— 表示手册未列出该项，未参与评分比较。');
      }
    }
    function resume(rider) { if (rider) input = rider; }
    return { reset, render, resume, loaded, updateStatus };
  };
})(window);
