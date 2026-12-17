/* 个人档案、当前输入和帮别人选板是三份独立数据。只有明确的保存动作可以写档案。 */
(function (root) {
  'use strict';
  const $ = id => document.getElementById(id);
  const directions = { regular: '左脚在前', goofy: '右脚在前' };
  const labels = { H: '身高', W: '体重', EU: '鞋码', level: '水平', pref: '偏好', style: '风格',
    stanceDir: '站姿', fa: '前脚', ba: '后脚', length: '外底', span: '站距', offset: '偏移' };
  const units = { H: ' cm', W: ' kg', fa: '°', ba: '°', length: ' mm', span: ' cm', offset: ' mm' };

  function display(app, key, value) {
    if (value == null) return '未填';
    if (key === 'EU') return `EU ${value}`;
    if (key === 'style') return value === 'freeride' ? '道外野雪' : app.styles[value].label;
    if (key === 'fa' || key === 'ba' || key === 'offset') return (value > 0 ? '+' : value < 0 ? '−' : '') + Math.abs(value) + units[key];
    const choices = { level: app.levels, pref: app.prefs, stanceDir: directions };
    if (choices[key]) return choices[key][value];
    return `${value}${units[key]}`;
  }
  function differences(app, saved, input) {
    if (!input) return ['请检查身高、体重或进阶测量值'];
    const before = Object.assign({}, saved, saved.setup);
    const after = Object.assign({}, input, input.setup);
    return Object.keys(labels).filter(key => before[key] !== after[key] && !(before[key] == null && after[key] == null))
      .map(key => `${labels[key]} ${display(app, key, before[key])} → ${display(app, key, after[key])}`);
  }

  // 使用独立的编辑表单。取消、关闭或切到其他标签均不会改动首页。
  function buildFields(form, initial, app, node, limited, manualPref) {
    const values = Object.assign({}, initial, initial.setup);
    const fields = {};
    function group(title) {
      const box = node(form, 'section', 'library-card profile-fields');
      const heading = node(box, 'h3');
      node(heading, 'span', '', title);
      const grid = node(box, 'div', 'profile-grid');
      return grid;
    }
    function field(box, key, title, tag) {
      const row = node(box, 'label', 'profile-field');
      node(row, 'span', '', title);
      const wrap = node(row, 'span', 'field-control');
      const el = node(wrap, tag, 'pick-field');
      if (tag === 'select') node(wrap, 'i', 'down');
      el.id = `profile-${key}`;
      fields[key] = el;
      return el;
    }
    function number(box, key, title, source) {
      const el = field(box, key, title, 'input');
      const base = $(source);
      el.type = 'number';
      for (const attr of ['min', 'max', 'step']) el[attr] = base[attr];
      el.required = key === 'H' || key === 'W';
      if (Number(el.min) >= 0) el.setAttribute('inputmode', el.step === '1' ? 'numeric' : 'decimal');
      el.placeholder = `${el.min}–${el.max}`;
      el.value = values[key] == null ? '' : String(values[key]);
    }
    function select(box, key, title, options) {
      const el = field(box, key, title, 'select');
      if (typeof options === 'string') {
        for (const opt of $(options).options) {
          const option = opt.cloneNode(true);
          if (!opt.value) option.textContent = '未填';
          else if (key === 'EU') option.textContent = 'EU ' + opt.value;
          el.appendChild(option);
        }
      } else {
        for (const value of Object.keys(options)) node(el, 'option', '', options[value]).value = value;
      }
      el.value = values[key] == null ? '' : String(values[key]);
    }
    const body = group(limited ? '本次滑手数据' : '身体数据');
    number(body, 'H', '身高', 'heightInput');
    number(body, 'W', '体重', 'weightVal');
    select(body, 'EU', '雪鞋欧码', 'bootSelect');
    const riding = group('滑行水平');
    const segments = node(riding, 'div', 'profile-levels');
    select(riding, 'level', '水平', app.levels);
    fields.level.parentNode.parentNode.className = 'level-select';
    fields.level.tabIndex = -1;
    fields.level.parentNode.parentNode.setAttribute('aria-hidden', 'true');
    const buttons = Object.keys(app.levels).map(key => {
      const control = node(segments, 'button', '', app.levels[key]);
      control.type = 'button';
      control.dataset.value = key;
      control.addEventListener('click', () => { fields.level.value = key; markLevel(); });
      return control;
    });
    function markLevel() {
      buttons.forEach(b => {
        const checked = fields.level.value === b.dataset.value;
        b.setAttribute('aria-pressed', String(checked));
        b.innerHTML = (checked ? root.JonesUI.icon('check', 16) : '') + app.levels[b.dataset.value];
      });
    }
    markLevel();
    fields.level.addEventListener('change', markLevel);
    // 复用精确选码的图卡和地形标签。点击只更新本表单草稿，取消后不影响原值。
    function choices(id, key, title) {
      const heading = node(riding, 'h3', '', title);
      if (key === 'style') node(heading, 'small', '', '可选 · 再点取消');
      const list = $(id).cloneNode(true);
      list.id = 'profile-' + key;
      list.setAttribute('role', 'group');
      list.setAttribute('aria-label', title);
      riding.appendChild(list);
      for (const button of list.children) {
        button.type = 'button';
        button.addEventListener('click', () => {
          const next = button.dataset[key];
          if (key === 'pref') {
            manualPref = true;
            values.pref = next;
          } else {
            values.style = values.style === next ? null : next;
            if (!manualPref) values.pref = values.style ? app.styles[values.style].pref : 'none';
          }
          markChoices();
        });
      }
      return list;
    }
    const prefs = choices('prefGrid', 'pref', '操控偏好');
    const styles = choices('styleChips', 'style', '常滑地形与玩法');
    const hint = node(riding, 'p', 'field-hint');
    hint.setAttribute('role', 'status');
    function markChoices() {
      for (const list of [prefs, styles]) {
        const key = list === prefs ? 'pref' : 'style';
        for (const button of list.children) {
          const active = button.dataset[key] === values[key];
          button.classList.toggle('is-on', active);
          button.setAttribute('aria-pressed', String(active));
        }
      }
      hint.textContent = manualPref ? '切换地形会保留你的操控偏好。' :
        values.style ? '已按地形匹配「' + app.prefs[values.pref] + '」，可手动改选。' : '选择地形可自动匹配操控偏好。';
    }
    markChoices();
    const setup = group('常用站姿');
    select(setup.parentNode.querySelector('h3'), 'stanceDir', '站姿方向', directions);
    const diagram = node(setup.parentNode, 'div', 'profile-diagram');
    setup.parentNode.insertBefore(diagram, setup);
    select(setup, 'fa', '前脚', 'frontAngle');
    select(setup, 'ba', '后脚', 'backAngle');
    number(setup, 'span', '站距', 'stanceSpan');
    const measurements = node(setup.parentNode, 'div', 'profile-measure');
    number(measurements, 'length', '外底长', 'soleLength');
    number(measurements, 'offset', '偏移', 'bootOffset');
    for (const key of ['H', 'W', 'span', 'length', 'offset']) node(fields[key].parentNode, 'em', '', units[key].trim());
    node(measurements, 'p', 'shop-muted', '偏移向鞋尖为正，向鞋跟为负。');
    function draw() { diagram.innerHTML = stance(read()); }
    form.addEventListener('change', draw);
    for (const key of ['span', 'length', 'offset']) fields[key].addEventListener('input', draw);
    const numeric = key => fields[key].value === '' ? null : Number(fields[key].value);
    const read = () => ({ H: numeric('H'), W: numeric('W'), EU: numeric('EU'), level: fields.level.value,
      pref: values.pref, style: values.style, stanceDir: fields.stanceDir.value,
      setup: { fa: numeric('fa'), ba: numeric('ba'), length: numeric('length'), span: numeric('span'), offset: numeric('offset') } });
    draw();
    return read;
  }

  function stance(r) {
    return root.JonesStance.profile(r);
  }

  root.JonesProfile = function (app, store, ui) {
    const { node, button, bodyText, sessionOnly } = ui;
    const checkbox = $('rememberRider');
    let personal = null, touched = false, loaded = false, pending = '', dismissed = false;
    const guest = () => !!personal;
    const profile = () => guest() ? null : store.state.profile;
    const canSave = () => !guest() && !['loading', 'readError', 'writeError'].includes(store.mode());

    function change(value, action) {
      if (!canSave()) return false;
      checkbox.checked = false;
      const switching = action === 'activateProfile';
      const success = switching ? '已切换到「' + value + '」' : value ? '档案已保存到本机' : '已删除滑手档案';
      pending = success;
      if (!store.change(action || 'profile', value)) {
        pending = '';
        return false;
      }
      if (sessionOnly()) {
        pending = '';
        app.toast(switching ? success : value ? '已应用档案 · 仅本次有效' : '已删除本次档案');
      }
      return true;
    }
    const icon = root.JonesUI.icon;
    const habits = saved => [app.levels[saved.level], saved.style && display(app, 'style', saved.style),
      app.prefs[saved.pref].replace('优先', '')].filter(Boolean).join('　/　');
    function info(content) {
      const line = node(content, 'div', 'rinfo');
      line.innerHTML = icon('lock-keyhole', 15) + (sessionOnly() ? '数据仅限本次使用，退出后不会保留。' : '资料仅保存在小红书本机加密缓存中。');
    }
    function stats(content, source) {
      const grid = node(content, 'div', 'rstats');
      for (const key of ['H', 'W', 'EU']) {
        const box = node(grid, 'div');
        node(box, 'span', '', key === 'EU' ? '雪鞋欧码' : labels[key]);
        const text = display(app, key, source[key]);
        node(box, 'b').innerHTML = text.replace(/EU|cm|kg/g, '<em>$&</em>');
      }
    }
    function cover(content, image, title, subtitle) {
      const hero = node(content, 'div', 'rphoto p' + image);
      const photo = node(hero, 'img');
      photo.src = './assets/photos/' + image + '.webp';
      photo.alt = '';
      const copy = node(hero, 'div');
      node(copy, 'div', 'rkicker', 'RIDER PROFILE');
      node(copy, 'h3', '', title);
      if (subtitle) node(copy, 'b', '', subtitle);
    }
    function applyActive() {
      const current = app.current();
      ui.close();
      if (profile()) app.home(profile(), current && current.model, null, true);
      else {
        app.resetRider();
        $('backBtn').click();
      }
    }
    function removeAction(content) {
      if (!profile()) return;
      const remove = node(content, 'div', 'profile-footer profile-delete');
      ui.confirmAction(remove, '删除档案', () => {
        if (change(null)) applyActive();
      }, store.state.profileName);
    }

    // 选择预设不会将未保存的微调写回上一个滑手。访客走独立路径，不添加新档案。
    function guestRoute() {
      ui.close();
      startGuest();
      $('backBtn').click();
    }
    function presets(content, input) {
      const saved = profile();
      const records = store.state;
      const total = records.otherProfiles.length + (saved ? 1 : 0);
      const add = () => {
        content.textContent = '';
        editor(content, input, false, true, true);
      };
      cover(content, 92, '我的滑手', sessionOnly() ? '仅本次可用，退出后不会保留。' : '选择滑手，自动填入身体数据和滑行偏好。');
      const head = node(content, 'h3', 'library-heading preset-heading', total ? '滑手档案' : '添加第一位滑手');
      if (total) {
        const create = button(head, '新增滑手', 'text-action', add);
        create.id = 'addProfile';
        create.disabled = !canSave();
        create.insertAdjacentHTML('afterbegin', icon('plus',16));
      } else {
        node(content, 'p', 'shop-muted', '保存自己的数据，或为常一起滑雪的人分别建立档案。');
        const create = button(content, '建立滑手档案', 'shop-primary preset-create', add);
        create.id = 'addProfile';
        create.disabled = !canSave();
        create.insertAdjacentHTML('afterbegin', icon('plus',18));
      }
      function row(name, data, active) {
        const pick = button(content, '', 'preset-row', () => {
          if (active || change(name, 'activateProfile')) applyActive();
        });
        pick.disabled = !canSave();
        pick.setAttribute('aria-pressed',String(active));
        node(pick, 'span', 'preset-mark').innerHTML = icon('user-round', 21);
        const copy = node(pick, 'span', 'preset-copy');
        node(copy, 'b', '', name);
        node(copy, 'small', '', bodyText(data));
        node(copy, 'small', '', habits(data));
        node(pick, 'span', 'preset-flag').innerHTML = active ? icon('check',15) + '当前' : icon('chevron-right',18);
      }
      if (saved) row(records.profileName, saved, true);
      for (const item of records.otherProfiles) row(item.name, item.input, false);
      if (saved && differences(app,saved,input).length) {
        node(content, 'p', 'preset-warning', '切换滑手将使用已保存的数据，当前临时调整不会写入档案。');
      }
      const guestLink = button(content, '', 'preset-guest', guestRoute);
      guestLink.id = 'guestRoute';
      guestLink.innerHTML = icon('users-round',22) + '<span><b>帮别人选板</b><small>访客不存档，不记入选板历史。</small></span>' + icon('arrow-right',19);
      if (total > 1) node(content, 'p', 'shop-muted preset-note', '档案单独保存，收藏和历史在本机共享。');
    }
    function presetTools(content, input) {
      const bar = node(content, 'div', 'preset-tools');
      const pick = button(bar, '', 'preset-pick', ui.showPicker);
      pick.innerHTML = icon('user-round', 17);
      node(pick, 'b', '', store.state.profileName);
      pick.setAttribute('aria-label', '切换滑手，当前为' + store.state.profileName);
      pick.insertAdjacentHTML('beforeend', icon('chevron-down', 17));
      const add = button(bar, '新增滑手', 'text-action', () => {
        content.textContent = '';
        editor(content, input, false, true, false);
      });
      add.id = 'addProfile';
      add.disabled = !canSave();
      add.insertAdjacentHTML('afterbegin', icon('plus',16));
    }
    function show(content, input, directEdit) {
      const saved = profile();
      const limited = !saved && sessionOnly();
      if (directEdit || limited) return editor(content, input, limited);
      const edit = () => {
        content.textContent = '';
        editor(content, input, false);
      };
      const footer = () => node(content, 'div', 'library-footer');
      if (!saved) {
        cover(content, 93, '建立滑手档案');
        const intro = node(content, 'div', 'rintro');
        for (const [ico, title, sub] of [
          ['sliders-horizontal','一人一份档案','可添加多个滑手，切换时自动填入数据。'],
          ['users-round','帮别人选板','切换到访客模式，保留自己的数据。'],
          ['lock-keyhole','资料仅存本机','档案保存在小红书本机加密缓存中。']
        ]) {
          const row = node(intro, 'div');
          row.innerHTML = icon(ico, 21);
          const text = node(row, 'div');
          node(text, 'h3', '', title);
          node(text, 'p', '', sub);
        }
        const actions = footer();
        button(actions, '仅本次使用', 'library-back', ui.dismiss);
        const create = button(actions, '建立滑手档案', 'shop-primary', edit);
        create.insertAdjacentHTML('beforeend', icon('arrow-right', 18));
        create.id = 'createProfile';
        create.disabled = !canSave();
        return;
      }
      presetTools(content, input);
      const diff = differences(app, saved, input);
      if (input && diff.length) {
        cover(content, 46, '本次有 ' + diff.length + ' 项变化');
        node(content, 'p', 'rlead', '本次已使用新数据选码，原档案保持不变。');
        const grid = node(content, 'div', 'rdiff');
        const before = Object.assign({}, saved, saved.setup);
        const after = Object.assign({}, input, input.setup);
        grid.innerHTML = '<div><span>数据</span><b>已保存</b><i></i><b>本次</b></div>';
        for (const key of Object.keys(labels)) {
          if (before[key] === after[key] || before[key] == null && after[key] == null) continue;
          const row = node(grid, 'div');
          node(row, 'span', '', labels[key] + (key === 'fa' || key === 'ba' ? '角度' : ''));
          node(row, 'b', '', display(app, key, before[key]));
          node(row, 'i').innerHTML = icon('arrow-right', 17);
          node(row, 'b', '', display(app, key, after[key]));
        }
        button(content, '更新当前滑手档案', 'library-back update-profile', () => {
          if (!change(input)) return;
          ui.dismiss();
          app.apply(input);
          home();
        }).disabled = !canSave();
        button(content, '恢复档案数据', 'profile-reset', () => { ui.dismiss(); restore(); })
          .insertAdjacentHTML('afterbegin', icon('rotate-ccw', 18));
        info(content);
        button(footer(), '仅本次使用', 'shop-primary', ui.dismiss);
        removeAction(content);
        return;
      }
      cover(content, 92, '滑手档案', habits(saved));
      stats(content, saved);
      const heading = node(content, 'h3', 'library-heading', '常用站姿');
      node(heading, 'small', '', directions[saved.stanceDir]);
      content.insertAdjacentHTML('beforeend', stance(saved));
      for (const key of ['length', 'offset']) {
        const row = node(content, 'div', 'rrow');
        node(row, 'span', '', key === 'length' ? '雪鞋外底长' : saved.setup && saved.setup.offset < 0 ? '向脚跟偏移' : '向脚尖偏移');
        const v = saved.setup && saved.setup[key];
        node(row, 'b', '', v == null ? '未填' : Math.abs(v) + ' mm');
      }
      info(content);
      const actions = footer();
      button(actions, '帮别人选板', 'library-back', guestRoute);
      button(actions, '编辑档案', 'shop-primary', edit).insertAdjacentHTML('afterbegin', icon('pencil', 17));
      removeAction(content);
    }
    function editor(content, input, limited, creating, fromPicker) {
      const isNew = creating || !profile();
      if (!limited) ui.subpage('editor', creating && profile() ? '新增滑手' : '编辑滑手档案', true);
      const blank = { H: null, W: null, EU: null, style: null, pref: 'none', level: 'mid', stanceDir: 'regular', setup: null };
      const initial = creating && profile() ? blank : profile() || input || blank;
      const form = node(content, 'form', 'profile-form');
      form.id = 'profileForm';
      form.autocomplete = 'off';
      form.noValidate = true;
      if (limited) {
        form.classList.add('limited');
        const notice = node(form, 'div', 'rnotice');
        notice.innerHTML = icon('lock-keyhole-open', 19) + '<div><b>暂时无法使用加密缓存</b><p>数据仅限本次使用，退出后不会保留。</p></div>';
      }
      const nameField = node(form, 'label', 'preset-name');
      node(nameField, 'span', '', '滑手昵称');
      const nickname = node(nameField, 'input');
      nickname.id = 'profile-name';
      nickname.type = 'text';
      nickname.maxLength = 24;
      nickname.placeholder = '如何称呼这位滑手？';
      nickname.autocomplete = 'off';
      if (!profile()) nickname.value = '我';
      else if (!creating) nickname.value = store.state.profileName;
      else {
        let n = store.state.otherProfiles.length + 2;
        while (!store.nameAvailable('滑手 ' + n, true)) n++;
        nickname.value = '滑手 ' + n;
      }
      // 已保存、已出结果或手动选过的偏好优先。只有新滑手默认按地形自动带入。
      const manualPref = profile() ? !creating : input && (app.current() || app.prefManual());
      const read = buildFields(form, initial, app, node, limited, !!manualPref);
      const error = node(form, 'p', 'profile-error');
      error.setAttribute('role', 'alert');
      const actions = node(form, 'div', 'profile-footer library-footer');
      if (!limited) button(actions, '取消', 'library-back', fromPicker ? ui.showPicker : ui.dismiss).id = 'cancelProfile';
      const save = node(actions, 'button', 'shop-primary', sessionOnly() ? '仅本次使用' : '保存并使用');
      save.type = 'submit';
      save.id = 'saveProfile';
      save.disabled = !canSave();
      form.addEventListener('submit', event => {
        event.preventDefault();
        const name = nickname.value.trim();
        if (!store.nameAvailable(name, isNew)) {
          error.textContent = name ? '请换一个未使用的滑手昵称。' : '请填写滑手昵称。';
          nickname.setCustomValidity(error.textContent);
          if (typeof nickname.reportValidity === 'function') nickname.reportValidity();
          nickname.setCustomValidity('');
          nickname.focus();
          return;
        }
        const invalid = form.querySelector('input:invalid');
        if (invalid) {
          const name = labels[invalid.id.slice(8)];
          const precision = invalid.step === '1' ? '请填写整数' : '最多一位小数';
          error.textContent = `${name}范围 ${invalid.min} 至 ${invalid.max}，${precision}。`;
          invalid.setCustomValidity(error.textContent);
          if (typeof invalid.reportValidity === 'function') invalid.reportValidity();
          invalid.setCustomValidity('');
          invalid.focus();
          return;
        }
        if (!change({ name: name, input: read() }, isNew ? 'createProfile' : 'saveProfile')) return;
        applyActive();
      });
      form.addEventListener('input', () => { error.textContent = ''; });
      if (!isNew) removeAction(content);
    }

    function startGuest() {
      if (guest()) return;
      ui.clearGuestComparison();
      const model = app.model();
      personal = { input: app.input(true), model, audience: app.rankingAudience(model) };
      touched = true;
      checkbox.checked = false;
      app.resetRider();
      if (app.goStep) app.goStep('homeStep');
      home();
    }
    function leaveGuest() {
      const previous = personal;
      if (!previous) return;
      ui.clearGuestComparison();
      personal = null;
      const mine = profile() || previous.input;
      if (!mine) app.resetRider();
      app.home(mine || app.input(true), previous.model, previous.audience);
      home();
    }
    function restore() {
      if (profile()) app.home(profile(), app.current() && app.current().model);
    }
    function saveCurrent(input) {
      if (!input || !change(input)) return;
      app.apply(input);
      sync(store.mode());
    }
    function setChanges(box, current, diff) {
      box.textContent = '';
      box.hidden = !diff.length;
      if (!diff.length) return false;
      node(box, 'p', 'rider-diff', diff.join(' · '));
      const buttons = node(box, 'div', 'rider-buttons');
      button(buttons, '恢复档案', 'restore-rider', restore);
      button(buttons, '更新档案', 'update-rider', () => saveCurrent(current)).disabled = !current || !canSave();
      return true;
    }
    function summary(saved) {
      const style = saved.style ? ` · ${app.styles[saved.style].label}` : '';
      const lines = [bodyText(saved), `${app.levels[saved.level]} · ${app.prefs[saved.pref]}${style}`];
      if (saved.setup && (saved.setup.fa != null || saved.setup.ba != null)) {
        const angle = value => value == null ? '—' : `${value > 0 ? '+' : ''}${value}°`;
        lines.push(`${directions[saved.stanceDir]} ${angle(saved.setup.fa)} / ${angle(saved.setup.ba)}`);
      }
      if (sessionOnly()) lines.push('仅本次有效');
      return lines.join('\n');
    }
    function showStatus(saved, temporary) {
      const other = guest();
      const mode = store.mode();
      const title = $('riderTitle'), info = $('riderInfo');
      document.body.classList.toggle('guest-mode', other);
      document.body.classList.toggle('rider-active', !!saved && !other);
      $('guestResult').hidden = !other;
      $('riderHome').classList.toggle('has-profile', !!saved);
      $('riderHome').classList.toggle('has-error', mode === 'readError' || mode === 'writeError');
      $('switchRider').innerHTML = other ? icon('arrow-left-right', 18) + '返回我的选板' : '切换滑手';
      $('bodyTitle').textContent = other ? '输入对方的身体数据' : '输入身体数据';
      $('editRider').hidden = !saved;
      info.hidden = false;
      if (other) {
        title.textContent = '正在帮别人选板';
        info.textContent = '本次单独填写，不会更改你的档案或写入个人历史。';
      } else if (saved) {
        title.textContent = store.state.profileName + (temporary ? ' · 临时数据' : ' · 已应用');
        info.textContent = (temporary ? '原档案　' : '') + summary(saved);
      } else {
        title.textContent = '为自己选板';
        info.textContent = '';
        info.hidden = true;
      }
      if (!other && ['loading', 'readError', 'writeError'].includes(mode)) {
        const notices = { loading: '正在读取档案，可直接选板。', readError: '读取失败，请在滑手档案中重试。', writeError: '设备未确认保存，请在滑手档案中重试。' };
        info.textContent = notices[mode];
        info.hidden = false;
      }
    }
    function home() {
      const saved = profile(), input = app.input(true);
      const diff = saved ? differences(app, saved, input) : [];
      showStatus(saved, diff.length > 0);
      setChanges($('riderChanges'), input, diff);
      const offer = !saved && canSave();
      $('rememberChoice').hidden = !offer;
      $('rememberHint').textContent = sessionOnly() ? '当前环境仅本次有效，关闭后清除。' : '完成选码后保存在本机，下次打开自动填入。';
      const reminder = $('riderReminder');
      setChanges(reminder, input, diff);
      if (guest() || saved) {
        reminder.hidden = false;
        const line = node(reminder, 'strong', '', $('riderTitle').textContent);
        reminder.insertBefore(line, reminder.firstChild);
      }
      $('riderChoice').hidden = !offer && reminder.hidden;
    }
    function resultPanel(r) {
      const panel = $('resultProfile');
      panel.textContent = '';
      panel.hidden = true;
      if (guest()) return;
      const input = root.JonesLibrary.rider(r);
      if (profile()) {
        if (setChanges(panel, input, differences(app, profile(), input))) {
          const title = node(panel, 'strong', '', store.state.profileName + ' · 本次使用临时数据');
          panel.insertBefore(title, panel.firstChild);
        }
      } else if (r.quiz && !dismissed && canSave()) {
        panel.hidden = false;
        node(panel, 'strong', '', '保存我的滑手档案');
        node(panel, 'p', '', `${bodyText(input)} · ${app.levels[input.level]} · ${app.prefs[input.pref]}`);
        node(panel, 'p', '', sessionOnly() ? '仅本次打开有效。' : '下次自动填入。选板历史单独设置。');
        const row = node(panel, 'div', 'rider-buttons');
        button(row, '暂不保存', '', () => { dismissed = true; panel.hidden = true; });
        button(row, sessionOnly() ? '仅本次使用' : '保存到本机', 'update-rider', () => saveCurrent(input)).id = 'saveQuizRider';
      }
    }
    function sync(mode) {
      if (mode === 'ready' && !loaded) {
        loaded = true;
        if (!touched && !app.current() && profile()) app.apply(profile());
      }
      if (mode === 'ready' && pending) {
        app.toast(pending);
        pending = '';
      }
      if ($('saveProfile')) $('saveProfile').disabled = !canSave();
      home();
      if (app.current()) resultPanel(app.current());
    }
    function submitted(r) {
      if (checkbox.checked && !profile() && canSave()) change(r);
      checkbox.checked = false;
    }
    const guestBox = document.querySelector('#homeStep .home-tools');
    if (guestBox) {
      const guestReturn = button(document.querySelector('#homeStep .hero-brand'), '', 'guest-return', leaveGuest);
      guestReturn.innerHTML = icon('user-round', 21);
      guestReturn.setAttribute('aria-label', '返回我的选板');
      const panel = node(guestBox, 'div', 'guest-start');
      panel.innerHTML = '<div class="rguest">' + icon('users-round', 19) + '<b>正在帮别人选板</b><span>访客模式</span></div>' +
        '<div class="rphoto p8"><img alt="" src="./assets/photos/8.webp"><div><div class="rkicker">SNOWBOARD FINDER</div><h3>雪板尺码选择助手</h3></div></div>';
      const body = node(panel, 'div', 'guest-routes');
      function route(ico, label, sub, target) {
        const el = button(body, '', 'rroute', () => $(target).click());
        el.innerHTML = icon(ico, 23) + '<span><b>' + label + '</b><small>' + sub + '</small></span>' + icon('arrow-right', 21);
      }
      route('timer', '30 秒速查选板', '根据滑行习惯，推荐型号和尺码。', 'quizEntry');
      route('ruler', '按指定型号选码', '已有心仪的雪板，直接核对尺码。', 'modelTrigger');
      node(body, 'div', 'rnotice').innerHTML = icon('lock-keyhole', 18) +
        '<div><b>本次填写的数据单独使用</b><p>不会改动你的档案，也不会写入个人历史。</p></div>';
    }
    const main = document.querySelector('main.content') || $('page');
    function formChanged(event) {
      if (event.target === checkbox || event.target.id === 'modelSelect') return;
      if (event.type === 'change' && event.target.tagName !== 'SELECT') return;
      if (event.type === 'input' && event.target.tagName === 'SELECT') return;
      if (event.type === 'click' && !event.target.closest('[data-dir],[data-f],[data-pref],[data-level],[data-style],[data-aud]')) return;
      touched = true;
      home();
    }
    for (const event of ['input', 'change', 'click']) main.addEventListener(event, formChanged);
    $('matchBtn').addEventListener('click', () => { touched = true; });
    $('quizEntry').addEventListener('click', () => { touched = true; checkbox.checked = false; });
    $('switchRider').addEventListener('click', () => { if (guest()) leaveGuest(); else ui.openPicker(); });
    $('leaveGuest').addEventListener('click', leaveGuest);
    return { sync, home, guest, profile, show, presets, stats, info, habits, submitted, startGuest };
  };
})(window);
