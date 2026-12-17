/* 站外渠道从当前页面截图。只在独立预览中调用分享，所有外发操作均由用户单独点击。 */
(function (root) {
  'use strict';
  const $ = id => document.getElementById(id);
  const cancelled = error => error && /cancel|取消/i.test(error.errMsg || error.message || '');
  const paint = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

  // 用白名单构造隐私版。画布拿不到原始身体数据、站姿、玩法和候选列表。
  function privateResult(r) {
    const b = r.best;
    return { model: r.model, manual: !!r.manual, privateCard: true, pref: 'none', needsReview: !!r.needsReview,
      best: { s: b.s, fit: b.fit, widthIn: b.widthIn } };
  }
  function details(r, status) {
    const note = r.needsReview ? '，建议复核' : '';
    return `${r.model.displayName} ${r.best.s.size}，${r.manual ? '手动对照，' : ''}${status[r.best.fit]}${r.best.widthIn ? '' : '，板腰低于建议'}${note}。`;
  }
  function comment(r, status) {
    return `我查了 Jones ${details(r, status)}有滑过这款的雪友吗？`;
  }
  function snapshot(r) {
    return JSON.stringify({ v: 1, name: r.model.name, size: r.best.s.size });
  }
  function selection(raw) {
    // 只接收本版发出的短快照，并在本地产品表中核对两项取值。
    if (typeof raw !== 'string' || raw.length > 256) return null;
    let parsed;
    try { parsed = JSON.parse(raw); } catch (error) {
      if (error instanceof SyntaxError) return null;
      throw error;
    }
    if (!parsed || parsed.v !== 1) return null;
    const m = root.JONES_DATA.find(item => item.name === parsed.name);
    if (!m || !m.sizes.some(s => s.size === parsed.size)) return null;
    return { name: m.name, size: parsed.size };
  }
  function jpeg(canvas) {
    for (const quality of [0.92, 0.85, 0.76, 0.65]) {
      const uri = canvas.toDataURL('image/jpeg', quality);
      if (/^data:image\/jpeg;base64,.+/.test(uri) && uri.length < 1024 * 1024) return uri;
    }
    throw new Error('jpeg');
  }
  function handle(value) {
    return typeof value === 'string' && value.length > 0 && value.trim() === value &&
      !/^(?:[\\/]|[a-z]:[\\/]|(?:https?|ftp|data|file|blob|javascript):)/i.test(value);
  }
  async function media(host, canvas, requireFile) {
    const data = jpeg(canvas);
    if (host.can('writeTempFile')) {
      try {
        const temp = await root.JonesPlatform.timed(host.mt.writeTempFile({ data }));
        if (temp && handle(temp.filePath)) return temp.filePath;
      } catch (error) {
        if (cancelled(error)) throw error;
      }
    }
    if (requireFile) throw new Error('file');
    return data;
  }
  function failure(error, method) {
    if (cancelled(error)) return '';
    if (error && error.message === 'jpeg') return '无法导出图片，请重新打开预览。';
    if (error && error.message === 'file') return '未取得可用图片，请重试或选择「仅带文字」。';
    if (method === 'share') {
      switch (Number(error && error.errCode)) {
        case 15501: return '图片无法读取，请重新打开预览或分享小工具。';
        case 15502: return '请在小红书全屏中分享，或等上一次分享结束后再试。';
        case 15503: return '触发分享频次限制，每人每天最多 10 次。可改用存相册。';
        default: return '未能打开分享面板，请稍后重试。';
      }
    }
    if (method === 'postNote') return '未能打开笔记编辑页，请稍后重试。';
    if (method === 'interactionOpenApi') return '未能打开评论区，请稍后重试。';
    return '未能保存图片，请检查相册权限后重试。';
  }

  function init(host, app) {
    const view = $('shareView'), stage = $('shareCanvas'), toggle = $('privacyMode');
    const status = $('shareStatus'), mt = host.mt;
    let result, canvas, rendering = 0, busy = false;
    let scene, lineup = [], compare = false, thumbToken = 0;
    const scenes = $('shareScenes');
    // 只在同一条结果或同一组对比列中记住已应用的选择，不跨滑手复用。
    let choices = new WeakMap();
    let fromComparison = false;
    let source, defaults, opener, custom = false;
    const editor = root.JonesLineup(app.bindFinder, (cards, edited) => {
      lineup = cards;
      custom = edited;
      if (custom) choices.set(source, cards);
      else choices.delete(source);
      compare = true;
      leaveEditor();
      preview(false);
    });
    const sceneNumber = n => String(n).padStart(2, '0');
    function selectedScene(isPrivate) {
      return scene || root.JonesPoster.defaults[isPrivate ? 'none' : result.pref] || 'balanced';
    }
    function updateDesign(isPrivate) {
      if (isPrivate) compare = false;
      $('editLineup').hidden = !compare;
      $('multiPoster').setAttribute('aria-disabled', String(isPrivate));
      $('singlePoster').setAttribute('aria-pressed', String(!compare));
      $('multiPoster').setAttribute('aria-pressed', String(compare));
      for (const button of scenes.children) {
        const active = button.dataset.scene === selectedScene(isPrivate);
        button.setAttribute('aria-pressed', String(active));
        if (active) {
          const n = Number(button.dataset.index) + 1;
          $('sceneCount').innerHTML = '<b>' + sceneNumber(n) + '</b> / ' + sceneNumber(scenes.children.length);
          $('sceneCount').setAttribute('aria-label', button.getAttribute('aria-label'));
          centerScene(button);
        }
      }
    }
    let expandedGrid = false;
    function centerScene(button) {
      if (!button) return;
      if (!expandedGrid) {
        scenes.scrollLeft = button.offsetLeft + (button.offsetWidth - scenes.clientWidth)/2;
        return;
      }
      // 展开到当前款，避免靠后的背景落在屏外或被吸顶标题遮挡。
      const header = view.querySelector('.share-head').getBoundingClientRect();
      const box = button.getBoundingClientRect();
      const bottom = view.getBoundingClientRect().bottom;
      if (box.top < header.bottom + 5 || box.bottom > bottom - 5) {
        view.scrollTop += (box.top + box.bottom - header.bottom - bottom)/2;
      }
    }
    root.addEventListener('resize', () => {
      if (view.hidden) return;
      const focused = expandedGrid && scenes.contains(document.activeElement);
      centerScene(focused ? document.activeElement : scenes.querySelector('[aria-pressed=true]'));
    });
    scenes.addEventListener('focusin', e => {
      if (expandedGrid) centerScene(e.target);
    });
    function grid(open) {
      expandedGrid = open;
      view.classList.toggle('scene-grid', open);
      $('shareTitle').textContent = open ? '选择海报背景 · ' + scenes.children.length + ' 款' : '分享选板卡';
      $('shareBack').setAttribute('aria-label',open ? '返回分享预览' : returnLabel());
      $('closeShare').setAttribute('aria-label',open ? '收起全部背景' : '关闭分享预览');
      $('allScenes').setAttribute('aria-expanded',String(open));
      view.scrollTop=0;
      const selected=scenes.querySelector('[aria-pressed=true]');
      if(open && selected) {
        scenes.scrollLeft=0;
        selected.focus();
      } else {
        $('allScenes').focus();
      }
      if (!open) centerScene(selected);
    }
    $('allScenes').onclick = () => grid(true);
    function setupDesign() {
      if (scenes.children.length) return;
      const count = root.JonesPoster.scenes.length;
      $('allScenes').setAttribute('aria-label', '全部 ' + count + ' 款海报背景');
      const list = document.createDocumentFragment();
      for (const [name, label] of root.JonesPoster.scenes) {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.scene = name;
        button.dataset.index = list.children.length;
        button.setAttribute('aria-label', label + '，第 ' + (list.children.length + 1) + ' 款，共 ' + count + ' 款');
        const thumb = document.createElement('canvas');
        thumb.width = 3;
        thumb.height = 4;
        thumb.setAttribute('aria-hidden', 'true');
        button.appendChild(thumb);
        button.appendChild(document.createTextNode(label));
        button.addEventListener('click', () => {
          if (busy) return;
          if (expandedGrid) grid(false);
          if (scene === name) return;
          scene = name;
          preview(toggle.getAttribute('aria-checked') === 'true');
        });
        list.appendChild(button);
      }
      scenes.appendChild(list);
    }
    function moveScene(delta) {
      const active = scenes.querySelector('[aria-pressed=true]');
      if (active) scenes.children[(Number(active.dataset.index) + delta + scenes.children.length) % scenes.children.length].click();
    }
    $('prevScene').onclick = () => moveScene(-1);
    $('nextScene').onclick = () => moveScene(1);
    function returnLabel() { return opener ? '返回雪板对比' : '返回结果'; }
    function edit() {
      if (busy || !canvas || expandedGrid || toggle.getAttribute('aria-checked') === 'true') return;
      editor.start(result, lineup, defaults, custom, fromComparison);
      view.classList.add('editing-lineup');
      $('shareTitle').textContent = '编辑型号对比';
      $('shareBack').setAttribute('aria-label', '取消编辑');
      $('closeShare').setAttribute('aria-label', '取消编辑');
      view.scrollTop = 0;
      $('shareBack').focus();
    }
    function leaveEditor() {
      editor.stop();
      view.classList.remove('editing-lineup');
      $('shareTitle').textContent = '分享选板卡';
      $('shareBack').setAttribute('aria-label', returnLabel());
      $('closeShare').setAttribute('aria-label', '关闭分享预览');
      view.scrollTop = 0;
      centerScene(scenes.querySelector('[aria-pressed=true]'));
      (compare && !$('editLineup').hidden ? $('editLineup') : $('multiPoster')).focus();
    }
    function back() {
      if (!$('lineupEditor').hidden) leaveEditor();
      else if (expandedGrid) grid(false);
      else close();
    }
    $('editLineup').onclick = edit;
    $('cancelLineup').onclick = leaveEditor;
    $('shareBack').onclick = back;
    $('zoomHint').onclick = () => zoom(true);
    // 每次只绘制一张缺失的缩略图。更换版式或开启隐私模式立即清空上一组画面。
    function refreshThumbs(key) {
      ++thumbToken;
      for (const thumb of scenes.querySelectorAll('canvas')) {
        if (thumb.dataset.key !== key) {
          // 重置位图并保持 3:4 占位，收起后不常驻整组缩略图。
          thumb.width = 3;
          thumb.height = 4;
          thumb.dataset.key = '';
        }
      }
    }
    async function thumbnails(card, options, key, token) {
      const buttons = Array.from(scenes.children);
      const current = buttons.findIndex(b => b.dataset.scene === options.scene);
      buttons.sort((a,b) => Math.abs(a.dataset.index - current) - Math.abs(b.dataset.index - current));
      for (const button of buttons) {
        if (token !== thumbToken) return;
        const thumb = button.firstChild;
        const selected = button.dataset.scene === options.scene;
        if (thumb.dataset.key === key && !selected) continue;
        if (!selected) await paint();
        if (token !== thumbToken) return;
        let source;
        try {
          source = selected ? canvas : await app.makeCard(card, Object.assign({}, options, {scene:button.dataset.scene, thumbnail:true}));
          if (token !== thumbToken) return;
          thumb.width = 216;
          thumb.height = 288;
          const ctx = thumb.getContext('2d');
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(source,0,0,thumb.width,thumb.height);
          thumb.dataset.key = key;
        } catch (error) {
          // 单张预览图异常不影响其他背景或大图。
          console.warn('share thumbnail', button.dataset.scene);
        } finally {
          if (!selected && source) source.width = 0;
        }
      }
    }
    function switchFormat(multi) {
      if (busy || compare === multi || toggle.getAttribute('aria-checked') === 'true') return;
      if (multi && lineup.length < 2) return edit();
      compare = multi;
      preview(false);
    }
    $('singlePoster').addEventListener('click', () => switchFormat(false));
    $('multiPoster').addEventListener('click', () => switchFormat(true));
    function currentCards() {
      return compare && toggle.getAttribute('aria-checked') !== 'true' ? lineup : [result];
    }
    function rankLabel(r, i) {
      return `${i + 1}. Jones ${r.model.displayName} ${r.best.s.size}`;
    }
    function commentText() {
      const cards = currentCards();
      if (cards.length === 1) return comment(result, app.status);
      if (custom) return '我的排名 ' + cards.map(rankLabel).join('，') + '。你们会怎么排？';
      return `Jones ${cards.map(r => `${r.model.displayName} ${r.best.s.size}`).join('、')}，大家更推荐哪一款？`;
    }
    function capabilities() {
      const native = host.can('share'), save = host.can('saveImageToPhotosAlbum');
      const note = host.can('postNote'), discuss = host.can('interactionOpenApi');
      $('nativeActions').hidden = !native;
      $('albumAction').hidden = !save;
      $('noteAction').hidden = !note;
      $('commentAction').hidden = !discuss;
      $('imageComment').hidden = !host.can('writeTempFile');
      $('moreActions').hidden = !(save || note || discuss);
      let hint = '在小红书 App 内打开可保存或分享，当前仅供预览。';
      if (save || note || discuss) hint = '可用操作取决于小红书版本。原生分享需要 9.53 及以上的全屏容器。';
      if (native) hint = '仅全屏可分享。站内发送图片，站外使用页面截图。\n每天最多分享 10 次。';
      $('shareHint').textContent = hint;
    }
    host.ready.then(() => {
      capabilities();
      if (host.client < 9490 || !host.options) return;
      const entry = selection(host.options.miniToolSnapshotInfo);
      if (!entry) return;
      const link = $('commentBoard');
      const model = root.JONES_DATA.find(item => item.name === entry.name);
      const ui = root.JonesUI;
      link.innerHTML = '<h2>' + ui.icon('message-circle',19) + ' 来自评论的雪板</h2>' +
        '<button class="from-comment"><span></span><strong></strong>' + ui.icon('chevron-right',16) + '</button>' +
        '<button class="ui-primary">用我的数据核对　' + ui.icon('arrow-right',18) + '</button>' +
        '<p>评论只带回型号和尺码，适配结果按你的体重和雪鞋重新计算。</p>';
      const item = link.querySelector('.from-comment');
      item.insertBefore(ui.pair(model), item.firstChild);
      item.children[1].textContent = model.audience + '　/　' + model.category + '\n' + ui.name(model);
      item.querySelector('strong').textContent = entry.size;
      link.hidden = false;
      link.addEventListener('click', () => app.reverse(entry));
    });

    function controls() {
      for (const button of view.querySelectorAll('button')) {
        if ($('lineupEditor').contains(button)) continue;
        button.disabled = busy || (!canvas && button !== toggle && button !== $('closeShare') && button !== $('shareBack')) ||
          (button === $('multiPoster') && button.getAttribute('aria-disabled') === 'true');
      }
    }
    function step(draft) {
      view.classList.toggle('drafting', draft);
      if (draft) {
        const image = $('draftPhoto'), card = currentCards()[0], multi = currentCards().length > 1;
        image.getContext('2d').drawImage(canvas,0,0,image.width,image.height);
        image.hidden = $('imageComment').hidden;
        $('draftTitle').textContent = multi ? 'Jones 型号对比' : root.JonesUI.name(card.model) + ' ' + card.best.s.size + ' cm';
        const warning = $('commentWarning');
        warning.hidden = image.hidden;
        warning.querySelector('b').textContent = multi || toggle.getAttribute('aria-checked') === 'true' ?
          '图片展示雪板信息，不含滑手数据。' : '带图会公开身高、体重、鞋码和滑行偏好' + (result.stanceInfo ? '及站姿。' : '。');
      } else {
        $('draftPhoto').getContext('2d').clearRect(0,0,156,208);
      }
      $('commentStep').hidden = !draft;
      status.textContent = '';
    }
    async function preview(isPrivate) {
      const token = ++rendering;
      if (canvas) canvas.width = 0;
      canvas = null;
      stage.textContent = '';
      controls();
      toggle.setAttribute('aria-checked', String(isPrivate));
      const multi = compare && !isPrivate;
      updateDesign(isPrivate);
      const chosen = multi && custom;
      const key = chosen ? 'custom:' + lineup.map(snapshot).join('|') : isPrivate ? 'gear' : multi ? 'lineup' : 'rider';
      refreshThumbs(key);
      const stanceHint = !multi && result.stanceInfo ? '及站姿' : '';
      $('privacyHint').textContent = isPrivate ? '仅展示当前雪板的规格和适配结论。' :
        multi ? '对比卡仅展示雪板与排名，不含滑手数据。' : `海报包含身高、体重、鞋码和偏好${stanceHint}。`;
      const r = isPrivate ? privateResult(result) : multi ? lineup[0] : result;
      const options = { scene: selectedScene(isPrivate), lineup: multi ? lineup : null, customLineup: chosen };
      status.textContent = '正在生成选板卡…';
      try {
        const next = await app.makeCard(r, options);
        if (token !== rendering) { next.width = 0; return; }
        next.setAttribute('role', 'img');
        const label = chosen ? '自选排名 ' + lineup.map(rankLabel).join(' ') :
          multi ? lineup.map(item => details(item, app.status)).join(' ') : details(r, app.status);
        next.setAttribute('aria-label', label);
        canvas = next;
        stage.append(canvas);
        thumbnails(r, options, key, thumbToken);
        status.textContent = '';
        controls();
      } catch (error) {
        console.error('share card', error && error.name);
        if (token === rendering) status.textContent = '卡片生成失败，请关闭后重试。';
      }
    }
    function zoom(expanded) {
      view.classList.toggle('zoomed', expanded);
      stage.setAttribute('aria-expanded', String(expanded));
      stage.setAttribute('aria-label', expanded ? '点按卡片缩小' : '点按卡片放大');
      $('zoomHint').title = expanded ? '点按卡片缩小' : '点按卡片放大';
      view.scrollTop = 0;
    }
    function open(rows, trigger) {
      if (!view.hidden) return;
      result = rows ? rows[0] : app.current();
      if (!result) return;
      source = rows || result;
      // 对比表中的手选项优先，单板与隐私版仍用原选码结果。
      const saved = rows || app.savedLineup(result);
      fromComparison = !!saved;
      defaults = saved || app.lineup(result);
      opener = trigger;
      setupDesign();
      compare = !!rows;
      scene = null;
      custom = fromComparison || choices.has(source);
      lineup = choices.get(source) || defaults;
      $('shareBack').setAttribute('aria-label', returnLabel());
      step(false);
      capabilities();
      document.body.classList.add('share-open');
      view.hidden = false;
      view.scrollTop = 0;
      zoom(false);
      preview(false);
      $('closeShare').focus();
      (opener ? $('shopView') : $('page')).setAttribute('aria-hidden', 'true');
    }
    function close() {
      if (busy || view.hidden) return;
      if (expandedGrid) grid(false);
      ++rendering;
      refreshThumbs('');
      step(false);
      if (canvas) canvas.width = 0;
      if (root.JonesPoster.clearCache) root.JonesPoster.clearCache();
      canvas = result = source = defaults = null;
      lineup = [];
      stage.textContent = '';
      $('commentDraft').textContent = '';
      view.hidden = true;
      document.body.classList.remove('share-open');
      (opener ? $('shopView') : $('page')).removeAttribute('aria-hidden');
      (opener || ($('saveBtn').hidden ? $('additionalShare') : $('saveBtn'))).focus();
      opener = null;
    }
    function begin(method) {
      if (busy || !canvas || view.hidden) return false;
      if (!host.can(method)) {
        capabilities();
        status.textContent = '当前环境不支持该操作。';
        return false;
      }
      busy = true;
      controls();
      status.textContent = '正在处理…';
      return true;
    }
    function finish(message) {
      status.textContent = message || '';
      busy = false;
      controls();
    }
    async function run(method, action) {
      if (!begin(method)) return;
      try {
        finish(await action());
      } catch (error) {
        finish(failure(error, method));
      }
    }
    async function share(tool) {
      const options = tool ? { type: 'card' } : { type: 'image', image_resource: await media(host, canvas, false) };
      // 先让独立海报完成绘制。返回时仍停在预览，避免延后截图取到结果页。
      const scroll = view.scrollTop;
      view.classList.add('capturing');
      view.classList.toggle('capture-tool', tool);
      $('toolPoster').hidden = !tool;
      view.scrollTop = 0;
      try {
        await paint();
        await mt.share(options);
        // 分享工具不需要个人版卡片。避免延迟截图在返回预览时带出用户数据。
        if (tool && toggle.getAttribute('aria-checked') === 'false') await preview(true);
      } finally {
        $('toolPoster').hidden = true;
        view.classList.remove('capturing', 'capture-tool');
        view.scrollTop = scroll;
      }
    }
    async function note() {
      const url = await media(host, canvas, false);
      const cards = currentCards();
      let title = 'Jones 雪板尺码对照';
      if (cards.length > 1) title = 'Jones 雪板型号对比';
      else if (result.best.fit === 'match' && !result.manual) title = app.title(result.model, result.best.s.size);
      const text = cards.length > 1 && custom ? '我的自选排名\n' + cards.map(rankLabel).join('\n') :
        cards.map(r => `Jones ${details(r, app.status)}`).join('\n');
      await mt.postNote({ title,
        content: `${text}\n#单板滑雪 #Jones #雪板尺寸 #滑雪装备`,
        mediaInfo: { image_resources: [{ url }] }
      });
    }
    async function discuss(withImage) {
      const payload = { action: 'post_comment', content: commentText(), miniToolSnapshotInfo: snapshot(currentCards()[0]) };
      if (withImage) {
        const file = await media(host, canvas, true);
        payload.media_bean = [{ media_type: 'image', cover_image_url: file }];
      }
      const response = await mt.interactionOpenApi({ payload, saveToAlbum: false });
      if (!response || response.routed !== true) return '未能打开评论区，请稍后重试。';
      step(false);
    }
    // 横向轻扫换图，纵向手势始终交还页面滚动。
    let startPoint = null, suppressTap = false;
    stage.addEventListener('touchstart', e => {
      suppressTap = false;
      startPoint = e.touches.length === 1 ? e.touches[0] : null;
    }, {passive:true});
    stage.addEventListener('touchcancel', () => { startPoint=null; });
    stage.addEventListener('touchend', e => {
      const start = startPoint;
      startPoint = null;
      if (!start || !canvas || busy || view.classList.contains('zoomed')) return;
      const dx=e.changedTouches[0].clientX-start.clientX;
      const dy=e.changedTouches[0].clientY-start.clientY;
      if (Math.abs(dx)>38 && Math.abs(dx)>1.5*Math.abs(dy)) {
        suppressTap=true;
        moveScene(dx<0 ? 1 : -1);
      }
    }, {passive:true});
    stage.addEventListener('click', e => {
      if (!suppressTap || !e.detail) zoom(!view.classList.contains('zoomed'));
      suppressTap=false;
    });
    $('saveBtn').addEventListener('click', () => open());
    $('closeShare').addEventListener('click', back);
    toggle.addEventListener('click', () => {
      if (busy) return;
      preview(toggle.getAttribute('aria-checked') !== 'true');
    });
    $('shareImage').addEventListener('click', () => run('share', () => share(false)));
    $('shareTool').addEventListener('click', () => run('share', () => share(true)));
    // 相册写入必须在用户点击的当前调用栈内发起，不能先等待临时文件或异步任务。
    document.getElementById('albumAction').addEventListener('click', function (event) {
      if (!event.isTrusted || event.currentTarget.disabled || event.currentTarget.hidden) return;
      if (!begin('saveImageToPhotosAlbum')) return;
      try {
        const request = mt.saveImageToPhotosAlbum({ filePath: jpeg(canvas) });
        request.then(() => finish('选板卡已保存到相册'), error => finish(failure(error, 'saveImageToPhotosAlbum')));
      } catch (error) {
        finish(failure(error, 'saveImageToPhotosAlbum'));
      }
    });
    $('noteAction').addEventListener('click', () => run('postNote', note));
    $('commentAction').addEventListener('click', () => {
      $('commentDraft').textContent = commentText();
      step(true);
      $('cancelComment').focus();
    });
    $('cancelComment').addEventListener('click', () => { step(false); $('commentAction').focus(); });
    $('imageComment').addEventListener('click', () => run('interactionOpenApi', () => discuss(true)));
    $('textComment').addEventListener('click', () => run('interactionOpenApi', () => discuss(false)));
    view.addEventListener('keydown', e => {
      if (!$('lineupEditor').hidden) {
        if (e.key === 'Escape') leaveEditor();
        if (e.key === 'Tab') {
          const last = $('applyLineup').disabled ? $('cancelLineup') : $('applyLineup');
          if (e.shiftKey ? e.target === $('shareBack') : e.target === last) {
            e.preventDefault();
            (e.shiftKey ? last : $('shareBack')).focus();
          }
        }
        return;
      }
      if (expandedGrid) {
        if (e.key === 'Escape') grid(false);
        if (['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Home','End'].includes(e.key)) {
          const i=Array.from(scenes.children).indexOf(document.activeElement);
          if (i < 0) return;
          const cols=Number(getComputedStyle(scenes).getPropertyValue('--scene-columns'));
          const index={ArrowLeft:i-1,ArrowRight:i+1,ArrowUp:i-cols,ArrowDown:i+cols,Home:0,End:scenes.children.length-1};
          const next=scenes.children[index[e.key]];
          e.preventDefault();
          if(next) next.focus();
        }
        return;
      }
      if (!busy && !view.classList.contains('zoomed') && $('commentStep').hidden) {
        if (e.key === 'ArrowLeft') moveScene(-1);
        if (e.key === 'ArrowRight') moveScene(1);
      }
      if (e.key === 'Escape' && !busy) {
        if (view.classList.contains('zoomed')) zoom(false);
        else if ($('commentStep').hidden) close();
        else $('cancelComment').click();
      }
    });
    return { openLineup: open, clearChoices: () => { choices = new WeakMap(); } };
  }
  root.JonesSocial = { init, privateResult, snapshot, selection, handle, jpeg };
})(window);
