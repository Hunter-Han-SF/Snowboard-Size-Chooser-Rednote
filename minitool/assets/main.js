/* Jones 雪板尺码助手 —— 主逻辑（ES2017 / Chrome 61 基线） */
(function () {
  "use strict";

  var DATA = window.JONES_DATA || [];
  var fit = window.JonesFit;
  var shop;
  var LEVELS = { new: "入门", mid: "进阶", pro: "高阶" };
  var STATUS = { match: "规格匹配", unknown: "待确认鞋码", border: "临界尺码 · 需试穿", reject: "不建议 · 仅供对照" };
  var $ = function (id) { return document.getElementById(id); };

  var state = {
    audience: "全部",
    adultAudience: '男款', // 通用板沿用本次选板的成人组别，不写入滑手档案。
    model: null,          // 当前选中型号对象
    level: "mid",
    pref: "none",
    prefManual: false,    // 用户是否手动选过偏好（手动选择后风格不再覆盖）
    style: null,          // 滑行风格参与偏好、板长微调及跨型号排序
    stanceDir: "regular", // 站姿脚位：regular=左脚前 / goofy=右脚前
    bodyTouched: false,   // 用户是否手动调整过身体数据（未调整时随人群切换平均数据）
    manualSize: null,     // 结果页手动选择的尺码（null=按推荐）
    returnTab: null,      // 从收藏/历史/对比/反查进入详情时的来源标签页
    lastResult: null
  };

  var RETURN_META = {
    favorites: ["返回收藏", "来自我的收藏"],
    history:   ["返回历史", "来自选板历史"],
    models:    ["返回型号对比", "来自型号对比"],
    sizes:     ["返回双码对比", "来自双码对比"],
    reverse:   ["返回反查尺码", "来自尺码反查"]
  };

  // 各人群的平均身体数据 [身高cm, 体重kg]（女生/儿童与男款/通用区分）
  var BODY_DEFAULTS = {
    "全部": [175, 70], "男款": [175, 70], "通用": [175, 70],
    "女款": [163, 55], "儿童": [135, 35]
  };

  var PREF_NAME = { none: "均衡", short: "灵活优先", long: "稳定优先" };
  var PREF_SHORT = { none: "均衡", short: "灵活", long: "稳定" };

  /* 手动偏好优先于风格自动带入的偏好。 */
  var STYLES = {
    carve:     { label: "刻滑",       pref: "long"  },
    freeride:  { label: "道外",       pref: "long"  },
    piste:     { label: "道内",       pref: "none"  },
    amfs:      { label: "全山自由式", pref: "none"  },
    freestyle: { label: "自由式",     pref: "short" },
    park:      { label: "公园",       pref: "short" },
    butter:    { label: "平花",       pref: "short" },
    surf:      { label: "粉雪冲浪",   pref: "none"  },
    all:       { label: "全山",       pref: "none"  },
    steep:     { label: "陡坡地形",   pref: "long"  }
  };

  /* ---------- 站姿角度与出界估算 ---------- */
  function fmtAngle(a) {
    if (a === null || a === undefined || isNaN(a)) return "—";
    return (a > 0 ? "+" : "") + a + "°";
  }

  /* ---------- 工具 ---------- */
  function fmt(n) {
    if (n === null || n === undefined) return "—";
    return Math.round(n * 10) / 10;
  }
  function wRangeText(s) {
    return fmt(s.wMin) + "–" + fmt(s.wMax) + (s.wOpen ? "+" : "") + " kg";
  }
  function euRangeText(s) {
    if (s.euMin === null) return "—";
    var open = s.euMax === null;
    // 官方目录 Hovercraft 2.0 144 的鞋码下限印作 0（官网亦然），按“无下限”显示
    if (s.euMin === 0) return "EU ≤" + fmt(s.euMax);
    return open ? "EU " + fmt(s.euMin) + "+"
                : "EU " + fmt(s.euMin) + "–" + fmt(s.euMax);
  }
  function toast(msg) {
    var t = $("toast");
    t.textContent = msg;
    const saved = msg.indexOf('已收藏 ') === 0;
    t.classList.toggle('can-open', saved);
    if (saved) {
      const link = evidencePart(t, 'button', '查看收藏');
      link.insertAdjacentHTML('beforeend', ui.icon('chevron-right',16));
      link.onclick = () => {
        t.classList.remove('is-show');
        if (!$('boardSheet').hidden) closeBoard();
        document.querySelector('.shop-nav [data-tool=favorites]').click();
      };
    }
    t.classList.add("is-show");
    clearTimeout(toast._tid);
    toast._tid = setTimeout(function () { t.classList.remove("is-show"); }, 2200);
  }
  function variantLabel(v) {
    if (v === "W") return "加宽版";
    if (v === "UW") return "超宽版";
    if (v === "N") return "窄版";
    return "";
  }

  /* ---------- 第 1 步：型号列表 ---------- */
  function renderModelSelect(model) {
    var sel = $("modelSelect");
    sel.innerHTML = "";
    var cats = window.JONES_CATEGORIES || [];
    var kids = [], splits = [];
    // 普通板按分类分组（儿童款、分离板除外，另组放后面）
    cats.forEach(function (cat) {
      var models = DATA.filter(function (m) {
        return m.category === cat && !m.isSplit && m.audience !== "儿童" &&
          (state.audience === "全部" || m.audience === state.audience);
      });
      if (!models.length) return;
      var group = document.createElement("optgroup");
      group.label = cat;
      models.forEach(function (m) {
        group.appendChild(makeOption(m));
      });
      sel.appendChild(group);
    });
    // 儿童款 / 分离板单独收集（不依赖上方分类组是否为空，儿童过滤下也能列出）
    DATA.forEach(function (m) {
      if (state.audience !== "全部" && m.audience !== state.audience) return;
      if (m.audience === "儿童" && !m.isSplit) kids.push(m);
      else if (m.isSplit) splits.push(m);
    });
    if (kids.length) {
      var kg = document.createElement("optgroup");
      kg.label = "儿童系列";
      kids.forEach(function (m) { kg.appendChild(makeOption(m)); });
      sel.appendChild(kg);
    }
    if (splits.length) {
      var sg = document.createElement("optgroup");
      sg.label = "分离板（野雪进山）";
      splits.forEach(function (m) { sg.appendChild(makeOption(m)); });
      sel.appendChild(sg);
    }
    $("modelCount").textContent = sel.options.length + " 款雪板";
    // 默认选中：全部 / 男款默认男款 Howler，女款默认女款 Howler，其余选第一个
    if (sel.options.length) {
      sel.selectedIndex = 0;
      const preferred = model ? model.name : { '全部': 'Men’s Howler', '男款': 'Men’s Howler', '女款': 'Women’s Howler' }[state.audience];
      if (preferred) {
        for (var i = 0; i < sel.options.length; i++) {
          if (sel.options[i].value === preferred) { sel.selectedIndex = i; break; }
        }
      }
      state.model = findModel(sel.value);
      state.manualSize = null;          // 切人群换了默认型号，手动选码失效
    }
    renderModelMeta();
  }

  function makeOption(m) {
    var opt = document.createElement("option");
    opt.value = m.name;
    var label = m.displayName;
    if (m.isSplit) label += " · 分离板";
    if (m.updateType) label += " · " + m.updateType;
    opt.textContent = label;
    return opt;
  }

  function findModel(name) {
    for (var i = 0; i < DATA.length; i++) {
      if (DATA[i].name === name) return DATA[i];
    }
    return null;
  }

  function rememberAdultGroup(audience) {
    if (audience === '男款' || audience === '女款') state.adultAudience = audience;
  }

  function rankingAudience(model) {
    return model.audience === '通用' ? state.adultAudience : model.audience;
  }

  function renderModelMeta() {
    const m = state.model;
    if (!m) return;
    rememberAdultGroup(m.audience);
    $('modelTrigger').setAttribute('aria-label', '搜索型号、缩写或尺码，当前 ' + m.displayName);
    const pair = boards('bpFaces', m);
    Array.from(pair.children).find(img => img.getAttribute('src') === m.img).id = 'bpImg';
    displayName($('bpName'), m, 37);
    $('bpCategory').textContent = groupName(m);
    $('bpShape').textContent = [m.shape, m.profile].filter(Boolean).join(' · ');
    $('xrayOpen').setAttribute('aria-label', `${m.displayName}，查看结构透视`);
    boardScores($('bpScores'), m, false);
  }

  // 两处评分共用实值，只有详情页突出最高分。直接设置宽度，快速打开时不会复制到空进度条。
  function boardScores(container, m, highlight) {
    const scores = m.scores || [];
    container.textContent = '';
    container.hidden = !scores.length;
    const best = Math.max(0, ...scores.map(s => s.v));
    for (const score of scores) {
      const row = evidencePart(container, 'div', '', 'bp-score');
      if (highlight && score.v === best) row.classList.add('is-best');
      evidencePart(row, 'span', score.l, 'bs-label');
      const track = evidencePart(row, 'div', '', 'bs-track');
      track.setAttribute('aria-hidden', 'true');
      evidencePart(track, 'div', '', 'bs-fill').style.width = score.v * 10 + '%';
      evidencePart(row, 'span', score.v + '/10', 'bs-val');
    }
  }

  function boardInformation(m) {
    $('boardMore').open = false;
    $('designStory').open = false;
    boardScores($('detailScores'), m, true);
    $('detailTerrain').hidden = $('detailScores').hidden;
    $('detailTerrain').classList.toggle('is-split', !!m.isSplit);

    const tags = $('bpTags');
    tags.textContent = '';
    evidencePart(tags, 'span', [m.audience, m.category, m.isSplit ? '分离板' : ''].filter(Boolean).join('  /  '));
    const update = m.newSizes && m.newSizes.length ? `新增 ${m.newSizes.join(' / ')} cm` : m.updateType;
    if (update) evidencePart(tags, 'strong', update);

    // 简介按完整型号名读取，不依赖产品表的排序。新增板款没有短文案时沿用产品资料。
    const copy = window.JONES_BOARD_COPY[m.name];
    $('bpTagline').textContent = copy ? copy[0] : m.tag || ui.name(m);
    $('bpPitch').textContent = copy ? copy[1] : m.pitch || '';
    const specs = $('bpSpecs');
    specs.textContent = '';
    for (const [label, value] of [['板型', m.shape], ['轮廓', m.profile]]) {
      if (!value) continue;
      const col = evidencePart(specs, 'div', '', 'bp-spec');
      evidencePart(col, 'dt', label);
      // 中英文之间可以换行，保持 Camber / Rocker 作为完整的轮廓名。
      const profile = value.match(/^([\u4e00-\u9fff]+\s*)(Camber\s*\/\s*Rocker)$/);
      const item = evidencePart(col, 'dd', profile ? profile[1] : value);
      if (profile) evidencePart(item, 'span', profile[2], 'bp-profile');
      if (profile || value.length > 14) col.classList.add('bp-long');
    }
    specs.hidden = !specs.children.length;
    const list = $('bpBullets');
    list.textContent = '';
    (m.bullets || []).forEach((description, i) => {
      const feature = copy && copy[i + 2];
      const row = evidencePart(list, 'li', '', 'bp-bullet');
      evidencePart(row, 'span', String(i + 1).padStart(2, '0'), 'bp-number').setAttribute('aria-hidden', 'true');
      const block = evidencePart(row, 'div', '');
      if (feature) evidencePart(block, 'h4', feature[0]);
      evidencePart(block, 'p', feature ? feature[1] : description);
    });
    $('bpHighlights').hidden = !list.children.length;
    const intro = (window.JONES_BOARD_STORIES[m.name] || m.intro || '').trim()
      .replace(/([\u4e00-\u9fff])([A-Za-z0-9])/g, '$1 $2')
      .replace(/([A-Za-z0-9])([\u4e00-\u9fff])/g, '$1 $2');
    $('designStory').hidden = !intro;
    $('boardMore').classList.toggle('without-story', !intro);
    $('bpDesc').textContent = intro && !/[。！？]$/.test(intro) ? intro + '。' : intro;
  }

  // 展开后把新内容露出到固定操作栏上方，窄屏保留展开标题。
  function revealBoardSection(event) {
    const detail = event.currentTarget;
    if (!detail.open) {
      if (detail === $('boardMore')) $('designStory').open = false;
      return;
    }
    const sheet = $('boardSheet');
    if (sheet.hidden) return;
    const bounds = detail.getBoundingClientRect();
    const footer = sheet.querySelector('.step-footer').getBoundingClientRect();
    const shift = Math.min(bounds.bottom - footer.top, bounds.top - sheet.getBoundingClientRect().top - 12);
    if (shift > 0) sheet.scrollTop += Math.ceil(shift);
  }

  /* ---------- 输入控件 ---------- */
  function bindSlider(inputId, valId) {
    var input = $(inputId), val = $(valId);
    if (val.type === "number") {
      val.addEventListener("input", function () {
        if (!val.value || !val.validity.valid) return;
        input.value = val.value;
        state.bodyTouched = true;
        state.manualSize = null;
        paint(true);
      });
    }
    function paint(typing) {
      if (val.type !== "number") val.textContent = input.value;
      else if (!typing) val.value = input.value;
      var pct = (input.value - input.min) / (input.max - input.min) * 100;
      // 用 CSS 变量传给 ::-webkit-slider-runnable-track 伪元素
      input.style.setProperty("--fill", pct + "%");
    }
    input.__paint = paint;
    input.addEventListener("input", function () {
      state.bodyTouched = true;   // 手动调整后不再随人群联动
      state.manualSize = null;    // 条件已变，手动选码失效，重测按新参数推荐
      paint();
    });
    paint();
  }

  function bindChips() {
    $("audienceChips").addEventListener("click", function (e) {
      var btn = e.target.closest ? e.target.closest(".chip") : null;
      if (!btn) return;
      var chips = $("audienceChips").querySelectorAll(".chip");
      for (var i = 0; i < chips.length; i++) chips[i].classList.remove("is-on");
      btn.classList.add("is-on");
      state.audience = btn.getAttribute("data-aud");
      renderModelSelect();
      // 未手动调整过身体数据时，切到该人群的平均身高体重
      if (!state.bodyTouched && BODY_DEFAULTS[state.audience]) {
        var bd = BODY_DEFAULTS[state.audience];
        $("heightInput").value = bd[0];
        $("weightInput").value = bd[1];
        $("heightInput").__paint();
        $("weightInput").__paint();
      }
    });
  }

  function setPrefUI(pref) {
    var prefs = $("prefGrid").querySelectorAll(".pref");
    for (var i = 0; i < prefs.length; i++) {
      prefs[i].classList.toggle("is-on", prefs[i].getAttribute("data-pref") === pref);
    }
  }

  function bindPrefs() {
    $("prefGrid").addEventListener("click", function (e) {
      var btn = e.target.closest ? e.target.closest(".pref") : null;
      if (!btn) return;
      state.pref = btn.getAttribute("data-pref");
      state.prefManual = true;           // 手动选择后，风格只提示建议、不再覆盖
      state.manualSize = null;           // 偏好已变，手动选码失效
      setPrefUI(state.pref);
      $('styleHint').textContent = state.style
        ? STYLES[state.style].label + ' · 已保留你的「' + PREF_NAME[state.pref] + '」偏好。'
        : '优先核对体重、雪鞋和板腰，再比较操控差异。';
    });
  }

  function bindStyles() {
    const DEF_HINT = "风格可自动带入偏好。手动选择后优先保留你的偏好。";
    $("styleChips").addEventListener("click", function (e) {
      var btn = e.target.closest ? e.target.closest(".schip") : null;
      if (!btn) return;
      var key = btn.getAttribute("data-style");
      if (state.style === key) {           // 再次点击取消
        state.style = null;
        state.manualSize = null;
        if (!state.prefManual) {
          state.pref = 'none';
          setPrefUI(state.pref);
        }
        btn.classList.remove("is-on");
        $("styleHint").textContent = DEF_HINT;
        return;
      }
      var chips = $("styleChips").querySelectorAll(".schip");
      for (var i = 0; i < chips.length; i++) chips[i].classList.remove("is-on");
      btn.classList.add("is-on");
      state.style = key;
      state.manualSize = null;             // 风格会影响偏好匹配，手动选码失效
      var st = STYLES[key];
      if (!state.prefManual) {
        state.pref = st.pref;              // 风格辅助：自动匹配偏好
        setPrefUI(state.pref);
        $("styleHint").textContent = st.label + " · 已自动匹配「" + PREF_NAME[st.pref] + "」，可手动改选";
      } else {
        $("styleHint").textContent = st.label + " · 通常匹配「" + PREF_NAME[st.pref] +
          "」，已保留你选择的「" + PREF_NAME[state.pref] + "」（以偏好为准）";
      }
    });
  }

  function buildBootSelect() {
    var sel = $("bootSelect");
    for (let eu = 24; eu <= 50; eu += 0.5) {
      const opt = document.createElement("option");
      opt.value = eu;
      opt.textContent = `EU ${fmt(eu)}`;
      sel.appendChild(opt);
    }
    sel.addEventListener("change", function () {
      state.manualSize = null;    // 鞋码已变，手动选码失效
      syncBootPlaceholder();
    });
    syncBootPlaceholder();
  }

  function syncBootPlaceholder() {
    var sel = $("bootSelect");
    if (sel.value) sel.classList.remove("is-placeholder");
    else sel.classList.add("is-placeholder");
  }

  /* ---------- 站姿角度控件 ---------- */
  function buildStanceSelects() {
    var fa = $("frontAngle"), ba = $("backAngle");
    function fill(sel, lo, hi) {
      for (var a = lo; a <= hi; a += 3) {
        var opt = document.createElement("option");
        opt.value = a;
        opt.textContent = fmtAngle(a);
        sel.appendChild(opt);
      }
      sel.addEventListener("change", function () {
        state.manualSize = null;
        sel.classList.toggle("is-placeholder", !sel.value);
        clearPresetHighlight();
      });
    }
    fill(fa, -30, 60);
    fill(ba, -30, 60);   // 一顺站姿后脚也可到 +60
    // 左脚前 / 右脚前：右脚前时前后脚两栏镜像（前脚在右）
    $("stanceDir").addEventListener("click", function (e) {
      var btn = e.target.closest ? e.target.closest(".dt-btn") : null;
      if (!btn) return;
      setDirection(btn.getAttribute('data-dir'));
    });
    for (const id of ['soleLength', 'stanceSpan', 'bootOffset']) {
      $(id).addEventListener('input', () => { state.manualSize = null; });
    }
    $("stancePresets").addEventListener("click", function (e) {
      var btn = e.target.closest ? e.target.closest(".chip") : null;
      if (!btn) return;
      state.manualSize = null;
      fa.value = btn.getAttribute("data-f");
      ba.value = btn.getAttribute("data-b");
      fa.classList.remove("is-placeholder");
      ba.classList.remove("is-placeholder");
      markPreset(btn);
    });
  }
  function setDirection(dir) {
    state.stanceDir = dir === 'goofy' ? 'goofy' : 'regular';
    for (const btn of $('stanceDir').children) btn.classList.toggle('is-on', btn.dataset.dir === state.stanceDir);
    $('stanceGrid').classList.toggle('is-goofy', state.stanceDir === 'goofy');
  }
  function markPreset(btn) {
    var chips = $("stancePresets").querySelectorAll(".chip");
    for (var i = 0; i < chips.length; i++) chips[i].classList.remove("is-on");
    if (btn) btn.classList.add("is-on");
  }
  function clearPresetHighlight() { markPreset(null); }
  function optionalNumber(id) {
    return $(id).value === "" ? null : Number($(id).value);
  }

  /* ---------- 结果渲染 ---------- */
  function showError(msg) {
    var el = $("formError");
    el.textContent = msg;
    toast(msg);
    el.classList.add("is-show");
  }
  function hideError() { $("formError").classList.remove("is-show"); }

  function setLevel(level) {
    state.level = level;
    state.manualSize = null;
    var chips = $("levelChips").querySelectorAll("[data-level]");
    for (var i = 0; i < chips.length; i++) {
      chips[i].classList.toggle("is-on", chips[i].getAttribute("data-level") === level);
    }
  }

  function formInput(silent) {
    var height = $("heightVal");
    if (!height.value || !height.validity.valid) {
      if (!silent) showError("请输入 75–205 cm 的整数身高。");
      return null;
    }
    var weight = $("weightVal");
    if (!weight.value || !weight.validity.valid) {
      if (!silent) showError("请输入 10–150 kg 的体重，最多保留一位小数。");
      return null;
    }
    if (!["soleLength", "stanceSpan", "bootOffset"].every(function (id) { return $(id).validity.valid; })) {
      if (!silent) showError("请检查外底长（120–420 mm）、站距（20–80 cm）和偏移（-30 至 30 mm）。");
      return null;
    }
    if (!silent) hideError();
    return { H: Number(height.value), W: Number(weight.value), EU: optionalNumber("bootSelect"),
      pref: state.pref, level: state.level, style: state.style, stanceDir: state.stanceDir,
      setup: { fa: optionalNumber("frontAngle"), ba: optionalNumber("backAngle"),
        length: optionalNumber("soleLength"), span: optionalNumber("stanceSpan"), offset: optionalNumber("bootOffset") } };
  }

  function terrainFor(style) {
    return { butter: "park", freestyle: "park", amfs: "all", steep: "carve" }[style] || style || "all";
  }

  function modelShortlist(input, model) {
    const terrain = terrainFor(input.style);
    return fit.recommendationList(DATA, input, rankingAudience(model), model.isSplit, terrain).shortlist;
  }

  function match() {
    var input = formInput();
    if (!input) return null;
    var r = fit.sizeFor(state.model, input, state.manualSize);
    // “更多选择”和并排对比使用相同的前三名，去掉当前款后不补位。
    r.shortlist = modelShortlist(input, r.model);
    r.altModels = r.shortlist.filter(item => item.model !== r.model);
    return r;
  }

  function widthIssue(b) {
    return `板腰 ${fmt(b.s.waist)} cm，比建议窄 ${Math.round(b.widthGap * 10)} mm`;
  }

  function mismatchReason(r, inPanel) {
    const b = r.best, issues = [];
    if (!inPanel) {
      if (!b.wIn) issues.push(`体重${r.W < b.s.wMin ? '低于下限' : '高于上限'} ${fmt(b.wGap)} kg`);
      if (!b.euIn) issues.push(`鞋码与手册最佳范围相差 ${fmt(b.euGap)} 码`);
      if (!b.widthIn) issues.push(widthIssue(b));
    }
    if (r.manual && fit.eligible(r.auto)) {
      issues.push(r.EU ? `建议对比同款 ${r.autoSize}，体重、鞋码与板腰均符合要求` : `可对照同款 ${r.autoSize}，请补填雪鞋欧码`);
    } else if (b.fit === 'border') issues.push('鞋码接近手册范围，建议带雪鞋试装后再决定');
    else issues.push('当前型号没有完全合适的尺码，建议核对输入或换款');
    return issues.join('。') + '。';
  }

  function sizeLimitReason(r) {
    const s = r.best.s;
    if (r.policy === 'junior') return '儿童板按孩子现在的体重选，不用为长高预留板长';
    if (r.compact) return '这款采用短宽设计，较宽的板面能提供浮力，选码时优先核对体重和雪鞋尺码';
    if (r.adjustment || r.alts.length) return '';
    const longer = r.rows.filter(b => b.s.len > s.len && b.s.variant === s.variant).sort((a, b) => a.s.len - b.s.len);
    if (!longer.length || longer.some(fit.eligible)) return '';
    const next = longer[0], t = next.s;
    if (r.W < t.wMin) return `${t.size} 的体重下限是 ${t.wMin} kg。你比下限轻 ${fmt(next.wGap)} kg，建议选 ${s.size}`;
    if (!next.euIn) return `${t.size} 的最佳鞋码为 ${euRangeText(t)}，与当前鞋码相差 ${fmt(next.euGap)} 码`;
    return '';
  }

  function selectionReason(r) {
    const s = r.best.s;
    if (r.manual) return compareFeel(s, r.auto.s, r.EU ? '首选' : '初选');
    if (r.pref === 'short' && !r.adjustment) {
      const shorter = r.alts.find(b => b.s.len < s.len && b.s.waist > s.waist);
      if (shorter) return compareFeel(shorter.s, s);
    }
    const limit = sizeLimitReason(r);
    if (limit) return limit;
    if (r.assessment.close && !r.assessment.risk) {
      const match = r.EU ? '体重和鞋码' : '体重';
      const [short, long] = [s, r.alts[0].s].sort((a, b) => a.len - b.len);
      return `两码都符合你的${match}要求。${compareFeel(short, long)}`;
    }
    return '';
  }

  function stanceReason(r) {
    if (r.assessment.uncertainSpan) return '站距超出估算范围，请核对实板孔位';
    if (r.assessment.risk) return `单侧估计出界 ${fmt(r.stanceInfo.max)} cm，请带鞋试装`;
    if (!r.setupWeight || r.manual) return '';
    const source = r.stanceInfo.measured ? '实测外底' : '鞋码推算的外底';
    return `按${source}和站姿，单侧出界估计最多 ${fmt(r.stanceInfo.max)} cm`;
  }

  function sizeReason(r, inPanel) {
    if (!fit.eligible(r.best)) return mismatchReason(r, inPanel);
    const s = r.best.s, a = r.assessment;
    const why = [selectionReason(r)].filter(Boolean);
    if (a.edge) why.push(edgeText(s, r.W));
    if (a.unusual) why.push('建议试滑确认转向和控板是否轻松');
    if (!r.EU) why.push('请补填雪鞋欧码确认宽度');
    if (r.adjustment) {
      const goal = r.pref === 'none' ? `${LEVELS[r.level]}水平` : PREF_NAME[r.pref];
      const change = r.adjustment > 0 ? '长' : '短';
      why.push(`按${goal}，比均衡基准 ${r.base.s.size} ${change} ${Math.abs(r.adjustment)} cm，${waistDifference(s, r.base.s)}`);
    }
    if (!why.length) why.push(preferenceReason(r));
    if (r.border && !r.manual && s.len - r.border.s.len >= 5) {
      why.push(`较短的 ${r.border.s.size} 与最佳鞋码差半码，需试装`);
    }
    const stance = stanceReason(r);
    if (stance) why.push(stance);
    return `${why.join('。')}。`;
  }

  function waistDifference(s, other) {
    const mm = Math.round((s.waist - other.waist) * 10);
    return mm ? `板腰${mm > 0 ? '宽' : '窄'} ${Math.abs(mm)} mm` : '板腰相同';
  }

  // 板长与板腰可能指向不同的操控取舍。只比较同款的实际尺寸，不根据后缀推断。
  function widthTradeoff(a, b) {
    if (a.waist === b.waist) return '';
    const [narrow, wide] = a.waist < b.waist ? [a, b] : [b, a];
    if (wide.len <= narrow.len) {
      return `同样装备下，${wide.size} 装靴余量更大，换刃可能更费力`;
    }
    if (narrow.effEdge < wide.effEdge) return `${narrow.size} 通常更容易换刃，${wide.size} 的有效刃更长`;
    return `${wide.size} 留给雪鞋的横向空间更大`;
  }

  function compareFeel(s, other, reference = '') {
    const delta = s.len - other.len;
    const length = delta ? `比${reference} ${other.size} ${delta > 0 ? '长' : '短'} ${Math.abs(delta)} cm` : `与${reference} ${other.size} 等长`;
    const detail = `${s.size} ${length}，${waistDifference(s, other)}`;
    const note = widthTradeoff(s, other);
    return note ? `${detail}。${note}` : detail;
  }

  function edgeText(s, weight, near = true) {
    const low = s.wOpen || weight - s.wMin < s.wMax - weight;
    const distance = fmt(low ? weight - s.wMin : s.wMax - weight);
    const edge = low ? '下限' : '上限';
    return distance ? `距体重${edge}${near ? '仅' : ''} ${distance} kg` : `正好在体重${edge}`;
  }

  function preferenceReason(r) {
    const s = r.best.s;
    if (!r.alts.length) return '当前尺码符合体重、鞋码和板宽要求';
    const other = r.alts[0];
    const t = other.s;
    if (r.setupWeight && other.overhang && fmt(other.overhang.max) > fmt(r.stanceInfo.max)) {
      const wider = Math.round((s.waist - t.waist) * 10);
      const width = wider > 0 ? `板腰宽 ${wider} mm，` : '';
      return `与 ${t.size} 相比，${s.size} ${width}预计单侧出界更小`;
    }
    if (s.wOpen) return `${s.size} 适用 ${wRangeText(s)}，体重上限开放`;
    if (!t.wOpen && Math.abs(r.best.position - 0.5) < Math.abs(other.position - 0.5)) {
      return `你的体重更靠近 ${s.size} 的区间中部。选 ${t.size} 时，${edgeText(t, r.W, false)}`;
    }
    if (r.targetShift) return `综合体重和可选板长，保留均衡基准 ${s.size}`;
    return `综合体重位置与板宽，优先考虑 ${s.size}`;
  }

  function evidencePart(parent, tag, text, cls) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    el.textContent = text;
    parent.appendChild(el);
    return el;
  }

  function rangeHint(value, low, high, unit) {
    if (value == null) return '补填后核对';
    if (low != null && value < low) return `低于下限 ${fmt(low - value)} ${unit}`;
    if (high != null && value > high) return `高于上限 ${fmt(value - high)} ${unit}`;
    if (value === low) return '正好在下限';
    if (value === high) return '正好在上限';
    if (high != null && low != null && value * 2 === low + high) return '区间正中';
    const lower = high == null || (low != null && value - low < high - value);
    return lower ? `距下限 ${fmt(value - low)} ${unit}` : `距上限 ${fmt(high - value)} ${unit}`;
  }

  function markRange(track, rail, value, start, end) {
    if (value == null) return;
    const outside = value < start || value > end;
    if (outside) track.classList.add(value < start ? 'below' : 'above');
    const marker = evidencePart(outside ? track : rail, 'i', '');
    marker.style.left = `${100 * Math.max(0, Math.min(1, (value - start) / (end - start)))}%`;
  }

  // 闭区间按真实比例定位。开放体重保留印刷数字的刻度并向右延伸，单端鞋码借用表单边界作画幅。
  function drawRange(meter, value, low, high, printed) {
    const track = evidencePart(meter, 'div', '', 'fit-track');
    track.setAttribute('aria-hidden', 'true');
    const rail = evidencePart(track, 'div', '', 'fit-rail');
    const start = low == null ? 24 : low;
    let end = high == null ? 50 : high;
    if (printed != null) end = Math.max(printed, value) + (printed - start) / 4;
    if (low == null) rail.classList.add('open-left');
    if (high == null) rail.classList.add('open-right');
    const labels = evidencePart(meter, 'div', '', 'fit-ruler');
    evidencePart(labels, 'span', low == null ? '不限' : fmt(low));
    const right = evidencePart(labels, 'span', high == null ? '不限' : fmt(high));
    if (printed != null) {
      const tick = evidencePart(rail, 'span', '', 'fit-extension');
      tick.style.left = `${100 * (printed - start) / (end - start)}%`;
      right.textContent = `${fmt(printed)} kg 以上 →`;
      right.className = 'fit-open-label';
      right.style.left = tick.style.left;
    }
    if (printed == null && high == null) right.textContent = '及以上 →';
    if (meter.classList.contains('fit-weight')) {
      labels.firstChild.textContent += ' kg';
      if (high != null) right.textContent += ' kg';
    }
    markRange(track, rail, value, start, end);
  }

  function fitMeter(parent, kind, spec) {
    const { label, current, value, low, high, printed, range, gap, unit } = spec;
    const hint = printed != null && value >= printed ? '体重上限开放' : rangeHint(value, low, high, unit);
    const meter = evidencePart(parent, 'div', '', `fit-meter fit-${kind}`);
    if (gap) meter.classList.add(kind === 'boot' && gap === 0.5 ? 'border' : 'reject');
    if (value == null) meter.classList.add('missing');
    meter.setAttribute('role', 'img');
    meter.setAttribute('aria-label', `${label} ${current}，手册范围 ${range}，${hint}`);
    const head = evidencePart(meter, 'div', label, 'fit-reading');
    const delta = gap && kind === 'boot' ? '　' + (low != null && value < low ? '低' : '高') + (gap === 0.5 ? '半码' : ' ' + fmt(gap) + ' 码') : '';
    evidencePart(head, 'strong', current + delta);
    drawRange(meter, value, low, high, printed);
    evidencePart(meter, 'div', hint, 'fit-hint');
  }

  function evidenceRanges(box, r) {
    const b = r.best, s = b.s;
    const ranges = evidencePart(box, 'div', '', 'fit-ranges');
    fitMeter(ranges, 'weight', {
      label: '体重', current: `${fmt(r.W)} kg`, unit: 'kg', value: r.W, gap: b.wGap,
      low: s.wMin, high: s.wOpen ? null : s.wMax, printed: s.wOpen ? s.wMax : null, range: wRangeText(s)
    });
    fitMeter(ranges, 'boot', {
      label: '雪鞋欧码', current: r.EU == null ? '待确认' : `EU ${fmt(r.EU)}`, unit: '码', value: r.EU,
      low: s.euMin || null, high: s.euMax, gap: b.euGap, range: euRangeText(s)
    });
  }

  function renderEvidence(box, r) {
    const a = r.assessment, b = r.best;
    box.textContent = '';
    box.dataset.fit = b.fit;
    const header = evidencePart(box, 'div', '', 'fit-overview');
    const verdict = { match: '规格匹配', unknown: '待补鞋码', border: '临界 · 需试装', reject: '不建议' };
    let title = '仅供对照';
    if (r.manual) title = '手动对照';
    else if (b.fit === 'match') title = a.label;
    else if (b.fit === 'unknown') title = '按体重初选';
    evidencePart(header, 'b', title);
    evidencePart(header, 'span', title + ' · ' + verdict[b.fit]);
    if (a.review && b.fit === 'match') header.classList.add('watch');
    evidenceRanges(box, r);
    if (!b.widthIn) evidencePart(box, 'p', `${widthIssue(b)}（建议至少 ${fmt(r.widthMin)} cm）`, 'fit-width');
  }

  function alternativeDetail(r, b) {
    const s = b.s, current = r.best.s;
    const delta = s.len - current.len;
    const length = delta ? `比当前${delta > 0 ? '长' : '短'} ${Math.abs(delta)} cm` : '与当前等长';
    const notes = [length];
    if (b === r.auto) notes.push(waistDifference(s, current));
    if (r.setupWeight && b.overhang) notes.push(`单侧估算 ${fmt(b.overhang.max)} cm`);
    else if (b.position <= 0.1 || (!s.wOpen && b.position >= 0.9)) notes.push(edgeText(s, r.W));
    return `${wRangeText(s)} · 板腰 ${fmt(s.waist)} cm\n${notes.join(' · ')}`;
  }

  // 只展示实际参与核对的条件。缺鞋码时不把评分器的占位通过状态标成匹配。
  function fillMatchRows(box, r) {
    const b = r.best, s = b.s;
    box.textContent = '';
    const table = evidencePart(box, 'table', '', 'check-grid');
    const header = table.createTHead().insertRow();
    for (const col of ['项目', '当前值', '建议范围', '结果']) {
      evidencePart(header, 'th', col).scope = 'col';
    }
    const body = table.createTBody();
    function check(name, value, range, tone, text) {
      const row = body.insertRow();
      row.className = 'check-' + tone;
      evidencePart(row, 'th', name).scope = 'row';
      evidencePart(row, 'td', value);
      evidencePart(row, 'td', range);
      evidencePart(row, 'td', text);
    }
    check('体重', `${fmt(r.W)} kg`, wRangeText(s), b.wIn ? 'ok' : 'fail',
      b.wIn ? '符合' : `${r.W < s.wMin ? '轻' : '重'} ${fmt(b.wGap)} kg`);
    if (r.EU == null) {
      check('雪鞋', '未填写', euRangeText(s), 'wait', '待确认');
    } else {
      const half = b.euGap === 0.5;
      check('雪鞋', `EU ${fmt(r.EU)}`, euRangeText(s), b.euIn ? 'ok' : half ? 'wait' : 'fail',
        b.euIn ? '符合' : half ? '差半码' : `差 ${fmt(b.euGap)} 码`);
    }
    if (r.widthMin != null) {
      check('板腰', Math.round(s.waist * 10) + ' mm', '≥ ' + Math.round(10 * r.widthMin) + ' mm',
        b.widthIn ? 'ok' : 'fail', b.widthIn ? '符合' : `窄 ${Math.round(10 * b.widthGap)} mm`);
    }
    const preferences = [LEVELS[r.level], PREF_NAME[r.pref]];
    if (r.style) preferences.push(STYLES[r.style].label);
    if (r.quiz) evidencePart(box, 'p', preferences.join(' · '), 'check-prefs');
    else $('fitPreferences').textContent = preferences.join(' · ');
  }

  // 匹配结论、实际输入和产品参数分开呈现。套装示意图使用对应的单板。
  function renderFitDetails(r, badge) {
    const m = r.model, s = r.best.s;
    displayName($('fitModel'), m, 30);
    $('fitSize').textContent = s.size;
    $('fitGroup').textContent = groupName(m);
    $('fitStatus').innerHTML = badge.innerHTML;
    const reason = $('fullReason');
    reason.textContent = '';
    // 数值与单位保持同行，让具体差值直接落在选码结论上。
    const explanation = fit.eligible(r.best) ? sizeReason(r, true) : $('rWhy').textContent;
    explanation.split(/(\d+(?:\.\d+)? (?:kg|cm|mm|码))/g).forEach((part, i) => {
      if (i % 2) evidencePart(reason, 'strong', part);
      else reason.appendChild(document.createTextNode(part));
    });
    const innerBoard = { 'Kids Prodigy Package': 'Youth Prodigy', 'Kids Happy Mountain Package': 'Kids Happy Mountain' }[m.name];
    const deck = innerBoard ? findModel(innerBoard) : m;
    const image = new Image();
    image.src = ui.faces(deck || m)[0];
    image.alt = `${ui.name(deck || m)} 板面，板头朝右`;
    $('fitBoard').textContent = '';
    $('fitBoard').appendChild(image);
    facts($('fitWidths'), [['板尾宽',fmt(s.tail),'cm'],['板腰宽',fmt(s.waist),'cm'],['板头宽',fmt(s.nose),'cm']]);
    facts($('fitMetrics'), [['有效刃长',fmt(s.effEdge),'cm'],['侧切半径',s.sidecut,'m'],['参考站距',fmt(s.stance),'cm']]);
    const rows = $('fitProperties');
    rows.textContent = '';
    function property(label, value) {
      if (!value) return;
      evidencePart(rows, 'dt', label);
      evidencePart(rows, 'dd', value);
    }
    property('板型', m.shape);
    property('轮廓', m.profile);
    property('硬度', m.character ? m.character.replace(' - ', ' · ') : s.flex);
  }

  function alternativeCard(model, size, options) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "rc-alt-item";
    const artwork = ui.pair(model);
    button.dataset.alternative = model.name;
    artwork.setAttribute('aria-hidden', 'true');
    button.appendChild(artwork);
    function span(parent, cls, text) {
      const el = document.createElement("span");
      el.className = cls;
      if (text) el.textContent = text;
      parent.appendChild(el);
      return el;
    }
    const main = span(button, "rc-alt-main");
    span(main, 'rc-alt-group', groupName(model));
    span(main, 'rc-alt-name', ui.name(model));
    const top = span(main, "rc-alt-top");
    span(button, "rc-alt-size", size);
    const badge = span(top, "rc-alt-badge", options.badge);
    if (options.tone) badge.classList.add(options.tone);
    span(main, "rc-alt-sub", options.detail);
    span(button, 'rc-alt-go', '').innerHTML = ui.icon('chevron-right', 17);
    button.setAttribute('aria-label', options.action + ' ' + model.displayName + ' ' + size + ' ' + options.badge);
    return button;
  }

  function renderAlternatives(r) {
    var box = $("rAlt");
    box.textContent = "";
    var hasAlts = r.alts && r.alts.length > 0;
    var hasBorder = !!r.border;
    box.hidden = !hasAlts && !hasBorder;

    if (hasAlts || hasBorder) {
      var head = document.createElement("div");
      head.className = "rc-alt-head";
      var title = document.createElement("span");
      title.className = "rc-alt-title";
      title.textContent = hasAlts ? "同款可选尺码" : "同款临界尺码";
      head.appendChild(title);
      const primary = fit.eligible(r.auto) ? (r.EU ? '首选 ' : '初选 ') : '对照 ';
      evidencePart(head, 'small', primary + ui.name(r.model) + ' ' + r.autoSize);
      box.appendChild(head);

      var list = document.createElement("div");
      list.className = "rc-alt-list";
      var entries = (r.alts || []).map(function (b) { return { b: b, border: false }; });
      if (hasBorder) entries.push({ b: r.border, border: true });

      entries.forEach(function (entry) {
        var s = entry.b.s;
        var isAuto = s.size === r.autoSize && fit.eligible(r.auto);
        let badgeText, tone;
        if (entry.border) {
          badgeText = "临界 · 需试穿";
          tone = "is-border";
        } else if (isAuto) {
          badgeText = "★ 当前推荐";
          tone = "is-rec";
        } else {
          badgeText = waistDifference(s, r.best.s);
        }
        const btn = alternativeCard(r.model, s.size, {
          badge: badgeText, tone,
          detail: entry.border
            ? `板腰 ${fmt(s.waist)} cm · 鞋码差半码\n最佳 ${euRangeText(s)}`
            : alternativeDetail(r, entry.b),
          action: entry.border ? "试看" : "切换"
        });
        if (entry.border) btn.classList.add("is-border");
        btn.setAttribute("data-alt-size", s.size);
        btn.addEventListener("click", function () {
          state.manualSize = (s.size === r.autoSize) ? null : s.size;
          rerunMatch();
        });
        list.appendChild(btn);
      });

      box.appendChild(list);
      const wide = entries.find(entry => !entry.border && entry.b.s.waist > r.best.s.waist);
      if (wide) {
        const s = wide.b.s;
        evidencePart(box,'p',`与 ${r.best.s.size} 相比，${s.size} 的${waistDifference(s,r.best.s)}，可为雪鞋留出更多空间，但换刃可能更费力。`, 'rc-alt-note');
      }
    }

    var note = '';
    if (r.best.fit === "reject" && !r.altModels.length && !fit.eligible(r.auto)) note = "当前系列没有找到完整匹配，请先核对输入，再考虑其他系列或实地试装。";
    $("rHeightNote").textContent = note;
    $("rHeightNote").classList.toggle("is-show", !!note);
  }

  function modelButtons(box, list, select) {
    box.textContent = "";
    for (const item of list) {
      const { model, best } = item;
      const button = alternativeCard(model, best.s.size, {
        showModel: true,
        badge: STATUS[best.fit],
        tone: `is-${best.fit}`,
        detail: `板腰 ${fmt(best.s.waist)} cm`,
        action: "切换型号"
      });
      button.addEventListener("click", () => select(item));
      box.appendChild(button);
    }
  }

  function chooseQuizResult(item, terrain, shortlist) {
    var r = Object.assign({}, item, { quiz: true, terrain: terrain, shortlist: shortlist });
    state.returnTab = null;
    state.lastResult = r;
    renderResult(r);
    showRanking(r);
  }

  function showRanking(r) {
    shop.ranking(r, next => chooseQuizResult(next, r.terrain, r.shortlist));
    $('rQuizAlts').hidden = r.shortlist.length < 2;
    $('rankTitle').textContent = r.shortlist.length === 3 ? '另外两款' : '另一款';
    $('rankCompare').innerHTML = '并排对比 ' + ui.icon('columns-2',15);
    Array.from($('rqaList').children).forEach((el, index) => {
      const model = r.shortlist[index].model;
      el.hidden = model === r.model;
      const image = el.querySelector('img');
      if (image) image.remove();
      el.insertBefore(ui.pair(model), el.firstChild);
      const main = el.querySelector('.rqa-main');
      const rank = el.querySelector('.rank-number');
      rank.textContent += '　/　' + groupName(model).replace('　/　',' · ');
      main.insertBefore(rank, main.firstChild);
      main.querySelector('.rqa-name').textContent = ui.name(model);
      el.insertAdjacentHTML('beforeend', ui.icon('chevron-right',16));
    });
  }

  function initQuiz() {
    window.JonesQuiz(function (input, audience, split, terrain) {
      const { first, shortlist } = fit.recommendationList(DATA, input, audience, split, terrain);
      rememberAdultGroup(audience);
      shop.clearNav();
      chooseQuizResult(first, terrain, shortlist);
    }, shop.rider);
    $("quizToHome").addEventListener("click", function () {
      if (state.lastResult.model.audience === '儿童') { $('qrDetail').click(); return; }
      applyQuizToHome(state.lastResult);
      $("backBtn").click();
      goStep("bodyStep");
    });
  }

  function rerunMatch(fromForm) {
    var r = match();
    if (r) {
      state.lastResult = r;
      if (fromForm) shop.rider.submitted(r);
      renderResult(r);
    }
  }

  function renderResult(r, skipRecord) {
    var m = r.model, s = r.best.s;

    var numEl = $("rSizeNum");
    numEl.innerHTML = "";
    numEl.classList.toggle('with-width', !!s.variant);
    numEl.appendChild(document.createTextNode(s.len));
    if (s.variant) {                     // 加宽 W / 超宽 UW 随大号数字显示
      var wEl = document.createElement("span");
      wEl.className = "rc-size-w";
      wEl.textContent = s.variant;
      numEl.appendChild(wEl);
    }

    var badges = $("rBadges");
    badges.innerHTML = "";
    var vl = variantLabel(s.variant);
    if (vl && !s.bigHorn) addBadge(badges, vl);
    $("rHornInfo").hidden = true;
    if (s.bigHorn) addHornBadge(badges, s);
    if (m.updateType && (!m.newSizes || m.newSizes.includes(s.size))) addBadge(badges, m.updateType);
    if (!r.quiz) {
      $('resultCard').appendChild(document.querySelector('#resultCard .result-tools'));
      $('resultCard').appendChild($('rSizePick'));
    }
    renderEvidence($(r.quiz ? 'qrEvidence' : 'rEvidence'), r);
    const why = sizeReason(r, true);
    $("rWhy").textContent = why;

    // 手动选码：该型号全部尺码芯片（★ 为当前推荐）
    var pick = $("rSizePick");
    pick.innerHTML = "";
    var lbl = document.createElement("span");
    lbl.className = "rsp-label";
    lbl.textContent = "调整尺码";
    pick.appendChild(lbl);
    for (const row of r.rows) {
      const sz = row.s;
      const selected = sz === s;
      const recommended = row === r.auto && fit.eligible(row);
      const c = document.createElement('button');
      c.type = 'button';
      c.className = `rsp-chip fit-${row.fit}`;
      c.classList.toggle('is-on', selected);
      c.classList.toggle('is-rec', recommended);
      c.setAttribute('aria-pressed', String(selected));
      c.setAttribute('aria-label', `${sz.size} ${STATUS[row.fit]}`);
      c.textContent = sz.size;
      if (recommended) c.setAttribute('aria-description', '推荐尺码');
      c.addEventListener('click', () => {
        state.manualSize = row === r.auto ? null : sz.size;
        rerunMatch();
      });
      pick.appendChild(c);
    }

    // 匹配依据行（普通模式与问卷模式共用，容器不同）
    fillMatchRows(r.quiz ? $("qrMatchRows") : $("rMatchRows"), r);

    // 同步普通选码与速查的公共结果区。
    document.body.classList.add("in-result");
    $("resultView").classList.add("is-show");
    window.scrollTo(0, 0);

    if (!r.quiz) {
      renderAlternatives(r);
      $("crossModels").hidden = !r.altModels.length;
      modelButtons($("crossList"), r.altModels, function (item) {
        applyQuizToHome(item);
        rerunMatch();
      });
    }

    // 速查与精确选码共用产品图及操作区。
    var isQuiz = !!r.quiz;
    var retMeta = !isQuiz && state.returnTab ? RETURN_META[state.returnTab] : null;
    $("resultReturn").hidden = !retMeta;
    $("returnShopFoot").hidden = !retMeta;
    if (retMeta) {
      $("returnShopText").textContent = retMeta[0];
      $("returnShopHint").textContent = retMeta[1];
      $("returnShopFoot").textContent = "‹ " + retMeta[0];
    }
    $("resultCard").style.display = isQuiz ? "none" : "";
    $("quizResult").classList.toggle("is-show", isQuiz);
    $("quizActions").classList.toggle("is-show", isQuiz);
    $("backBtn").style.display = isQuiz ? "none" : "";
    if (isQuiz) {
      var rating = fit.terrainRating(m, r.terrain);

      const terrain = rating ? `\n手册地形评分　${rating.l} ${rating.v}/10` : '';
      $('rqwText').textContent = `${why}\n${m.displayName} · ${m.tag}${terrain}`;
    }
    shop.result(r, skipRecord);
    decision(r);
  }

  function addHornBadge(box, s) {
    const info = $("rHornInfo");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "badge bh horn-badge";
    button.innerHTML = 'BIG HORN　' + ui.icon('info',15);
    button.setAttribute('aria-label', 'BIG HORN 大脚专属说明');
    button.setAttribute("aria-controls", info.id);
    button.setAttribute("aria-expanded", "false");
    info.textContent = `Big Horn 是雪板的系列标记。${s.size} 的板腰为 ${fmt(s.waist)} cm，最佳鞋码为 ${euRangeText(s)}。个人适配还需核对体重与板腰。`;
    button.addEventListener("click", () => {
      info.hidden = !info.hidden;
      button.setAttribute("aria-expanded", String(!info.hidden));
    });
    box.appendChild(button);
  }

  function addBadge(box, text) {
    var b = document.createElement("span");
    b.className = "badge";
    b.textContent = text;
    box.appendChild(b);
  }

  const ui = window.JonesUI;
  function boards(id, model) {
    const box = $(id);
    box.textContent = '';
    const pair = ui.pair(model);
    box.appendChild(pair);
    return pair;
  }

  function groupName(model) {
    return `${model.audience}　/　${model.isSplit ? '分离板' : model.category}`;
  }

  function displayName(el, model, size) {
    const name = ui.name(model);
    el.textContent = name;
    // 标题允许两行。按最长单词和全名长度收缩，保留型号中的 W、Plus 与代数。
    const words = name.split(' ');
    const longest = Math.max.apply(null, words.map(word => word.length));
    const ratio = Math.min(1, 9 / longest, 16 / name.length);
    el.style.fontSize = Math.max(17, Math.round(size * ratio)) + 'px';
  }

  function goStep(id) {
    const result = id === 'resultMore' || id === 'resultView' || id === 'fitDetails';
    if (result) {
      $('fitDetails').classList.toggle('is-active', id === 'fitDetails');
      $('resultMore').classList.toggle('is-active', id === 'resultMore');
      document.querySelector('.result-inner').classList.toggle('is-active', id === 'resultView');
    } else {
      for (const el of document.querySelectorAll('.content > .flow-step')) el.classList.toggle('is-active', el.id === id);
    }
    window.scrollTo(0, 0);
  }

  function facts(el, rows) {
    el.textContent = '';
    for (const row of rows) {
      const cell = evidencePart(el, 'div', '');
      evidencePart(cell, 'small', row[0]);
      const value = evidencePart(cell, 'b', `${row[1]} `);
      evidencePart(value, 'em', row[2]);
    }
  }

  function boardDetails() {
    const m = state.model;
    const intro = $('boardIntro'), picker = $('detailSizes'), favorite = $('detailFavorite');
    intro.textContent = picker.textContent = '';
    intro.appendChild(ui.pair(m));
    const text = evidencePart(intro, 'div', '', 'bp-info');
    evidencePart(text, 'span', groupName(m), 'detail-group');
    displayName(evidencePart(text, 'h1', ''), m, 48);
    evidencePart(text, 'p', [m.shape, m.profile].filter(Boolean).join(' · '));
    evidencePart(text, 'p', /Howler$/.test(m.name) ? '高拱形轮廓带来有力回弹，适合在多变的野雪地形中起跳、落地。' : m.pitch || m.intro || m.tag, 'intro-copy');
    const xray = evidencePart(text, 'button', '');
    xray.innerHTML = ui.icon('scan-line', 17) + ' 结构透视';
    xray.onclick = () => window.JonesXray.open(m);
    boardInformation(m);
    let selected;
    function sync() {
      const saved = shop.isFavorite(m, selected.size);
      favorite.setAttribute('aria-pressed', String(saved));
      favorite.setAttribute('aria-label', `${saved ? '取消收藏' : '收藏'} ${ui.name(m)} ${selected.size}`);
    }
    favorite.hidden = shop.rider.guest();
    favorite.onclick = () => { shop.toggleFavorite(m, selected.size); sync(); };
    function choose(s) {
      selected = s;
      for (const button of picker.children) button.setAttribute('aria-pressed', String(button.textContent === s.size));
      facts($('detailSpecs'), [['板腰',fmt(s.waist),'cm'],['有效刃',fmt(s.effEdge),'cm'],['侧切半径',s.sidecut,'m']]);
      $('detailFlex').textContent = '硬度 ' + ((m.character || '').split(' - ').pop() || s.flex);
      sync();
    }
    for (const s of m.sizes) evidencePart(picker, 'button', s.size).onclick = () => choose(s);
    // 此处只查规格，进入计算时仍以真实身体数据重新推荐。
    const input = formInput(true);
    choose(input ? fit.sizeFor(m, input, state.manualSize).best.s : m.sizes[0]);
    $('boardSheet').hidden = false;
    $('boardSheet').scrollTop = 0;
    document.body.classList.add('view-detail');
    $('detailBack').focus();
  }

  function closeBoard() {
    $('boardSheet').hidden = true;
    document.body.classList.remove('view-detail');
    $('boardDetail').focus();
  }

  function adjustStance(edit) {
    const input = formInput();
    if (!input) return;
    const r = edit ? fit.sizeFor(state.model, input) : state.lastResult;
    window.JonesStance.open(r, edit, data => {
      if (data.more) { goStep('resultMore'); return; }
      const manual = state.manualSize;
      const explicit = state.prefManual;
      applyRider(Object.assign({}, input, data));
      state.prefManual = explicit;
      shop.rider.home();
      if (!edit) {
        state.manualSize = data.size && data.size !== r.best.s.size ? data.size : manual;
        rerunMatch();
      }
    });
  }

  function mainActions() {
    for (const el of document.querySelectorAll('[data-step]')) {
      el.onclick = () => {
        if (el.dataset.step === 'preferenceStep' && !formInput()) return;
        goStep(el.dataset.step);
      };
    }
    $('boardDetail').onclick = boardDetails;
    $('boardMore').addEventListener('toggle', revealBoardSection);
    $('designStory').addEventListener('toggle', revealBoardSection);
    $('detailBack').onclick = closeBoard;
    $('changeBoard').onclick = () => { closeBoard(); $('modelTrigger').click(); };
    $('sizeBoard').onclick = () => { closeBoard(); goStep('bodyStep'); };
    $('skipPrefs').onclick = () => $('matchBtn').click();
    $('advancedSetup').onclick = () => adjustStance(true);
    $('openSpecs').onclick = () => adjustStance(false);
    $('sizeGuide').onclick = () => window.JonesSizeGuide($('sizeGuide'));
    let moreScroll = 0;
    $('openFitDetails').onclick = () => {
      moreScroll = window.pageYOffset;
      goStep('fitDetails');
      $('fitBack').focus();
    };
    $('fitBack').onclick = () => {
      goStep('resultMore');
      $('openFitDetails').focus();
      window.scrollTo(0, moreScroll);
    };
    $('fitStance').onclick = () => adjustStance(false);
    $('fitDetails').addEventListener('keydown', e => {
      if (e.key === 'Escape') $('fitBack').click();
    });
    $('returnPrimary').onclick = () => { state.manualSize = null; rerunMatch(); };
    $('moreChoices').onclick = () => goStep('resultMore');
    $('additionalShare').onclick = () => $('saveBtn').click();
    $('manualCompare').onclick = () => $('compareSizes').click();
    $('resultBack').onclick = () => state.returnTab ? $('returnShopBtn').click() : $('backBtn').click();
    $('qrDetail').onclick = () => {
      applyQuizToHome(state.lastResult);
      rerunMatch();
    };
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !$('boardSheet').hidden && $('xrayView').hidden) closeBoard();
    });
  }

  function decision(r) {
    const m = r.model, b = r.best, s = b.s;
    const quiz = !!r.quiz, child = m.audience === '儿童';
    const rejected = b.fit === 'reject', pending = b.fit === 'unknown', border = b.fit === 'border';
    const narrow = !b.widthIn && r.widthMin != null;
    const manual = !!r.manual;
    const rank = quiz ? r.shortlist.findIndex(item => item.model === m) : -1;
    const result = $('resultView');
    result.classList.toggle('is-quiz', quiz);
    result.classList.toggle('is-kid', child);
    result.dataset.status = b.fit;
    result.classList.toggle('check-width', !quiz && narrow && b.wIn && b.euIn);
    goStep('resultView');
    $('resultTitle').textContent = quiz ? '速查结果' : '选码结果';
    $('rLabel').textContent = quiz ? (child ? groupName(m) : rank < 0 ? '仅供对照' : `0${rank + 1}　/　${rank === 0 ? '首选推荐' : '备选推荐'}`) :
      manual ? '手动对照' : pending ? '按体重初选' : border ? '临界对照' : rejected ? '仅供对照' : '推荐尺码';
    displayName($('rModelName'), m, 41);
    $('rGroup').textContent = groupName(m);
    boards('resultBoards', m);
    const save = $('saveBtn');
    const header = document.querySelector('.result-header');
    (quiz ? header : document.querySelector('.result-actions')).appendChild(save);
    save.hidden = false;
    $('additionalShare').hidden = false;
    $('returnPrimary').textContent = !fit.eligible(r.auto) ? '返回结果' : r.EU ? '返回首选' : '返回初选';
    save.setAttribute('aria-label', '保存与分享');
    $('favoriteSize').hidden = quiz || shop.rider.guest();
    const badge = quiz ? $('qrStatus') : $('rEvidence').querySelector('.fit-overview b');
    const verdict = narrow ? '板腰不足' : pending ? '待确认鞋码' : rejected ? '不建议' : border ? '建议试装' : r.needsReview ? '建议复核' : '规格匹配';
    result.classList.toggle('review', verdict === '建议复核');
    badge.innerHTML = ui.icon(verdict === '规格匹配' ? 'circle-check' : 'info',16) + verdict;
    const guestNote = $('guestResult');
    if (quiz && child) {
      $('quizResult').insertBefore(guestNote, $('qrAdditional'));
      guestNote.querySelector('strong').textContent = '儿童数据仅用于本次计算，不记入个人历史。';
    } else {
      header.parentNode.insertBefore(guestNote, header.nextSibling);
      guestNote.querySelector('strong').textContent = '正在帮别人选板';
    }
    if (quiz) {
      const only = r.shortlist.length === 1;
      $('qrRider').textContent = rejected ? '没有合适尺码 · 仅供对照' : only ? '仅 1 款符合条件' : `${fmt(r.W)} kg　·　${r.EU ? 'EU ' + fmt(r.EU) : '未填鞋码'}`;
      const intro = /Howler$/.test(m.name) ? '指向板型适合多变地形，高拱形轮廓能为起跳和落地提供支撑。' : (m.pitch || m.tag || '');
      $('qrDescription').textContent = rejected || pending || border || child ? sizeReason(r, true) :
        `${r.style && STYLES[r.style] ? '你常滑' + STYLES[r.style].label + '。' : ''}${ui.name(m)}${/Howler$/.test(m.name) ? ' 的' : ' · '}${intro}`;
      $('qrDetail').firstChild.nodeValue = `查看${rank === 0 ? '首选' : '这款'}的适配详情 `;
      $('qrDetail').hidden = child;
      if (rejected || border) $('qrDetail').firstChild.nodeValue = '查看适配详情 ';
      $('qrAdditional').open = false;
      if (child) $('quizResult').insertBefore($('qrEvidence'), $('qrDescription'));
      else $('qrAdditional').insertBefore($('qrEvidence'), $('rqwText'));
      $('quizToHome').firstChild.nodeValue = child ? '查看完整规格 ' : '去精确调参 ';
      return;
    }
    if (b.fit === 'match' && !manual && r.assessment.close && !r.assessment.risk && !r.assessment.edge && !r.assessment.unusual && !r.assessment.uncertainSpan && !r.adjustment && r.alts.length) {
      const other = r.alts[0].s;
      const edge = fmt(s.effEdge - other.effEdge);
      if (edge > 0) $('rWhy').textContent = `${s.size} 和 ${other.size} 都适合你。${s.size} 的有效边刃长 ${edge} cm，高速滑行时更稳。`;
    }
    if (rejected && manual && !narrow && b.euGap && fit.eligible(r.auto)) {
      const side = r.EU < s.euMin ? '比建议下限小' : '比建议上限大';
      $('rWhy').textContent = `雪鞋${side} ${fmt(b.euGap)} 码。${s.size} 的板腰宽 ${fmt(s.waist)} cm，建议回到 ${r.autoSize}。`;
    }
    if (narrow && manual && b.wIn && b.euIn && fit.eligible(r.auto)) {
      $('rWhy').textContent = `雪鞋在建议范围内，板腰还差 ${Math.round(10*b.widthGap)} mm。可对照板腰 ${Math.round(10*r.auto.s.waist)} mm 的同款 ${r.autoSize}。`;
    }
    if (border && b.euGap === 0.5) {
      const side = r.EU < s.euMin ? '比建议下限小' : '比建议上限大';
      $('rWhy').textContent = `雪鞋${side}半码，建议带鞋试装或查看其他型号。`;
    }
    renderFitDetails(r, badge);
    const overview = $('rEvidence').querySelector('.fit-overview');
    overview.appendChild(document.querySelector('#resultCard .result-tools'));
    overview.parentNode.insertBefore($('rSizePick'), overview.nextSibling);
    if (narrow) facts($('widthTable'), [['当前板腰', Math.round(10*s.waist),'mm'],
      ['建议至少',Math.round(10*r.widthMin),'mm'],['还差',Math.round(10*b.widthGap),'mm']]);
    $('widthTable').hidden = !narrow;
    $('compareSizes').hidden = !!s.bigHorn || pending || border || rejected || m.sizes.length < 2;
    const link = $('fitLink'), action = $('fitAction');
    link.hidden = true;
    action.hidden = true;
    $('backBtn').hidden = $('openSpecs').hidden = false;
    $('manualCompare').hidden = true;
    const reset = () => $('returnPrimary').click();
    const edit = () => { $('backBtn').click(); goStep('bodyStep'); };
    const more = () => $('moreChoices').click();
    function show(button, label, fn) {
      button.hidden = false;
      button.textContent = label;
      button.onclick = fn;
    }
    if (pending) {
      if (!s.bigHorn) show(link, '补填鞋码　→', edit);
      show(action, '补填鞋码', edit);
    } else if (narrow && fit.eligible(r.auto) && manual) {
      show(link, `换看 ${r.autoSize}　→`, reset);
      show(action, `对比 ${r.autoSize} 与 ${s.size}`, () => $('compareSizes').click());
    } else if (manual && fit.eligible(r.auto)) {
      show(action, `返回首选 ${r.autoSize}`, reset);
    } else if (rejected || border) {
      if (!s.bigHorn) show(link, '查看其他型号　→', more);
      show(action, '查看其他型号', more);
    }
    if (!action.hidden) {
      $('additionalShare').hidden = true;
      $('additionalShare').parentNode.appendChild(save);
      $('manualCompare').hidden = !((manual || pending) && m.sizes.length > 1 && !narrow && !border);
      $('backBtn').hidden = !$('manualCompare').hidden;
    }
  }

  function makeCard(r, options) {
    return window.JonesPoster.make(r, { rows: cardRows(r), status: STATUS }, options);
  }

  function cardRows(r) {
    const s = r.best.s;
    if (r.privateCard) return [
      ["板腰宽度", `${fmt(s.waist)} cm`],
      ["有效边刃", `${fmt(s.effEdge)} cm`],
      ["侧切半径", `${s.sidecut} m`]
    ];
    const style = STYLES[r.style];
    const rows = [
      ["身高 / 体重", `${fmt(r.H)} cm · ${fmt(r.W)} kg`],
      ["鞋码", r.EU ? `EU ${fmt(r.EU)}` : "未填写"],
      ["滑行偏好", style ? `${PREF_SHORT[r.pref]} · ${style.label}` : PREF_SHORT[r.pref]]
    ];
    if (r.stanceInfo) {
      const dir = r.stanceDir === "goofy" ? "右脚前" : "左脚前";
      rows.push(["站姿角度", `${dir} ${fmtAngle(r.stanceInfo.fa)} / ${fmtAngle(r.stanceInfo.ba)}`]);
    }
    rows.push(["手册体重区间", `${wRangeText(s)} ${r.best.wIn ? "✓" : "超范围"}`]);
    return rows;
  }

  // 笔记标题保留型号和尺码，最长 20 字。
  function noteTitle(m, size) {
    var short = m.displayName
      .replace(/^Men’s /, "").replace(/^Women’s /, "")
      .replace(/^Ultralight /, "").replace(/ Split$/, "");   // 标题中省去冗余前后缀
    var base = short + " " + size;
    var hooks = ["Jones 雪板选码 ", "Jones "];
    for (var i = 0; i < hooks.length; i++) {
      if (hooks[i].length + base.length <= 20) return hooks[i] + base;
    }
    if (base.length <= 20) return base;
    var maxShort = 20 - 1 - String(size).length;
    return short.slice(0, maxShort - 1) + "… " + size;
  }

  function applyQuizToHome(r) {
    restoreAudienceAndModel('全部', r.model);
    applyRider(r);
  }

  function applyRider(r) {
    hideError();
    setLevel(r.level);
    var setup = r.setup || {};
    var fields = { frontAngle: "fa", backAngle: "ba", soleLength: "length", stanceSpan: "span", bootOffset: "offset" };
    Object.keys(fields).forEach(function (id) {
      var value = setup[fields[id]];
      $(id).value = value == null ? "" : String(value);
      if ($(id).tagName === "SELECT") $(id).classList.toggle("is-placeholder", value == null);
    });
    setDirection(r.stanceDir);
    var preset = Array.from($("stancePresets").children).find(function (button) {
      return button.dataset.f === $("frontAngle").value && button.dataset.b === $("backAngle").value;
    });
    markPreset(preset);
    $("heightInput").value = r.H;
    $("weightInput").value = r.W;
    state.bodyTouched = true;
    $("heightInput").__paint();
    $("weightInput").__paint();
    $("bootSelect").value = r.EU ? String(r.EU) : "";
    syncBootPlaceholder();
    state.pref = r.pref;
    state.prefManual = true;
    setPrefUI(r.pref);
    state.style = r.style;
    $("styleHint").textContent = r.style ? STYLES[r.style].label + " · 已保留「" + PREF_NAME[r.pref] + "」" : "选择滑行风格可查看偏好建议。";
    var sc = $("styleChips").querySelectorAll(".schip");
    for (var j = 0; j < sc.length; j++) {
      sc[j].classList.toggle("is-on", r.style !== null && sc[j].getAttribute("data-style") === r.style);
    }
  }

  function restoreAudienceAndModel(audience, model) {
    state.audience = audience || "全部";
    var chips = $("audienceChips").querySelectorAll(".chip");
    for (var i = 0; i < chips.length; i++) {
      chips[i].classList.toggle("is-on", chips[i].getAttribute("data-aud") === state.audience);
    }
    renderModelSelect(model);
  }

  function snapshotPage() {
    return {
      inResult: document.body.classList.contains("in-result"),
      lastResult: state.lastResult,
      manualSize: state.manualSize,
      returnTab: state.returnTab,
      audience: state.audience,
      adultAudience: state.adultAudience,
      model: state.model,
      prefManual: state.prefManual,
      bodyTouched: state.bodyTouched,
      styleHint: $("styleHint").textContent,
      form: formInput(true),
      step: document.querySelector('.content > .is-active').id,
      more: $('resultMore').classList.contains('is-active'),
      scrollY: window.pageYOffset || 0
    };
  }

  function restorePage(snap) {
    if (!snap) return;
    rememberAdultGroup(snap.adultAudience);
    if (!snap.inResult || !snap.lastResult) {
      document.body.classList.remove("in-result");
      $("resultView").classList.remove("is-show");
      state.returnTab = null;
      state.lastResult = null;
      state.manualSize = null;
      if (snap.form) {
        restoreAudienceAndModel(snap.audience, snap.model);
        applyRider(snap.form);
        state.prefManual = snap.prefManual;
        state.bodyTouched = snap.bodyTouched;
        $("styleHint").textContent = snap.styleHint;
      }
      shop.rider.home();
      goStep(snap.step || 'homeStep');
      window.scrollTo(0, snap.scrollY || 0);
      return;
    }
    var r = snap.lastResult;
    state.returnTab = snap.returnTab || null;
    state.manualSize = snap.manualSize;
    state.lastResult = r;
    if (r.quiz) {
      renderResult(r, true);
      showRanking(r);
    } else {
      if (snap.form) {
        restoreAudienceAndModel(snap.audience, r.model || snap.model);
        applyRider(snap.form);
        state.prefManual = snap.prefManual;
        state.bodyTouched = snap.bodyTouched;
        $("styleHint").textContent = snap.styleHint;
      }
      state.manualSize = snap.manualSize;
      renderResult(r, true);
    }
    if (snap.more) goStep('resultMore');
    window.scrollTo(0, snap.scrollY || 0);
  }

  function init() {
    if (!$("modelSelect")) return; // 分享卡独立预览页
    mainActions();
    $("levelChips").addEventListener("click", function (e) {
      var level = e.target.getAttribute("data-level");
      if (level) setLevel(level);
    });
    renderModelSelect();
    buildBootSelect();
    buildStanceSelects();
    bindSlider("heightInput", "heightVal");
    bindSlider("weightInput", "weightVal");
    bindChips();
    bindPrefs();
    bindStyles();

    $("xrayOpen").addEventListener("click", function () { window.JonesXray.open(state.model); });
    $("modelSelect").addEventListener("change", function (e) {
      state.model = findModel(e.target.value);
      state.manualSize = null;          // 换型号后手动选码失效
      renderModelMeta();
    });

    $("matchBtn").addEventListener("click", function () {
      state.returnTab = null;
      shop.clearNav();
      rerunMatch(true);
    });

    $("backBtn").addEventListener("click", function () {
      document.body.classList.remove("in-result");
      $("resultView").classList.remove("is-show");
      state.returnTab = null;
      state.lastResult = null;
      shop.clearNav();
      shop.rider.home();
      goStep('homeStep');
    });

    function returnToShop() {
      if (state.returnTab) shop.reopen(state.returnTab);
    }
    $("returnShopBtn").addEventListener("click", returnToShop);
    $("returnShopFoot").addEventListener("click", returnToShop);

    var host = window.JonesPlatform.create(window.xhs);
    window.JonesPlatform.layout(host);
    shop = window.JonesShop({
      host: host, goStep: goStep, prefManual: () => state.prefManual,
      shareLineup: (rows, trigger) => social.openLineup(rows, trigger),
      comparisonChanged: () => social.clearChoices(),
      input: formInput, model: function () { return state.model; }, rankingAudience,
      current: function () { return document.body.classList.contains("in-result") ? state.lastResult : null; },
      snapshotPage: snapshotPage, restorePage: restorePage,
      apply: applyRider,
      home: function (r, model, audience, preserveStep) {
        rememberAdultGroup(audience);
        const current = state.lastResult;
        const target = model || (preserveStep && current && current.model);
        if (target) applyQuizToHome(Object.assign({ model: target }, r));
        else applyRider(r);
        if (!preserveStep) return $('backBtn').click();
        // 切换预设保留填写进度，不沿用旧滑手的手选尺码和对比栈。
        state.manualSize = null;
        state.returnTab = null;
        shop.clearNav();
        shop.rider.home();
        if (current && document.body.classList.contains('in-result')) {
          state.lastResult = match();
          if (state.lastResult) renderResult(state.lastResult, true);
        }
      },
      resetRider: function () {
        const body = BODY_DEFAULTS[state.audience];
        applyRider({ H: body[0], W: body[1], EU: null, level: 'mid', pref: 'none', style: null });
        state.prefManual = false;
        state.bodyTouched = false;
      },
      details: function (input, model, size, fromTab) {
        applyQuizToHome(Object.assign({ model: model }, input));
        state.manualSize = size;
        state.returnTab = fromTab || null;
        rerunMatch();
      },
      modelShortlist, wRange: wRangeText, euRange: euRangeText, reason: sizeReason, widthTradeoff,
      status: STATUS, levels: LEVELS, styles: STYLES, prefs: PREF_NAME, toast: toast
    });
    shop.bindFinder($("modelSelect"), $("modelTrigger"), {
      audience: () => state.audience,
      choose: (name, audience) => {
        restoreAudienceAndModel(audience, findModel(name));
        if (shop.rider.guest()) goStep('bodyStep');
      }
    });
    const social = window.JonesSocial.init(host, {
      bindFinder: shop.bindFinder,
      current: function () { return state.lastResult; },
      lineup: r => r.shortlist || modelShortlist(r, r.model),
      savedLineup: r => {
        const picks = shop.savedComparison().models;
        if (!picks) return null;
        const input = window.JonesLibrary.rider(r);
        return picks.map(p => fit.sizeFor(findModel(p.name), input, p.size));
      },
      makeCard: makeCard, title: noteTitle, status: STATUS, reverse: shop.reverse
    });
    initQuiz();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
