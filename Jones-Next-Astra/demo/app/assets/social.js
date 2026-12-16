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
    let scene, lineup = [], compare = false;
    const scenes = $('shareScenes');
    function selectedScene(isPrivate) {
      return scene || root.JonesPoster.defaults[isPrivate ? 'none' : result.pref] || 'balanced';
    }
    function updateDesign(isPrivate) {
      $('cardFormats').hidden = lineup.length < 2 || isPrivate;
      $('singlePoster').setAttribute('aria-pressed', String(!compare));
      $('multiPoster').setAttribute('aria-pressed', String(compare));
      for (const button of scenes.children) {
        button.setAttribute('aria-pressed', String(button.dataset.scene === selectedScene(isPrivate)));
      }
    }
    function setupDesign() {
      if (scenes.children.length) return;
      for (const [name, label] of root.JonesPoster.scenes) {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.scene = name;
        button.textContent = label;
        button.style.backgroundImage = `url(./assets/bg-${name}.webp)`;
        button.addEventListener('click', () => {
          if (busy || scene === name) return;
          scene = name;
          preview(toggle.getAttribute('aria-checked') === 'true');
        });
        scenes.append(button);
      }
    }
    function switchFormat(multi) {
      if (busy || compare === multi || toggle.getAttribute('aria-checked') === 'true') return;
      compare = multi;
      preview(false);
    }
    $('singlePoster').addEventListener('click', () => switchFormat(false));
    $('multiPoster').addEventListener('click', () => switchFormat(true));
    function currentCards() {
      return compare && toggle.getAttribute('aria-checked') !== 'true' ? lineup : [result];
    }
    function commentText() {
      const cards = currentCards();
      if (cards.length === 1) return comment(result, app.status);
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
      if (native) hint = '仅全屏可分享。站内私信使用指定内容，站外使用页面截图。每天最多分享 10 次。';
      $('shareHint').textContent = hint;
    }
    host.ready.then(() => {
      capabilities();
      if (host.client < 9490 || !host.options) return;
      const entry = selection(host.options.miniToolSnapshotInfo);
      if (!entry) return;
      const link = $('commentBoard');
      const model = root.JONES_DATA.find(item => item.name === entry.name);
      link.textContent = `反查评论中的 ${model.displayName} ${entry.size}　→`;
      link.hidden = false;
      link.addEventListener('click', () => app.reverse(entry));
    });

    function controls() {
      for (const button of view.querySelectorAll('button')) {
        button.disabled = busy || (!canvas && button !== toggle && button !== $('closeShare'));
      }
    }
    function step(draft) {
      $('shareActions').hidden = draft;
      $('shareDesign').hidden = draft;
      toggle.hidden = draft;
      $('commentStep').hidden = !draft;
      status.textContent = '';
    }
    async function preview(isPrivate) {
      const token = ++rendering;
      canvas = null;
      stage.textContent = '';
      controls();
      toggle.setAttribute('aria-checked', String(isPrivate));
      const multi = compare && !isPrivate;
      updateDesign(isPrivate);
      const stanceHint = !multi && result.stanceInfo ? '及站姿' : '';
      $('privacyHint').textContent = isPrivate ? '只展示当前雪板规格和适配结论' : `海报含身高、体重、鞋码和偏好${stanceHint}`;
      const r = isPrivate ? privateResult(result) : result;
      const options = { scene: selectedScene(isPrivate), lineup: multi ? lineup : null };
      status.textContent = '正在生成选板卡…';
      try {
        const next = await app.makeCard(r, options);
        if (token !== rendering) return;
        next.setAttribute('role', 'img');
        next.setAttribute('aria-label', multi ? lineup.map(item => details(item, app.status)).join(' ') : details(r, app.status));
        canvas = next;
        stage.append(canvas);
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
      $('zoomHint').textContent = expanded ? '点按卡片缩小' : '点按卡片放大';
      view.scrollTop = 0;
    }
    function open() {
      if (!view.hidden || !app.current()) return;
      result = app.current();
      setupDesign();
      compare = false;
      scene = null;
      lineup = app.lineup(result);
      step(false);
      capabilities();
      document.body.classList.add('share-open');
      view.hidden = false;
      zoom(false);
      preview(false);
      $('closeShare').focus();
      $('page').setAttribute('aria-hidden', 'true');
    }
    function close() {
      if (busy || view.hidden) return;
      ++rendering;
      canvas = result = null;
      lineup = [];
      stage.textContent = '';
      $('commentDraft').textContent = '';
      view.hidden = true;
      document.body.classList.remove('share-open');
      $('page').removeAttribute('aria-hidden');
      $('saveBtn').focus();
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
      await mt.postNote({ title,
        content: `${cards.map(r => `Jones ${details(r, app.status)}`).join('\n')}\n#单板滑雪 #Jones #雪板尺寸 #滑雪装备`,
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
    stage.addEventListener('click', () => zoom(!view.classList.contains('zoomed')));
    $('saveBtn').addEventListener('click', open);
    $('closeShare').addEventListener('click', close);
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
      if (e.key === 'Escape' && !busy) {
        if (view.classList.contains('zoomed')) zoom(false);
        else if ($('commentStep').hidden) close();
        else $('cancelComment').click();
      }
    });
  }
  root.JonesSocial = { init, privateResult, snapshot, selection, handle, jpeg };
})(window);
