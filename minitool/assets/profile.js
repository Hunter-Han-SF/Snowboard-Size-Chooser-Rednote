/* 个人档案、当前输入和帮别人选板是三份独立数据。只有明确的保存动作可以写档案。 */
(function (root) {
  'use strict';
  const $ = id => document.getElementById(id);
  const directions = { regular: '左脚前', goofy: '右脚前' };
  const labels = { H: '身高', W: '体重', EU: '鞋码', level: '水平', pref: '偏好', style: '风格',
    stanceDir: '站姿', fa: '前脚', ba: '后脚', length: '外底', span: '站距', offset: '偏移' };
  const units = { H: ' cm', W: ' kg', fa: '°', ba: '°', length: ' mm', span: ' cm', offset: ' mm' };

  function display(app, key, value) {
    if (value == null) return '未填';
    if (key === 'EU') return `EU ${value}`;
    if (key === 'style') return app.styles[value].label;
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
  function buildFields(form, initial, app, node) {
    const values = Object.assign({}, initial, initial.setup);
    const fields = {};
    function group(title, number) {
      const box = node(form, 'section', 'library-card profile-fields');
      const heading = node(box, 'h3');
      node(heading, 'span', 'profile-index', number);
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
          else if (key === 'EU') option.textContent = opt.value;
          el.appendChild(option);
        }
      } else {
        for (const value of Object.keys(options)) node(el, 'option', '', options[value]).value = value;
      }
      el.value = values[key] == null ? '' : String(values[key]);
    }
    const body = group('身体信息', '01');
    number(body, 'H', '身高 cm', 'heightInput');
    number(body, 'W', '体重 kg', 'weightVal');
    select(body, 'EU', '雪鞋 EU', 'bootSelect');
    const riding = group('滑行习惯', '02');
    select(riding, 'level', '水平', app.levels);
    select(riding, 'pref', '操控偏好', app.prefs);
    const styles = { '': '未选择' };
    for (const key of Object.keys(app.styles)) styles[key] = app.styles[key].label;
    select(riding, 'style', '常用风格', styles);
    const setup = group('站姿与测量（可选）', '03');
    select(setup, 'stanceDir', '站姿方向', directions);
    select(setup, 'fa', '前脚角度', 'frontAngle');
    select(setup, 'ba', '后脚角度', 'backAngle');
    number(setup, 'length', '鞋底长 mm', 'soleLength');
    number(setup, 'span', '站距 cm', 'stanceSpan');
    number(setup, 'offset', '偏移 mm', 'bootOffset');
    node(setup.parentNode, 'p', 'shop-muted', '偏移向脚尖为正、向脚跟为负。填写双脚角度和外底长或鞋码后，出界估算会辅助比较合格尺码。');
    const numeric = key => fields[key].value === '' ? null : Number(fields[key].value);
    return () => ({ H: numeric('H'), W: numeric('W'), EU: numeric('EU'), level: fields.level.value,
      pref: fields.pref.value, style: fields.style.value || null, stanceDir: fields.stanceDir.value,
      setup: { fa: numeric('fa'), ba: numeric('ba'), length: numeric('length'), span: numeric('span'), offset: numeric('offset') } });
  }

  root.JonesProfile = function (app, store, ui) {
    const { node, button, bodyText, sessionOnly } = ui;
    const checkbox = $('rememberRider');
    let personal = null, touched = false, loaded = false, pending = '', dismissed = false;
    const guest = () => !!personal;
    const profile = () => guest() ? null : store.state.profile;
    const canSave = () => !guest() && !['loading', 'readError', 'writeError'].includes(store.mode());

    function change(value) {
      if (!canSave()) return false;
      checkbox.checked = false;
      pending = value ? '档案已保存到本机' : '已删除滑手档案';
      store.change('profile', value);
      if (sessionOnly()) {
        pending = '';
        app.toast(value ? '已应用档案 · 仅本次有效' : '已删除本次档案');
      }
      return true;
    }
    function editor(content, input) {
      const initial = profile() || input;
      if (!initial) {
        node(content, 'p', 'shop-tip', '请先修正首页的身高、体重或进阶测量值，再创建档案。');
        return;
      }
      const form = node(content, 'form', 'profile-form');
      form.id = 'profileForm';
      form.autocomplete = 'off';
      form.noValidate = true;
      const description = profile() ? '保存后，首页将使用这份档案，替换临时输入。' : '已带入本次选板数据。保存后可随时修改。';
      node(form, 'p', 'profile-intro', description);
      const read = buildFields(form, initial, app, node);
      const error = node(form, 'p', 'profile-error');
      error.setAttribute('role', 'alert');
      const actions = node(form, 'div', 'profile-footer');
      button(actions, '取消编辑', 'text-action', ui.dismiss || ui.close).id = 'cancelProfile';
      const save = node(actions, 'button', 'shop-primary', sessionOnly() ? '仅本次保存并应用' : '保存并应用');
      save.type = 'submit';
      save.id = 'saveProfile';
      save.disabled = !canSave();
      form.addEventListener('submit', event => {
        event.preventDefault();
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
        const value = read();
        if (!change(value)) return;
        ui.close();
        app.home(value, app.current() && app.current().model);
      });
      form.addEventListener('input', () => { error.textContent = ''; });
      if (!profile()) return;
      const remove = node(content, 'div', 'profile-footer profile-delete');
      ui.confirmAction(remove, '删除档案', () => {
        if (!change(null)) return;
        ui.close();
        app.resetRider();
        $('backBtn').click();
      });
    }

    function startGuest() {
      if (guest()) return;
      const model = app.model();
      personal = { input: app.input(true), model, audience: app.rankingAudience(model) };
      touched = true;
      checkbox.checked = false;
      app.resetRider();
      home();
    }
    function leaveGuest() {
      const previous = personal;
      if (!previous) return;
      personal = null;
      const mine = profile() || previous.input;
      if (!mine) app.resetRider();
      app.home(mine || app.input(true), previous.model, previous.audience);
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
      $('guestResult').hidden = !other;
      $('switchRider').textContent = other ? '返回我的选板' : '帮别人选板';
      $('bodyTitle').textContent = other ? '输入对方的身体数据' : '输入你的身体数据';
      $('editRider').hidden = !saved;
      info.hidden = false;
      if (other) {
        title.textContent = '正在帮别人选板';
        info.textContent = '本次单独填写，不会更改你的档案或写入个人历史。';
      } else if (saved) {
        title.textContent = temporary ? '正在使用临时数据' : '我的档案 · 已应用';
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
          const title = node(panel, 'strong', '', '本次使用临时数据');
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
    const main = document.querySelector('main.content');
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
    $('switchRider').addEventListener('click', () => { if (guest()) leaveGuest(); else startGuest(); });
    $('leaveGuest').addEventListener('click', leaveGuest);
    return { sync, home, guest, profile, editor, submitted, startGuest };
  };
})(window);
