/* node --test tests/social.test.js */
const assert = require('node:assert/strict');
const test = require('node:test');
const fit = require('../tmp/gen_extract.js');
require('../minitool/assets/platform.js');
require('../minitool/assets/social.js');
const { JonesPlatform, JonesSocial, JONES_DATA } = globalThis;
const env = buildVersion => ({ miniToolEnv: { buildVersion } });
const input = { H: 175, W: 70.5, EU: 45, level: 'pro', pref: 'long', style: 'carve',
  setup: { fa: 15, ba: -9, length: 319, span: 55, offset: -2 }, stanceDir: 'goofy' };

test('原生能力独立检查最低版本、编译序号、方法是否存在', async () => {
  const methods = ['saveImageToPhotosAlbum', 'getStorage', 'getWindowInfo', 'interactionOpenApi', 'share'];
  const mt = {};
  for (const key of methods) mt[key] = async () => ({});
  for (const [v, n] of [[null, 0], [9419999, 0], ['9420000', 1], [9460999, 2], [9489999, 2], [9490000, 4], [9529999, 4], [9530000, 5]]) {
    const host = JonesPlatform.create({ launchOptions: env(v), miniTool: mt });
    await host.ready;
    assert.deepEqual(methods.filter(host.can), methods.slice(0, n));
    assert.equal(host.can('postNote'), false);
  }
  assert.equal(JonesPlatform.create({ launchOptions: env(9550000) }).can('share'), false);
});

test('启动参数同步优先，异步读取只发一次，未知版本保留无版本限制的可用方法', async () => {
  let calls = 0;
  const mt = { getLaunchOptions: async () => { calls++; return env('9531003'); }, share() {}, postNote() {} };
  const host = JonesPlatform.create({ launchOptions: env(9490000), miniTool: mt });
  await host.ready;
  assert.equal(host.client, 9490);
  assert.equal(calls, 0);
  const fallback = JonesPlatform.create({ launchOptions: env('9.52'), miniTool: mt });
  await Promise.all([fallback.ready, fallback.ready]);
  assert.equal(calls, 1);
  assert.equal(fallback.can('share'), true);
  mt.getLaunchOptions = async () => { throw new Error('unknown'); };
  const unknown = JonesPlatform.create({ miniTool: mt });
  await unknown.ready;
  assert.equal(unknown.can('share'), false);
  assert.equal(unknown.can('postNote'), true);
});

test('窗口避让兼容胶囊、独立按钮、左侧手势、零尺寸和小数坐标', () => {
  const info = { windowWidth: 390, windowHeight: 820, statusBarHeight: 54, screenTop: 68,
    safeArea: { top: 51, left: 6, right: 387, bottom: 788 },
    menuButtons: { capsule: { width: 70, height: 32, bottom: 90.5 }, back: { width: 30, height: 30, bottom: 101 }, me: null },
    gestureArea: { width: 0, height: 0, right: 0, bottom: 0 } };
  assert.equal(JonesPlatform.insets(info, 9489), null);
  assert.deepEqual(JonesPlatform.insets(info, 9550), { top: 90.5, left: 6, bottom: 32, right: 3 });
  info.gestureArea = { width: 18, height: 820, right: 18, bottom: 820 };
  assert.deepEqual(JonesPlatform.insets(info, 9549), { top: 101, left: 18, bottom: 32, right: 3 });
  info.menuButtons.capsule.width = 0;
  assert.equal(JonesPlatform.insets(info, 9550).top, 101);
  info.menuButtons.back = null;
  assert.equal(JonesPlatform.insets(info, 9550).top, 51);
  assert.equal(JonesPlatform.insets({}, 9550), null);
});

test('全 276 个尺码只传型号和尺码，隐私卡没有个人字段且保留真实结论', () => {
  let count = 0;
  for (const model of JONES_DATA) for (const s of model.sizes) {
    const r = fit.sizeFor(model, input, s.size);
    const card = JonesSocial.privateResult(r);
    assert.deepEqual(card, { model, privateCard: true, manual: !!r.manual, pref: 'none', needsReview: r.needsReview,
      best: { s, fit: r.best.fit, widthIn: r.best.widthIn } });
    const raw = JonesSocial.snapshot(r);
    assert.ok(Buffer.byteLength(raw) < 2048);
    assert.deepEqual(JSON.parse(raw), { v: 1, name: model.name, size: s.size });
    assert.deepEqual(JonesSocial.selection(raw), { name: model.name, size: s.size });
    count++;
  }
  assert.equal(count, 276);
});

test('评论回流忽略异物、非法型号、未知版本及错误尺码，只提取已核对的已知字段', () => {
  const board = { name: 'Men’s Flagship', size: '159W' };
  for (const raw of [null, 0, '{', 'null', 'x'.repeat(4096), JSON.stringify({ v: 2, ...board }),
    JSON.stringify({ v: 1, ...board, size: '120' }), JSON.stringify({ v: 1, name: '<script>', size: '159W' })]) {
    assert.equal(JonesSocial.selection(raw), null);
  }
  assert.deepEqual(JonesSocial.selection(JSON.stringify({ v: 1, ...board, H: 183, W: 98 })), board);
});

test('图片只使用临时文件句柄，拒绝网络 URL、绝对路径及数据 URI 冒充句柄', () => {
  for (const value of [null, '', ' ', 'https://example.org/img.jpg', '//example.org/x', '/tmp/foo.jpg', 'C:\\x.png',
    'data:image/png;base64,ABC', 'file:///usr/tmp', 'blob:x', '\\tmp', 11, {}]) assert.equal(JonesSocial.handle(value), false);
  assert.ok(JonesSocial.handle('xhsfile://tmp/abc.jpg'));
  assert.ok(JonesSocial.handle('mock-card.jpg'));
});

test('大图下调 JPEG 质量再导出，拒绝空画布或格式错误', () => {
  const good = 'data:image/jpeg;base64,ABC';
  const qualities = [];
  const result = JonesSocial.jpeg({ toDataURL(type, quality) {
    assert.equal(type, 'image/jpeg');
    qualities.push(quality);
    return quality > 0.8 ? good + 'x'.repeat(1024 * 1024) : good;
  } });
  assert.equal(result, good);
  assert.deepEqual(qualities, [0.92, 0.85, 0.76]);
  for (const url of ['data:,', 'data:image/png;base64,x']) {
    assert.throws(() => JonesSocial.jpeg({ toDataURL: () => url }), /jpeg/);
  }
});
