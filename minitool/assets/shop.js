/* 选板工具与个人记录。所有存档只按已知字段构建，展示时重新计算适配状态。 */
(function (root) {
  'use strict';
  const fit = root.JonesFit;
  const $ = id => document.getElementById(id);
  const libraryTabs = { profile: '滑手档案', favorites: '收藏', history: '历史' };
  const compareTabs = { models: '型号对比', sizes: '双码对比', reverse: '反查尺码' };
  const messages = {
    loading: '正在读取设备档案…', ready: '档案与收藏使用小红书本机加密缓存。', saving: '正在保存到此设备…',
    unavailable: '仅本次有效，关闭后档案、收藏和历史将清除。',
    upgrade: '升级至小红书 9.46.0 或更新版本可保存到设备。当前记录仅本次打开有效。',
    readError: '读取失败。为保护已有数据，已暂停保存，可重试读取。',
    writeError: '保存尚未确认。更改已保留在当前页面，可重试保存。'
  };
  function node(parent, tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = String(text);
    parent.append(el);
    return el;
  }
  function button(parent, text, cls, action) {
    const el = node(parent, 'button', cls, text);
    el.type = 'button';
    el.addEventListener('click', action);
    return el;
  }
  function image(box, model) {
    const img = node(box, 'img', 'tool-board');
    img.alt = '';
    img.src = model.img;
  }
  function bodyText(r) {
    const boot = r.EU ? `EU ${r.EU}` : '未填鞋码';
    return `${r.H} cm · ${r.W} kg · ${boot}`;
  }
  function pick(r) { return { name: r.model.name, size: r.best.s.size }; }
  function confirmAction(parent, name, fn, profileName) {
    const control = button(parent, '', 'text-action danger', () => {
      const shade = node(parent, 'div', 'confirm-actions');
      shade.setAttribute('role', 'alertdialog');
      shade.setAttribute('aria-modal', 'true');
      shade.setAttribute('aria-label', name);
      const panel = node(shade, 'div', 'confirmation');
      const history = name === '清空历史';
      panel.innerHTML = root.JonesUI.icon('trash', 28);
      node(panel, 'h3', '', history ? '清空选板历史？' : '删除「' + profileName + '」的档案？');
      node(panel, 'p', '', history ? '本机保存的选板历史将被删除，无法恢复。收藏和滑手档案会保留。' :
        '仅删除这份档案。其他滑手、收藏和历史会保留。');
      const cancel = button(panel, '取消', 'confirm-cancel', () => { shade.remove(); control.focus(); });
      button(panel, name, 'danger', fn);
      shade.addEventListener('click', event => { if (event.target === shade) cancel.click(); });
      cancel.focus();
    });
    control.innerHTML = root.JonesUI.icon('trash', 16) + name;
  }

  function ranking(r, choose) {
    const list = $('rqaList');
    list.textContent = '';
    const count = r.shortlist.length;
    $('rQuizAlts').hidden = count === 0;
    $('rankCompare').hidden = count < 2;
    $('rankTitle').textContent = `${r.EU ? '推荐' : '待确认鞋码'} · ${count} 款`;
    r.shortlist.forEach((entry, index) => {
      const m = entry.model;
      const active = m === r.model;
      const row = button(list, '', 'rqa-item ranked', () => { if (!active) choose(entry); });
      row.setAttribute('aria-pressed', String(active));
      node(row, 'span', 'rank-number', `0${index + 1}`);
      image(row, m);
      const label = node(row, 'span', 'rqa-main');
      node(label, 'b', 'rqa-name', m.displayName);
      const rating = fit.terrainRating(m, r.terrain);
      const strength = rating ? `${rating.l} ${rating.v}/10` : m.category;
      node(label, 'span', 'rqa-tag', `${strength} · ${entry.best.s.flex}`);
      node(row, 'span', 'rqa-size', entry.best.s.size);
    });
  }

  root.JonesShop = function (app) {
    const view = $('shopView'), content = $('shopContent'), notice = $('storeNotice');
    const store = root.JonesLibrary.create(app.host, sync);
    const records = store.state;
    const bindFinder = root.JonesModelFinder(() => {
      if (rider.guest() || !canEdit()) return [];
      return records.history.concat(records.favorites).map(entry => entry.name);
    });
    let guestComparison = {};
    const clearGuestComparison = () => { guestComparison = {}; };
    const savedComparison = () => rider.guest() ? guestComparison : records.comparison || {};
    function saveComparison(kind, rows) {
      if (!rider.guest()) store.saveComparison(kind, rows);
      else if (rows) guestComparison[kind] = rows.map(row => ({ name: row.name, size: row.size }));
      else delete guestComparison[kind];
      if (kind === 'models') app.comparisonChanged();
    }
    function comparisonStatus() {
      if (rider.guest()) return '访客自选 · 仅本次有效';
      switch (store.mode()) {
        case 'ready': return '自选对比 · 已保存到本机';
        case 'saving': return '自选对比 · 正在保存';
        case 'loading': return '自选对比 · 正在读取档案';
        case 'writeError': return '已临时保留 · 本机保存失败';
        default: return '自选对比 · 仅本次有效';
      }
    }
    const comparison = root.JonesCompare({
      node, button, image, bodyText, close, openDetail, bindFinder, savedComparison, saveComparison, comparisonStatus
    }, app);
    const tabGroup = tab => libraryTabs[tab] ? 'library' : 'compare';
    let directEdit = false, picker = false;
    let section, input, chosen = [], lastMode, pendingFavorite, navStack = [];
    function clearNav() { navStack = []; }
    function openDetail(riderInput, model, size) {
      const fromTab = section;
      const top = navStack[navStack.length - 1];
      if (top) {
        top.tab = fromTab;
        top.group = tabGroup(fromTab);
        top.scroll = $('shopBody').scrollTop;
        top.chosen = chosen.slice();
        top.input = input;
        top.drilled = true;
      }
      close();
      app.details(riderInput, model, size, fromTab);
    }
    function deviceStatus(mode) {
      const completed = lastMode === 'saving' && mode === 'ready';
      lastMode = mode;
      if (completed && pendingFavorite && view.hidden) app.toast(pendingFavorite);
      if (completed || mode === 'writeError') pendingFavorite = null;
      return completed ? '更改已保存到本机加密缓存。' : messages[mode];
    }
    const canEdit = () => !['loading', 'readError'].includes(store.mode());
    const sessionOnly = () => ['upgrade', 'unavailable'].includes(store.mode());

    const icon = root.JonesUI.icon;
    const tabs = $('shopTabs');
    const header = $('shopClose').parentNode;
    const back = button(header, '', '', () => {
      if (view.classList.contains('is-scanning')) {
        const toggle = content.querySelector('.xr-toggle');
        if (toggle) return toggle.click();
      }
      if (view.classList.contains('map-open')) return content.querySelector('.record-map').click();
      if (view.dataset.page === 'editor' && picker) return showPicker();
      if (view.dataset.page === 'editor' || view.dataset.page === 'replay' ||
          view.dataset.page === 'presets' && !picker) return navigate(section);
      dismiss();
    });
    back.id = 'shopBack';
    back.setAttribute('aria-label', '返回');
    back.innerHTML = icon('arrow-left', 21);
    header.insertBefore(back, header.firstChild);
    $('shopClose').innerHTML = icon('x', 21);
    function subpage(name, title, full) {
      view.dataset.page = name;
      tabs.hidden = !!full;
      $('shopTitle').textContent = title;
      $('shopBody').scrollTop = 0;
    }
    function showPicker() {
      content.textContent = '';
      subpage('presets', '切换滑手', true);
      rider.presets(content, input);
    }
    const rider = root.JonesProfile(app, store, {
      node, button, bodyText, confirmAction, close, dismiss, sessionOnly, subpage,
      showPicker, clearGuestComparison, openPicker: () => open('profile', null, true)
    });
    function sync(mode) {
      rider.sync(mode);
      const loaded = (lastMode === 'loading' || lastMode === 'readError') && mode === 'ready';
      const status = deviceStatus(mode);
      if (!view.hidden && compareTabs[section]) {
        if (loaded && !rider.guest()) {
          const current = app.current() || app.input(true);
          if (current) input = root.JonesLibrary.rider(current);
          comparison.loaded(input);
        }
        comparison.updateStatus();
      }
      const r = app.current();
      if (r) {
        const active = !rider.guest() && store.favorite(pick(r));
        $('favoriteSize').textContent = active ? '★ 已收藏' : '☆ 收藏';
        $('favoriteSize').setAttribute('aria-pressed', String(active));
        $('favoriteSize').disabled = mode === 'loading';
      }
      if (mode === 'writeError' && (view.hidden || !libraryTabs[section])) app.toast('设备保存未确认，请在滑手档案中重试');
      if (view.hidden || !libraryTabs[section]) return;
      // 用户可能在异步读取结束前已经打开收藏。按回填后的表单核对。
      if (mode === 'ready' && !r) input = app.input(true);
      notice.dataset.mode = mode;
      notice.textContent = status;
      if (mode === 'readError' || mode === 'writeError') {
        button(notice, '重试', 'text-action', store.retry);
      }
      if (mode === 'readError') view.dataset.retry = 'yes';
      if (view.dataset.page === 'replay' || view.classList.contains('map-open')) return;
      if (section === 'profile' && (view.dataset.page === 'presets' || picker && view.dataset.page === 'profile')) {
        if (!content.querySelector('.confirm-actions')) showPicker();
        return;
      }
      if (section !== 'profile' || !$('profileForm')) drawLibrary();
    }
    function result(r, skipRecord) {
      if (!skipRecord && !rider.guest()) store.record(r);
      $('compareSizes').disabled = r.model.sizes.length < 2;
      sync(store.mode());
    }
    function change(action, value) {
      if (!store.change(action, value)) {
        app.toast(messages[store.mode()]);
        return;
      }
      sync(store.mode());
    }
    function profile() {
      const edit = view.dataset.retry === 'yes' || directEdit;
      delete view.dataset.retry;
      directEdit = false;
      rider.show(content, input, edit);
    }
    function rowArt(parent, model, size) {
      const stage = node(parent, 'span', 'record-stage');
      stage.append(root.JonesUI.pair(model));
      stage.querySelector('img').classList.add('tool-board');
      const text = node(parent, 'span', 'record-main');
      node(text, 'small', '', model.audience + '　/　' + model.category);
      node(text, 'b', '', model.displayName.replace(/^(Men’s|Women’s) /, ''));
      const cm = node(parent, 'span', 'record-size', size);
      node(cm, 'small', '', 'cm');
      return text;
    }
    function replay(entry, model) {
      const data = entry.input;
      subpage('replay', '历史记录', true);
      content.textContent = '';
      const time = new Date(entry.time);
      const heading = node(content, 'h3', 'library-heading', '当时的滑手数据');
      node(heading, 'small', '', (time.getMonth() + 1) + ' 月 ' + time.getDate() + ' 日');
      rider.stats(content, data);
      const row = node(content, 'div', 'rrow');
      node(row, 'span', '', '滑行偏好');
      node(row, 'b', '', rider.habits(data));
      node(content, 'h3', 'library-heading', '当时的选板');
      // 历史只存单款和输入。其余候选须按当前算法重算，不能当作当时的推荐。
      const alternatives = app.modelShortlist(data, model).filter(r => r.model !== model).slice(0, 2);
      function add(m, size, caption) {
        const line = button(content, '', 'record-open replay-item', () => openDetail(data, m, size));
        node(rowArt(line, m, size), 'span', 'record-caption', caption);
        line.insertAdjacentHTML('beforeend', icon('chevron-right', 18));
      }
      add(model, entry.size, '历史尺码');
      for (const other of alternatives) add(other.model, other.best.s.size, '按当时数据重算的备选');
      node(content, 'p', 'library-note', '用这组数据重新选板后，可继续调整型号和尺码。');
      const actions = node(content, 'div', 'library-footer');
      button(actions, '返回历史', 'library-back', () => navigate('history'));
      button(actions, '重新选板', 'shop-primary', () => {
        dismiss();
        app.home(data, model);
      }).insertAdjacentHTML('beforeend', icon('arrow-right', 18));
    }
    function recordRow(entry, history) {
      const model = root.JONES_DATA.find(m => m.name === entry.name);
      if (!model) return;
      const data = history ? entry.input : input;
      const selected = chosen.indexOf(entry);
      const row = node(content, 'div', 'record-row' + (history ? ' is-history' : ''));
      const open = button(row, '', 'record-open', () => openDetail(data, model, entry.size));
      open.disabled = !data;
      const text = rowArt(open, model, entry.size);
      if (history) {
        node(text, 'small', 'history-data', bodyText(data));
        const more = button(row, '', 'record-replay', () => replay(entry, model));
        more.setAttribute('aria-label', '回看 ' + model.displayName + ' 的滑手数据和备选');
        more.innerHTML = icon('chevron-right', 18);
        return;
      }
      const actions = node(row, 'div', 'record-actions');
      const select = button(actions, selected >= 0 ? 'ABC'[selected] : '', 'record-select', () => {
        if (selected < 0 && chosen.length >= 3) return app.toast('最多选三款');
        chosen = selected >= 0 ? chosen.filter(c => c !== entry) : chosen.concat(entry);
        const y = $('shopBody').scrollTop;
        drawLibrary();
        $('shopBody').scrollTop = y;
      });
      select.setAttribute('aria-pressed', String(selected >= 0));
      select.setAttribute('aria-label', '对比 ' + model.displayName + ' ' + entry.size);
      const links = node(row, 'div', 'record-links');
      button(links, '查看详情', '', () => open.click()).disabled = !data;
      button(links, '移除', 'record-remove', () => {
        chosen = chosen.filter(c => c !== entry);
        change('favorite', entry);
      }).setAttribute('aria-label', '移除 ' + model.displayName + ' ' + entry.size);
      if (data) {
        const grade = fit.sizeFor(model, data, entry.size).best.fit;
        if (grade !== 'match') node(links, 'small', 'mark-' + grade, { unknown: '待核对', border: '临界', reject: '不建议' }[grade]);
      }
    }
    function compareChosen() {
      const unique = new Set(chosen.map(c => c.name));
      if (unique.size !== chosen.length && chosen.length !== 2) return app.toast('请选择不同型号，或同一型号的两个尺码');
      comparison.reset(input, null, chosen);
      navigate(unique.size === 1 ? 'sizes' : 'models');
    }
    function emptyState(title, hint) {
      const panel = node(content, 'div', 'library-card record-empty');
      const copy = node(panel, 'div', 'record-empty-copy');
      const favorites = section === 'favorites';
      copy.innerHTML = icon(favorites ? 'bookmark' : 'clock-3', 26);
      node(copy, 'h3', '', title);
      node(copy, 'p', 'shop-muted', hint);
      const map = button(panel, '', 'record-map', () => {
        const expand = map.getAttribute('aria-expanded') !== 'true';
        map.setAttribute('aria-expanded', String(expand));
        map.setAttribute('aria-label', expand ? '收起 Jonestopia 地图' : '放大 Jonestopia 地图');
        view.classList.toggle('map-open', expand);
        tabs.hidden = expand;
        $('shopTitle').textContent = expand ? 'JONESTOPIA' : '我的选板记录';
      });
      map.setAttribute('aria-expanded', 'false');
      map.setAttribute('aria-label', '放大 Jonestopia 地图');
      const poster = node(map, 'img');
      poster.alt = 'Jonestopia 手绘雪场地图';
      poster.width = 867;
      poster.height = 1245;
      poster.src = './assets/home/jonestopia-map.webp';
      node(map, 'span', 'map-detail').innerHTML = '<b>JONESTOPIA</b><span>' + icon('zoom-in', 16) + '点按地图放大</span>';
      node(map, 'span', 'map-collapse').innerHTML = icon('zoom-out', 18) + '点按地图收起';
      const footer = node(content, 'div', 'library-footer');
      button(footer, '去选板', 'shop-primary', () => { dismiss(); if (app.current()) $('backBtn').click(); })
        .insertAdjacentHTML('beforeend', icon('arrow-right', 18));
    }
    function favorites() {
      if (!records.favorites.length) {
        emptyState('还没有收藏', '在结果页收藏尺码，随时回来对比。');
        return;
      }
      const head = node(content, 'h3', 'library-heading', '收藏的雪板');
      node(head, 'small', '', '已选 ' + chosen.length + ' / 3');
      node(content, 'p', 'shop-muted', input ? '按勾选顺序排列，最多对比 3 款。' : '请先修正首页输入，再查看收藏适配度。');
      const actions = node(content, 'div', 'library-footer');
      const compare = button(actions, '对比已选 ' + chosen.length + ' 款', 'shop-primary', compareChosen);
      compare.insertAdjacentHTML('beforeend', icon('arrow-right', 18));
      compare.id = 'compareChosen';
      compare.disabled = chosen.length < 2 || !input;
      for (const entry of records.favorites) recordRow(entry, false);
      if (!sessionOnly()) rider.info(content);
    }
    function history() {
      const settings = node(content, 'section', 'history-settings');
      const label = node(settings, 'label', 'remember-row');
      node(label, 'b', '', '在本机保留最近 20 条记录');
      const toggle = node(label, 'input');
      toggle.type = 'checkbox';
      toggle.id = 'rememberHistory';
      toggle.checked = records.remember;
      toggle.disabled = !['ready', 'saving'].includes(store.mode());
      toggle.addEventListener('change', () => change('remember', toggle.checked));
      node(settings, 'p', 'shop-muted', '记录包含身体数据，关闭后将清除本机历史。');
      if (!records.history.length) {
        emptyState('暂无选板记录', '完成一次选码后，可以在这里回看结果。');
        return;
      }
      const today = new Date().toDateString();
      let group;
      for (const item of records.history) {
        const heading = new Date(item.time).toDateString() === today ? '今天' : '更早';
        if (group !== heading) {
          const actions = node(content, 'div', 'library-card history-actions');
          node(actions, 'b', '', heading);
          if (!group) confirmAction(actions, '清空历史', () => change('clearHistory'));
          group = heading;
        }
        recordRow(item, true);
      }
      node(content, 'p', 'library-note').innerHTML = icon('info', 15) + '点按记录打开结果，点右侧箭头回看数据和备选。';
    }
    function drawLibrary() {
      content.textContent = '';
      if (!canEdit()) return;
      subpage(section, '我的选板记录');
      ({ profile, favorites, history })[section]();
    }
    function navigate(tab) {
      content.textContent = '';
      section = tab;
      const nextGroup = tabGroup(tab);
      const existing = navStack.findIndex(f => f.group === nextGroup);
      if (existing !== -1 && existing < navStack.length - 1) {
        navStack.length = existing + 1;
      }
      const top = navStack[navStack.length - 1];
      if (top) {
        top.tab = tab;
        top.group = nextGroup;
      }
      const personal = !!libraryTabs[tab];
      const tabs = personal ? libraryTabs : compareTabs;
      view.classList.remove('is-scanning', 'map-open');
      view.classList.toggle('is-library', personal);
      view.classList.toggle('is-compare', !personal);
      subpage(tab, personal ? '我的选板记录' : '雪板对比');
      $('shopTabs').textContent = '';
      for (const key of Object.keys(tabs)) {
        const control = button($('shopTabs'), tabs[key], '', () => navigate(key));
        control.dataset.tab = key;
        control.setAttribute('aria-pressed', String(key === tab));
      }
      notice.hidden = !personal;
      if (personal) sync(store.mode());
      else comparison.render(tab, content);
      $('shopBody').scrollTop = 0;
    }
    function open(tab, selection, choosing) {
      if (rider.guest() && libraryTabs[tab]) return;
      picker = !!choosing;
      const current = app.current();
      const source = current || app.input(!!libraryTabs[tab]);
      input = source ? root.JonesLibrary.rider(source) : null;
      if (compareTabs[tab]) {
        if (!input) return app.toast($('formError').textContent);
        comparison.reset(input, current, selection ? [selection] : null, tab);
      }
      chosen = [];
      const group = tabGroup(tab);
      const existing = navStack.findIndex(f => f.group === group);
      if (existing >= 0) {
        navStack.length = existing + 1;
        const frame = navStack[existing];
        frame.tab = tab;
        frame.scroll = 0;
        frame.chosen = [];
        frame.input = input;
      } else {
        navStack.push({
          group: group,
          tab: tab,
          scroll: 0,
          chosen: [],
          input: input,
          drilled: false,
          origin: app.snapshotPage(),
          opener: document.activeElement
        });
      }
      view.hidden = false;
      document.body.classList.add('shop-open');
      navigate(tab);
      $('shopClose').focus();
      $('page').setAttribute('aria-hidden', 'true');
    }
    function reopen(fallbackTab) {
      const top = navStack[navStack.length - 1];
      const tab = (top && top.tab) || fallbackTab;
      if (!tab || (rider.guest() && libraryTabs[tab])) return;
      if (top && top.input !== undefined) {
        input = top.input;
      } else {
        const current = app.current();
        const source = current || app.input(!!libraryTabs[tab]);
        input = source ? root.JonesLibrary.rider(source) : null;
      }
      if (compareTabs[tab]) {
        if (!input) return app.toast($('formError').textContent);
        comparison.resume(input);
      } else {
        const prev = (top && top.chosen) || chosen;
        chosen = prev.map(c => records.favorites.find(f => f.name === c.name && f.size === c.size)).filter(Boolean);
      }
      view.hidden = false;
      document.body.classList.add('shop-open');
      navigate(tab);
      $('shopBody').scrollTop = top ? (top.scroll || 0) : 0;
      $('shopClose').focus();
      $('page').setAttribute('aria-hidden', 'true');
    }
    function close() {
      if (view.hidden) return;
      picker = false;
      view.hidden = true;
      view.classList.remove('map-open');
      content.textContent = '';
      document.body.classList.remove('shop-open');
      $('page').removeAttribute('aria-hidden');
    }
    function dismiss() {
      if (view.hidden) return;
      const frame = navStack.pop();
      close();
      if (frame && frame.drilled) {
        app.restorePage(frame.origin);
      } else if (app.current()) {
        sync(store.mode());
      }
      const target = frame && frame.opener;
      if (target && document.body.contains(target) && target.offsetWidth) {
        target.focus();
      }
    }
    for (const trigger of document.querySelectorAll('[data-tool]')) {
      trigger.addEventListener('click', () => {
        directEdit = trigger.id === 'editRider';
        const useProfile = trigger.classList.contains('profile-link') && !!rider.profile();
        open(trigger.dataset.tool, null, useProfile);
      });
    }
    $('shopClose').addEventListener('click', () => view.classList.contains('map-open') ? back.click() : dismiss());
    function isFavorite(model, size) {
      return !!model && !rider.guest() && store.favorite({ name:model.name, size });
    }
    function toggleFavorite(model, size) {
      if (rider.guest() || !model || !model.sizes.some(s => s.size === size)) return false;
      if (!canEdit()) { open('favorites'); return false; }
      const selection = { name:model.name, size };
      change('favorite', selection);
      const note = store.favorite(selection) ? '已收藏 ' + root.JonesUI.name(model) + ' ' + size : '已移出收藏';
      if (sessionOnly()) app.toast(`${note} · 仅本次有效`);
      else if (store.mode() === 'writeError') app.toast(messages.writeError);
      else if (store.mode() === 'saving') {
        pendingFavorite = note;
        app.toast('正在更新收藏…');
      } else app.toast(note);
      return store.favorite(selection);
    }
    $('favoriteSize').addEventListener('click', () => {
      const r = app.current();
      if (r) toggleFavorite(r.model, r.best.s.size);
    });
    view.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        const cancel = content.querySelector('.confirm-cancel');
        if (cancel) return cancel.click();
        const map = content.querySelector('.record-map[aria-expanded=true]');
        if (map) map.click();
        else dismiss();
        return;
      }
      if (e.key !== 'Tab') return;
      const trap = content.querySelector('.confirm-actions') || view;
      const focusable = Array.from(trap.querySelectorAll('button, select, input')).filter(el => !el.disabled && el.tabIndex >= 0 && el.offsetWidth);
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (e.shiftKey && e.target === first || !e.shiftKey && e.target === last) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    });
    return { ranking, result, rider, reopen, isFavorite, toggleFavorite, clearNav, bindFinder, savedComparison,
      reverse: board => open('reverse', board) };
  };
})(window);
