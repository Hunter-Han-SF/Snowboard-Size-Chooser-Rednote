/* 精确输入与问卷共用 JonesFit。问卷只采集需求，不维护型号名单。 */
(function (root) {
  "use strict";
  root.JonesQuiz = function (finish, rider) {
    var $ = function (id) { return document.getElementById(id); };
    var answers = {}, index = 0;
    var audience = { male: "男款", female: "女款", kid: "儿童" };
    var styles = { all: "all", surf: "surf", freeride: "freeride", park: "park", carve: "carve", piste: "piste" };
    var body = $("quizBody");

    function terrains(kid) {
      if (answers.split === "yes") return [
        ["all", "综合登滑", "兼顾爬升和下滑"], ["freeride", "野雪深粉", "优先考虑浮力"], ["carve", "陡坡地形", "重视陡坡与峡湾表现"]
      ];
      if (kid) return [["piste", "机道练习", "练习控速和转弯"], ["freeride", "道外野雪", "有经验的小滑手探索粉雪"]];
      return [
        ["carve", "道内刻滑", "追求走刃和转弯表现"], ["freeride", "道外野雪", "大山和多变地形"],
        ["park", "公园自由式", "平花、铁杆、跳台"], ["surf", "粉雪冲浪", "深粉与冲浪感"], ["all", "全山", "一块板应对多种雪况"]
      ];
    }

    function questions() {
      var kid = answers.who === "kid";
      var steps = [
        { key: "who", title: "这块板是给谁滑的？", choices: [
          ["male", rider.guest() ? "男款" : "我自己（男）", "男款和通用款"], ["female", rider.guest() ? "女款" : "我自己（女）", "女款和通用款"], ["kid", "给孩子挑", "儿童及青少年 · 单独填写，不记入个人历史"]
        ] },
        { key: "H", title: kid ? "孩子现在多高？" : "你的身高是多少？", unit: "cm", min: 75, max: 205, step: 1,
          hint: kid ? "儿童按当前体重选码，身高仅作记录。" : "身高只用于微调部分板型的长度。" },
        { key: "W", title: kid ? "孩子现在多重？" : "你的体重是多少？", unit: "kg", min: 10, max: 150, step: 0.1,
          hint: "按实际体重选码，支持一位小数。" },
        { key: "EU", title: "雪鞋穿多大码？", hint: "按雪鞋标签选欧码，支持半码。不确定时可以跳过。" },
        { key: "level", title: "目前的滑行水平如何？", choices: [
          ["new", "入门", "正在学习控速和换刃"], ["mid", "进阶", "能够连续转弯，适应不同雪道"], ["pro", "高阶", "能控制速度，熟练应对复杂地形"]
        ] },
        { key: "split", title: "需要分离板吗？", choices: [
          ["no", "普通单板", "以雪场缆车滑行为主"], ["yes", "分离板", "需要拆板登山，再合板滑行"]
        ] },
        { key: "terrain", title: "最常在哪里滑？", choices: terrains(kid) }
      ];
      if (!kid) steps.push({ key: "pref", title: "更喜欢怎样的操控感？", choices: [
        ["none", "均衡", "结合滑行水平，在合适的尺码中选择"], ["short", "灵活", "短弯、平花和快速转向"], ["long", "稳定", "高速长弯或大跳台落地"]
      ] });
      return steps;
    }

    function element(parent, tag, cls, text) {
      var node = document.createElement(tag);
      node.className = cls;
      if (text) node.textContent = text;
      parent.appendChild(node);
      return node;
    }

    var SVG_NS = "http://www.w3.org/2000/svg";
    var ICONS = {
      goggles: [
        { t: "path", d: "M3 11.5C3 9.2 4.8 7.5 7 7.5h10c2.2 0 4 1.7 4 4v2.2c0 2-1.6 3.5-3.6 3.5-1.6 0-2.7-.8-3.8-2-.9-.9-2.3-.9-3.2 0-1.1 1.2-2.2 2-3.8 2C4.6 17.2 3 15.7 3 13.7z", f: 1 },
        { t: "path", d: "M7 13.5l2.5-2.6 2.1 2 2.4-2.4 2.5 3" }
      ],
      snowflake: [
        { t: "path", d: "M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" },
        { t: "path", d: "M9.5 5l2.5 2 2.5-2M9.5 19l2.5-2 2.5 2M5 10.6l2.3-1.2-.5-2.5M19 13.4l-2.3 1.2.5 2.5M19 10.6l-2.3-1.2.5-2.5M5 13.4l2.3 1.2-.5 2.5" },
        { t: "circle", cx: 12, cy: 12, r: 2.2, f: 1 }
      ],
      pineStar: [
        { t: "path", d: "M10.5 6L5.5 13.5h3.2L4.8 19h11.4l-3.9-5.5h3.2z", f: 1 },
        { t: "path", d: "M10.5 19v2.5M17.5 4.2l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" }
      ],
      slopeEasy: [
        { t: "circle", cx: 7.5, cy: 8, r: 3.2, f: 1 },
        { t: "path", d: "M3 18.5C7 18.5 10 15 14 13.5c2.4-.9 4.5-1 7-1" },
        { t: "path", d: "M16.5 6.5v6M16.5 6.5l3.5 1.3-3.5 1.4" }
      ],
      sTurn: [
        { t: "path", d: "M16 4c-5.5 0-8 2.2-8 4.4 0 2.5 8 2.6 8 5.4 0 2.6-4.5 5.2-10 6.2" },
        { t: "circle", cx: 16, cy: 4, r: 1.8, f: 1 },
        { t: "path", d: "M9.5 17.8L6 20l2.8-3.8" }
      ],
      doubleDiamond: [
        { t: "path", d: "M8.2 5.5L13 12l-4.8 6.5L3.4 12z", f: 1 },
        { t: "path", d: "M15.8 5.5L20.6 12l-4.8 6.5L11 12z", f: 1 }
      ],
      boardSolid: [
        { t: "path", d: "M15.6 4.4c1.5-1.5 3.6-1.4 4.5-.5.9.9 1 3-.5 4.5L8.4 19.6c-1.5 1.5-3.6 1.4-4.5.5-.9-.9-1-3 .5-4.5z", f: 1 },
        { t: "path", d: "M8.2 12.6l3.2 3.2M12.6 8.2l3.2 3.2" }
      ],
      boardSplit: [
        { t: "path", d: "M10.2 3.5C7.8 3.8 6.5 5.8 6.5 8.5v7c0 2.7 1.3 4.7 3.7 5z", f: 1 },
        { t: "path", d: "M13.8 3.5c2.4.3 3.7 2.3 3.7 5v7c0 2.7-1.3 4.7-3.7 5z", f: 1 },
        { t: "path", d: "M12 4.5v15" }
      ],
      carveArc: [
        { t: "path", d: "M4.5 19.5C6.5 11.5 12 6.2 19.5 4.5" },
        { t: "path", d: "M8.5 20C10.5 14 14.5 10 20 8.5" },
        { t: "path", d: "M15.5 4.2l4 .3-1.6 3.7" }
      ],
      steepPeak: [
        { t: "path", d: "M3 19.5L10.5 5l4.2 7.2 2.3-3.4L21 19.5z", f: 1 },
        { t: "path", d: "M10.5 5l-1 5 2.6 1.5-1.8 4" }
      ],
      mountainPine: [
        { t: "path", d: "M3 19l6.5-11.5L14 14l2.5-3.8L21 19z", f: 1 },
        { t: "path", d: "M7.5 11.2l2 1.2 2.1-1.3" }
      ],
      parkJump: [
        { t: "path", d: "M3.5 18.5h6.5l4-5.5v5.5h6.5", f: 1 },
        { t: "path", d: "M5 12.5C8 7.5 13 6 18 8.2" },
        { t: "path", d: "M17.5 4.5l.7 1.7 1.7.7-1.7.7-.7 1.7-.7-1.7-1.7-.7 1.7-.7z" }
      ],
      powderWave: [
        { t: "path", d: "M3.5 16.5C5 10.5 9.8 6 15.2 6c2.6 0 4.3 1.5 4.3 3.4 0 1.8-1.4 3-3.1 3-1.4 0-2.3-.9-2.3-2 0-1 .7-1.6 1.5-1.8-3.2.2-5.7 2.8-6.4 6.4 3.4-1.2 7-.5 10.8 1.5z", f: 1 },
        { t: "path", d: "M3.5 19.5c4.5-1 10.5-1 17 0" }
      ],
      compass: [
        { t: "circle", cx: 12, cy: 12, r: 8.5 },
        { t: "path", d: "M15.8 8.2l-2.3 5.3-5.3 2.3 2.3-5.3z", f: 1 }
      ],
      pisteGate: [
        { t: "path", d: "M4 19L10.5 5M20 19L13.5 5" },
        { t: "path", d: "M8.8 14.5h6.4M10.2 10.5h3.6" },
        { t: "circle", cx: 12, cy: 7.2, r: 1.4, f: 1 }
      ],
      dialBal: [
        { t: "path", d: "M4.5 16.5a8.5 8.5 0 0 1 15 0", f: 1 },
        { t: "path", d: "M12 16.5V8.5M4.5 16.5h15" },
        { t: "circle", cx: 12, cy: 16.5, r: 1.8, f: 1 }
      ],
      agileTurn: [
        { t: "path", d: "M7.5 5.5l-3.5 3.5 3.5 3.5M4 9h10.5a4.5 4.5 0 0 1 0 9H11" },
        { t: "path", d: "M16.5 14.5l3.5 3.5-3.5 3.5" }
      ],
      speedArrow: [
        { t: "path", d: "M5 17.5L12 5.5l7 12-7-3.2z", f: 1 },
        { t: "path", d: "M12 5.5v8.8" }
      ]
    };

    function visualFor(key, optId) {
      if (key === "who") {
        return {
          male: { theme: "qt-ice", icon: "goggles" },
          female: { theme: "qt-rose", icon: "snowflake" },
          kid: { theme: "qt-amber", icon: "pineStar" }
        }[optId] || { theme: "qt-ice", icon: "compass" };
      }
      if (key === "level") {
        return {
          new: { theme: "qt-mint", icon: "slopeEasy" },
          mid: { theme: "qt-ice", icon: "sTurn" },
          pro: { theme: "qt-coral", icon: "doubleDiamond" }
        }[optId] || { theme: "qt-ice", icon: "sTurn" };
      }
      if (key === "split") {
        return optId === "yes"
          ? { theme: "qt-amber", icon: "boardSplit" }
          : { theme: "qt-ice", icon: "boardSolid" };
      }
      if (key === "terrain") {
        if (optId === "carve" && answers.split === "yes") return { theme: "qt-amber", icon: "steepPeak" };
        return {
          carve: { theme: "qt-coral", icon: "carveArc" },
          freeride: { theme: "qt-mint", icon: "mountainPine" },
          park: { theme: "qt-violet", icon: "parkJump" },
          surf: { theme: "qt-aqua", icon: "powderWave" },
          all: { theme: "qt-amber", icon: "compass" },
          piste: { theme: "qt-mint", icon: "pisteGate" }
        }[optId] || { theme: "qt-ice", icon: "compass" };
      }
      if (key === "pref") {
        return {
          none: { theme: "qt-ice", icon: "dialBal" },
          short: { theme: "qt-mint", icon: "agileTurn" },
          long: { theme: "qt-coral", icon: "speedArrow" }
        }[optId] || { theme: "qt-ice", icon: "dialBal" };
      }
      return { theme: "qt-ice", icon: "compass" };
    }

    function appendSvg(parent, specs) {
      var svg = document.createElementNS(SVG_NS, "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("aria-hidden", "true");
      for (var i = 0; i < specs.length; i++) {
        var sp = specs[i];
        var el = document.createElementNS(SVG_NS, sp.t);
        if (sp.d) el.setAttribute("d", sp.d);
        if (sp.cx != null) el.setAttribute("cx", String(sp.cx));
        if (sp.cy != null) el.setAttribute("cy", String(sp.cy));
        if (sp.r != null) el.setAttribute("r", String(sp.r));
        if (sp.f) {
          el.setAttribute("fill", "currentColor");
          el.setAttribute("fill-opacity", "0.20");
        }
        svg.appendChild(el);
      }
      parent.appendChild(svg);
    }

    function startAnswers(who) {
      if (who === 'kid') return {};
      const saved = rider.profile();
      return saved ? Object.assign({ prefilled: true }, saved) : {};
    }

    function initialTerrain(split) {
      const choices = split ? ['all', 'freeride', 'steep'] : ['carve', 'freeride', 'park', 'surf', 'all'];
      if (!choices.includes(answers.style)) return null;
      return answers.style === 'steep' ? 'carve' : answers.style;
    }

    function answer(key, value) {
      if (key === 'who' && answers.who !== value) answers = startAnswers(value);
      if (key === 'split' && answers.split !== value) answers.terrain = initialTerrain(value === 'yes');
      answers[key] = value;
      if (++index < questions().length) { render(); return; }
      close();
      var split = answers.split === "yes";
      var style = split && answers.terrain === "carve" ? "steep" : styles[answers.terrain];
      if (answers.who === 'kid') rider.startGuest();
      finish({ H: answers.H, W: answers.W, EU: answers.EU, pref: answers.pref || 'none',
        setup: answers.setup || null, stanceDir: answers.stanceDir || 'regular',
        level: answers.level, style: style }, audience[answers.who], split, answers.terrain);
    }

    function numeric(q) {
      var form = element(body, "form", "quiz-number");
      var label = element(form, "label", "quiz-value");
      var field = element(label, "input", "quiz-input");
      field.type = "number";
      field.required = true;
      field.id = `quiz${q.key}`;
      field.setAttribute("aria-label", q.title);
      field.setAttribute("inputmode", q.step === 1 ? "numeric" : "decimal");
      field.min = q.min;
      field.max = q.max;
      field.step = q.step;
      field.placeholder = `${q.min}–${q.max}`;
      field.value = answers[q.key] || "";
      element(label, "span", "quiz-unit", q.unit);
      element(form, "button", "btn-primary", "下一题").type = "submit";
      if (q.key === 'H' && answers.prefilled) element(form, 'p', 'qq-sub', '已带入我的档案，逐题调整只影响本次选板。');
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        if (field.checkValidity()) answer(q.key, Number(field.value));
      });
    }

    function boots() {
      var box = element(body, "div", "quiz-number");
      var select = element(box, "select", "select");
      select.id = "quizEU";
      select.setAttribute("aria-label", "雪鞋欧码");
      element(select, "option", "", "请选择 EU 鞋码").value = "";
      for (let eu = 24; eu <= 50; eu += 0.5) element(select, "option", "", `EU ${eu}`).value = eu;
      select.value = answers.EU || "";
      var next = element(box, "button", "btn-primary", "下一题");
      next.disabled = !select.value;
      select.addEventListener("change", function () { next.disabled = !select.value; });
      next.addEventListener("click", function () { if (select.value) answer("EU", Number(select.value)); });
      element(box, "button", "btn-ghost", "不确定，跳过").addEventListener("click", function () { answer("EU", null); });
    }

    function render() {
      var steps = questions(), q = steps[index];
      $("quizProgress").innerHTML = "";
      for (let i = 0; i < steps.length; i++) {
        const dot = element($("quizProgress"), "span", "qp");
        if (i <= index) dot.classList.add(i === index ? "is-on" : "is-done");
      }
      $("quizCount").textContent = `${index + 1}/${steps.length}`;
      $("quizPrev").disabled = index === 0;
      body.innerHTML = "";
      body.scrollTop = 0;
      element(body, "h2", "qq-title", q.title);
      if (q.hint) element(body, "p", "qq-sub", q.hint);
      if (q.unit) return numeric(q);
      if (q.key === "EU") return boots();
      var box = element(body, "div", "quiz-opts");
      for (const option of q.choices) {
        const vis = visualFor(q.key, option[0]);
        const selected = answers[q.key] === option[0];
        const button = element(box, "button", "qopt " + vis.theme + (selected ? " is-on" : ""));
        button.type = "button";
        button.setAttribute("data-opt-id", option[0]);
        const iconBox = element(button, "span", "qopt-icon");
        appendSvg(iconBox, ICONS[vis.icon] || ICONS.compass);
        const text = element(button, "span", "qopt-main");
        element(text, "span", "qopt-label", option[1]);
        element(text, "span", "qopt-sub", option[2]);
        const end = element(button, "span", "qopt-end");
        appendSvg(end, selected ? [{ t: "path", d: "M5 12.5l4.5 4.5L19 7.5" }] : [{ t: "path", d: "M9.5 6.5l5.5 5.5-5.5 5.5" }]);
        button.addEventListener("click", function () { answer(q.key, option[0]); });
      }
    }

    function open() {
      answers = {};
      index = 0;
      document.querySelector('.quiz-brand').textContent = rider.guest() ? '帮别人选板 · 不记入历史' : 'JONES 本命板小测试';
      $("quizView").classList.add("is-open");
      render();
    }
    function close() { $("quizView").classList.remove("is-open"); }
    $("quizEntry").addEventListener("click", open);
    $("quizRetest").addEventListener("click", open);
    $("quizClose").addEventListener("click", close);
    $("quizPrev").addEventListener("click", function () { if (index) { index--; render(); } });
  };
})(window);
