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
    var el = $("modelMeta");
    if (!state.model) { el.textContent = ""; return; }
    var m = state.model;
    rememberAdultGroup(m.audience);
    $("selectedModel").textContent = m.displayName;
    var sizes = m.sizes.map(function (s) { return s.size; });
    el.textContent = "可选尺码";
    var b = document.createElement("b");
    b.textContent = sizes.join(" ");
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
    $("bpName").textContent = m.displayName;
    $('xrayOpen').setAttribute('aria-label', `${m.displayName}，查看结构透视`);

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
      { t: m.newSizes ? `新增 ${m.newSizes.join(" / ")}` : m.updateType, hot: true },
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
    [["板型", m.shape], ["轮廓", m.profile], ["硬度", m.character]].forEach(function (kv) {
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
    r.altModels = [];
    if (!fit.eligible(r.best) || !r.alts.length || r.assessment.review) {
      // 对比页保留完整前三名。其他型号只去掉当前款，不用第四名补位。
      r.shortlist = modelShortlist(input, r.model);
      r.altModels = r.shortlist.filter(item => item.model !== r.model);
    }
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
      right.textContent = `${fmt(printed)}+`;
      right.className = 'fit-open-label';
      right.style.left = tick.style.left;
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
    evidencePart(head, 'strong', current);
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
      label: '雪鞋', current: r.EU == null ? '未填写' : `EU ${fmt(r.EU)}`, unit: '码', value: r.EU,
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
    evidencePart(header, 'span', verdict[b.fit]);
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

  function fillMatchRows(box, r) {
    var b = r.best, s = b.s;
    box.innerHTML = "";
    const boot = r.EU == null ? '未填鞋码' : `EU ${fmt(r.EU)}`;
    addMatchRow(box, '体重 / 雪鞋', `${fmt(r.W)} kg / ${boot}`, null);
    addMatchRow(box, "手册体重区间", wRangeText(s), b.wIn);
    addMatchRow(box, "最佳鞋码", euRangeText(s), r.EU ? b.euIn : null);
    if (r.widthMin != null) addMatchRow(box, "板腰 / 指南下限", fmt(s.waist) + " / " + fmt(r.widthMin) + " cm", b.widthIn);
    addMatchRow(box, "水平与偏好", LEVELS[r.level] + " · " + PREF_NAME[r.pref], null);
    if (r.style) addMatchRow(box, "滑行风格", STYLES[r.style].label, null);
  }

  // 两类备选卡共用板头剪影。儿童套装用内含的雪板，避免把包装盒放大到背景中。
  function alternativeCard(model, size, options) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "rc-alt-item";
    const deckName = {
      "Kids Prodigy Package": "Youth Prodigy",
      "Kids Happy Mountain Package": "Kids Happy Mountain"
    }[model.name];
    const deck = (deckName && DATA.find(m => m.name === deckName)) || model;
    if (deck.img) {
      const board = document.createElement("img");
      board.className = "rc-alt-board";
      board.alt = "";
      board.src = deck.img;
      button.appendChild(board);
    }

    function span(parent, cls, text) {
      const el = document.createElement("span");
      el.className = cls;
      if (text) el.textContent = text;
      parent.appendChild(el);
      return el;
    }
    const main = span(button, "rc-alt-main");
    if (options.showModel) span(main, "rc-alt-name", model.displayName);
    const top = span(main, "rc-alt-top");
    span(top, "rc-alt-size", size);
    const badge = span(top, "rc-alt-badge", options.badge);
    if (options.tone) badge.classList.add(options.tone);
    span(main, "rc-alt-sub", options.detail);
    span(button, "rc-alt-go", options.action);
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
      if (r.model.sizes && r.model.sizes.length >= 2 && $("compareSizes")) {
        var cmpBtn = document.createElement("button");
        cmpBtn.type = "button";
        cmpBtn.className = "rc-alt-compare";
        cmpBtn.textContent = "双码对比 →";
        cmpBtn.addEventListener("click", function () {
          $("compareSizes").click();
        });
        head.appendChild(cmpBtn);
      }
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
    shop.ranking(r, function (next) { chooseQuizResult(next, terrain, shortlist); });
  }

  function initQuiz() {
    window.JonesQuiz(function (input, audience, split, terrain) {
      const { first, shortlist } = fit.recommendationList(DATA, input, audience, split, terrain);
      rememberAdultGroup(audience);
      shop.clearNav();
      chooseQuizResult(first, terrain, shortlist);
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

  function renderResult(r, skipRecord) {
    var m = r.model, s = r.best.s;
    $("rModelName").textContent = m.displayName + " · " + m.category + (m.isSplit ? " · 分离板" : "");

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
    if (vl) addBadge(badges, vl);
    $("rHornInfo").hidden = true;
    if (s.bigHorn) addHornBadge(badges, s);
    if (m.updateType && (!m.newSizes || m.newSizes.includes(s.size))) addBadge(badges, m.updateType);
    renderEvidence($(r.quiz ? 'qrEvidence' : 'rEvidence'), r);
    const why = sizeReason(r, true);
    $("rWhy").textContent = why;
    $(r.quiz ? "qrSource" : "rSource").textContent = "规格取自 Jones 26–27 手册第 " + m.page + " 页 · 推荐仅供参考";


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
      c.textContent = recommended && !selected ? `★${sz.size}` : sz.size;
      c.addEventListener('click', () => {
        state.manualSize = row === r.auto ? null : sz.size;
        rerunMatch();
      });
      pick.appendChild(c);
    }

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
    var retMeta = !isQuiz && state.returnTab ? RETURN_META[state.returnTab] : null;
    $("resultReturn").hidden = !retMeta;
    $("returnShopFoot").hidden = !retMeta;
    if (retMeta) {
      $("returnShopText").textContent = retMeta[0];
      $("returnShopHint").textContent = retMeta[1];
      $("returnShopFoot").textContent = "‹ " + retMeta[0];
    }
    if (isQuiz) setPrefUI(r.pref);
    $("resultCard").style.display = isQuiz ? "none" : "";
    $("quizResult").classList.toggle("is-show", isQuiz);
    $("quizActions").classList.toggle("is-show", isQuiz);
    $("backBtn").style.display = isQuiz ? "none" : "";
    if (isQuiz) {
      var rating = fit.terrainRating(m, r.terrain);
      $("qrStatus").textContent = r.best.fit === "reject" ? "没有合适尺码 · 以下仅供对照" : STATUS[r.best.fit];
      const terrain = rating ? `\n手册地形评分　${rating.l} ${rating.v}/10` : '';
      $('rqwText').textContent = `${why}\n${m.displayName} · ${m.tag}${terrain}`;
      renderQuizCard(r);
    }
    shop.result(r, skipRecord);
  }


  function addHornBadge(box, s) {
    const info = $("rHornInfo");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "badge bh horn-badge";
    button.textContent = "BIG HORN 大脚专属";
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

  function stanceGrade(cm) {
    var v = Math.round(cm * 10) / 10;
    if (v <= 0) {
      return {
        cls: "is-safe", barCls: "is-ok",
        color: "#8ee6bd", stroke: "#c6f7df",
        badge: "板内余量 · 无出界"
      };
    }
    if (v <= 1.3) {
      return {
        cls: "is-ok", barCls: "is-ok",
        color: "#8ee6bd", stroke: "#c6f7df",
        badge: "出界较小 · 最大 " + v + " cm"
      };
    }
    if (v <= 2.0) {
      return {
        cls: "is-warn", barCls: "is-warn",
        color: "#ffd76e", stroke: "#ffebad",
        badge: "临界贴边 · 最大 " + v + " cm"
      };
    }
    return {
      cls: "is-bad", barCls: "is-bad",
      color: "#ff7878", stroke: "#ffc2c2",
      badge: "出界偏大 · 最大 " + v + " cm"
    };
  }

  var stanceImgCache = {};

  function getStanceBoardImg(model, onReady) {
    if (!model || !model.img) return null;
    var src = model.img;
    if (stanceImgCache[src]) return stanceImgCache[src];
    var domImg = $("bpImg");
    if (domImg && domImg.getAttribute("src") === src && domImg.complete && domImg.naturalWidth > 0) {
      stanceImgCache[src] = domImg;
      return domImg;
    }
    cardImage(src).then(function (loaded) {
      if (!loaded) return;
      stanceImgCache[src] = loaded;
      if (typeof onReady === "function") onReady(loaded);
    });
    return null;
  }

  function hermiteSeg(ctx, xa, ya, ma, xb, yb, mb) {
    var dx = (xb - xa) / 3;
    ctx.bezierCurveTo(xa + dx, ya + ma * dx, xb - dx, yb - mb * dx, xb, yb);
  }

  function drawStanceCanvas(canvas, r) {
    var info = r.stanceInfo;
    var s = r.best.s;
    var cw = Math.max(230, canvas.clientWidth || 304);
    var ch = Math.round(Math.max(148, Math.min(172, cw * 0.49)));
    var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    canvas.style.height = ch + "px";
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);

    var FONT = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif';
    var isGoofy = r.stanceDir === "goofy";
    var cx = cw / 2;
    var stageTop = 23;
    var stageBot = ch - 41;
    var stageH = stageBot - stageTop;
    var cy = stageTop + stageH / 2;
    var yDim = ch - 26;

    var leftFoot = isGoofy
      ? { f: info.back, role: "后", isFront: false, endW: s.tail }
      : { f: info.front, role: "前", isFront: true, endW: s.nose };
    var rightFoot = isGoofy
      ? { f: info.front, role: "前", isFront: true, endW: s.nose }
      : { f: info.back, role: "后", isFront: false, endW: s.tail };

    var bootLen = info.length;
    var bootWid = Math.min(bootLen, bootLen * 0.36);

    // 1:1 真实物理长宽比例尺（px / cm）
    var maxVertCm = Math.max(
      s.nose, s.tail, info.front.board, info.back.board,
      info.front.projection + 2 * Math.abs(info.offset),
      info.back.projection + 2 * Math.abs(info.offset)
    ) + 4.0;
    var k = Math.min((cw - 16) / s.len, stageH / maxVertCm);

    var boardLen = s.len * k;
    var boardMaxW = Math.max(s.nose, s.tail) * k;
    var bx0 = cx - boardLen / 2;
    var bx1 = cx + boardLen / 2;

    var visSpan = Math.min(info.span, s.len * 0.68);
    var halfSpanPx = (visSpan / 2) * k;
    var xLeft = cx - halfSpanPx;
    var xRight = cx + halfSpanPx;

    // 精密工程基准线（水平中轴、板腰中心与两端微标尺）
    ctx.save();
    ctx.strokeStyle = "rgba(195, 226, 255, 0.11)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(4, cy);
    ctx.lineTo(cw - 4, cy);
    ctx.stroke();

    ctx.setLineDash([2.5, 3]);
    ctx.strokeStyle = "rgba(195, 226, 255, 0.16)";
    ctx.beginPath();
    ctx.moveTo(cx, cy - boardMaxW / 2 - 7);
    ctx.lineTo(cx, cy + boardMaxW / 2 + 7);
    ctx.stroke();
    ctx.restore();

    // 顶栏 HUD（板头方向 + 前刃方位）
    ctx.font = "600 10px " + FONT;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(214, 234, 252, 0.78)";
    ctx.fillText(cw >= 268 ? "▲ 前刃 · 脚尖侧" : "▲ 前刃 · 脚尖", cx, 11);

    ctx.textAlign = "left";
    ctx.fillStyle = leftFoot.isFront ? "rgba(174, 220, 255, 0.94)" : "rgba(255, 255, 255, 0.36)";
    ctx.fillText(leftFoot.isFront ? "◀ 板头" : "板尾", 4, 11);

    ctx.textAlign = "right";
    ctx.fillStyle = rightFoot.isFront ? "rgba(174, 220, 255, 0.94)" : "rgba(255, 255, 255, 0.36)";
    ctx.fillText(rightFoot.isFront ? "板头 ▶" : "板尾", cw - 4, 11);

    // 雪板本体：优先使用真实高清板图（横置 + 烟熏缎面立体光效），未就绪时用同比例矢量板兜底
    var boardImg = getStanceBoardImg(r.model, function () {
      var shareEl = $("shareView");
      if (state.lastResult === r && !r.quiz && document.body.classList.contains("in-result") &&
          (!shareEl || shareEl.hidden)) {
        drawStanceCanvas(canvas, r);
      }
    });

    function drawVectorFallbackBoard() {
      var x0 = bx0;
      var x6 = bx1;
      var effHalf = Math.min(boardLen * 0.41, (s.effEdge / 2) * k);
      var x1 = cx - effHalf;
      var x5 = cx + effHalf;
      var h1 = leftFoot.endW * k / 2;
      var h2 = leftFoot.f.board * k / 2;
      var h3 = s.waist * k / 2;
      var h4 = rightFoot.f.board * k / 2;
      var h5 = rightFoot.endW * k / 2;
      var m2 = Math.max(0, 0.5 * ((h1 - h2) / Math.max(4, xLeft - x1) + (h2 - h3) / Math.max(4, cx - xLeft)));
      var m4 = Math.min(0, -0.5 * ((h4 - h3) / Math.max(4, xRight - cx) + (h5 - h4) / Math.max(4, x5 - xRight)));
      var lSpan = Math.max(6, x1 - x0);
      var rSpan = Math.max(6, x6 - x5);

      ctx.beginPath();
      ctx.moveTo(x0, cy);
      ctx.bezierCurveTo(x0 + lSpan * 0.14, cy - h1 * 0.78, x1 - lSpan * 0.45, cy - h1, x1, cy - h1);
      hermiteSeg(ctx, x1, cy - h1, 0, xLeft, cy - h2, m2);
      hermiteSeg(ctx, xLeft, cy - h2, m2, cx, cy - h3, 0);
      hermiteSeg(ctx, cx, cy - h3, 0, xRight, cy - h4, m4);
      hermiteSeg(ctx, xRight, cy - h4, m4, x5, cy - h5, 0);
      ctx.bezierCurveTo(x5 + rSpan * 0.45, cy - h5, x6 - rSpan * 0.14, cy - h5 * 0.78, x6, cy);
      ctx.bezierCurveTo(x6 - rSpan * 0.14, cy + h5 * 0.78, x5 + rSpan * 0.45, cy + h5, x5, cy + h5);
      hermiteSeg(ctx, x5, cy + h5, 0, xRight, cy + h4, -m4);
      hermiteSeg(ctx, xRight, cy + h4, -m4, cx, cy + h3, 0);
      hermiteSeg(ctx, cx, cy + h3, 0, xLeft, cy + h2, -m2);
      hermiteSeg(ctx, xLeft, cy + h2, -m2, x1, cy + h1, 0);
      ctx.bezierCurveTo(x1 - lSpan * 0.45, cy + h1, x0 + lSpan * 0.14, cy + h1 * 0.78, x0, cy);
      ctx.closePath();

      var bg = ctx.createLinearGradient(0, cy - boardMaxW / 2, 0, cy + boardMaxW / 2);
      bg.addColorStop(0, "rgba(145, 186, 222, 0.28)");
      bg.addColorStop(0.5, "rgba(18, 38, 60, 0.78)");
      bg.addColorStop(1, "rgba(115, 160, 200, 0.22)");
      ctx.save();
      ctx.shadowColor = "rgba(0, 6, 16, 0.65)";
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = "rgba(210, 236, 255, 0.68)";
      ctx.lineWidth = 1.25;
      ctx.stroke();
    }

    var drewPhoto = false;
    if (boardImg && boardImg.naturalWidth > 0 && boardImg.naturalHeight > 0) {
      try {
        var srcPad = boardImg.naturalHeight > 1000 ? 12 : 0;
        var sx = srcPad;
        var sy = srcPad;
        var sw = boardImg.naturalWidth - srcPad * 2;
        var sh = boardImg.naturalHeight - srcPad * 2;

        var bufPad = 4;
        var bcv = document.createElement("canvas");
        bcv.width = Math.max(16, Math.ceil((boardLen + bufPad * 2) * dpr));
        bcv.height = Math.max(16, Math.ceil((boardMaxW + bufPad * 2) * dpr));
        var bctx = bcv.getContext("2d");
        bctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        bctx.save();
        bctx.translate(boardLen / 2 + bufPad, boardMaxW / 2 + bufPad);
        bctx.rotate(isGoofy ? Math.PI / 2 : -Math.PI / 2);
        bctx.drawImage(boardImg, sx, sy, sw, sh, -boardMaxW / 2, -boardLen / 2, boardMaxW, boardLen);
        bctx.restore();

        // 烟熏黑曜石缎面 + 圆柱高光质感，保持真实板面纹理并确保固定器与出界线高对比度
        bctx.globalCompositeOperation = "source-atop";
        bctx.fillStyle = "rgba(8, 19, 33, 0.34)";
        bctx.fillRect(0, 0, boardLen + bufPad * 2, boardMaxW + bufPad * 2);

        var sheen = bctx.createLinearGradient(0, bufPad, 0, bufPad + boardMaxW);
        sheen.addColorStop(0, "rgba(220, 240, 255, 0.24)");
        sheen.addColorStop(0.18, "rgba(255, 255, 255, 0.04)");
        sheen.addColorStop(0.50, "rgba(0, 0, 0, 0.05)");
        sheen.addColorStop(0.84, "rgba(0, 0, 0, 0.22)");
        sheen.addColorStop(1, "rgba(186, 224, 255, 0.18)");
        bctx.fillStyle = sheen;
        bctx.fillRect(0, 0, boardLen + bufPad * 2, boardMaxW + bufPad * 2);
        bctx.globalCompositeOperation = "source-over";

        var drawX = cx - boardLen / 2 - bufPad;
        var drawY = cy - boardMaxW / 2 - bufPad;
        var drawW = boardLen + bufPad * 2;
        var drawH = boardMaxW + bufPad * 2;

        // 悬浮阴影 + 钛金属边缘微光
        ctx.save();
        ctx.shadowColor = "rgba(0, 5, 14, 0.72)";
        ctx.shadowBlur = 16;
        ctx.shadowOffsetY = 5;
        ctx.drawImage(bcv, drawX, drawY, drawW, drawH);
        ctx.restore();

        ctx.save();
        ctx.shadowColor = "rgba(196, 232, 255, 0.50)";
        ctx.shadowBlur = 2.2;
        ctx.shadowOffsetY = 0;
        ctx.drawImage(bcv, drawX, drawY, drawW, drawH);
        ctx.restore();

        drewPhoto = true;
      } catch (e) {
        drewPhoto = false;
      }
    }
    if (!drewPhoto) drawVectorFallbackBoard();

    // 真实等比雪鞋、精密圆盘与激光出界高亮
    var noseSign = isGoofy ? 1 : -1;
    var bootL = bootLen * k;
    var bootW = bootWid * k;
    var bootR = bootW / 2;
    var halfSeg = Math.max(0, bootL / 2 - bootR);

    function traceBootPath(c, inset) {
      var rIn = Math.max(1.5, bootR - (inset || 0));
      var segIn = Math.max(0, halfSeg - (inset || 0) * 0.4);
      c.beginPath();
      c.arc(0, -segIn, rIn, Math.PI, 0, false);
      c.arc(0, segIn, rIn, 0, Math.PI, false);
      c.closePath();
    }

    var feetDraw = [
      { x: xLeft, item: leftFoot, hBoard: (leftFoot.f.board * k) / 2 },
      { x: xRight, item: rightFoot, hBoard: (rightFoot.f.board * k) / 2 }
    ];

    // 先绘制双脚向下延伸至底部尺寸轨的精细激光虚线
    ctx.save();
    ctx.setLineDash([2, 2.5]);
    ctx.strokeStyle = "rgba(190, 224, 255, 0.28)";
    ctx.lineWidth = 0.9;
    feetDraw.forEach(function (fd) {
      ctx.beginPath();
      ctx.moveTo(fd.x, cy + fd.hBoard + 2);
      ctx.lineTo(fd.x, yDim - 9);
      ctx.stroke();
    });
    ctx.restore();

    feetDraw.forEach(function (fd) {
      var f = fd.item.f;
      var rot = noseSign * f.angle * Math.PI / 180;
      var by = cy - info.offset * k;
      var topEdge = cy - fd.hBoard;
      var botEdge = cy + fd.hBoard;

      // 1) 板内区域：半透明钛晶雪鞋轮廓 + 绑带与后跟杯细节（严格裁剪在脚位板宽内）
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, topEdge, cw, botEdge - topEdge);
      ctx.clip();

      ctx.save();
      ctx.translate(fd.x, by);
      ctx.rotate(rot);

      traceBootPath(ctx, 0);
      var bFill = ctx.createLinearGradient(0, -bootL / 2, 0, bootL / 2);
      bFill.addColorStop(0, "rgba(220, 240, 255, 0.30)");
      bFill.addColorStop(0.5, "rgba(12, 28, 46, 0.56)");
      bFill.addColorStop(1, "rgba(196, 226, 252, 0.24)");
      ctx.fillStyle = bFill;
      ctx.fill();

      // 内圈鞋底线与工业细节
      ctx.save();
      traceBootPath(ctx, 0);
      ctx.clip();

      traceBootPath(ctx, 2.2);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
      ctx.lineWidth = 0.8;
      ctx.stroke();

      // 鞋头微标三角（指示脚尖方向）
      ctx.fillStyle = "rgba(235, 248, 255, 0.86)";
      var triY = -halfSeg - bootR * 0.42;
      ctx.beginPath();
      ctx.moveTo(0, triY - 2.3);
      ctx.lineTo(2.4, triY + 1.6);
      ctx.lineTo(-2.4, triY + 1.6);
      ctx.closePath();
      ctx.fill();

      // 前脚背绑带 & 踝部绑带
      ctx.fillStyle = "rgba(232, 246, 255, 0.24)";
      roundRect(ctx, -bootR * 0.90, -halfSeg * 0.58, bootW * 0.90, Math.max(2.6, bootR * 0.34), 1.3);
      ctx.fill();
      ctx.fillStyle = "rgba(232, 246, 255, 0.30)";
      roundRect(ctx, -bootR * 0.94, halfSeg * 0.14, bootW * 0.94, Math.max(3.2, bootR * 0.42), 1.6);
      ctx.fill();

      // 后跟杯 U 型加厚弧
      ctx.strokeStyle = "rgba(235, 248, 255, 0.62)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, halfSeg, bootR * 0.76, Math.PI * 0.16, Math.PI * 0.84, false);
      ctx.stroke();
      ctx.restore();

      traceBootPath(ctx, 0);
      ctx.strokeStyle = "rgba(234, 246, 255, 0.88)";
      ctx.lineWidth = 1.15;
      ctx.stroke();
      ctx.restore();
      ctx.restore();

      // 2) 阳极氧化精密固定器圆盘 + 实际角度指针
      var discR = Math.max(4.4, Math.min(6.8, bootR * 0.58));
      ctx.save();
      ctx.translate(fd.x, cy);
      ctx.beginPath();
      ctx.arc(0, 0, discR, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(7, 18, 32, 0.86)";
      ctx.fill();
      ctx.strokeStyle = "rgba(205, 234, 255, 0.62)";
      ctx.lineWidth = 1;
      ctx.stroke();

      // 0° 微刻度 + 角度指针
      ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
      ctx.beginPath();
      ctx.moveTo(0, -discR);
      ctx.lineTo(0, -discR + 2);
      ctx.stroke();

      ctx.rotate(rot);
      ctx.strokeStyle = "#9fe8ff";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -discR + 1.2);
      ctx.stroke();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(0, 0, 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 3) 板外出界激光高亮（脚尖上、脚跟下独立着色）
      var edges = [
        { oh: f.toe, clipY: 0, clipH: topEdge, edgeY: topEdge, isToe: true },
        { oh: f.heel, clipY: botEdge, clipH: ch - botEdge, edgeY: botEdge, isToe: false }
      ];
      edges.forEach(function (ed) {
        if (Math.round(ed.oh * 10) / 10 <= 0) return;
        var g = stanceGrade(ed.oh);
        var tipX = fd.x + (ed.isToe ? halfSeg : -halfSeg) * Math.sin(rot);

        // 柔和径向霓虹光晕（仅在板外侧）
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, ed.clipY, cw, ed.clipH);
        ctx.clip();

        var glowR = Math.max(9, Math.min(18, 7 + ed.oh * 3.8));
        var rg = ctx.createRadialGradient(tipX, ed.edgeY, 1, tipX, ed.edgeY, glowR);
        rg.addColorStop(0, g.color);
        rg.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.globalAlpha = 0.42;
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(tipX, ed.edgeY, glowR, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;

        // 裁剪出的实心出界鞋尖/鞋跟
        ctx.save();
        ctx.translate(fd.x, by);
        ctx.rotate(rot);
        traceBootPath(ctx, 0);
        ctx.fillStyle = g.color;
        ctx.globalAlpha = 0.94;
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = g.stroke;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();

        // 紧贴刃边外侧的激光卡尺亮线，使 0.3–0.9 cm 轻微出界在真实 5.2:1 比例下同样清晰锐利
        var barY = ed.isToe ? (ed.edgeY - 1.0) : (ed.edgeY + 1.0);
        var barHalf = Math.max(5.5, bootR * 0.72);
        ctx.strokeStyle = g.color;
        ctx.lineWidth = 2.2;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(tipX - barHalf, barY);
        ctx.lineTo(tipX + barHalf, barY);
        ctx.stroke();

        ctx.strokeStyle = g.stroke;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(tipX - barHalf * 0.65, barY);
        ctx.lineTo(tipX + barHalf * 0.65, barY);
        ctx.stroke();

        ctx.restore();
      });
    });

    // 底部建筑级站距尺寸与固定器角度标注轨
    var labelHalf = Math.max(halfSpanPx, 48);
    var lx = cx - labelHalf;
    var rx = cx + labelHalf;

    // 极端窄站距时，画斜向细引线从圆盘垂线连到外展胶囊
    if (labelHalf > halfSpanPx + 2) {
      ctx.save();
      ctx.strokeStyle = "rgba(190, 224, 255, 0.30)";
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(xLeft, yDim - 9);
      ctx.lineTo(lx, yDim - 9);
      ctx.moveTo(xRight, yDim - 9);
      ctx.lineTo(rx, yDim - 9);
      ctx.stroke();
      ctx.restore();
    }

    ctx.font = "700 10px " + FONT;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    var pillDims = [
      { x: lx, text: leftFoot.role + " " + fmtAngle(leftFoot.f.angle) },
      { x: rx, text: rightFoot.role + " " + fmtAngle(rightFoot.f.angle) }
    ].map(function (p) {
      var tw = ctx.measureText(p.text).width;
      var pw = Math.max(40, tw + 11);
      return { x: p.x, text: p.text, pw: pw, ph: 17 };
    });

    // 中间站距尺寸线
    var dimL = pillDims[0].x + pillDims[0].pw / 2 + 5;
    var dimR = pillDims[1].x - pillDims[1].pw / 2 - 5;
    if (dimR - dimL >= 18) {
      ctx.save();
      ctx.strokeStyle = "rgba(195, 226, 255, 0.34)";
      ctx.lineWidth = 1;
      var spanLabel = fmt(info.span) + " cm";
      ctx.font = "600 9.5px " + FONT;
      var sw2 = ctx.measureText(spanLabel).width;
      if (dimR - dimL >= sw2 + 16) {
        ctx.beginPath();
        ctx.moveTo(dimL, yDim);
        ctx.lineTo(cx - sw2 / 2 - 5, yDim);
        ctx.moveTo(cx + sw2 / 2 + 5, yDim);
        ctx.lineTo(dimR, yDim);
        ctx.stroke();
        ctx.fillStyle = "rgba(205, 232, 255, 0.72)";
        ctx.fillText(spanLabel, cx, yDim + 0.5);
      } else {
        ctx.beginPath();
        ctx.moveTo(dimL, yDim);
        ctx.lineTo(dimR, yDim);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 绘制左右角度胶囊
    ctx.font = "700 10px " + FONT;
    pillDims.forEach(function (p) {
      roundRect(ctx, p.x - p.pw / 2, yDim - p.ph / 2, p.pw, p.ph, 8.5);
      ctx.fillStyle = "rgba(8, 22, 38, 0.90)";
      ctx.fill();
      ctx.strokeStyle = "rgba(195, 228, 255, 0.34)";
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = "#f2f8ff";
      ctx.fillText(p.text, p.x, yDim + 0.5);
    });

    // 底栏 HUD（板长 + 后刃方位 + 板腰）
    ctx.font = "600 9.5px " + FONT;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(255, 255, 255, 0.44)";
    ctx.fillText("板长 " + fmt(s.len), 4, ch - 8);

    ctx.font = "600 10px " + FONT;
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(214, 234, 252, 0.78)";
    ctx.fillText(cw >= 268 ? "▼ 后刃 · 脚跟侧" : "▼ 后刃 · 脚跟", cx, ch - 8);

    ctx.font = "600 9.5px " + FONT;
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(255, 255, 255, 0.44)";
    ctx.fillText("板腰 " + fmt(s.waist), cw - 4, ch - 8);
  }

  function renderStance(r) {
    var info = r.stanceInfo;
    $("rStance").hidden = !info || r.assessment.uncertainSpan;
    if ($('rStance').hidden) return;

    var overall = stanceGrade(info.max);
    var badge = $("stanceBadge");
    badge.className = "rc-stance-badge " + overall.cls;
    badge.textContent = overall.badge;

    drawStanceCanvas($("stanceCanvas"), r);

    // 双脚放大出界仪表卡（按画面从左到右排列，与上方左右雪鞋一一对齐）
    var isGoofy = r.stanceDir === "goofy";
    var cards = isGoofy
      ? [
          { title: "后脚 " + fmtAngle(info.back.angle), side: "左脚", f: info.back },
          { title: "前脚 " + fmtAngle(info.front.angle), side: "右脚", f: info.front }
        ]
      : [
          { title: "前脚 " + fmtAngle(info.front.angle), side: "左脚", f: info.front },
          { title: "后脚 " + fmtAngle(info.back.angle), side: "右脚", f: info.back }
        ];

    var feetBox = $("stanceFeet");
    feetBox.textContent = "";
    cards.forEach(function (c) {
      var card = document.createElement("div");
      card.className = "rc-foot-card";

      var head = document.createElement("div");
      head.className = "rc-fc-head";
      var title = document.createElement("span");
      title.className = "rc-fc-title";
      title.textContent = c.title;
      var side = document.createElement("span");
      side.className = "rc-fc-side";
      side.textContent = c.side;
      head.appendChild(title);
      head.appendChild(side);
      card.appendChild(head);

      var sub = document.createElement("div");
      sub.className = "rc-fc-sub";
      sub.textContent = "脚位估宽 " + fmt(c.f.board) + " cm";
      card.appendChild(sub);

      [
        { label: "▲ 脚尖", val: c.f.toe },
        { label: "▼ 脚跟", val: c.f.heel }
      ].forEach(function (edge) {
        var g = stanceGrade(edge.val);
        var row = document.createElement("div");
        row.className = "rc-fc-row";

        var line = document.createElement("div");
        line.className = "rc-fc-line";
        var kEl = document.createElement("span");
        kEl.className = "rc-fc-k";
        kEl.textContent = edge.label;
        var vEl = document.createElement("b");
        vEl.className = "rc-fc-v " + g.barCls;
        vEl.textContent = edge.val < 0.05 ? "无出界" : fmt(edge.val) + " cm";
        line.appendChild(kEl);
        line.appendChild(vEl);
        row.appendChild(line);

        var track = document.createElement("div");
        track.className = "rc-fc-track";
        var fill = document.createElement("i");
        fill.className = "rc-fc-fill " + g.barCls;
        var pct = edge.val < 0.05 ? 0 : Math.max(6, Math.min(100, Math.round(edge.val / 3 * 100)));
        fill.style.width = pct + "%";
        track.appendChild(fill);
        row.appendChild(track);

        card.appendChild(row);
      });

      feetBox.appendChild(card);
    });

    // 参数摘要与装板建议（首段纯 inline，确保 innerText 单行匹配测试正则）
    var note = $("stanceVerdict");
    note.textContent = "";
    var meta = document.createElement("p");
    meta.className = "rc-sv-meta";
    var parts = [
      isGoofy ? "右脚前" : "左脚前",
      `站距 ${fmt(info.span)} cm`,
      `${info.measured ? '外底实测' : `按 EU ${fmt(r.EU)} 估计外底长`} ${Math.round(info.length * 10)} mm`
    ];
    if (info.offset) {
      var mm = Math.round(Math.abs(info.offset) * 10);
      parts.push((info.offset > 0 ? "向脚尖 +" : "向脚跟 -") + mm + " mm");
    }
    parts.push("竖线为 2 cm 警戒线");
    parts.forEach(function (text, idx) {
      if (idx > 0) {
        var sep = document.createElement("span");
        sep.className = "rc-sv-sep";
        sep.textContent = "·";
        meta.appendChild(sep);
      }
      var item = document.createElement("span");
      item.className = "rc-sv-item";
      item.textContent = text;
      meta.appendChild(item);
    });
    note.appendChild(meta);

    var tip = document.createElement("p");
    tip.className = "rc-sv-tip";
    var maxRounded = Math.round(info.max * 10) / 10;
    var advice;
    if (maxRounded <= 0) {
      advice = "按当前参数估算，双脚鞋底均在板边以内，请装靴确认居中和实际立刃空间。";
    } else if (maxRounded <= 1.3) {
      advice = "单侧估计出界不超过 1.3 cm，请装靴确认居中和立刃空间。";
    } else if (maxRounded <= 2.0) {
      advice = "单侧估计出界接近 2.0 cm，大幅立刃前建议装靴复核余量。";
    } else {
      advice = "单侧出界超过 2.0 cm，深立刃易蹭雪，建议检查固定器居中、调大角度或考虑加宽版（W）。";
    }
    tip.textContent = advice + (r.style === "carve"
      ? " 深度刻滑还受鞋壳形状与固定器高度影响。"
      : " 脚位宽度与圆头鞋底投影均为几何近似值。");
    note.appendChild(tip);
  }

  /* ---------- 结果卡片（Canvas）与保存 ---------- */
  var CARD_THEMES = {
    none:  { bg: "bg-balanced.webp", sky1: "#081a2e", sky2: "#12395c", sky3: "#2e5f83", sky4: "#6d95b3",
             headerRGB: '4,12,26', glow: "rgba(125,185,240,0.42)" },
    short: { bg: "bg-flexible.webp", sky1: "#062218", sky2: "#10402e", sky3: "#2b6b4c", sky4: "#79a88f",
             headerRGB: '1,7,2', glow: "rgba(135,225,175,0.40)" },
    long:  { bg: "bg-stable.webp",   sky1: "#250a10", sky2: "#571e24", sky3: "#834046", sky4: "#b37e80",
             headerRGB: '4,2,2', glow: "rgba(245,155,145,0.40)" }
  };

  // 用同色星空分别遮住模板中的中英文标题，边缘渐隐，避开品牌、月亮和光环。
  function coverCardText(ctx, rgb, y, radiusX, radiusY) {
    ctx.save();
    ctx.translate(375, y);
    ctx.scale(radiusX, radiusY);
    const sky = ctx.createRadialGradient(0, 0, 0.92, 0, 0, 1);
    sky.addColorStop(0, `rgb(${rgb})`);
    sky.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = sky;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  function drawCardBackground(ctx, r, t, bgImg) {
    if (bgImg) {
      ctx.drawImage(bgImg, 0, 0, 750, 1180);
      var sc = ctx.createLinearGradient(0, 600, 0, 1180);
      sc.addColorStop(0, "rgba(8,10,16,0)");
      sc.addColorStop(0.45, "rgba(8,10,16,0.42)");
      sc.addColorStop(1, "rgba(8,10,16,0.66)");
      ctx.fillStyle = sc; ctx.fillRect(0, 600, 750, 580);
      // 只有无需复核的自动匹配保留原图中的「我的本命板」。
      if (r.best.fit === 'match' && !r.manual && !r.needsReview) return;
      coverCardText(ctx, t.headerRGB, 190, 370, 74);
      coverCardText(ctx, t.headerRGB, 251, 230, 34);
    } else {
      // 仅在主题图加载失败时回退到渐变底色。
      var g = ctx.createLinearGradient(0, 0, 0, 1180);
      g.addColorStop(0, t.sky1); g.addColorStop(0.45, t.sky2);
      g.addColorStop(0.75, t.sky3); g.addColorStop(1, t.sky4);
      ctx.fillStyle = g; ctx.fillRect(0, 0, 750, 1180);
    }
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    if (!bgImg) {
      ctx.font = '600 25px sans-serif';
      ctx.fillText('JONES    /    26–27', 375, 100);
    }
    const headline = r.needsReview ? '建议复核' : STATUS[r.best.fit];
    ctx.font = 'italic 900 70px sans-serif';
    ctx.fillText(r.manual ? '手动尺码对照' : headline, 375, 198, 540);
    ctx.font = '500 23px sans-serif';
    ctx.fillText(r.best.fit === 'reject' ? '请重新核对体重、鞋码和板腰' : '请以实物试装为准', 375, 243);
  }

  var CARD_SCALE = 2;  // 导出倍率：画布物理 1500x2360，绘制坐标仍按 750x1180 逻辑写
  function drawCard(r, boardImg, bgImg) {
    var cv = document.createElement("canvas");
    cv.width = 750 * CARD_SCALE; cv.height = 1180 * CARD_SCALE;
    var ctx = cv.getContext("2d");
    ctx.scale(CARD_SCALE, CARD_SCALE);
    var s = r.best.s, m = r.model;
    var t = CARD_THEMES[r.pref] || CARD_THEMES.none;
    drawCardBackground(ctx, r, t, bgImg);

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
    ctx.fillText(m.displayName, 375, 822, 690);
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
    const review = r.needsReview ? ' · 建议复核' : '';
    ctx.fillText(`${r.manual ? '手动对照 · ' : ''}${STATUS[r.best.fit]}${r.best.widthIn ? '' : ' · 板腰低于建议'}${review}`, 375, 1164, 704);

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
    var images = await Promise.all([cardImage(r.model.img), cardImage(`assets/${t.bg}`)]);
    return drawCard(r, images[0], images[1]);
  }

  // 笔记标题保留型号和尺码，最长 20 字。
  function noteTitle(m, size) {
    var short = m.displayName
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
    r = Math.max(0, Math.min(r, w / 2, h / 2));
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
      if (state.lastResult === r) wrap.textContent = r.model.displayName + " · " + r.best.s.size;
    }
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
      window.scrollTo(0, snap.scrollY || 0);
      return;
    }
    var r = snap.lastResult;
    state.returnTab = snap.returnTab || null;
    state.manualSize = snap.manualSize;
    state.lastResult = r;
    if (r.quiz) {
      renderResult(r, true);
      shop.ranking(r, function (next) { chooseQuizResult(next, r.terrain, r.shortlist); });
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
    window.scrollTo(0, snap.scrollY || 0);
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
      window.scrollTo(0, 0);
    });

    function returnToShop() {
      if (state.returnTab) shop.reopen(state.returnTab);
    }
    $("returnShopBtn").addEventListener("click", returnToShop);
    $("returnShopFoot").addEventListener("click", returnToShop);

    window.addEventListener("resize", function () {
      if (state.lastResult && state.lastResult.stanceInfo && !state.lastResult.quiz &&
          document.body.classList.contains("in-result")) {
        drawStanceCanvas($("stanceCanvas"), state.lastResult);
      }
    });

    var host = window.JonesPlatform.create(window.xhs);
    window.JonesPlatform.layout(host);
    shop = window.JonesShop({
      host: host,
      input: formInput, model: function () { return state.model; }, rankingAudience,
      current: function () { return document.body.classList.contains("in-result") ? state.lastResult : null; },
      snapshotPage: snapshotPage, restorePage: restorePage,
      apply: applyRider,
      home: function (r, model, audience) {
        rememberAdultGroup(audience);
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
      choose: (name, audience) => restoreAudienceAndModel(audience, findModel(name))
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
