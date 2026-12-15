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
          ["male", rider.guest() ? "男款" : "我自己（男）", "男款和通用款"], ["female", rider.guest() ? "女款" : "我自己（女）", "女款和通用款"], ["kid", "给孩子挑", "单独填写，不记入个人历史", "儿童及青少年"]
        ] },
        { key: "H", title: kid ? "孩子现在多高？" : "你的身高是多少？", unit: "cm", min: 75, max: 205, step: 1,
          hint: kid ? "儿童按当前体重选码，身高仅作记录。" : "身高只用于微调部分板型的长度。" },
        { key: "W", title: kid ? "孩子现在多重？" : "你的体重是多少？", unit: "kg", min: 10, max: 150, step: 0.1,
          hint: "按实际体重选码，支持一位小数。" },
        { key: "EU", title: "雪鞋穿多大码？", hint: "按雪鞋标签选欧码，支持半码。不确定时可以跳过。" },
        { key: "level", title: "目前的滑行水平如何？", choices: [
          ["new", "入门", "正在学习控速和换刃"], ["mid", "进阶", "转弯连贯，适应不同雪道"], ["pro", "高阶", "控速自如，能应对复杂地形"]
        ] },
        { key: "split", title: "需要分离板吗？", choices: [
          ["no", "普通单板", "以雪场缆车滑行为主"], ["yes", "分离板", "需要拆板登山，再合板滑行"]
        ] },
        { key: "terrain", title: "最常在哪里滑？", choices: terrains(kid) }
      ];
      if (!kid) steps.push({ key: "pref", title: "更喜欢怎样的操控感？", choices: [
        ["none", "均衡", "按滑行水平选择合适尺码"], ["short", "灵活", "短弯、平花和快速转向"], ["long", "稳定", "高速长弯或大跳台落地"]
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

    function addIndicator(button, selected) {
      const icon = element(button, "span", "qopt-icon");
      const ns = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(ns, "svg");
      const path = document.createElementNS(ns, "path");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("aria-hidden", "true");
      path.setAttribute("d", selected ? "M5 12.5l4.5 4.5L19 7.5" : "M9 6l6 6-6 6");
      svg.appendChild(path);
      icon.appendChild(svg);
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
      const box = element(body, "div", "quiz-opts quiz-" + q.key);
      if (q.key === "terrain" && answers.split === "yes") box.classList.add("is-split");
      for (const [id, label, description, note] of q.choices) {
        const selected = answers[q.key] === id;
        const button = element(box, "button", selected ? "qopt is-on" : "qopt");
        button.type = "button";
        button.setAttribute("data-opt-id", id);
        button.setAttribute("aria-pressed", String(selected));
        const text = element(button, "span", "qopt-main");
        const title = element(text, "span", "qopt-label", label);
        if (note) element(title, "small", "qopt-note", note);
        element(text, "span", "qopt-sub", description);
        addIndicator(button, selected);
        button.addEventListener("click", function () { answer(q.key, id); });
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
