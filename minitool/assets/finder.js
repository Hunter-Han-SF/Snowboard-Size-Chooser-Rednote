/* 型号索引只读手册数据。输入、筛选和关闭都不改动原页面，选中后才提交。 */
(function (root) {
  'use strict';
  const $ = id => document.getElementById(id);
  const aliases = {
    flagship: '旗舰', 'mountain twin': '山双 山地双子 mtn twin',
    stratos: '平流层', hovercraft: '气垫船', 'storm chaser': '追风者',
    'mind expander': '思维扩展', 'twin sister': '双子姐妹', freecarver: '刻滑'
  };
  const groups = { '男款': '男款 mens men', '女款': '女款 womens women', '通用': '通用 unisex', '儿童': '儿童 少儿 青少年 kids youth' };
  const clean = s => s.normalize('NFKC').toLowerCase().replace(/[’'.]/g, '');
  const compact = s => clean(s).replace(/[\s-]+/g, '');

  function indexModel(model) {
    const title = model.displayName.replace(/^(Men’s|Women’s|Kids|Youth) /, '');
    const stem = clean(title);
    const initials = (stem.match(/[a-z]+/g) || []).map(word => word[0]).join('');
    const names = Object.keys(aliases).filter(key => stem.includes(key)).map(key => aliases[key]);
    const keywords = [groups[model.audience], model.category, ...names,
      model.isSplit ? '分离板 split' : '普通板 solid', model.isNew ? `更新 ${model.updateType}` : '',
      stem.includes('package') ? '套装' : ''].join(' ');
    return { model, title, key: compact(title), initials, keywords };
  }

  function termsOf(value) {
    const text = clean(value).replace(/(\d{2,3})\s+(uw|w|n)\b/g, '$1$2')
      .replace(/(男款?|女款?|通用|儿童|分离板?)/g, ' $1 ');
    return (text.match(/[a-z0-9]+|[\u4e00-\u9fff]+/g) || []).filter(term => term !== 'jones');
  }

  function matchesWord(entry, term) {
    if (entry.key.includes(term)) return true;
    if (term.length >= 2 && entry.initials.startsWith(term)) return true;
    // 男款的 men 不能误中 women。
    if (/^(men|mens|women|womens)$/.test(term)) return entry.keywords.split(' ').includes(term);
    return entry.keywords.includes(term);
  }

  // 先匹配完整名称、前缀和缩写，再查局部名称与标签。尺码只筛选型号，不替代选码算法。
  function search(entry, terms, sizeKeys) {
    const { model, key, initials } = entry;
    if (terms.length === 1 && /^[a-z]$/.test(terms[0]) && !key.startsWith(terms[0])) return null;
    let size = '';
    for (const term of terms) {
      // 例如 90 是儿童板长，9000 才匹配 Freecarver 9000s。
      if (sizeKeys.has(term)) {
        const hit = model.sizes.find(s => s.size.toLowerCase() === term) || model.sizes.find(s => String(s.len) === term);
        if (!hit) return null;
        size = hit.size;
      } else if (!matchesWord(entry, term)) return null;
    }
    const matchedUpdate = !size || !model.newSizes || model.newSizes.includes(size);
    if (!matchedUpdate && terms.some(t => t === '更新' || t === '新增' || t === '新增尺码')) return null;
    const phrase = terms.join('');
    let rank = 3;
    if (phrase === key || phrase === initials) rank = 0;
    else if (key.startsWith(phrase)) rank = 1;
    else if (key.includes(phrase)) rank = 2;
    return { entry, size, rank, matchedUpdate };
  }

  function node(parent, tag, cls, text) {
    const el = document.createElement(tag);
    el.className = cls;
    if (text) el.textContent = text;
    parent.appendChild(el);
    return el;
  }

  root.JonesModelFinder = function (shortcuts) {
    const catalog = root.JONES_DATA.map(indexModel).sort((a, b) =>
      a.title.localeCompare(b.title, 'en') || a.model.name.localeCompare(b.model.name, 'en'));
    const sizeKeys = new Set();
    for (const { model } of catalog) {
      for (const size of model.sizes) {
        sizeKeys.add(String(size.len));
        sizeKeys.add(size.size.toLowerCase());
      }
    }
    const view = $('modelFinder'), query = $('finderQuery'), clear = $('finderClear');
    const audienceBar = $('finderAudience'), kind = $('finderKind'), category = $('finderCategory');
    const list = $('finderList'), index = $('finderIndex'), remove = $('finderRemove');
    const browse = view.querySelector('.finder-browse');
    const viewport = root.visualViewport;
    const ui = root.JonesUI;
    const header = view.querySelector('.shop-header');
    const back = node(header, 'button', 'finder-back');
    back.type = 'button';
    back.setAttribute('aria-label','返回');
    back.innerHTML = ui.icon('arrow-left',22);
    header.insertBefore(back,header.firstChild);
    back.onclick = close;
    $('finderClose').innerHTML = ui.icon('x');
    clear.innerHTML = ui.icon('x',18);
    query.placeholder = '搜索型号、缩写或尺码';
    view.querySelector('.finder-icon').innerHTML = ui.icon('search',18);
    const filters = view.querySelector('.finder-filters');
    const labels = [kind,category].map(select=>node(select.parentNode,'span','finder-filter-title'));
    const count = $('finderCount');
    let dismissed = [];
    let active, audience;

    function matches() {
      const terms = termsOf(query.value);
      const quick = terms.length ? [] : active.quick;
      const hits = [];
      for (const entry of catalog) {
        const model = entry.model;
        if (audience !== '全部' && model.audience !== audience) continue;
        if (kind.value && model.isSplit !== (kind.value === 'split')) continue;
        if (category.value && model.category !== category.value) continue;
        const hit = search(entry, terms, sizeKeys);
        if (!hit) continue;
        hit.quick = quick.indexOf(model.name);
        if (hit.quick >= 0) hit.rank = hit.quick - quick.length;
        hit.order = hits.length;
        hits.push(hit);
      }
      // 老版 WebView 的 sort 不保证稳定，同等匹配程度沿用型号字母顺序。
      return hits.sort((a, b) => a.rank - b.rank || a.order - b.order);
    }

    function result(hit, recent) {
      const m = hit.entry.model;
      const selected = m.name === active.field.value;
      const row = node(list, 'button', 'finder-row');
      row.type = 'button';
      row.dataset.model = m.name;
      row.disabled = active.blocked.has(m.name);
      row.setAttribute('aria-pressed', String(selected));
      const art = node(row,'span','finder-photo');
      art.setAttribute('aria-hidden','true');
      const pair = ui.pair(m);
      for (const img of pair.children) {
        if ('loading' in img) img.loading = 'lazy';
      }
      art.appendChild(pair);
      const text = node(row,'span','finder-copy');
      const tag = m.audience + '　/　' + (m.isSplit ? '分离板' : m.category);
      node(text,'small','',tag + (hit.size && m.updateType && hit.matchedUpdate ? ' · ' + m.updateType : ''));
      node(text,'b','',ui.name(m));
      const sizes = node(text,'span','finder-sizes');
      if (recent || query.value.trim()) {
        for (const s of m.sizes) node(sizes,'span',hit.size===s.size?'found':'',s.size);
      } else sizes.textContent = '查看尺码与板型';
      if (row.disabled) node(row,'span','finder-state','已在对比');
      else node(row,'span','finder-indicator').innerHTML = ui.icon('chevron-right',17);
    }

    function recentHeading() {
      const bar = node(list,'div','finder-section');
      node(bar,'h3','finder-group','最近与收藏');
      const hide = node(bar,'button','clear-quick','清空');
      hide.type = 'button';
      hide.setAttribute('aria-label','清空本次快捷列表，保留历史和收藏');
      hide.onclick = () => {
        dismissed = active.quick.slice();
        active.quick = [];
        draw();
      };
    }

    function catalogHeading(browsing, n) {
      const bar = node(list,'div','finder-section');
      node(bar,'h3','',browsing ? '全部型号' : '匹配型号');
      [kind,category].forEach((select,i) => {
        labels[i].textContent = select.value ? select.options[select.selectedIndex].text : (i ? '玩法' : '板型');
        labels[i].classList.toggle('is-filtered', !!select.value);
      });
      bar.appendChild(filters);
      count.textContent = `${n} 款`;
    }

    // 型号存在但该尺码不存在时，仅移除尺码词，保留型号及人群筛选。
    function noMatch() {
      const empty = node(list,'div','finder-empty');
      node(empty,'div','finder-lost').innerHTML = ui.icon('search',31);
      const filtered = audience !== '全部' || kind.value || category.value;
      const words = query.value.trim().normalize('NFKC');
      const size = words.match(/(?:^|\s)(\d{2,3}\s*(?:uw|w|n)?)(?=\s|$)/i);
      const model = size && words.replace(size[0], ' ').trim();
      const canRetry = model && catalog.some(entry => search(entry, termsOf(model), sizeKeys));
      const specific = !filtered && canRetry;
      const title = specific ? `${model} 没有 ${size[1].trim().toUpperCase()} cm` : '没有符合条件的型号';
      node(empty,'h3','',title);
      node(empty,'p','',specific ? '清除尺码，看看这个系列还有哪些选择。' : '换个关键词，或清除筛选后再试。');
      const reset = node(empty,'button','',specific ? `仅搜索 ${model}` : filtered ? '清除筛选' : '查看全部型号');
      reset.insertAdjacentHTML('beforeend',ui.icon('arrow-right',18));
      reset.type = 'button';
      reset.onclick = () => {
        resetFilters('全部', filtered ? query.value : specific ? model : '');
        query.focus();
      };
      if (active.quick.length && !filtered) {
        recentHeading();
        for (const name of active.quick) {
          const entry = catalog.find(item=>item.model.name===name);
          if(entry)result({entry},true);
        }
      }
    }

    function positionResults() {
      list.scrollTop = 0;
      browse.scrollTop = query.value.trim() && view.classList.contains('finder-compact') ? list.offsetTop : 0;
    }

    function draw() {
      if (!active) return;
      const hits = matches();
      const browsing = !query.value.trim();
      view.classList.toggle('has-query', !browsing);
      clear.hidden = !query.value;
      for (const btn of audienceBar.children) btn.setAttribute('aria-pressed', String(btn.textContent === audience));
      list.textContent = '';
      index.textContent = '';
      const recent = hits.filter(hit => hit.quick >= 0);
      if (recent.length) {
        recentHeading();
        recent.forEach(hit => result(hit,true));
      }
      const filtered = audience !== '全部' || kind.value || category.value;
      if (hits.length || filtered) catalogHeading(browsing,hits.length);
      let last;
      for (const hit of hits) {
        if (hit.quick >= 0) continue;
        const letter = hit.entry.title[0].toUpperCase();
        if (browsing && last !== letter) {
          const heading = node(list,'h3','finder-group finder-letter',letter);
          const jump = node(index,'button','',letter);
          jump.type = 'button';
          jump.setAttribute('aria-label', `跳到 ${letter}`);
          jump.onclick = () => { list.scrollTop = heading.offsetTop; };
          last = letter;
        }
        result(hit,false);
      }
      index.hidden = index.children.length < 3 || hits.length < 8;
      list.classList.toggle('has-index', !index.hidden);
      if (!hits.length) noMatch();
      else if (!browsing && !hits.some(hit=>hit.size)) {
        const sample = hits[0].entry.model;
        const code = hits[0].entry.title.slice(0,3).toUpperCase();
        const suggested = sample.sizes.find(s=>s.size==='158') || sample.sizes[0];
        node(list,'p','finder-hint',`输入 ${code} ${suggested.size}，可同时筛选型号和尺码。`);
      }
      positionResults();
    }

    function resetFilters(group, text = '') {
      audience = group;
      kind.value = category.value = '';
      query.value = text;
      draw();
    }

    function resize() {
      if (!active) return;
      const height = viewport ? viewport.height : root.innerHeight;
      view.style.height = `${height}px`;
      view.style.top = `${viewport ? viewport.offsetTop : 0}px`;
      const compactLayout = height < 540;
      if (view.classList.contains('finder-compact') !== compactLayout) {
        view.classList.toggle('finder-compact', compactLayout);
        positionResults();
      }
    }

    function open(field, trigger, home, typing) {
      const blocked = new Set(Array.from(field.options).filter(o => o.disabled).map(o => o.value));
      const quick = Array.from(new Set(shortcuts())).filter(name => !blocked.has(name) && !dismissed.includes(name)).slice(0, 3);
      const parent = home ? $('page') : trigger.closest('#shareView') || $('shopView');
      active = { field, trigger, home, blocked, quick, parent };
      const label = field.getAttribute('aria-label');
      $('finderTitle').textContent = home ? '选择雪板型号' : `选择${label}`;
      remove.hidden = !field.value || !Array.from(field.options).some(o => !o.value);
      if (!remove.hidden) remove.textContent = `移除${label} · ${field.value}`;
      document.body.classList.add('finding-model');
      view.hidden = false;
      resetFilters(home ? home.audience() : '全部');
      trigger.setAttribute('aria-expanded', 'true');
      resize();
      (typing ? query : $('finderClose')).focus();
      parent.setAttribute('aria-hidden', 'true');
    }

    function close() {
      const { trigger, parent } = active;
      active = null;
      view.hidden = true;
      document.body.classList.remove('finding-model');
      parent.removeAttribute('aria-hidden');
      trigger.setAttribute('aria-expanded', 'false');
      trigger.focus();
      list.textContent = index.textContent = query.value = '';
    }

    function choose(name) {
      const { field, home, blocked } = active;
      if (blocked.has(name)) return;
      close();
      if (home && (home.audience() !== audience || document.body.classList.contains('guest-mode'))) {
        home.choose(name, audience);
      } else if (field.value !== name) {
        field.value = name;
        field.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }

    for (const chip of $('audienceChips').children) {
      const filter = node(audienceBar, 'button', '', chip.dataset.aud);
      filter.type = 'button';
      filter.addEventListener('click', () => { audience = chip.dataset.aud; draw(); });
    }
    for (const name of root.JONES_CATEGORIES) node(category, 'option', '', name).value = name;
    query.addEventListener('input', draw);
    clear.addEventListener('click', () => { query.value = ''; draw(); query.focus(); });
    kind.addEventListener('change', draw);
    category.addEventListener('change', draw);
    remove.addEventListener('click', () => choose(''));
    list.addEventListener('click', e => {
      const row = e.target.closest('[data-model]');
      if (row && !row.disabled) choose(row.dataset.model);
    });
    $('finderClose').addEventListener('click', close);
    view.addEventListener('click', e => { if (e.target === view) close(); });
    (viewport || root).addEventListener('resize', resize);
    if (viewport) viewport.addEventListener('scroll', resize);
    function trapTab(e) {
      const items = Array.from(view.querySelectorAll('button, select, input')).filter(el => !el.disabled && el.offsetWidth);
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && e.target === first || !e.shiftKey && e.target === last) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    }
    view.addEventListener('keydown', e => {
      // 部分 WebView 在中文输入法确认候选词时只报告键码 229。
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key === 'Tab') { trapTab(e); return; }
      if (!['Enter', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
      if (e.target !== query && !e.target.matches('.finder-row')) return;
      const rows = Array.from(list.querySelectorAll('.finder-row:enabled'));
      if (e.key === 'Enter' && e.target === query && query.value.trim()) {
        e.preventDefault();
        // 无匹配时下方可能还有历史板款，回车应执行重试操作。
        const target = list.querySelector('.finder-empty button') || rows[0];
        if (target) target.click();
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const next = rows.indexOf(e.target) + (e.key === 'ArrowDown' ? 1 : -1);
        if (next < 0) query.focus();
        else if (rows[next]) rows[next].focus();
      }
    });

    return function bind(field, trigger, home) {
      if (home && trigger.querySelector('i')) trigger.querySelector('i').classList.add('model-search-label');
      field.classList.add('finder-source');
      field.tabIndex = -1;
      field.setAttribute('aria-hidden', 'true');
      trigger.hidden = false;
      trigger.setAttribute('aria-haspopup', 'dialog');
      trigger.setAttribute('aria-controls', view.id);
      trigger.setAttribute('aria-expanded', 'false');
      trigger.addEventListener('click', e => open(field, trigger, home,
        e.detail === 0 || e.target.closest('.model-search-label') || root.matchMedia('(hover: hover)').matches));
    };
  };
})(window);
