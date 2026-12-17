/* 排名编辑只替换草稿中的整行，绝不改写选码结果、对比列或滑手档案。 */
(function (root) {
  'use strict';
  const $ = id => document.getElementById(id);
  const { icon, pair, name } = root.JonesUI;

  root.JonesLineup = function (bindFinder, apply) {
    const panel = $('lineupEditor'), slots = $('lineupSlots');
    let input, original, draft, custom, originalCustom;

    function start(result, cards, defaults, edited, fromCompare) {
      input = root.JonesLibrary.rider(result);
      original = defaults.length ? defaults : [result];
      originalCustom = fromCompare;
      $('lineupReset').querySelector('span').textContent =
        fromCompare ? '恢复对比表' : defaults.length ? '恢复推荐' : '恢复初始选择';
      draft = (cards.length ? cards : original).slice();
      custom = edited;
      panel.hidden = false;
      render();
    }
    function stop() {
      panel.hidden = true;
      slots.textContent = '';
      input = draft = original = null;
    }
    function modelControl(box, card, i) {
      const field = document.createElement('select');
      field.id = 'lineupModel' + i;
      field.setAttribute('aria-label', `第 ${i + 1} 款型号`);
      if (!card || draft.length > 1) field.add(new Option(card ? '移除此型号' : '添加型号', ''));
      for (const m of root.JONES_DATA) {
        const option = new Option(m.displayName, m.name);
        option.disabled = draft.some((r, n) => n !== i && r.model.name === m.name);
        field.add(option);
      }
      field.value = card ? card.model.name : '';
      field.onchange = () => {
        const m = root.JONES_DATA.find(item => item.name === field.value);
        if (m) {
          if (draft.some(r => r.model.name === m.name)) return;
          draft[i] = root.JonesFit.sizeFor(m, input);
        } else if (!field.value && card && draft.length > 1) draft.splice(i, 1);
        else return;
        custom = true;
        render('lineupPick' + i);
      };
      const pick = document.createElement('button');
      pick.id = 'lineupPick' + i;
      if (card) {
        const m = card.model;
        pick.className = 'lineup-pick';
        pick.setAttribute('aria-label', `更换第 ${i + 1} 名，当前 ${m.displayName}`);
        pick.innerHTML = '<span><small></small><b></b></span>' + icon('chevron-right', 17);
        pick.querySelector('small').textContent = m.audience + ' / ' + (m.isSplit ? '分离板' : m.category);
        pick.querySelector('b').textContent = name(m);
        pick.insertBefore(pair(m), pick.firstChild);
      } else {
        pick.className = 'lineup-add';
        pick.innerHTML = icon('plus', 18) + (i === 2 ? '添加第三款' : '添加第二款');
      }
      box.appendChild(field);
      box.appendChild(pick);
      bindFinder(field, pick);
    }
    function sizeControl(box, card, i) {
      const wrap = document.createElement('div');
      wrap.className = 'lineup-length';
      wrap.innerHTML = '<label>尺码<b></b>' + icon('chevron-down', 15) + '</label><small></small>';
      const field = document.createElement('select');
      field.id = 'lineupSize' + i;
      field.setAttribute('aria-label', `第 ${i + 1} 名 ${card.model.displayName} 尺码`);
      const tags = { match:'规格匹配', unknown:'待补鞋码', border:'需试穿', reject:'仅供对照' };
      for (const b of card.rows) field.add(new Option(b.s.size + ' · ' + tags[b.fit], b.s.size));
      field.value = card.best.s.size;
      wrap.querySelector('label').appendChild(field);
      wrap.querySelector('b').textContent = field.value;
      const status = wrap.querySelector('small');
      status.textContent = card.needsReview ? '建议复核' : tags[card.best.fit];
      if (card.needsReview || ['border', 'reject'].includes(card.best.fit)) status.className = 'lineup-caution';
      field.onchange = () => {
        draft[i] = root.JonesFit.sizeFor(card.model, input, field.value);
        custom = true;
        render(field.id);
      };
      box.appendChild(wrap);
    }
    function moveControl(box, card, i, delta) {
      const next = i + delta;
      const button = document.createElement('button');
      button.id = (delta < 0 ? 'lineupUp' : 'lineupDown') + i;
      button.setAttribute('aria-label', (delta < 0 ? '上移' : '下移') + card.model.displayName);
      button.disabled = next < 0 || next >= draft.length;
      button.innerHTML = icon('arrow-right', 19);
      button.onclick = () => {
        draft[i] = draft[next];
        draft[next] = card;
        custom = true;
        render('lineupPick' + next);
      };
      box.appendChild(button);
    }
    function render(focusId) {
      slots.textContent = '';
      for (let i = 0; i < Math.min(3, draft.length + 1); i++) {
        const card = draft[i];
        const row = document.createElement('li');
        const rank = document.createElement('strong');
        rank.textContent = '0' + (i + 1);
        row.appendChild(rank);
        const box = document.createElement('div');
        row.appendChild(box);
        modelControl(box, card, i);
        if (card) {
          sizeControl(box, card, i);
          const moves = document.createElement('div');
          moves.className = 'lineup-moves';
          moveControl(moves, card, i, -1);
          moveControl(moves, card, i, 1);
          row.appendChild(moves);
        } else row.className = 'lineup-empty';
        slots.appendChild(row);
      }
      $('applyLineup').disabled = draft.length < 2;
      $('lineupNotice').textContent = draft.length < 2 ? '再选一款不同的型号，即可生成对比卡。' :
        '排名仅用于本次分享，不影响选码推荐。';
      if (focusId) $(focusId).focus();
    }
    $('lineupReset').onclick = () => {
      draft = original.slice();
      custom = originalCustom;
      render();
    };
    $('applyLineup').onclick = () => {
      if (draft && draft.length >= 2) apply(draft, custom);
    };
    return { start, stop };
  };
})(window);
