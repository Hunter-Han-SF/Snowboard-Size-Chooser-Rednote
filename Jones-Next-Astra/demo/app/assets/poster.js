/* 本地 3:4 分享海报。文字、产品图和品牌标志独立绘制，场景只包含山景。 */
(function (root) {
  'use strict';
  const scenes = [
    ['balanced', '云海'], ['stable', '日照金山'], ['moon', '月升'],
    ['lagoon', '冰峡'], ['flexible', '极光'], ['wind', '风雪']
  ];
  const defaults = { none: 'balanced', short: 'flexible', long: 'stable' };
  const W = 1080, H = 1440, PAD = 66;
  const family = '-apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, "PingFang SC", "Microsoft YaHei", sans-serif';

  function image(src) {
    if (!src) return Promise.resolve(null);
    return new Promise(resolve => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }
  function drawLandscape(ctx, photo, name, multi) {
    // 月亮和峰顶避开板头。单板时留在左侧，多板时留在两板之间。
    ctx.save();
    if (name === 'flexible' || name === 'stable' || (name === 'moon' && !multi)) {
      ctx.translate(W, 0);
      ctx.scale(-1, 1);
    }
    let crop = 1, x = 0;
    if (name === 'stable') crop = multi ? 1.17 : 1.22;
    if (name === 'moon' && multi) { crop = 1.26; x = 1 - crop; }
    ctx.drawImage(photo, W * x, H * (1 - crop) * .52, W * crop, H * crop);
    ctx.restore();
  }
  function backdrop(ctx, photo, name, multi) {
    ctx.fillStyle = '#23394b';
    ctx.fillRect(0, 0, W, H);
    if (photo) drawLandscape(ctx, photo, name, multi);
    const shade = ctx.createLinearGradient(0, 0, 0, H);
    const light = name === 'balanced' || name === 'lagoon';
    const color = name === 'wind' ? '12,15,18' : '5,15,26';
    for (const [y, alpha] of [[0, light ? .49 : .24], [.24, 0], [.4, 0], [.64, light ? .37 : .22], [.82, .63], [1, .93]]) {
      shade.addColorStop(y, `rgba(${color},${alpha})`);
    }
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, W, H);
    if (!multi) {
      const textShade = ctx.createRadialGradient(190, 936, 40, 190, 936, 460);
      textShade.addColorStop(0, 'rgba(3,10,19,.32)');
      textShade.addColorStop(1, 'rgba(3,10,19,0)');
      ctx.fillStyle = textShade;
      ctx.fillRect(0, 460, 700, 960);
    }
  }
  function type(ctx, str, x, y, size, max, weight, align, color) {
    ctx.fillStyle = color || '#fff';
    ctx.font = `${weight || 500} ${size}px ${family}`;
    ctx.textAlign = align || 'left';
    ctx.fillText(str, x, y, max);
  }
  function deck(ctx, img, x, y, h, angle) {
    if (!img) return;
    const w = h * img.width / img.height;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle * Math.PI / 180);
    ctx.shadowColor = 'rgba(1,8,19,.4)';
    ctx.shadowBlur = 48;
    ctx.shadowOffsetY = 28;
    ctx.shadowOffsetX = -13;
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.shadowColor = 'rgba(236,246,255,.52)';
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 0;
    ctx.shadowOffsetX = 1;
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
  function display(m) {
    return m.displayName.replace(/^(Men’s|Women’s) /, '');
  }
  function splitName(m, limit) {
    const name = display(m);
    if (name.length <= limit || !name.includes(' ')) return [name];
    const cuts = [];
    for (let i = 1; i < name.length; i++) if (name[i] === ' ') cuts.push(i);
    const cut = cuts.sort((a, b) => Math.abs(a - name.length / 2) - Math.abs(b - name.length / 2))[0];
    return [name.slice(0, cut), name.slice(cut + 1)];
  }
  function single(ctx, card, board) {
    const { model, best } = card;
    const s = best.s;
    deck(ctx, board, 783, 643, 932, 10);
    const name = splitName(model, 11);
    const y = 933 - (name.length - 1) * 84;
    ctx.save();
    ctx.shadowColor = 'rgba(6,14,26,.25)';
    ctx.shadowBlur = 20;
    type(ctx, `${model.audience}   ·   ${model.category}`, PAD, y - 116, 34, 490, 500);
    name.forEach((line, i) => type(ctx, line, PAD - 5, y + i * 84, name.length === 1 ? 123 : 84, 496, 650));
    const sz = s.size.length > 4 ? 106 : 150;
    type(ctx, s.size, PAD - 5, 1091, sz, 430, 500);
    const nw = Math.min(ctx.measureText(s.size).width, 430);
    type(ctx, 'cm', PAD + nw + 14, 1088, 46, 85, 500);
    ctx.restore();
  }
  function comparison(ctx, cards, boards) {
    const distance = cards.length === 2 ? 413 : 324;
    cards.forEach((card, i) => {
      const x = W / 2 + (i - (cards.length - 1) / 2) * distance;
      deck(ctx, boards[i], x, 546, 686, 6);
      const name = splitName(card.model, 12);
      name.forEach((line, j) => type(ctx, line, x, 971 + j * 45 - (name.length - 1) * 25,
        name.length === 1 ? 49 : 42, distance - 22, 650, 'center'));
      type(ctx, card.best.s.size + ' cm', x, 1060, 63, distance - 32, 500, 'center');
    });
  }
  function heading(card, status, multi) {
    if (multi) return '型号对比';
    if (card.manual) return '手动尺码对照';
    if (card.needsReview) return '建议复核';
    return card.best.fit === 'match' ? '尺码推荐' : status[card.best.fit];
  }
  function caption(ctx, card, info, cards) {
    const multi = cards.length > 1;
    const label = heading(card, info.status, multi);
    type(ctx, label, W - PAD, 109, 34, 475, 550, 'right');
    const labelWidth = Math.min(ctx.measureText(label).width, 475);
    type(ctx, '26–27   /', W - PAD - labelWidth - 24, 108, 33, 197, 500, 'right', '#f1f6fa');
    ctx.fillStyle = 'rgba(255,255,255,.42)';
    ctx.fillRect(PAD, 1164, W - 2 * PAD, 1.5);
    const rows = info.rows.slice(0, 3);
    const span = (W - 2 * PAD) / 3;
    rows.forEach(([key, value], i) => {
      const x = PAD + i * span + (i === 1 ? 31 : 0);
      const max = i === 0 ? span + 1 : span - 50;
      type(ctx, key, x, 1228, 30, max, 450, 'left', '#d3dfe5');
      type(ctx, value, x, 1291, 40, max, 600);
    });
    const meta = info.rows.slice(3).map(([key, value]) => key + '  ' + value);
    if (multi) meta.splice(0, meta.length, '按推荐顺序排列');
    const messages = [];
    const best = card.best;
    const fit = multi && cards.some(item => item.best.fit === 'unknown') ? 'unknown' : cards[0].best.fit;
    if (label !== info.status[fit]) messages.push(info.status[fit]);
    if (!multi && !best.widthIn) messages.push('板腰低于建议');
    if (cards.some(r => r.needsReview) && label !== '建议复核') messages.push('建议复核');
    if (meta.length) type(ctx, meta.join('    '), PAD, 1370, 29, messages.length > 1 ? 526 : 713, 450, 'left', '#d2dbe0');
    const text = messages.join(' · ');
    if (text) type(ctx, text, W - PAD, 1370, 31, messages.length > 1 ? 395 : 310, 550, 'right');
  }
  async function make(card, info, options) {
    const scene = options && options.scene || defaults[card.pref] || 'balanced';
    const requested = options && options.lineup;
    const cards = !card.privateCard && requested && requested.length > 1 ? requested : [card];
    const [photo, mark, ...decks] = await Promise.all([
      image(`./assets/bg-${scene}.webp`), image('./assets/home/jones.png'),
      ...cards.map(r => image(r.model.img))
    ]);
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    backdrop(ctx, photo, scene, cards.length > 1);
    if (mark) ctx.drawImage(mark, PAD, 74, 212, 212 * mark.height / mark.width);
    if (cards.length > 1) comparison(ctx, cards, decks);
    else single(ctx, card, decks[0]);
    caption(ctx, card, info, cards);
    return canvas;
  }
  root.JonesPoster = { scenes, defaults, make };
})(window);
