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
  function confirmAction(parent, name, fn) {
    const control = button(parent, name, 'text-action danger', () => {
      control.hidden = true;
      const group = node(parent, 'div', 'confirm-actions');
      button(group, '取消', 'text-action', () => { group.remove(); control.hidden = false; });
      button(group, `确认${name}`, 'text-action danger', fn);
    });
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
    const comparison = root.JonesCompare({ node, button, image, bodyText, close, openDetail, bindFinder }, app);
    const tabGroup = tab => libraryTabs[tab] ? 'library' : 'compare';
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

    const rider = root.JonesProfile(app, store, { node, button, bodyText, confirmAction, close, dismiss, sessionOnly });
    function sync(mode) {
      rider.sync(mode);
      const status = deviceStatus(mode);
      const r = app.current();
      if (r) {
        const active = store.favorite(pick(r));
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
      if (section === 'profile') $('shopTitle').textContent = records.profile ? '编辑滑手档案' : '创建滑手档案';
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
      rider.editor(content, input);
    }
    function recordRow(entry, history) {
      const model = root.JONES_DATA.find(m => m.name === entry.name);
      const rider = history ? entry.input : input;
      const selected = chosen.includes(entry);
      const row = node(content, 'div', `record-row${selected ? ' is-chosen' : ''}`);
      const open = button(row, '', 'record-open', () => {
        openDetail(rider, model, entry.size);
      });
      open.disabled = !rider;
      image(node(open, 'span', 'record-stage'), model);
      const text = node(open, 'span', 'record-main');
      node(text, 'b', '', model.displayName);
      const meta = node(text, 'span', 'record-meta');
      node(meta, 'strong', '', entry.size);
      if (rider) {
        const grade = fit.sizeFor(model, rider, entry.size).best.fit;
        node(meta, 'span', `fit-mark mark-${grade}`, app.status[grade]);
      }
      if (history) {
        const time = new Date(entry.time);
        node(text, 'small', '', bodyText(rider));
        node(text, 'small', '', `${time.getMonth() + 1} 月 ${time.getDate()} 日 · ${app.levels[rider.level]} · ${app.prefs[rider.pref]}`);
        node(open, 'span', 'record-arrow', '›');
        return;
      }
      const actions = node(row, 'div', 'record-actions');
      const select = button(actions, selected ? '✓ 已选' : '＋ 对比', 'text-action', () => {
        if (!selected && chosen.length >= 3) return app.toast('最多选三款');
        chosen = selected ? chosen.filter(c => c !== entry) : chosen.concat(entry);
        drawLibrary();
      });
      select.setAttribute('aria-pressed', String(selected));
      select.setAttribute('aria-label', `对比 ${model.displayName} ${entry.size}`);
      const remove = button(actions, '移除', 'text-action danger', () => {
        chosen = chosen.filter(c => c !== entry);
        change('favorite', entry);
      });
      remove.setAttribute('aria-label', `移除 ${model.displayName} ${entry.size}`);
    }
    function compareChosen() {
      const unique = new Set(chosen.map(c => c.name));
      if (unique.size !== chosen.length && chosen.length !== 2) return app.toast('请选择不同型号，或同一型号的两个尺码');
      comparison.reset(input, null, chosen);
      navigate(unique.size === 1 ? 'sizes' : 'models');
    }
    function emptyState(title, hint) {
      const panel = node(content, 'div', 'library-card record-empty');
      const body = $('shopBody');
      let previousScroll = 0;
      const map = button(panel, '', 'record-map', () => {
        const expand = map.getAttribute('aria-expanded') !== 'true';
        if (expand) previousScroll = body.scrollTop;
        map.setAttribute('aria-expanded', String(expand));
        map.setAttribute('aria-label', expand ? '收起 Jonestopia 地图' : '放大 Jonestopia 地图');
        if (expand) {
          const top = map.getBoundingClientRect().top - body.getBoundingClientRect().top;
          const overflow = top + map.offsetHeight + 10 - body.clientHeight;
          body.scrollTop += Math.max(0, Math.min(top - 10, overflow));
        } else body.scrollTop = previousScroll;
      });
      map.setAttribute('aria-expanded', 'false');
      map.setAttribute('aria-label', '放大 Jonestopia 地图');
      const poster = node(map, 'img');
      poster.alt = 'Jonestopia 手绘雪场地图';
      poster.width = 867;
      poster.height = 1245;
      poster.src = './assets/home/jonestopia-map.webp';
      const copy = node(panel, 'div', 'record-empty-copy');
      node(copy, 'h3', '', title);
      node(copy, 'p', 'shop-muted', hint);
    }
    function favorites() {
      if (!records.favorites.length) {
        emptyState('还没有收藏', '在选码结果页点「☆ 收藏」，就能在这里对比喜欢的雪板。');
        return;
      }
      node(content, 'p', 'shop-muted', input ? `按当前输入核对　${bodyText(input)}` : '请先修正首页输入，再查看收藏适配度。');
      const actions = node(content, 'div', 'collection-actions');
      node(actions, 'b', '', `我的收藏 · ${records.favorites.length}`);
      const compare = button(actions, `对比所选 · ${chosen.length}/3`, 'shop-primary', compareChosen);
      compare.id = 'compareChosen';
      compare.disabled = chosen.length < 2 || !input;
      for (const entry of records.favorites) recordRow(entry, false);
    }
    function history() {
      const settings = node(content, 'section', 'library-card');
      const label = node(settings, 'label', 'remember-row');
      node(label, 'b', '', '在此设备保留最近 20 条');
      const toggle = node(label, 'input');
      toggle.type = 'checkbox';
      toggle.id = 'rememberHistory';
      toggle.checked = records.remember;
      toggle.disabled = !['ready', 'saving'].includes(store.mode());
      toggle.addEventListener('change', () => change('remember', toggle.checked));
      node(settings, 'p', 'shop-muted', '历史包含身体数据。开启后保存当前及后续记录，关闭后移除设备上的历史，本次仍可查看。');
      if (!records.history.length) {
        emptyState('暂无选板记录', '完成一次选码后，可在这里查看当时的滑手数据和选码结果。');
        return;
      }
      const actions = node(settings, 'div', 'history-actions');
      node(actions, 'b', '', `最近查看 · ${records.history.length}`);
      confirmAction(actions, '清空历史', () => change('clearHistory'));
      for (const entry of records.history) recordRow(entry, true);
    }
    function drawLibrary() {
      content.textContent = '';
      if (!canEdit()) return;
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
      $('shopTitle').textContent = personal ? '我的选板记录' : '雪板对比与反查';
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
    function open(tab, selection) {
      if (rider.guest() && libraryTabs[tab]) return;
      const current = app.current();
      const source = current || app.input(!!libraryTabs[tab]);
      input = source ? root.JonesLibrary.rider(source) : null;
      if (compareTabs[tab]) {
        if (!input) return app.toast($('formError').textContent);
        comparison.reset(input, current, selection ? [selection] : null);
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
      view.hidden = true;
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
      trigger.addEventListener('click', () => open(trigger.dataset.tool));
    }
    $('shopClose').addEventListener('click', dismiss);
    $('favoriteSize').addEventListener('click', () => {
      if (rider.guest()) return;
      if (!canEdit()) return open('favorites');
      const selection = pick(app.current());
      change('favorite', selection);
      const note = store.favorite(selection) ? '已加入收藏' : '已移出收藏';
      if (sessionOnly()) app.toast(`${note} · 仅本次有效`);
      else if (store.mode() === 'writeError') app.toast(messages.writeError);
      else if (store.mode() === 'saving') {
        pendingFavorite = note;
        app.toast('正在更新收藏…');
      } else app.toast(note);
    });
    view.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        const map = content.querySelector('.record-map[aria-expanded=true]');
        if (map) map.click();
        else dismiss();
        return;
      }
      if (e.key !== 'Tab') return;
      const focusable = Array.from(view.querySelectorAll('button, select, input')).filter(el => !el.disabled && el.tabIndex >= 0 && el.offsetWidth);
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (e.shiftKey && e.target === first || !e.shiftKey && e.target === last) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    });
    return { ranking, result, rider, reopen, clearNav, bindFinder, reverse: board => open('reverse', board) };
  };
})(window);
