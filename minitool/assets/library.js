/* 档案、收藏与自选对比共用一个加密 key，只有开启历史留存才写入历史。 */
(function (root) {
  'use strict';
  const KEY = 'jones.2627.library.v1';
  const LIMIT = 20;
  const data = root.JONES_DATA;
  const owns = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

  const timed = root.JonesPlatform.timed;

  function check(condition) {
    if (!condition) throw new Error('invalid library data');
  }

  function number(value, min, max, step) {
    if (value === null) return null;
    check(Number.isFinite(value) && value >= min && value <= max);
    const units = value / step;
    check(Math.abs(units - Math.round(units)) < 1e-7);
    return value;
  }

  function setup(values) {
    if (!values) return null;
    return {
      fa: number(values.fa, -30, 60, 3), ba: number(values.ba, -30, 60, 3),
      length: number(values.length, 120, 420, 1), span: number(values.span, 20, 80, 0.1),
      offset: number(values.offset, -30, 30, 1)
    };
  }

  // 白名单用于读取存档和从完整结果中取出输入，不保存产品表、图片或派生结果。
  function rider(r) {
    check(r && r.H !== null && r.W !== null);
    check(['new', 'mid', 'pro'].includes(r.level) && ['none', 'short', 'long'].includes(r.pref));
    check([null, 'carve', 'piste', 'freeride', 'all', 'amfs', 'steep', 'freestyle', 'park', 'butter', 'surf'].includes(r.style));
    return {
      H: number(r.H, 75, 205, 1), W: number(r.W, 10, 150, 0.1), EU: number(r.EU, 24, 50, 0.5),
      pref: r.pref, level: r.level, style: r.style, setup: setup(r.setup),
      stanceDir: r.stanceDir === 'goofy' ? 'goofy' : 'regular'
    };
  }

  function selection(entry) {
    const model = data.find(m => m.name === entry.name);
    check(model && model.sizes.some(s => s.size === entry.size));
    return { name: model.name, size: entry.size };
  }

  // 自选对比只存板款与尺码。过期型号或异常组合只丢弃对应那一组，不影响旧档案。
  function comparisonRows(kind, entries) {
    const models = kind === 'models';
    check(models || kind === 'sizes');
    check(Array.isArray(entries) && entries.length > 0 && entries.length <= (models ? 3 : 2));
    const rows = entries.map(selection);
    const names = new Set(rows.map(r => r.name));
    if (models) check(names.size === rows.length);
    else check(names.size === 1 && new Set(rows.map(r => r.size)).size === rows.length);
    return rows;
  }
  function readComparison(raw) {
    const valid = {};
    for (const kind of ['models', 'sizes']) {
      if (!raw || !raw[kind]) continue;
      try { valid[kind] = comparisonRows(kind, raw[kind]); }
      catch (error) { /* 当前目录不再提供这组选择。 */ }
    }
    return Object.keys(valid).length ? valid : undefined;
  }

  // 保留旧版 profile 字段的滑手输入结构。姓名仅存于档案层，不传入选码、历史或分享。
  const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();
  function validName(name) {
    return typeof name === 'string' && name.length > 0 && name.length <= 24 && name === name.trim() &&
      !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(name);
  }
  function decode(raw) {
    if (raw === '' || raw === null) return { profile: null, profileName: '', otherProfiles: [], favorites: [], remember: false, history: [] };
    check(typeof raw === 'string');
    const parsed = JSON.parse(raw);
    check(parsed && [1, 2].includes(parsed.version) && typeof parsed.remember === 'boolean');
    check(Array.isArray(parsed.favorites) && Array.isArray(parsed.history) && parsed.history.length <= LIMIT);
    check(parsed.remember || !parsed.history.length);
    const profile = parsed.profile === null ? null : rider(parsed.profile);
    const profileName = parsed.version === 1 ? (profile ? '我' : '') : parsed.profileName;
    const others = parsed.version === 1 ? [] : parsed.otherProfiles;
    check(Array.isArray(others) && (profile ? validName(profileName) : profileName === '' && !others.length));
    const names = new Set([profileName.toLowerCase()]);
    const otherProfiles = others.map(item => {
      check(item && validName(item.name) && !names.has(item.name.toLowerCase()));
      names.add(item.name.toLowerCase());
      const other = { name: item.name, input: rider(item.input) };
      const saved = readComparison(item.comparison);
      if (saved) other.comparison = saved;
      return other;
    });
    return {
      profile, profileName, otherProfiles, comparison: readComparison(parsed.comparison),
      favorites: parsed.favorites.map(selection), remember: parsed.remember,
      history: parsed.history.map(item => {
        check(Number.isSafeInteger(item.time) && item.time > 0);
        return Object.assign(selection(item), { input: rider(item.input), time: item.time });
      })
    };
  }

  function same(a, b) { return a.name === b.name && a.size === b.size; }

  function create(host, notify) {
    const mt = host.mt;
    const state = decode(null);
    let mode = 'loading';
    let dirty = false;
    let writing = false;
    // 缓存异步读取期间也可选板。读成功后仅覆盖用户确实改动的那一组。
    const pendingComparison = new Set();
    function update(next) {
      mode = next;
      notify(mode);
    }
    async function load() {
      update('loading');
      await host.ready;
      if (host.client !== null && host.client < 9460) return update('upgrade');
      if (!host.can('getStorage') || !host.can('setStorage')) return update('unavailable');
      try {
        const result = await timed(mt.getStorage({ key: KEY, encrypt: true }));
        check(result && owns(result, 'data') && (!result.errMsg || result.errMsg === 'getStorage:ok'));
        const saved = decode(result.data);
        // 读失败后重试时保留页面上刚产生的历史，不覆盖设备上的旧档案。
        const recent = state.history.slice();
        const pending = pendingComparison.size > 0;
        if (pending) {
          const merged = Object.assign({}, saved.comparison);
          for (const key of pendingComparison) merged[key] = state.comparison && state.comparison[key];
          saved.comparison = readComparison(merged);
          pendingComparison.clear();
        }
        Object.assign(state, saved);
        for (let i = recent.length - 1; i >= 0; i--) append(recent[i]);
        update('ready');
        if (pending || recent.length && saved.remember) persist();
      } catch (error) {
        console.warn('getStorage', error && error.name);
        update('readError');
      }
    }
    function serialize() {
      return JSON.stringify({ version: 2, profile: state.profile, profileName: state.profileName,
        otherProfiles: state.otherProfiles, comparison: state.comparison, favorites: state.favorites,
        remember: state.remember, history: state.remember ? state.history : [] });
    }
    // 每次等待写入确认后再提交最新快照，防止连续点击时先发的请求覆盖新值。
    async function persist() {
      if (mode !== 'ready' && mode !== 'saving') return;
      dirty = true;
      if (writing) return;
      writing = true;
      update('saving');
      try {
        while (dirty) {
          dirty = false;
          const result = await timed(mt.setStorage({ key: KEY, data: serialize(), encrypt: true }));
          check(result && result.errMsg === 'setStorage:ok');
        }
        update('ready');
      } catch (error) {
        console.warn('setStorage', error && error.name);
        update('writeError');
      } finally {
        writing = false;
      }
    }
    function append(item) {
      const input = JSON.stringify(item.input);
      state.history = state.history.filter(h => !same(h, item) || JSON.stringify(h.input) !== input);
      state.history.unshift(item);
      state.history.length = Math.min(LIMIT, state.history.length);
    }
    function record(r) {
      append({ name: r.model.name, size: r.best.s.size, input: rider(r), time: Date.now() });
      if (state.remember) persist();
    }
    function favorite(entry) { return state.favorites.some(item => same(item, entry)); }
    function replaceActive(name, input, keepPrevious) {
      if (keepPrevious && state.profile) {
        const previous = { name: state.profileName, input: state.profile };
        if (state.comparison) previous.comparison = state.comparison;
        state.otherProfiles.unshift(previous);
        state.comparison = undefined;
      }
      state.profileName = name;
      state.profile = input;
    }
    function nameAvailable(name, creating) {
      return validName(name) && !(creating && sameName(name, state.profileName)) &&
        !state.otherProfiles.some(p => sameName(p.name, name));
    }
    function saveComparison(kind, rows) {
      if (!['models', 'sizes'].includes(kind)) return;
      const next = Object.assign({}, state.comparison);
      if (rows) next[kind] = comparisonRows(kind, rows);
      else delete next[kind];
      state.comparison = Object.keys(next).length ? next : undefined;
      if (mode === 'loading' || mode === 'readError') pendingComparison.add(kind);
      else persist();
    }
    function change(action, value) {
      if (mode === 'loading' || mode === 'readError') return false;
      switch (action) {
        case 'profile': {
          if (value) replaceActive(state.profileName || '我', rider(value), false);
          else {
            const next = state.otherProfiles.shift();
            replaceActive(next ? next.name : '', next ? next.input : null, false);
            state.comparison = next && next.comparison;
          }
          break;
        }
        case 'createProfile':
        case 'saveProfile': {
          const createNew = action === 'createProfile';
          if (!value || !nameAvailable(value.name, createNew) || !createNew && !state.profile) return false;
          replaceActive(value.name, rider(value.input), createNew);
          break;
        }
        case 'activateProfile': {
          const i = state.otherProfiles.findIndex(item => item.name === value);
          if (i < 0) return false;
          const next = state.otherProfiles.splice(i, 1)[0];
          replaceActive(next.name, next.input, true);
          state.comparison = next.comparison;
          break;
        }
        case 'favorite':
          if (favorite(value)) state.favorites = state.favorites.filter(item => !same(item, value));
          else state.favorites.unshift(selection(value));
          break;
        case 'remember':
          if (mode !== 'ready' && mode !== 'saving') return false;
          state.remember = !!value;
          break;
        case 'clearHistory': state.history = []; break;
        default: return false;
      }
      persist();
      return true;
    }
    function retry() {
      if (mode === 'readError') return load();
      if (mode === 'writeError') {
        mode = 'ready';
        return persist();
      }
    }
    return { state, record, favorite, change, saveComparison, nameAvailable, retry, mode: () => mode, ready: Promise.resolve().then(load) };
  }
  root.JonesLibrary = { create, rider };
})(window);
