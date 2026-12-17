/* 30 秒速查选板。问卷与精确选码沿用同一套推荐逻辑。 */
(function (root) {
  'use strict';
  const $ = id => document.getElementById(id);
  const icon = root.JonesUI.icon;
  function element(parent, tag, cls, text) {
    const el = document.createElement(tag);
    el.className = cls;
    if (text) el.textContent = text;
    parent.appendChild(el);
    return el;
  }

  function button(parent, title, cls, glyph, size) {
    const el = element(parent, 'button', cls, title);
    el.type = 'button';
    if (glyph) el.insertAdjacentHTML('beforeend', icon(glyph, size || 20));
    return el;
  }

  // 刻度与输入框共用同一数值，空值时只预览刻度，不自动代填。
  function measure(parent, q, value, submit, skip, prefilled) {
    const eu = q.key === 'EU';
    const form = element(parent, 'form', 'q-form');
    element(form, 'p', 'q-prompt', q.hint);
    const number = element(form, 'div', 'q-number');
    const minus = button(number, '', 'q-nudge', 'minus', 23);
    const editor = element(number, 'label', 'q-editor');
    const preview = element(editor, 'b', 'q-preview');
    const input = element(editor, eu ? 'select' : 'input', 'quiz-input');
    const plus = button(number, '', 'q-nudge', 'plus', 23);
    minus.setAttribute('aria-label', '减少 ' + q.step + ' ' + q.unit);
    plus.setAttribute('aria-label', '增加 ' + q.step + ' ' + q.unit);
    preview.setAttribute('aria-hidden', 'true');
    input.id = 'quiz' + q.key;
    input.required = true;
    input.setAttribute('aria-label', eu ? '雪鞋欧码' : q.title);
    if (eu) {
      element(input, 'option', '', '请选择 EU 鞋码').value = '';
      for (let s=q.min; s<=q.max; s+=q.step) element(input, 'option', '', `EU ${s}`).value = s;
    } else {
      input.type = 'number';
      input.setAttribute('inputmode', q.step === 1 ? 'numeric' : 'decimal');
      input.min = q.min;
      input.max = q.max;
      input.step = q.step;
      input.placeholder = `${q.min}–${q.max}`;
    }
    input.value = value || '';
    element(editor, 'span', 'q-unit', q.unit);
    const tape = element(form, 'div', 'q-tape');
    tape.tabIndex = 0;
    tape.setAttribute('role', 'slider');
    tape.setAttribute('aria-label', q.topic);
    tape.setAttribute('aria-valuemin', q.min);
    tape.setAttribute('aria-valuemax', q.max);
    const count = eu ? 8 : 20;
    const marks = [];
    for (let i=0; i<=count; i++) {
      const major = i % (count/4) === 0;
      const hash = element(tape, 'div', 'q-hash' + (major ? ' q-major' : ''));
      hash.setAttribute('aria-hidden', 'true');
      hash.style.left = (i * 100 / count) + '%';
      marks.push({hash, label: major ? element(hash, 'span', '') : null});
    }
    const guidance = element(form, 'div', 'q-guidance');
    guidance.innerHTML = icon('info', 16);
    element(guidance, 'p', '', q.note);
    if (prefilled && q.key === 'H') {
      element(form, 'p', 'q-prefill', '已带入我的档案，逐题调整只影响本次选板。');
    }
    if (eu) {
      const skipBox = element(form, 'div', 'quiz-number');
      button(skipBox, '不确定，跳过鞋码', 'q-skip btn-ghost', 'arrow-right', 16).onclick = skip;
    }

    const format = n => q.key === 'W' ? n.toFixed(1) : String(n);
    const clamp = n => Math.max(q.min, Math.min(q.max, n));
    const current = () => input.value && input.validity.valid ? Number(input.value) : q.base;
    function sync() {
      const active = input.value !== '' && input.validity.valid;
      const val = current();
      preview.textContent = active ? format(val) : (input.value ? '请核对' : '点按填写');
      editor.classList.toggle('q-empty', !active);
      editor.classList.toggle('q-wide', format(val).length >= 5);
      minus.disabled = active && val === q.min;
      plus.disabled = active && val === q.max;
      submit.disabled = eu && !active;
      tape.setAttribute('aria-valuenow', val);
      tape.setAttribute('aria-valuetext', active ? format(val) + ' ' + q.unit : '未填写');
      marks.forEach(({hash,label},i) => {
        const x = +(val + (i - count / 2) * q.step).toFixed(1);
        hash.hidden = x < q.min || x > q.max;
        hash.classList.toggle('q-center', active && i === count/2);
        if (label) label.textContent = format(x);
      });
    }
    function update(n) {
      input.value = +clamp(n).toFixed(1);
      sync();
    }
    minus.onclick = () => update(current() - q.step);
    plus.onclick = () => update(current() + q.step);
    tape.onkeydown = e => {
      const step = {ArrowLeft:-1, ArrowDown:-1, ArrowRight:1, ArrowUp:1, PageUp:5, PageDown:-5}[e.key];
      if (step) update(current()+step*q.step);
      else if (e.key === 'Home') update(q.min);
      else if (e.key === 'End') update(q.max);
      else return;
      e.preventDefault();
    };
    // 轻点对应刻度，横向拖动时让刻度尺随手指移动。
    let drag;
    function start(x) {
      const rect = tape.getBoundingClientRect();
      drag = {x, val:current(), unit:rect.width/count, middle:rect.left+rect.width/2, moved:false};
    }
    function move(x) {
      if (!drag || (!drag.moved && Math.abs(x-drag.x)<5)) return;
      drag.moved = true;
      update(drag.val + Math.round((drag.x-x)/drag.unit)*q.step);
    }
    function stop() {
      if (drag && !drag.moved) update(drag.val + Math.round((drag.x-drag.middle)/drag.unit)*q.step);
      drag = null;
    }
    if ('PointerEvent' in root) {
      tape.onpointerdown = e => {
        if (!e.isPrimary || e.button !== 0) return;
        start(e.clientX);
        tape.setPointerCapture(e.pointerId);
      };
      tape.onpointermove = e => { if(e.isPrimary) move(e.clientX); };
      tape.onpointerup = e => { if(e.isPrimary) stop(); };
      tape.onpointercancel = () => {drag = null;};
    } else {
      tape.ontouchstart = e => start(e.touches[0].clientX);
      tape.ontouchmove = e => move(e.touches[0].clientX);
      tape.ontouchend = stop;
      tape.ontouchcancel = () => {drag = null;};
    }
    input.onchange = input.oninput = sync;
    if (!eu) input.onfocus = () => input.select();
    sync();
    submit.onclick = () => {
      if (!input.checkValidity()) {
        input.focus();
        if (input.reportValidity) input.reportValidity();
        return;
      }
      q.confirm(Number(input.value));
    };
    form.onsubmit = e => {e.preventDefault();submit.click();};
  }

  root.JonesQuiz = function (finish, rider) {
    let answers = {}, index = 0, opener;
    const audience = { male: '男款', female: '女款', kid: '儿童' };
    const view = $('quizView'), body = $('quizBody'), top = view.querySelector('.quiz-top');
    const footer = view.querySelector('.quiz-foot'), prev = $('quizPrev'), closeButton = $('quizClose');
    const progress = $('quizProgress'), counter = $('quizCount');
    const brand = view.querySelector('.quiz-brand');
    const back = button(top, '', 'q-back', 'arrow-left', 22);
    top.appendChild(brand);
    top.appendChild(closeButton);
    back.setAttribute('aria-label','返回');
    closeButton.innerHTML = icon('x',21);
    prev.textContent = '上一题';
    const nextBox = element(footer,'div','q-next');
    const next = button(nextBox,'','btn-primary');
    const pane = element(body,'div','q-content');
    body.appendChild(footer);
    view.setAttribute('role','dialog');
    view.setAttribute('aria-modal','true');
    view.setAttribute('aria-label','30 秒速查选板');
    const boards = {};
    for (const model of root.JONES_DATA) {
      const key = {'Men’s Howler':'male','Women’s Stratos':'female','Youth Prodigy':'kid'}[model.name];
      if (key) boards[key] = model;
    }

    function terrain() {
      if (answers.split === 'yes') return {
        topic:'登滑地形', title:'登滑时更看重什么？', hero:93, choices:[
          ['all','综合登滑','兼顾爬升和下滑','touring'],
          ['freeride','野雪深粉','在深粉雪里优先考虑浮力',108],
          ['carve','陡坡地形','看重陡坡和峡谷中的表现','steep']
        ]};
      if (answers.who === 'kid') return {
        topic:'儿童地形', title:'孩子最常在哪里滑？', hero:74, choices:[
          ['piste','道内练习','在机压雪道上，\n练习控速和转弯',46],
          ['freeride','道外野雪','有滑行经验，\n想在雪道外探索粉雪',108]
        ]};
      return {
        topic:'常滑地形', title:'最常在哪里滑？', hero:72, choices:[
          ['all','全山','各种雪况都想滑','all'],
          ['carve','道内刻滑','享受压刃过弯的感觉','carve'],
          ['freeride','道外野雪','探索雪道外的多变地形',108],
          ['surf','粉雪','在深粉雪里追求浮力','surf'],
          ['park','公园自由式','偏爱平花、铁杆和跳台','park']
        ]};
    }
    function questions() {
      const kid = answers.who === 'kid';
      const steps = [
        {key:'who',topic:'适用人群',title:'这块板是给谁滑的？',hero:2,choices:[
          ['male','男款','同时推荐通用款'],['female','女款','同时推荐通用款'],['kid','儿童及青少年','单独填写，不记入个人历史']
        ]},
        {key:'H',topic:'身高',title:kid?'孩子现在多高？':'你的身高是多少？',hero:92,unit:'cm',min:75,max:205,step:1,base:kid?135:175,
          hint:'请填写不穿鞋时的身高。',note:'身高用于微调推荐板长。'},
        {key:'W',topic:'体重',title:kid?'孩子现在多重？':'你的体重是多少？',hero:48,unit:'kg',min:10,max:150,step:.1,base:kid?35:70,
          hint:'按实际体重填写，可精确到 0.1 kg。',note:'体重用于筛选适合你的雪板尺码。'},
        {key:'EU',topic:'雪鞋',title:'雪鞋穿几码？',hero:'boot',unit:'EU',min:24,max:50,step:.5,base:kid?35:42,
          hint:'按雪鞋标签填写欧码，支持半码。',note:'跳过后，推荐结果会标注「待确认鞋码」。'},
        {key:'level',topic:'滑行水平',title:'目前的滑行水平如何？',hero:46,choices:[
          ['new','入门','正在练习控速和换刃','beginner'],
          ['mid','进阶','能连贯转弯，适应不同雪道','turns'],
          ['pro','高阶','能在复杂地形自如控速','expert']
        ]},
        {key:'split',topic:'板种',title:'需要分离板吗？',hero:96,choices:[
          ['no','普通单板','主要在雪场滑行，\n乘缆车上山',103],
          ['yes','分离板','拆成双板登山，\n合为单板下滑',92]
        ]},
        Object.assign({key:'terrain'},terrain())
      ];
      if(!kid) steps.push({key:'pref',topic:'操控偏好',title:'喜欢怎样的操控感？',hero:106,choices:[
        ['none','均衡','结合滑行水平选码','all'],
        ['short','灵活','偏爱短弯、平花和快速转向','turns'],
        ['long','稳定','偏爱高速长弯和大跳台',48]
      ]});
      return steps;
    }

    function startAnswers(who) {
      if (who === 'kid') return {};
      const saved = rider.profile();
      return saved ? Object.assign({ prefilled:true }, saved) : {};
    }
    function initialTerrain(split) {
      const choices = split ? ['all','freeride','steep'] : ['carve','freeride','park','surf','all'];
      if (!choices.includes(answers.style)) return null;
      return answers.style === 'steep' ? 'carve' : answers.style;
    }
    function answer(key, value) {
      if (key === 'who' && answers.who !== value) answers = startAnswers(value);
      if (key === 'split' && answers.split !== value) answers.terrain = initialTerrain(value === 'yes');
      answers[key] = value;
      if (++index < questions().length) { render(); return; }
      close();
      const split = answers.split === 'yes';
      const style = split && answers.terrain === 'carve' ? 'steep' : answers.terrain;
      if (answers.who === 'kid') rider.startGuest();
      finish({H:answers.H, W:answers.W, EU:answers.EU, pref:answers.pref || 'none',
        setup:answers.setup || null, stanceDir:answers.stanceDir || 'regular',
        level:answers.level, style}, audience[answers.who], split, answers.terrain);
    }

    function heading(q, total) {
      pane.className = 'q-content q-' + (q.choices ? 'count-' + q.choices.length : 'measure');
      pane.dataset.hero = q.hero;
      const hero = element(pane, 'div', 'q-hero');
      const photo = element(hero,'img','');
      photo.alt = '';
      photo.src = `./assets/photos/${q.hero}.webp`;
      element(hero, 'div', 'q-shade');
      const box = element(hero, 'div', 'q-heading');
      counter.innerHTML = `<b>${String(index+1).padStart(2,'0')}</b><span> / ${String(total).padStart(2,'0')}</span>`;
      element(counter, 'strong', '', q.topic);
      box.appendChild(counter);
      const title = element(box, 'h2', 'qq-title', q.title);
      title.tabIndex = -1;
      if (index > 0) title.focus();
      progress.textContent = '';
      for (let i = 0; i < total; i++) {
        element(progress,'span', 'qp' + (i<=index ? ' done' : ''));
      }
      box.appendChild(progress);
    }
    function render() {
      const steps = questions(), q = steps[index];
      prev.hidden = index === 0;
      pane.textContent = '';
      pane.scrollTop = 0;
      heading(q, steps.length);
      next.textContent = index + 1 === steps.length ? '查看推荐' : '下一题';
      next.insertAdjacentHTML('beforeend', icon('arrow-right', 19));
      nextBox.classList.toggle('quiz-number', !!q.unit);
      next.disabled = false;
      if (q.unit) {
        q.confirm = value => answer(q.key, value);
        measure(pane, q, answers[q.key], next, () => answer('EU',null), answers.prefilled);
        return;
      }
      const choices = element(pane, 'div', 'quiz-opts quiz-' + q.key);
      if (q.key === 'terrain' && answers.split === 'yes') choices.classList.add('is-split');
      next.disabled = !answers[q.key];
      next.onclick = () => answer(q.key, answers[q.key]);
      for (const [key, label, description, photo] of q.choices) {
        const selected = answers[q.key] === key;
        const choice = button(choices, '', 'qopt' + (selected ? ' is-on' : ''));
        choice.dataset.optId = key;
        choice.setAttribute('aria-pressed',String(selected));
        const visual = element(choice,'span','q-visual');
        visual.setAttribute('aria-hidden','true');
        if (q.key === 'who') visual.appendChild(root.JonesUI.pair(boards[key]));
        else {
          const img = element(visual, 'img', 'q-crop');
          img.alt = '';
          img.src = `./assets/${typeof photo === 'number' ? 'photos' : 'quiz'}/${photo}.webp`;
        }
        const desc = element(choice,'span','qopt-main');
        element(desc,'span','qopt-label',label);
        element(desc,'span','qopt-sub',description);
        element(choice,'span','qopt-icon').innerHTML = icon('check',16);
        choice.onclick = () => answer(q.key,key);
      }
    }
    function open(e) {
      opener = e.currentTarget;
      answers = {};
      index = 0;
      brand.textContent = rider.guest() ? '帮别人选板 · 不记入历史' : '30 秒速查选板';
      document.body.classList.add('quiz-open');
      view.classList.add('is-open');
      render();
      back.focus();
    }
    function close() {
      view.classList.remove('is-open');
      document.body.classList.remove('quiz-open');
      if(opener) opener.focus();
    }
    $('quizEntry').addEventListener('click',open);
    $('quizRetest').addEventListener('click',open);
    closeButton.onclick = close;
    prev.onclick = () => {if(index){index--;render();}};
    back.onclick = () => index ? prev.click() : close();
    view.addEventListener('keydown', e => {
      if (e.key==='Escape' && !e.isComposing) close();
      if (e.key!=='Tab') return;
      const items = view.querySelectorAll('button:enabled:not([hidden]),input,select,.q-tape');
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && e.target===first || !e.shiftKey && e.target===last) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    });
  };

  root.JonesSizeGuide = function (trigger) {
    const backTo = trigger || document.activeElement;
    const modal = element(document.body,'section','size-guide');
    modal.setAttribute('role','dialog');
    modal.setAttribute('aria-modal','true');
    modal.setAttribute('aria-label','选码依据');
    const sheet = element(modal,'div','quiz-sheet');
    const top = element(sheet,'header','quiz-top');
    const back = button(top,'','q-back','arrow-left');
    back.setAttribute('aria-label','返回');
    element(top,'b','quiz-brand','选码依据');
    const x = button(top,'','quiz-close','x');
    x.setAttribute('aria-label','关闭选码依据');
    const body = element(sheet,'div','q-content');
    const hero = element(body,'div','q-guide-hero');
    element(hero,'strong','','SIZE GUIDE');
    element(hero,'h2','','读懂雪板尺码');
    const content = element(body,'div','q-guide-text');
    [
      ['手册范围怎么看？','每个尺码都有对应的体重和建议鞋码。体重上限标有「+」表示上限开放。雪鞋请按鞋舌标签上的 EU 码核对。'],
      ['Big Horn 代表什么？','手册为大脚滑手标注的尺码。仍要核对板腰，装好固定器后按常用站姿检查雪鞋出界量。'],
      ['为什么短板未必更灵活？','较宽的板腰给雪鞋留出更多空间，换刃也可能更费力。双码对比能看出板长与板腰的差距。']
    ].forEach(([title,description],i) => {
      const row = element(content,'div','q-guide-row');
      element(row,'b','','0'+(i+1));
      const copy = element(row,'div','');
      element(copy,'h3','',title);
      element(copy,'p','',description);
    });
    const source = element(content,'div','q-guide-note');
    source.innerHTML = icon('info',20);
    const details = element(source,'div','');
    element(details,'b','','试装建议');
    element(details,'p','','选购前请带雪鞋试装，尽量先试滑。');
    const done = button(element(sheet,'footer','quiz-foot'),'返回选码结果','btn-primary');
    function close() {
      modal.remove();
      document.body.classList.remove('guide-open');
      if (backTo && backTo.focus) backTo.focus();
    }
    document.body.classList.add('guide-open');
    back.onclick = x.onclick = done.onclick = close;
    modal.addEventListener('keydown', e => {
      if(e.key==='Escape') close();
      if(e.key==='Tab' && (e.shiftKey && e.target===back || !e.shiftKey && e.target===done)) {
        e.preventDefault();
        (e.shiftKey ? done : back).focus();
      }
    });
    back.focus();
  };
})(window);
