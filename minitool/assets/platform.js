/* 小红书容器启动参数、能力判断与窗口安全区。所有尺寸均为容器逻辑像素。 */
(function (root) {
  'use strict';
  const minimum = {
    saveImageToPhotosAlbum: 9420, getStorage: 9460, setStorage: 9460,
    getWindowInfo: 9490, interactionOpenApi: 9490, share: 9530
  };
  function version(options) {
    const value = options && options.miniToolEnv && options.miniToolEnv.buildVersion;
    if (typeof value !== 'string' && typeof value !== 'number') return null;
    if (!/^[1-9]\d{6,}$/.test(String(value)) || !Number.isSafeInteger(Number(value))) return null;
    return Math.floor(Number(value) / 1000);
  }

  function timed(request) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('timeout')), 4500);
      Promise.resolve(request).then(value => {
        clearTimeout(timer);
        resolve(value);
      }, error => {
        clearTimeout(timer);
        reject(error);
      });
    });
  }

  function create(xhs) {
    const mt = xhs && xhs.miniTool;
    const initial = xhs && xhs.launchOptions;
    const host = { mt, client: version(initial), options: initial, can };
    host.ready = read();
    function can(method) {
      return (!minimum[method] || host.client >= minimum[method]) && !!mt && typeof mt[method] === 'function';
    }
    async function read() {
      if (host.client !== null || !mt || typeof mt.getLaunchOptions !== 'function') return;
      try {
        const options = await timed(mt.getLaunchOptions());
        host.client = version(options);
        host.options = Object.assign({}, initial, options);
      } catch (error) {
        console.warn('getLaunchOptions', error && error.errCode);
      }
    }
    return host;
  }

  function insets(info, client) {
    if (!info || client < 9490) return null;
    const w = info.windowWidth, h = info.windowHeight, safe = info.safeArea;
    if (!safe || !Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return null;
    const valid = (n, max) => Number.isFinite(n) && n >= 0 && n <= max;
    const visible = rect => rect && rect.width > 0 && rect.height > 0 && valid(rect.bottom, h);
    const buttons = info.menuButtons || {};
    const rects = client >= 9550 && visible(buttons.capsule) ? [buttons.capsule] : [buttons.back, buttons.me, buttons.share];
    const top = rects.filter(visible).reduce((n, r) => Math.max(n, r.bottom), valid(safe.top, h) ? safe.top : 0);
    const gesture = info.gestureArea;
    const leftEdge = visible(gesture) && valid(gesture.right, w) ? gesture.right : 0;
    return {
      top, left: Math.max(leftEdge, valid(safe.left, w) ? safe.left : 0),
      bottom: valid(safe.bottom, h) && safe.bottom > top ? h - safe.bottom : 0,
      right: valid(safe.right, w) && safe.right > 0 ? w - safe.right : 0
    };
  }

  function layout(host) {
    const style = document.documentElement.style;
    let sequence = 0, timer;
    function apply(info) {
      const padding = insets(info, host.client);
      if (!padding) return;
      for (const edge of Object.keys(padding)) style.setProperty('--host-' + edge, padding[edge] + 'px');
    }
    async function measure() {
      if (!host.can('getWindowInfo')) return;
      const current = ++sequence;
      try {
        const info = await host.mt.getWindowInfo();
        if (current === sequence) apply(info);
      } catch (error) {
        // 保留启动快照、上次测量值或 CSS 的安全区回退。
        console.warn('getWindowInfo', error && error.errCode);
      }
    }
    function refresh() {
      clearTimeout(timer);
      timer = setTimeout(measure, 100);
    }
    function start() {
      const env = host.options && host.options.miniToolEnv;
      apply(env && env.windowInfo);
      if (!host.can('getWindowInfo')) return;
      requestAnimationFrame(measure);
      root.addEventListener('resize', refresh);
      root.addEventListener('pageshow', refresh);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
    }
    if (host.client !== null) start();
    else host.ready.then(start);
  }
  root.JonesPlatform = { create, timed, layout, insets };
})(window);
