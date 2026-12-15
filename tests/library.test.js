/* node --test tests/library.test.js */
const assert = require('node:assert/strict');
const test = require('node:test');
const fit = require('../tmp/gen_extract.js');
require('../minitool/assets/platform.js');
require('../minitool/assets/library.js');
const { JonesPlatform, JonesLibrary, JONES_DATA } = globalThis;
const model = JONES_DATA.find(m => m.name === 'Men’s Flagship');
const rider = { H: 175, W: 70.5, EU: 45, level: 'mid', pref: 'none', style: 'all', stanceDir: 'goofy',
  setup: { fa: 0, ba: -9, span: 51.5, length: 315, offset: -5 } };
const board = { name: model.name, size: '159W' };
const options = buildVersion => ({ miniToolEnv: { buildVersion } });
const tick = () => new Promise(resolve => setImmediate(resolve));
function mock(initial = '') {
  let raw = initial;
  const calls = [];
  const miniTool = {
    getStorage(input) {
      calls.push(['read', input]);
      return Promise.resolve({ data: raw });
    },
    setStorage(input) {
      calls.push(['write', input]);
      raw = input.data;
      return Promise.resolve({ errMsg: 'setStorage:ok' });
    }
  };
  return { xhs: { launchOptions: options('9460000'), miniTool }, miniTool, calls, value: () => JSON.parse(raw) };
}
async function open(xhs) {
  const store = JonesLibrary.create(JonesPlatform.create(xhs), () => {});
  await store.ready;
  return store;
}

test('未识别版本、方法缺失和旧版仅保留本次记录，绝不尝试写入', async () => {
  for (const build of [undefined, '9460', '9.46.0', 9459999, '9460000x', '09460000']) {
    const device = mock();
    device.xhs.launchOptions = options(build);
    const store = await open(device.xhs);
    assert.equal(store.mode(), build === 9459999 ? 'upgrade' : 'unavailable');
    assert.equal(store.change('remember', true), false);
    store.change('profile', rider);
    assert.deepEqual(store.state.profile, rider);
    assert.deepEqual(device.calls, []);
  }
  const device = mock();
  delete device.miniTool.setStorage;
  assert.equal((await open(device.xhs)).mode(), 'unavailable');
  assert.equal((await open(undefined)).mode(), 'unavailable');
});

test('Tweaker 2.0 的旧型号键仍可恢复收藏和选板历史', async () => {
  const favorites = ['Men’s Tweaker', 'Men’s Tweaker Pro', 'Women’s Tweaker'].map(name => ({ name, size: '149' }));
  const history = favorites.map(entry => ({ ...entry, time: 1000, input: rider }));
  const device = mock(JSON.stringify({ version: 1, profile: null, favorites, history, remember: true }));
  const store = await open(device.xhs);
  assert.equal(store.mode(), 'ready');
  assert.deepEqual(store.state.favorites, favorites);
  assert.deepEqual(store.state.history, history);
});

test('同步及异步版本、空 key、加密读写与重新打开', async () => {
  for (const empty of ['', null]) {
    const d = mock(empty);
    d.xhs.launchOptions = null;
    d.miniTool.getLaunchOptions = async () => options(9462004);
    const s = await open(d.xhs);
    assert.equal(s.mode(), 'ready');
    s.record(fit.sizeFor(model, rider));
    assert.equal(d.calls.length, 1);
    s.change('favorite', board);
    await tick();
    assert.deepEqual(d.value().favorites, [board]);
    assert.equal(d.value().profile, null);
    assert.deepEqual(d.value().history, []);
    s.change('profile', rider);
    await tick();
    assert.deepEqual((await open(d.xhs)).state.profile, rider);
    assert.equal(new Set(d.calls.map(c => c[1].key)).size, 1);
    assert.ok(d.calls.every(c => c[1].encrypt === true));
    assert.equal(typeof d.calls[1][1].data, 'string');
    assert.ok(!d.calls[1][1].data.includes('70.5'));
    s.change('favorite', board);
    s.change('profile', null);
    await tick();
    assert.equal(d.value().profile, null);
    assert.deepEqual(d.value().favorites, []);
  }
});

test('读取失败、JSON 损坏或结构不合法时不写默认值，重试保留新结果', async () => {
  for (const raw of ['{', 'null', '{}', '{"version":2}', '{"version":1,"remember":false,"favorites":[],"history":[],"profile":{"H":-1}}']) {
    const d = mock(raw);
    const s = await open(d.xhs);
    assert.equal(s.mode(), 'readError');
    s.record(fit.sizeFor(model, rider));
    assert.equal(s.change('profile', rider), false);
    assert.equal(s.change('favorite', board), false);
    assert.equal(d.calls.length, 1);
    d.miniTool.getStorage = async () => ({ data: JSON.stringify({ version: 1, remember: false, profile: rider, history: [], favorites: [board] }) });
    await s.retry();
    assert.equal(s.mode(), 'ready');
    assert.equal(s.state.history.length, 1);
    assert.equal(s.favorite(board), true);
    assert.deepEqual(s.state.profile, rider);
  }
  for (const getStorage of [async () => ({}), async () => ({ errMsg: 'getStorage:fail', data: '' }), async () => { throw new Error('denied'); }]) {
    const d = mock();
    d.miniTool.getStorage = getStorage;
    assert.equal((await open(d.xhs)).mode(), 'readError');
  }
});

test('只有容器明确确认写入才报告成功，写入失败后可重试', async () => {
  for (const fn of [async () => ({}), async () => ({ errMsg: 'setStorage:fail' }), async () => { throw new Error('quota'); }]) {
    const d = mock();
    const s = await open(d.xhs);
    const original = d.miniTool.setStorage;
    d.miniTool.setStorage = fn;
    s.change('profile', rider);
    await tick();
    assert.equal(s.mode(), 'writeError');
    assert.deepEqual(s.state.profile, rider);
    s.change('favorite', board);
    assert.equal(d.calls.length, 1);
    d.miniTool.setStorage = original;
    await s.retry();
    assert.equal(s.mode(), 'ready');
    assert.deepEqual(d.value().favorites, [board]);
    assert.deepEqual(d.value().profile, rider);
  }
});

test('历史去重、限制 20 条与关闭后清除设备副本，保留档案和收藏', async () => {
  const d = mock();
  const s = await open(d.xhs);
  s.change('profile', rider);
  s.change('favorite', board);
  s.change('remember', true);
  for (let W = 51; W <= 75; W++) s.record(fit.sizeFor(model, { ...rider, W }));
  s.record(fit.sizeFor(model, { ...rider, W: 74 }));
  await tick();
  assert.equal(d.value().history.length, 20);
  assert.equal(d.value().history[0].input.W, 74);
  assert.equal(d.value().history[1].input.W, 75);
  assert.equal(d.calls.filter(c => c[0] === 'write').length, 2);
  const again = await open(d.xhs);
  assert.equal(again.state.history.length, 20);
  again.change('remember', false);
  await tick();
  assert.deepEqual(d.value().history, []);
  assert.equal(again.state.history.length, 20);
  again.change('clearHistory');
  await tick();
  assert.deepEqual(again.state.history, []);
  assert.deepEqual(d.value().profile, rider);
  assert.deepEqual(d.value().favorites, [board]);
});

test('读取未完成时的试算不会被异步返回的旧值覆盖', async () => {
  const d = mock();
  const s = await open(d.xhs);
  s.change('remember', true);
  s.record(fit.sizeFor(model, rider));
  await tick();
  const next = JonesLibrary.create(JonesPlatform.create(d.xhs), () => {});
  next.record(fit.sizeFor(model, { ...rider, W: 88 }));
  await next.ready;
  await tick();
  assert.deepEqual(d.value().history.map(h => h.input.W), [88, 70.5]);
});
