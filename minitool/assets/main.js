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
    model: null,          // 当前选中型号对象
    level: "mid",
    pref: "none",
    prefManual: false,    // 用户是否手动选过偏好（手动选择后风格不再覆盖）
    style: null,          // 滑行风格 key（仅辅助选偏好，不影响尺码）
    stanceDir: "regular", // 站姿脚位：regular=左脚前 / goofy=右脚前
    bodyTouched: false,   // 用户是否手动调整过身体数据（未调整时随人群切换平均数据）
    manualSize: null,     // 结果页手动选择的尺码（null=按推荐）
    lastResult: null
  };

  // 各人群的平均身体数据 [身高cm, 体重kg]（女生/儿童与男款/通用区分）
  var BODY_DEFAULTS = {
    "全部": [175, 70], "男款": [175, 70], "通用": [175, 70],
    "女款": [163, 55], "儿童": [135, 35]
  };

  var PREF_NAME = { none: "均衡", short: "灵活优先", long: "稳定优先" };
  var PREF_SHORT = { none: "均衡", short: "灵活", long: "稳定" };

  /* 滑行风格 -> 建议偏好（仅辅助自动选偏好，不影响尺码） */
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
  function renderModelSelect() {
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
    // 默认选中：全部 / 男款默认男款 Howler，女款默认女款 Howler，其余选第一个
    if (sel.options.length) {
      sel.selectedIndex = 0;
      var preferred = { "全部": "Men’s Howler", "男款": "Men’s Howler", "女款": "Women’s Howler" }[state.audience];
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
    var label = m.name;
    if (m.isSplit) label += " ·分离板";
    if (m.isNew) label += " ·更新";
    opt.textContent = label;
    return opt;
  }

  function findModel(name) {
    for (var i = 0; i < DATA.length; i++) {
      if (DATA[i].name === name) return DATA[i];
    }
    return null;
  }

  function renderModelMeta() {
    var el = $("modelMeta");
    if (!state.model) { el.textContent = ""; return; }
    var m = state.model;
    var sizes = m.sizes.map(function (s) { return s.size; }).join(" / ");
    el.innerHTML = "";
    el.appendChild(document.createTextNode("可选尺码 "));
    var b = document.createElement("b");
    b.textContent = sizes;
    el.appendChild(b);
    renderBoardPreview(m);
  }

  /* ---------- 型号预览卡 ---------- */
  function renderBoardPreview(m) {
    var pv = $("boardPreview");
    if (!pv || !m) return;
    var img = $("bpImg");
    if (m.img) {
      img.style.display = "";
      img.src = m.img;
      img.onerror = function () { img.style.display = "none"; };
    } else {
      img.style.display = "none";
    }
    $("bpName").textContent = m.name;

    // 官方标语（短）与一句话定位（长）分行展示
    var tl = $("bpTagline");
    tl.textContent = m.tag || "";
    tl.style.display = m.tag ? "" : "none";
    var pt = $("bpPitch");
    pt.textContent = m.pitch || "";
    pt.classList.toggle("is-hide", !m.pitch);

    var tags = $("bpTags");
    tags.innerHTML = "";
    var items = [
      { t: m.category, hot: false },
      { t: m.audience, hot: false },
      { t: m.isSplit ? "分离板" : "", hot: false },
      { t: m.isNew ? "26-27 更新" : "", hot: true },
    ];
    items.forEach(function (it) {
      if (!it.t) return;
      var el = document.createElement("span");
      el.className = "bp-tag" + (it.hot ? " hot" : "");
      el.textContent = it.t;
      tags.appendChild(el);
    });

    // 板型 / 轮廓 / 个性硬度 → 规格行（长文本不适合胶囊）
    var sp = $("bpSpecs");
    sp.innerHTML = "";
    [["板型", m.shape], ["轮廓", m.profile], ["个性/硬度", m.character]].forEach(function (kv) {
      if (!kv[1]) return;
      var row = document.createElement("div");
      row.className = "bp-spec";
      var k = document.createElement("span");
      k.className = "bps-k"; k.textContent = kv[0];
      var v = document.createElement("span");
      v.className = "bps-v"; v.textContent = kv[1];
      row.appendChild(k); row.appendChild(v);
      sp.appendChild(row);
    });
    sp.classList.toggle("is-hide", !sp.children.length);

    // 官方地形三维打分（全山/粉雪/自由式，分离板为深粉/陡坡峡湾/登滑表现）
    var sc = $("bpScores");
    sc.innerHTML = "";
    (m.scores || []).forEach(function (s) {
      var row = document.createElement("div");
      row.className = "bp-score";
      var lb = document.createElement("span");
      lb.className = "bs-label"; lb.textContent = s.l;
      var tr = document.createElement("div");
      tr.className = "bs-track";
      var fl = document.createElement("div");
      fl.className = "bs-fill"; fl.style.width = "0%";
      tr.appendChild(fl);
      var vl = document.createElement("span");
      vl.className = "bs-val"; vl.textContent = s.v + "/10";
      row.appendChild(lb); row.appendChild(tr); row.appendChild(vl);
      sc.appendChild(row);
      // 入场后过渡到真实宽度
      setTimeout(function () { fl.style.width = (s.v * 10) + "%"; }, 30);
    });
    sc.classList.toggle("is-hide", !(m.scores || []).length);

    // 官方介绍（缺失时回退到内置简介）
    $("bpDesc").textContent = m.intro || "";

    var bl = $("bpBullets");
    bl.innerHTML = "";
    (m.bullets || []).forEach(function (b) {
      var el = document.createElement("div");
      el.className = "bp-bullet";
      el.textContent = b;
      bl.appendChild(el);
    });
    bl.classList.toggle("is-hide", !(m.bullets || []).length);

    // 重启入场动画
    pv.classList.remove("is-in");
    void pv.offsetWidth;
    pv.classList.add("is-in");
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

  var THEME = { none: "theme-bal", short: "theme-flex", long: "theme-stab" };

  function setPrefUI(pref) {
    var prefs = $("prefGrid").querySelectorAll(".pref");
    for (var i = 0; i < prefs.length; i++) {
      prefs[i].classList.toggle("is-on", prefs[i].getAttribute("data-pref") === pref);
    }
    // 主题跟随偏好：均衡蓝 / 灵活绿 / 稳定红
    var b = document.body;
    b.classList.remove("theme-bal", "theme-flex", "theme-stab");
    b.classList.add(THEME[pref] || "theme-bal");
  }

  function bindPrefs() {
    $("prefGrid").addEventListener("click", function (e) {
      var btn = e.target.closest ? e.target.closest(".pref") : null;
      if (!btn) return;
      state.pref = btn.getAttribute("data-pref");
      state.prefManual = true;           // 手动选择后，风格只提示建议、不再覆盖
      state.manualSize = null;           // 偏好已变，手动选码失效
      setPrefUI(state.pref);
    });
  }

  function bindStyles() {
    var DEF_HINT = "选风格自动匹配上方偏好；尺码始终以滑行偏好为准（默认均衡）";
    $("styleChips").addEventListener("click", function (e) {
      var btn = e.target.closest ? e.target.closest(".schip") : null;
      if (!btn) return;
      var key = btn.getAttribute("data-style");
      if (state.style === key) {           // 再次点击取消
        state.style = null;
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
    $("stancePresets").addEventListener("click", function (e) {
      var btn = e.target.closest ? e.target.closest(".chip") : null;
      if (!btn) return;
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
    return { H: Number($("heightInput").value), W: Number(weight.value), EU: optionalNumber("bootSelect"),
      pref: state.pref, level: state.level, style: state.style, stanceDir: state.stanceDir,
      setup: { fa: optionalNumber("frontAngle"), ba: optionalNumber("backAngle"),
        length: optionalNumber("soleLength"), span: optionalNumber("stanceSpan"), offset: optionalNumber("bootOffset") } };
  }

  function terrainFor(style) {
    return { butter: "park", freestyle: "park", amfs: "all", steep: "carve" }[style] || style || "all";
  }

  function match() {
    var input = formInput();
    if (!input) return null;
    var r = fit.sizeFor(state.model, input, state.manualSize);
    r.stanceInfo = fit.stance(r.best.s, input.EU, input.setup);
    var terrain = terrainFor(input.style);
    r.altModels = [];
    if (!fit.eligible(r.best) || !r.alts.length) {
      r.altModels = fit.rankModels(DATA, input, r.model.audience, r.model.isSplit, terrain, r.model)
        .filter(function (a) { return fit.eligible(a.best); }).slice(0, 2);
    }
    return r;
  }

  function sizeReason(r) {
    var b = r.best, s = b.s, why = [];
    if (!b.wIn) why.push("体重" + (r.W < s.wMin ? "低于下限 " : "高于上限 ") + fmt(b.wGap) + " kg");
    if (!b.widthIn) why.push("板腰比指南建议窄 " + Math.round(b.widthGap * 10) + " mm");
    if (!b.euIn) why.push("鞋码与手册最佳范围相差 " + fmt(b.euGap) + " 码");
    if (why.length) return why.join("，") + "。" + (b.fit === "border" ? "请带雪鞋确认宽度与换刃感受。" : "建议换尺码或型号。");
    if (r.border && !r.manual && s.len - r.border.s.len >= 5) {
      return s.size + " 同时符合体重、最佳鞋码和板腰要求。较短的 " + r.border.s.size + " 板腰也够宽，但与最佳鞋码差半码，需试穿确认。";
    }
    why.push("体重符合手册范围");
    why.push(r.EU ? "雪鞋在最佳范围内" : "未填写雪鞋码，尚未校验宽度");
    if (r.adjustment) why.push("按" + (r.pref === "none" ? LEVELS[r.level] + "水平" : PREF_NAME[r.pref]) + "选" + (r.adjustment > 0 ? "长" : "短") + "一档");
    return why.join("，") + "。";
  }

  function fillMatchRows(box, r) {
    var b = r.best, s = b.s;
    box.innerHTML = "";
    addMatchRow(box, "滑手体重", fmt(r.W) + " kg", null);
    addMatchRow(box, "手册体重区间", wRangeText(s), b.wIn);
    addMatchRow(box, "最佳鞋码", euRangeText(s), r.EU ? b.euIn : null);
    if (r.widthMin != null) addMatchRow(box, "板腰 / 指南下限", fmt(s.waist) + " / " + fmt(r.widthMin) + " cm", b.widthIn);
    addMatchRow(box, "水平与偏好", LEVELS[r.level] + " · " + PREF_NAME[r.pref], null);
    if (r.style) addMatchRow(box, "滑行风格", STYLES[r.style].label, null);
  }

  function renderAlternatives(r) {
    var choices = r.alts.map(function (b) {
      return b.s.size + "（" + wRangeText(b.s) + "）";
    });
    var text = choices.length ? "同款可选　" + choices.join("、") : "";
    if (r.border) {
      var s = r.border.s;
      text += (text ? "\n" : "") + "需试穿　" + s.size + " · 板腰 " + fmt(s.waist) + " cm，最佳鞋码 " + euRangeText(s) + "，与输入差半码。";
    }
    $("rAlt").textContent = text;
    $("rAlt").hidden = !text;
    var note = r.compact ? "这款板采用短宽设计，选码按本型号规格，不套用普通板身高比例。" : "";
    if (r.model.audience === "儿童") note = "按孩子目前的体重选码，避免为了预留成长空间而过度加长。";
    if (r.best.fit === "reject" && !r.altModels.length && !fit.eligible(r.auto)) note = "当前系列没有找到完整匹配，请先核对输入，再考虑其他系列或实地试装。";
    $("rHeightNote").textContent = note;
    $("rHeightNote").classList.toggle("is-show", !!note);
  }

  function modelButtons(box, list, select) {
    box.innerHTML = "";
    list.forEach(function (item) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "rqa-item";
      var name = document.createElement("span"), size = document.createElement("span");
      name.className = "rqa-main";
      name.textContent = item.model.name;
      var detail = document.createElement("span");
      detail.className = "rqa-tag";
      detail.textContent = STATUS[item.best.fit] + " · 板腰 " + fmt(item.best.s.waist) + " cm";
      name.appendChild(detail);
      size.className = "rqa-size";
      size.textContent = item.best.s.size + " →";
      button.appendChild(name);
      button.appendChild(size);
      button.addEventListener("click", function () { select(item); });
      box.appendChild(button);
    });
  }

  function initQuiz() {
    window.JonesQuiz(function (input, audience, split, terrain) {
      var ranked = fit.rankModels(DATA, input, audience, split, terrain);
      var shortlist = ranked.filter(function (a) { return fit.eligible(a.best); }).slice(0, 3);
      function choose(item) {
        var r = Object.assign({}, item, { quiz: true, terrain: terrain, shortlist: shortlist });
        state.lastResult = r;
        renderResult(r);
        shop.ranking(r, choose);
      }
      choose(ranked[0]);
    }, shop.rider);
    $("quizToHome").addEventListener("click", function () {
      applyQuizToHome(state.lastResult);
      $("backBtn").click();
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

  function renderResult(r) {
    var m = r.model, s = r.best.s;
    $("rModelName").textContent = m.name + " · " + m.category + (m.isSplit ? " · 分离板" : "");

    var numEl = $("rSizeNum");
    numEl.innerHTML = "";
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
    if (vl) addBadge(badges, vl, false);
    if (s.bigHorn) addBadge(badges, "BIG HORN 大脚专属", true);
    if (m.isNew) addBadge(badges, "26-27 更新", false);
    if (r.manual) addBadge(badges, "手动选择", true);
    addBadge(badges, STATUS[r.best.fit], !fit.eligible(r.best));
    $("rWhy").textContent = sizeReason(r);
    $(r.quiz ? "qrSource" : "rSource").textContent = "规格取自 Jones 26–27 手册第 " + m.page + " 页 · 推荐仅供参考";


    // 手动选码：该型号全部尺码芯片（★ 为当前推荐）
    var pick = $("rSizePick");
    pick.innerHTML = "";
    var lbl = document.createElement("span");
    lbl.className = "rsp-label";
    lbl.textContent = "调整尺码";
    pick.appendChild(lbl);
    m.sizes.forEach(function (sz) {
      var c = document.createElement("button");
      c.type = "button";
      c.className = "rsp-chip" + (sz.size === s.size ? " is-on" : "") + (sz.size === r.autoSize ? " is-rec" : "");
      var grade = r.rows.find(function (b) { return b.s === sz; }).fit;
      c.classList.add("fit-" + grade);
      c.setAttribute("aria-label", sz.size + " " + STATUS[grade]);
      c.textContent = (sz.size === r.autoSize && sz.size !== s.size && fit.eligible(r.auto) ? "★" : "") + sz.size;
      c.addEventListener("click", function () {
        state.manualSize = (sz.size === r.autoSize) ? null : sz.size;
        rerunMatch();
      });
      pick.appendChild(c);
    });

    // 匹配依据行（普通模式与问卷模式共用，容器不同）
    fillMatchRows(r.quiz ? $("qrMatchRows") : $("rMatchRows"), r);

    // 规格表
    var spec = $("rSpecTable");
    spec.innerHTML = "";
    addSpecRow(spec, "硬度", s.flex + (m.character ? " · " + m.character : ""));
    if (m.shape) addSpecRow(spec, "板型", m.shape);
    if (m.profile) addSpecRow(spec, "轮廓", m.profile);
    addSpecRow(spec, "板腰宽度", fmt(s.waist) + " cm");
    addSpecRow(spec, "有效边刃", fmt(s.effEdge) + " cm");
    addSpecRow(spec, "侧切半径", s.sidecut + " m");
    addSpecRow(spec, "参考站距", fmt(s.stance) + " cm");

    // 先展示结果区再画站姿图（canvas 需要真实宽度计算高度）
    document.body.classList.add("in-result");
    $("resultView").classList.add("is-show");
    window.scrollTo(0, 0);

    if (!r.quiz) {
      renderStance(r);
      renderAlternatives(r);
      $("crossModels").hidden = !r.altModels.length;
      modelButtons($("crossList"), r.altModels, function (item) {
        applyQuizToHome(item);
        rerunMatch();
      });
    }

    // 模式切换：问卷 = 分享卡结果页；普通 = 完整规格结果页
    var isQuiz = !!r.quiz;
    if (isQuiz) setPrefUI(r.pref);
    $("resultCard").style.display = isQuiz ? "none" : "";
    $("quizResult").classList.toggle("is-show", isQuiz);
    $("quizActions").classList.toggle("is-show", isQuiz);
    $("backBtn").style.display = isQuiz ? "none" : "";
    if (isQuiz) {
      var rating = fit.terrainRating(m, r.terrain);
      $("qrStatus").textContent = r.best.fit === "reject" ? "没有合适尺码 · 以下仅供对照" : STATUS[r.best.fit];
      $("rqwText").textContent = sizeReason(r) + "\n" + m.name + " · " + m.tag +
        (rating ? "\n手册地形评分　" + rating.l + " " + rating.v + "/10" : "");
      renderQuizCard(r);
    }
    shop.result(r);
  }


  function addBadge(box, text, gold) {
    var b = document.createElement("span");
    b.className = "badge" + (gold ? " bh" : "");
    b.textContent = text;
    box.appendChild(b);
  }
  function addMatchRow(box, k, v, ok) {
    var row = document.createElement("div");
    row.className = "match-row";
    var kEl = document.createElement("span");
    kEl.className = "mk"; kEl.textContent = k;
    var vEl = document.createElement("span");
    vEl.className = "mv" + (ok ? " ok" : ok === false ? " mismatch" : "");
    vEl.textContent = v + (ok ? " ✓" : ok === false ? " · 未满足" : "");
    row.appendChild(kEl); row.appendChild(vEl);
    box.appendChild(row);
  }

  function addSpecRow(table, k, v) {
    var tr = document.createElement("tr");
    var td1 = document.createElement("td"); td1.textContent = k;
    var td2 = document.createElement("td"); td2.textContent = v;
    tr.appendChild(td1); tr.appendChild(td2);
    table.appendChild(tr);
  }

  function renderStance(r) {
    var info = r.stanceInfo;
    $("rStance").hidden = !info;
    if (!info) return;
    var canvas = $("stanceCanvas");
    canvas.width = 1200;
    canvas.height = 400;
    var ctx = canvas.getContext("2d");
    ctx.scale(2, 2);
    var scale = 330 / Math.max(info.length + 2 * Math.abs(info.offset), info.front.board, info.back.board);
    [info.front, info.back].forEach(function (f, i) {
      var y = 47 + i * 92;
      var edge = 300 - scale * f.board / 2;
      ctx.fillStyle = "#fff";
      ctx.font = "bold 21px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText((i ? "后脚 " : "前脚 ") + fmtAngle(f.angle) + " · 脚位估宽 " + fmt(f.board) + " cm", 300, y - 18);
      ctx.fillStyle = "rgba(255,255,255,.25)";
      roundRect(ctx, edge, y, f.board * scale, 30, 8);
      ctx.fill();
      ctx.fillStyle = "#f7bf69";
      var start = 300 + scale * (info.offset - f.projection / 2);
      ctx.fillRect(start, y + 7, f.projection * scale, 16);
      ctx.save();
      ctx.beginPath(); ctx.rect(edge, y, f.board * scale, 30); ctx.clip();
      ctx.fillStyle = "#8ee6bd";
      ctx.fillRect(start, y + 7, f.projection * scale, 16);
      ctx.restore();
      ctx.fillStyle = "#fff";
      ctx.font = "20px sans-serif";
      ctx.fillText("跟 " + fmt(f.heel) + " cm", 62, y + 22);
      ctx.fillText("尖 " + fmt(f.toe) + " cm", 538, y + 22);
    });
    var note = $("stanceVerdict");
    note.textContent = (r.stanceDir === "goofy" ? "右脚前" : "左脚前") + " · 站距 " + fmt(info.span) + " cm · 外底" +
      (info.measured ? "实测 " : "估算 ") + Math.round(info.length * 10) + " mm。脚尖与脚跟分开估算，最大单侧出界约 " + fmt(info.max) + " cm。" +
      (info.max > 2 ? "出界偏大，请检查固定器居中与板宽。" : "请装靴复核立刃空间。") +
      (r.style === "carve" ? "深度刻滑还受鞋壳形状和固定器高度影响。" : "脚位宽度与鞋底投影均为近似值。");
  }

  /* ---------- 结果卡片（Canvas）与保存 ---------- */
  var CARD_THEMES = {
    none:  { bg: "bg-balanced.webp", sky1: "#081a2e", sky2: "#12395c", sky3: "#2e5f83", sky4: "#6d95b3",
             glow: "rgba(125,185,240,0.42)" },
    short: { bg: "bg-flexible.webp", sky1: "#062218", sky2: "#10402e", sky3: "#2b6b4c", sky4: "#79a88f",
             glow: "rgba(135,225,175,0.40)" },
    long:  { bg: "bg-stable.webp",   sky1: "#250a10", sky2: "#571e24", sky3: "#834046", sky4: "#b37e80",
             glow: "rgba(245,155,145,0.40)" }
  };

  var CARD_SCALE = 2;  // 导出倍率：画布物理 1500x2360，绘制坐标仍按 750x1180 逻辑写
  function drawCard(r, boardImg, bgImg) {
    var cv = document.createElement("canvas");
    cv.width = 750 * CARD_SCALE; cv.height = 1180 * CARD_SCALE;
    var ctx = cv.getContext("2d");
    ctx.scale(CARD_SCALE, CARD_SCALE);
    var s = r.best.s, m = r.model;
    var t = CARD_THEMES[r.pref] || CARD_THEMES.none;

    // ---- 背景图（按滑行偏好主题，标题已含在图内）；加载失败退回纯色夜空 ----
    if (bgImg && r.best.fit === "match" && !r.manual) {
      var k = Math.max(750 / bgImg.width, 1180 / bgImg.height);
      ctx.drawImage(bgImg, (750 - bgImg.width * k) / 2, (1180 - bgImg.height * k) / 2,
                    bgImg.width * k, bgImg.height * k);
      var sc = ctx.createLinearGradient(0, 600, 0, 1180);
      sc.addColorStop(0, "rgba(8,10,16,0)");
      sc.addColorStop(0.45, "rgba(8,10,16,0.42)");
      sc.addColorStop(1, "rgba(8,10,16,0.66)");
      ctx.fillStyle = sc; ctx.fillRect(0, 600, 750, 580);
    } else {
      var g = ctx.createLinearGradient(0, 0, 0, 1180);
      g.addColorStop(0, t.sky1); g.addColorStop(0.45, t.sky2);
      g.addColorStop(0.75, t.sky3); g.addColorStop(1, t.sky4);
      ctx.fillStyle = g; ctx.fillRect(0, 0, 750, 1180);
      // 原主题图内嵌「我的本命板」，不适合对照、临界和待确认的尺码。
      ctx.fillStyle = "#fff";
      ctx.textAlign = "center";
      ctx.font = "600 25px sans-serif";
      ctx.fillText("JONES    /    26–27", 375, 100);
      ctx.font = "800 54px sans-serif";
      ctx.fillText(r.manual ? "手动尺码对照" : STATUS[r.best.fit], 375, 175);
      ctx.font = "400 23px sans-serif";
      ctx.fillText(r.best.fit === "reject" ? "请重新核对体重、鞋码和板腰" : "请以实物试装为准", 375, 226);
    }

    // ---- 板子光晕 + 雪板实拍（立于光环正中） ----
    var bg2 = ctx.createRadialGradient(375, 455, 30, 375, 455, 290);
    bg2.addColorStop(0, t.glow); bg2.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = bg2; ctx.fillRect(60, 120, 630, 620);

    if (boardImg) {
      const bh = 400, bw = boardImg.width / boardImg.height * bh;
      ctx.save();
      ctx.translate(375, 462);
      ctx.rotate(-6 * Math.PI / 180);
      ctx.shadowColor = "rgba(0,0,0,0.45)"; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18;
      ctx.drawImage(boardImg, -bw / 2, -bh / 2, bw, bh);
      ctx.restore();
    }

    // ---- 飘雪点缀 ----
    ctx.fillStyle = "#fff";
    for (var si = 0; si < 70; si++) {
      ctx.globalAlpha = 0.18 + (si % 5) * 0.12;
      ctx.beginPath();
      ctx.arc((si * 211 + 53) % 740 + 5, (si * 307 + 89) % 1120 + 20, (si % 3) * 0.8 + 0.8, 0, 6.2832);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // ---- 推荐尺码（数字 + W/UW 后缀 + cm 整体居中） ----
    ctx.font = "800 116px sans-serif";
    var numText = String(s.len);
    var numW = ctx.measureText(numText).width;
    var suffix = s.variant || "";
    ctx.font = "800 50px sans-serif";
    var sufW = suffix ? ctx.measureText(suffix).width + 12 : 0;
    ctx.font = "400 34px sans-serif";
    var cmW = ctx.measureText("cm").width + 12;
    var x0 = 375 - (numW + sufW + cmW) / 2;
    ctx.textAlign = "left";
    ctx.font = "800 116px sans-serif";
    ctx.fillStyle = "#fff";
    ctx.fillText(numText, x0, 765);
    if (suffix) {
      ctx.font = "800 50px sans-serif";
      ctx.fillStyle = "#ffd76e";
      ctx.fillText(suffix, x0 + numW + 12, 765);
    }
    ctx.font = "400 34px sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.fillText("cm", x0 + numW + sufW + 12, 765);
    ctx.textAlign = "center";

    // ---- 型号与标签 ----
    ctx.font = "700 36px sans-serif";
    ctx.fillStyle = "#fff";
    ctx.fillText(m.name, 375, 822, 690);
    ctx.font = "400 24px sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.72)";
    const tags = [m.category, m.audience, `硬度 ${s.flex}`];
    if (s.bigHorn) tags.push("Big Horn");
    ctx.fillText(tags.join(" · "), 375, 858, 690);

    var rows = cardRows(r);
    var px = 60, py = 884, pw = 630, ph = rows.length > 4 ? 220 : 186;
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    roundRect(ctx, px, py, pw, ph, 22); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 1.5;
    roundRect(ctx, px, py, pw, ph, 22); ctx.stroke();

    var ry = py + 42;
    for (const row of rows) {
      ctx.textAlign = "left";
      ctx.font = "400 24px sans-serif";
      ctx.fillStyle = "rgba(255,255,255,0.62)";
      ctx.fillText(row[0], px + 34, ry);
      ctx.textAlign = "right";
      ctx.font = "600 26px sans-serif";
      ctx.fillStyle = "#fff";
      ctx.fillText(row[1], px + pw - 34, ry);
      ry += 35;
    }

    // ---- 底部引导 ----
    ctx.textAlign = "center";
    ctx.font = "400 22px sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.fillText("Jones雪板尺寸选择助手 · 数据来自官方目录", 375, 1128);
    ctx.font = "700 26px sans-serif";
    ctx.fillStyle = "#f4c34d";
    ctx.fillText((r.manual ? "手动对照 · " : "") + STATUS[r.best.fit] + (r.best.widthIn ? "" : " · 板腰低于建议"), 375, 1164, 704);

    ctx.textAlign = "left";
    return cv;
  }
  window.__drawCard = drawCard;  // 调试/预览钩子

  function cardRows(r) {
    const s = r.best.s;
    if (r.privateCard) return [
      ["板腰宽度", `${fmt(s.waist)} cm`],
      ["有效边刃", `${fmt(s.effEdge)} cm`],
      ["侧切半径", `${s.sidecut} m`],
      ["规格来源", `Jones 26–27 · 第 ${r.model.page} 页`]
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

  function cardImage(src) {
    if (!src) return Promise.resolve(null);
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { resolve(null); };
      img.src = src;
    });
  }

  async function makeCard(r) {
    var t = CARD_THEMES[r.pref] || CARD_THEMES.none;
    var bg = r.best.fit === "match" && !r.manual ? "assets/" + t.bg + "?v=1" : null;
    var images = await Promise.all([cardImage(r.model.img), cardImage(bg)]);
    return drawCard(r, images[0], images[1]);
  }

  // 笔记标题保留型号和尺码，最长 20 字。
  function noteTitle(m, size) {
    var short = m.name
      .replace(/^Men’s /, "").replace(/^Women’s /, "")
      .replace(/^Ultralight /, "").replace(/ Split$/, "");   // 标题中省去冗余前后缀
    var base = short + " " + size;
    var hooks = ["我的雪板尺码 ", "选板记 "];
    for (var i = 0; i < hooks.length; i++) {
      if (hooks[i].length + base.length <= 20) return hooks[i] + base;
    }
    if (base.length <= 20) return base;
    var maxShort = 20 - 1 - String(size).length;
    return short.slice(0, maxShort - 1) + "… " + size;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }


  // 问卷结果页：分享卡（雪板图 + 尺码）直接作为视觉主体预览
  async function renderQuizCard(r) {
    var wrap = $("qrCardWrap");
    wrap.textContent = "";
    try {
      var cv = await makeCard(r);
      if (state.lastResult !== r) return;
      cv.className = "qr-canvas";
      wrap.appendChild(cv);
      wrap.classList.remove("is-in");
      void wrap.offsetWidth;
      wrap.classList.add("is-in");
    } catch (error) {
      console.error("quiz card", error && error.name);
      if (state.lastResult === r) wrap.textContent = r.model.name + " · " + r.best.s.size;
    }
  }


  function applyQuizToHome(r) {
    state.audience = "全部";
    var chips = $("audienceChips").querySelectorAll(".chip");
    for (var i = 0; i < chips.length; i++) {
      chips[i].classList.toggle("is-on", chips[i].getAttribute("data-aud") === "全部");
    }
    renderModelSelect();
    if (r.model) {
      var sel = $("modelSelect");
      for (var k = 0; k < sel.options.length; k++) {
        if (sel.options[k].value === r.model.name) { sel.selectedIndex = k; break; }
      }
      state.model = findModel(sel.value) || r.model;
    }
    state.manualSize = null;
    renderModelMeta();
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

  /* ---------- 背景大雪（Canvas 2D，页面隐藏时暂停） ---------- */
  function initSnow() {
    var canvas = document.getElementById("snowCanvas");
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext("2d");
    var W = 0, H = 0, flakes = [], t = 0, running = false, rafId = 0;
    var reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

    // 大颗柔边雪花用预渲染精灵，避免每帧径向渐变
    var sprite = document.createElement("canvas");
    sprite.width = 48; sprite.height = 48;
    var sctx = sprite.getContext("2d");
    var sg = sctx.createRadialGradient(24, 24, 2, 24, 24, 22);
    sg.addColorStop(0, "rgba(255,255,255,0.85)");
    sg.addColorStop(0.6, "rgba(255,255,255,0.35)");
    sg.addColorStop(1, "rgba(255,255,255,0)");
    sctx.fillStyle = sg;
    sctx.fillRect(0, 0, 48, 48);

    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = document.documentElement.clientWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = W + "px";
      canvas.style.height = H + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function spawn() {
      flakes = [];
      var count = W > 600 ? 150 : 110;
      for (var i = 0; i < count; i++) {
        var big = Math.random() < 0.18;
        flakes.push({
          x: Math.random() * W, y: Math.random() * H,
          r: big ? 4 + Math.random() * 4 : 0.8 + Math.random() * 2.2,
          s: big ? 1.2 + Math.random() * 1.2 : 0.5 + Math.random() * 1.1,
          a: big ? 0.4 + Math.random() * 0.3 : 0.35 + Math.random() * 0.55,
          ph: Math.random() * Math.PI * 2,
          sw: 0.3 + Math.random() * 0.9,
          big: big
        });
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        ctx.globalAlpha = f.a;
        if (f.big) {
          ctx.drawImage(sprite, f.x - f.r * 2.2, f.y - f.r * 2.2, f.r * 4.4, f.r * 4.4);
        } else {
          ctx.fillStyle = "#fff";
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, 6.2832);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }

    function frame() {
      if (!running) return;
      t += 0.016;
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i];
        f.y += f.s * (1 + f.r * 0.18);
        f.x += Math.sin(t * 1.3 + f.ph) * f.sw * 0.45 - 0.12;
        if (f.y > H + 8) { f.y = -8; f.x = Math.random() * W; }
        if (f.x < -10) f.x = W + 8; else if (f.x > W + 10) f.x = -8;
      }
      draw();
      rafId = requestAnimationFrame(frame);
    }

    function start() {
      if (!running && !reduced) { running = true; rafId = requestAnimationFrame(frame); }
    }
    function stop() { running = false; cancelAnimationFrame(rafId); }

    resize();
    spawn();
    if (reduced) { draw(); return; }
    start();

    window.addEventListener("resize", function () { resize(); spawn(); if (reduced) draw(); });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) stop(); else start();
    });
  }

  /* ---------- 事件绑定与启动 ---------- */
  function init() {
    if (!$("modelSelect")) return; // 分享卡独立预览页
    initSnow();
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

    $("modelSelect").addEventListener("change", function (e) {
      state.model = findModel(e.target.value);
      state.manualSize = null;          // 换型号后手动选码失效
      renderModelMeta();
    });

    $("matchBtn").addEventListener("click", function () {
      rerunMatch(true);
    });

    $("backBtn").addEventListener("click", function () {
      document.body.classList.remove("in-result");
      $("resultView").classList.remove("is-show");
      state.lastResult = null;
      shop.rider.home();
      window.scrollTo(0, 0);
    });

    var host = window.JonesPlatform.create(window.xhs);
    window.JonesPlatform.layout(host);
    shop = window.JonesShop({
      host: host,
      input: formInput, model: function () { return state.model; },
      current: function () { return document.body.classList.contains("in-result") ? state.lastResult : null; },
      apply: applyRider,
      home: function (r, model) {
        if (model) applyQuizToHome(Object.assign({ model: model }, r));
        else applyRider(r);
        $('backBtn').click();
      },
      resetRider: function () {
        const body = BODY_DEFAULTS[state.audience];
        applyRider({ H: body[0], W: body[1], EU: null, level: 'mid', pref: 'none', style: null });
        state.prefManual = false;
        state.bodyTouched = false;
      },
      details: function (input, model, size) {
        applyQuizToHome(Object.assign({ model: model }, input));
        state.manualSize = size;
        rerunMatch();
      },
      terrainFor: terrainFor, wRange: wRangeText, euRange: euRangeText, reason: sizeReason,
      status: STATUS, levels: LEVELS, styles: STYLES, prefs: PREF_NAME, toast: toast
    });
    window.JonesSocial.init(host, {
      current: function () { return state.lastResult; },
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
