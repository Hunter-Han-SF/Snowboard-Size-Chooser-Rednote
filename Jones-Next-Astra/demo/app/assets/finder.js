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

    function result(hit) {
      const m = hit.entry.model;
      const selected = m.name === active.field.value;
      const row = node(list, 'button', 'finder-row');
      row.type = 'button';
      row.dataset.model = m.name;
      row.disabled = active.blocked.has(m.name);
      row.setAttribute('aria-pressed', String(selected));
      const img = node(node(row, 'span', 'finder-photo'), 'img', 'tool-board');
      img.alt = '';
      if ('loading' in img) img.loading = 'lazy';
      img.src = m.img;
      const text = node(row, 'span', 'finder-copy');
      node(text, 'b', '', m.displayName);
      const tags = [m.audience, m.category, m.isSplit ? '分离板' : '普通板'];
      if (m.updateType && hit.matchedUpdate) tags.push(m.updateType);
      node(text, 'small', '', tags.join(' · '));
      if (row.disabled) node(row, 'span', 'finder-state', '已在对比');
      else if (selected) node(row, 'span', 'finder-state', '✓ 已选');
      else if (hit.size) node(row, 'span', 'finder-state', `含 ${hit.size}`);
      else node(row, 'i', 'down').setAttribute('aria-hidden', 'true');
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
      $('finderCount').textContent = `${hits.length} 款`;
      for (const btn of audienceBar.children) btn.setAttribute('aria-pressed', String(btn.textContent === audience));
      list.textContent = '';
      index.textContent = '';
      let last;
      for (const hit of hits) {
        const letter = hit.quick >= 0 ? '最近与收藏' : hit.entry.title[0].toUpperCase();
        if (browsing && last !== letter) {
          const heading = node(list, 'h3', 'finder-group', letter);
          const jump = node(index, 'button', '', hit.quick >= 0 ? '↑' : letter);
          jump.type = 'button';
          jump.setAttribute('aria-label', `跳到 ${letter}`);
          jump.addEventListener('click', () => { list.scrollTop = heading.offsetTop; });
          last = letter;
        }
        result(hit);
      }
      index.hidden = index.children.length < 3 || hits.length < 8;
      if (!hits.length) {
        const empty = node(list, 'div', 'finder-empty');
        node(empty, 'h3', '', '没有符合条件的型号');
        node(empty, 'p', '', '换个关键词，或清除筛选后再试。');
        const filtered = audience !== '全部' || kind.value || category.value;
        const reset = node(empty, 'button', '', filtered ? '清除筛选' : '查看全部型号');
        reset.type = 'button';
        reset.addEventListener('click', () => { resetFilters('全部', filtered ? query.value : ''); query.focus(); });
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
      const quick = Array.from(new Set(shortcuts())).filter(name => !blocked.has(name)).slice(0, 3);
      const parent = home ? $('page') : $('shopView');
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
      if (home && home.audience() !== audience) {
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
      if (e.key === 'Enter' && e.target === query && query.value.trim() && rows.length) {
        e.preventDefault();
        rows[0].click();
      }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const next = rows.indexOf(e.target) + (e.key === 'ArrowDown' ? 1 : -1);
        if (next < 0) query.focus();
        else if (rows[next]) rows[next].focus();
      }
    });

    return function bind(field, trigger, home) {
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
