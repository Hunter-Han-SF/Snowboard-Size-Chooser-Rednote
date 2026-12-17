/* 透视仅使用型号资料。板面和蓝图是同一张透明 WebP 的左右两帧。 */
(function (root) {
  'use strict';
  const $ = id => document.getElementById(id);
  const packages = {
    'Kids Prodigy Package': 'Youth Prodigy',
    'Kids Happy Mountain Package': 'Kids Happy Mountain'
  };
  const heights = { 高: 7, 中: 4, 低: 2 };
  const view = $('xrayView');
  const modes = $('xrModes');
  let releaseView, returnTo;
  const icon = (name, size) => root.JonesUI.icon(name, size);
  const shortName = model => model.displayName.replace(/^(Men’s|Women’s) /, '');
  const guide = ['NOSE', 'LAYER', 'INSERTS', 'EDGE', 'CORE', 'TAIL'];

  // 标题和构造标注共用当前型号信息，套装透视注明实际使用的单板。
  function prepareView() {
    if ($('xrBack')) return;
    const head = view.querySelector('.shop-header');
    const body = view.querySelector('.xr-body');
    const back = element(head, 'button', 'xr-back');
    back.id = 'xrBack';
    back.type = 'button';
    back.setAttribute('aria-label', '返回上一页');
    back.innerHTML = icon('arrow-left', 21);
    back.addEventListener('click', close);
    head.insertBefore(back, head.firstElementChild);
    head.querySelector('small').textContent = '结构透视';
    $('xrClose').innerHTML = icon('x', 21);
    const meta = element(body, 'div', 'xr-meta');
    body.insertBefore(meta, modes);
    meta.appendChild($('xrName'));
    meta.appendChild($('xrPackage'));
    const detail = view.querySelector('.xr-detail');
    const row = element(detail, 'div', 'xr-title');
    detail.insertBefore(row, detail.firstElementChild);
    row.appendChild($('xrPart'));
    const pager = element(row, 'div', 'xr-pages');
    for (const step of [-1, 1]) {
      const nav = element(pager, 'button', 'xr-nav');
      nav.type = 'button';
      nav.setAttribute('aria-label', step === -1 ? '上一项构造' : '下一项构造');
      nav.innerHTML = icon(step === -1 ? 'chevron-left' : 'chevron-right', 16);
      nav.addEventListener('click', () => {
        const labels = Array.from($('xrStage').querySelectorAll('.xr-label'));
        const current = labels.findIndex(el => el.getAttribute('aria-pressed') === 'true');
        if (labels.length) labels[(current < 0 ? (step < 0 ? labels.length - 1 : 0) : (current + step + labels.length) % labels.length)].click();
      });
      if (step === -1) element(pager, 'span', 'xr-index').id = 'xrIndex';
    }
    element(view.querySelector('.xr-notes'), 'small', 'xr-disclaimer', '结构位置仅作示意，以实板为准。');
  }
  const coreNotes = {
    '动力板芯': '竹木、泡桐和白杨组成三密度木芯，中心竹条加强回弹和抗扭能力。',
    '控制型板芯': '泡桐与白杨芯条按 2∶1 排列，兼顾轻量和减震。',
    '大师级板芯': '泡桐与白杨芯条按 1∶1 排列，兼顾弹性和耐用性。',
    '增强板芯': '沿边刃排列的竹木芯条加强扭转刚性，泡桐减轻重量。',
    '融合板芯': '轻量木芯搭配碳纤与玻纤复合层，兼顾减震和响应。'
  };

  function board(model) {
    const other = packages[model.name];
    if (!other) return model;
    return root.JONES_DATA.find(m => m.name === other);
  }
  function key(model) { return board(model).img.split('/').pop().split('.')[0]; }
  function spec(model) { return root.JONES_XRAY[key(model)]; }
  function contour(s) {
    if (!s.contour) return '3D 翘头';
    if (s.contour === '儿童') return '儿童 3D';
    return `${s.contour} 3D · ${heights[s.contour]} mm`;
  }
  function element(parent, tag, cls, text) {
    const el = document.createElement(tag);
    el.className = cls;
    if (text) el.textContent = text;
    parent.appendChild(el);
    return el;
  }

  // 标注是型号层级的技术说明，锚点表示相应区域，不作为精确安装位置。
  function nose(s) {
    const mm = heights[s.contour];
    if (mm) return [`${s.contour} 3D 板底`, `勺高 ${mm} mm`, `板头两侧向上抬起 ${mm} mm，减轻入弯时的边缘阻力，也有助于在软雪中浮起。`];
    if (s.contour === '儿童') return ['儿童 3D 板底', '凹形船底', '中央凹槽有助于保持直线滑行，抬高的两侧边缘让转向更平稳。'];
    return ['3D 翘头', '3D Flip Tips', '板端向上翘起，留出越过起伏雪面的空间。下方侧视线能看到起翘的过渡。'];
  }
  function reinforcement(s) {
    if (s.koroyd) return ['Koroyd 插片', '轻量减震', '蜂窝状插片用于吸收震动，减轻板端摆动时的负担。'];
    if (s.stringer) return ['碳纤 / 亚麻', '混合弦梁', '碳纤帮助传递力量，亚麻纤维吸收细碎震动。蓝图中的编织线显示弦梁走向。'];
    return [s.fiber, '层压结构', '双向编织的玻纤层带来较柔和的扭转手感，换刃时更宽容。'];
  }
  function inserts(s) {
    if (s.bridge) return ['无螺栓桥接', '分离板夹扣', '夹扣下方的板芯局部加厚，减少贯穿板底的固定件，加强两半板的连接。'];
    if (s.floatPack) return ['Float 孔位', '粉雪后移', '额外的安装孔组允许把站姿向板尾后移，帮助板头在深粉雪中浮起。'];
    return ['安装孔组', '固定器', '蓝图中的圆点标出固定器孔组，可用来调整站距。实际孔位以所选尺码的实板为准。'];
  }
  function edge(s) {
    if (!s.traction) return ['板腰', '侧切弧线', '板身中段向内收窄。立刃时，弧形侧切帮助雪板沿弯道行进。'];
    return ['齿状边刃', `${s.traction}强度`, '有效刃上的多个接触点，能在硬雪上提供更稳定的抓地力。'];
  }
  function core(s) {
    if (!s.core) return ['板底材料', s.base, '烧结底材可以吸收滑雪蜡，定期维护有助于保持顺畅滑行。'];
    const glass = s.fiber.replace('玻璃纤维', '玻纤');
    return [s.core.replace('分离板板芯', '分离板芯'), glass, coreNotes[s.core] || `板芯支撑板身，配合${s.fiber}影响雪板弯曲、回弹和扭转的手感。`];
  }
  function tail(s, model) {
    if (s.hull) return ['导流板尾', 'Speed Hull', '板尾底部设有纵向导流槽，配合高锥度的窄尾形状，让雪从板尾排出。'];
    if (s.taper) return [`${s.taper}锥度板尾`, '定向收窄', '板尾比板头窄，更容易在软雪里下沉，让板头保持浮力，转弯时也更容易释放板尾。'];
    return ['板尾轮廓', model.shape, '观察板尾的收边和起翘。配合下方侧视线，可以对照板头、板尾的形状。'];
  }

  // 入口和透视舞台共用同一张双帧图，切换当前对比型号时同步换图。
  function deckSource(model) { return `./assets/xray/${key(model)}.webp`; }

  function preview(parent, models) {
    const sample = element(parent, 'span', 'xr-sample');
    sample.setAttribute('aria-hidden', 'true');
    for (const side of ['face', 'core']) {
      const layer = element(sample, 'span', `xr-sample-layer xr-sample-${side}`);
      for (const model of models) {
        const img = element(element(layer, 'span', 'xr-sample-board'), 'img', 'xr-sample-image');
        img.alt = '';
        img.draggable = false;
        img.src = deckSource(model);
      }
    }
    element(sample, 'span', 'xr-beam');
    return sample;
  }

  function addDeck(parent, model) {
    const deck = element(parent, 'div', 'xr-deck');
    const source = deckSource(model);
    for (const side of ['surface', 'blue']) {
      const img = element(deck, 'img', `xr-${side}`);
      img.alt = '';
      img.draggable = false;
      img.onerror = () => {
        if (!deck.classList.contains('xr-error')) {
          deck.classList.add('xr-error');
          element(deck, 'span', '', '构造图未加载');
        }
      };
      img.src = source;
    }
  }

  function drag(target, stage, set) {
    function move(clientY) {
      if (stage.parentNode.dataset.mode && stage.parentNode.dataset.mode !== 'scan') return;
      const rect = stage.getBoundingClientRect();
      if (rect.height) set(100 * (clientY - rect.top) / rect.height);
    }
    const onLabel = e => e.target.closest('.xr-label');
    if (root.PointerEvent) {
      target.addEventListener('pointerdown', e => {
        if (!e.isPrimary || e.button !== 0 || onLabel(e)) return;
        target.setPointerCapture(e.pointerId);
        move(e.clientY);
      });
      target.addEventListener('pointermove', e => {
        if (target.hasPointerCapture(e.pointerId)) move(e.clientY);
      });
    } else {
      const touch = e => {
        if (onLabel(e) || e.touches.length !== 1) return;
        e.preventDefault();
        move(e.touches[0].clientY);
      };
      target.addEventListener('touchstart', touch, { passive: false });
      target.addEventListener('touchmove', touch, { passive: false });
    }
  }

  // 多板共用一个位置和一条扫描线。对比时只捕获滑块，留出滚动参数表的区域。
  function scanner(parent, models, start, update, compare) {
    const stage = element(parent, 'div', 'xr-track');
    for (const m of models) addDeck(stage, m);
    const slider = element(stage, 'button', 'xr-slider');
    slider.type = 'button';
    slider.setAttribute('role', 'slider');
    slider.setAttribute('aria-label', compare ? '同步透视进度' : '透视进度');
    slider.setAttribute('aria-orientation', 'vertical');
    slider.setAttribute('aria-valuemin', '0');
    slider.setAttribute('aria-valuemax', '100');
    element(slider, 'i', 'xr-grip').innerHTML = icon('move-vertical', 21);
    let value = start, frame = 0;
    function stop() { root.cancelAnimationFrame(frame); }
    function paint(next) {
      value = Math.max(0, Math.min(100, next));
      stage.style.setProperty('--cut', `${value}%`);
      slider.setAttribute('aria-valuenow', String(Math.round(value)));
      update(value);
    }
    function set(next) { stop(); paint(next); }
    function sweep() {
      if (root.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const begin = performance.now();
      function animate(now) {
        const t = Math.max(0, Math.min(1, (now - begin) / 780));
        paint(start * (1 - Math.pow(1 - t, 2)));
        if (t < 1) frame = root.requestAnimationFrame(animate);
      }
      paint(0);
      frame = root.requestAnimationFrame(animate);
    }
    slider.addEventListener('keydown', e => {
      const dest = { Home: 0, End: 100, ArrowUp: value - 2, ArrowDown: value + 2,
        ArrowLeft: value - 2, ArrowRight: value + 2, PageUp: value - 10, PageDown: value + 10 };
      if (Number.isFinite(dest[e.key])) { e.preventDefault(); set(dest[e.key]); }
    });
    drag(compare ? slider : stage, stage, set);
    set(start);
    return { set, stop, sweep, slider, stage };
  }

  function profilePoint(curve, value) {
    const p = value * (curve.length - 1) / 100;
    const i = Math.floor(p), f = p - i;
    $('xrSpot').setAttribute('cx', String(value * 3.6));
    $('xrSpot').setAttribute('cy', String(curve[i] * (1 - f) + curve[Math.ceil(p)] * f));
  }

  // 板图按高度等比缩放，标点随实际板宽移动。孔位在中心附近，边刃在侧切外侧。
  function align(stage, labels, spec) {
    const width = stage.clientHeight * (spec.width - 8) / 1200;
    const ratio = spec.koroyd && !spec.floatPack && !spec.bridge ? [.28, .22, .32, .31, .45, .31] : [.28, .22, .08, .41, .16, .31];
    labels.forEach((label, i) => {
      const end = i % 2 ? stage.clientWidth - label.offsetLeft : label.offsetLeft + label.offsetWidth;
      const space = stage.clientWidth / 2 - end;
      label.lastChild.style.width = Math.max(4, space - width * ratio[i]) + 'px';
    });
  }

  function showModel(model, m, s) {
    const label = $('xrName');
    label.textContent = '';
    element(label, 'span', 'xr-audience', m.displayName.slice(0, -shortName(m).length));
    element(label, 'span', '', shortName(m));
    label.classList.toggle('long', shortName(m).length > 15);
    $('xrPackage').hidden = model === m;
    $('xrProfile').textContent = m.profile.replace(/^指向型?\s*/, '指向 ').replace(/\s*\/\s*/, ' / ');
    $('xrCurve').setAttribute('d', s.profile.map((y, i) => `${i ? 'L' : 'M'}${360 * i / (s.profile.length - 1)} ${y}`).join(''));
  }

  function bindView(control, labels, s, choose) {
    const onMode = e => { if (e.target.dataset.mode) choose(e.target.dataset.mode); };
    const layout = () => align(control.stage, labels, s);
    const observer = root.ResizeObserver ? new root.ResizeObserver(layout) : null;
    if (observer) observer.observe(control.stage);
    else root.addEventListener('resize', layout);
    modes.addEventListener('click', onMode);
    layout();
    return () => {
      control.stop();
      modes.removeEventListener('click', onMode);
      if (observer) observer.disconnect();
      else root.removeEventListener('resize', layout);
    };
  }

  function open(model, opener) {
    returnTo = opener || (document.activeElement.closest('#boardSheet') && document.activeElement);
    prepareView();
    const m = board(model), s = spec(m);
    const stage = $('xrStage');
    // 具有 Koroyd、三轴玻纤与弦梁的实体板，可逐层查看材料；其他板仍按自身特征标注。
    const layers = !!(s.koroyd && s.stringer && s.fiber === '三轴玻璃纤维' && !m.isSplit && !s.floatPack && s.traction);
    const parts = layers ? [
      ['Koroyd', '轻量减震', reinforcement(s)[2]],
      [s.fiber, '层压结构', '玻纤沿三个方向铺设，支撑板身并帮助传递压刃的力量。'],
      core(s),
      ['弦梁', '碳纤与亚麻', '碳纤帮助传递力量，亚麻纤维吸收细碎震动。板芯两侧的编织线示意弦梁走向。'],
      ['齿状刃', edge(s)[1], edge(s)[2]],
      ['烧结板底', s.base, '烧结底材能吸收滑雪蜡，定期维护有助于保持顺畅滑行。']
    ] : [nose(s), reinforcement(s), inserts(s), edge(s), core(s), tail(s, m)];
    const names = layers ? ['KOROYD', 'FIBER', 'CORE', 'STRINGER', 'EDGE', 'BASE'] : guide;
    const positions = layers ? [10, 20, 36, 46, 73, 86] : [9, 23, 36, 51, 68, 88];
    const start = 59;
    let mode = 'scan', progress = start, selected = -2, initial = true;
    const labels = [];
    showModel(model, m, s);
    function select(index) {
      if (selected === index) return;
      selected = index;
      labels.forEach((label, i) => { label.setAttribute('aria-pressed', String(index === i)); });
      const [title, value, note] = parts[index] || ['原始板面', m.audience, '从板头向下拖动，查看板面下方的手册构造图。也可以直接点按两侧的标注。'];
      $('xrPart').textContent = title;
      element($('xrPart'), 'span', 'xr-kind', names[index] || '');
      $('xrIndex').textContent = index < 0 ? '板面' : '0' + (index + 1) + ' / 06';
      $('xrExplain').textContent = (index < 0 || layers && index === 2 ? '' : value + ' · ') + note;
    }
    function update(value) {
      if (mode !== 'scan') return;
      progress = value;
      $('xrState').textContent = `已透视 ${Math.round(value)}%`;
      profilePoint(s.profile, value);
      labels.forEach((label, i) => { label.classList.toggle('lit', value >= positions[i]); });
      if (labels.length) select(initial && layers && value === start ? 2 : positions.filter(p => p <= value).length - 1);
    }
    const control = scanner(stage, [m], progress, update, false);
    control.stage.addEventListener('pointerdown', () => { initial = false; }, true);
    control.stage.addEventListener('keydown', () => { initial = false; }, true);
    parts.forEach(([title, value], i) => {
      const label = element(control.stage, 'button', `xr-label ${i % 2 ? 'right' : 'left'}`);
      label.type = 'button';
      label.style.top = `${positions[i]}%`;
      label.setAttribute('aria-label', title + '，' + value);
      element(label, 'small', '', '0' + (i + 1));
      element(label, 'b', '', title);
      element(label, 'i', 'xr-leader');
      label.addEventListener('click', () => {
        // 让扫描线停在标注稍下方，保留对孔位和弦梁的视线。
        initial = false;
        if (mode === 'scan') control.set(positions[i] + 6);
        else { select(i); profilePoint(s.profile, positions[i]); }
      });
      labels.push(label);
    });
    function choose(next) {
      control.stop();
      mode = next;
      stage.dataset.mode = next;
      for (const el of modes.children) el.setAttribute('aria-pressed', String(el.dataset.mode === next));
      control.slider.hidden = next !== 'scan';
      $('xrHint').textContent = next === 'scan' ? '上下拖动扫描线' : '点按标注查看构造';
      if (next === 'scan') update(progress);
      else {
        $('xrState').textContent = next === 'half' ? '左构造 · 右板面' : '全板构造';
        for (const label of labels) label.classList.add('lit');
        if (selected < 0) select(0);
        profilePoint(s.profile, positions[selected]);
      }
    }
    choose('scan');
    document.body.classList.add('shop-open');
    view.hidden = false;
    if (returnTo) returnTo.closest('[role=dialog]').setAttribute('aria-hidden', 'true');
    view.querySelector('.xr-body').scrollTop = 0;
    $('xrClose').focus();
    $('page').setAttribute('aria-hidden', 'true');
    releaseView = bindView(control, labels, s, choose);
    control.sweep();
  }

  function close() {
    releaseView();
    releaseView = null;
    view.hidden = true;
    $('xrStage').textContent = '';
    if (!returnTo || !document.body.contains(returnTo)) {
      document.body.classList.remove('shop-open');
      $('page').removeAttribute('aria-hidden');
      $('xrayOpen').focus();
    } else {
      const dialog = returnTo.closest('[role=dialog]');
      dialog.removeAttribute('aria-hidden');
      if (dialog.id !== 'shopView') {
        document.body.classList.remove('shop-open');
        $('page').removeAttribute('aria-hidden');
      }
      returnTo.focus();
    }
    returnTo = null;
  }
  $('xrClose').addEventListener('click', close);
  view.addEventListener('click', e => { if (e.target === view) close(); });
  view.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
    if (e.key !== 'Tab') return;
    const first = $('xrBack'), last = view.querySelector('.xr-nav:last-child');
    if ((e.shiftKey && e.target === first) || (!e.shiftKey && e.target === last)) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  });
  root.JonesXray = { open, spec, contour, scanner, preview, packages };
})(window);
