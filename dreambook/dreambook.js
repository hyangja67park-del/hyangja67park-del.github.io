/* ==========================================================================
   2027 드림북 빌더   dreambook/dreambook.js

   하는 일
     · 모든 칸을 localStorage(dreambook2027_v1)에 자동 저장 (400ms 뒤)
     · 매월 20%(전월 대비 ×1.2) 목표 계산 · 월별/분기별 제안값 · 주간/월간 합계 · 완성도
     · STEP 6 결단문 자동 완성 + 복사
     · 드림북(인쇄용 책) 만들기 — 빈칸은 밑줄로
   서버 없음. 이 브라우저 밖으로 나가는 자료는 없습니다.
   ========================================================================== */
(function () {
  "use strict";

  var KEY = "dreambook2027_v1";
  var KEY_UI = "dreambook2027_v1.ui";

  var data = {};
  var savedAt = 0;
  var saveTimer = null;

  var LEGS = [
    { n: 1, name: "1레그", sub: "주력", leaderPh: "리더 이름", curPh: "예: 오너 · 60만 HP", goalPh: "예: 로열 오너 · 90만 HP" },
    { n: 2, name: "2레그", sub: "", leaderPh: "리더 이름", curPh: "예: 오너 · 40만 HP", goalPh: "예: 오너 · 60만 HP" },
    { n: 3, name: "3레그", sub: "", leaderPh: "리더 이름", curPh: "직급 / HP", goalPh: "직급 / HP" },
    { n: 4, name: "4레그", sub: "육성", leaderPh: "리더 이름", curPh: "직급 / HP", goalPh: "직급 / HP" },
    { n: 5, name: "비독립", sub: "사이드", leaderPh: "신규 소비자 / 사업자", curPh: "직급 / HP", goalPh: "예: 20만 HP" }
  ];

  var QUARTERS = [
    { n: 1, label: "1분기", period: "1~3월", endMonth: 3 },
    { n: 2, label: "2분기", period: "4~6월", endMonth: 6 },
    { n: 3, label: "3분기", period: "7~9월", endMonth: 9 },
    { n: 4, label: "4분기", period: "10~12월", endMonth: 12 }
  ];

  /* 목표는 ‘1년에 20%’가 아니라 ‘매월 20%’입니다.
     2026년 12월이 1,000만 HP라면 → 2027년 1월 1,200만 → 2월 1,440만 … 12월 8,916만.
     매월 전월 대비 ×1.2 로 12개월을 이어 갑니다. */
  var GROWTH = 1.2;
  var GROWTH_MONTHS = 12;

  var S5_KEYS = [
    "s5_book_min", "s5_media", "s5_allproduct", "s5_stp", "s5_new", "s5_attend",
    "s5_partners", "s5_call", "s5_face_day", "s5_consumers", "s5_list"
  ];

  var SCREENS = [
    "screen-intro", "screen-step1", "screen-step2", "screen-step3",
    "screen-step4", "screen-step5", "screen-step6", "screen-year", "screen-book"
  ];

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function esc(s) {
    return String(s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function raw(k) { return String(data[k] == null ? "" : data[k]).trim(); }
  function isFilled(k) {
    var v = data[k];
    if (typeof v === "boolean") return v;
    return String(v == null ? "" : v).trim() !== "";
  }
  function num(v) {
    var n = parseFloat(String(v == null ? "" : v).replace(/[^0-9.\-]/g, ""));
    return isFinite(n) ? n : 0;
  }
  function fmtNum(x) {
    var r = Math.round(x * 10) / 10;
    return (Number.isInteger(r) ? String(r) : r.toFixed(1)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }
  function fmtPct(x) {
    var r = Math.round(x * 10) / 10;
    var s = (Number.isInteger(r) ? String(r) : r.toFixed(1)) + "%";
    return (r > 0 ? "+" : "") + s;
  }

  /* 매월 20% 계산 도우미 */
  function growthPow(steps) { return Math.pow(GROWTH, steps); }
  function decFromNow(now) { return now * growthPow(GROWTH_MONTHS); }
  function hpAtMonth(decTarget, m) { return decTarget / growthPow(GROWTH_MONTHS - m); }
  function chainDec() {
    var tgt = num(data.s2_hp_target);
    if (tgt > 0) return tgt;
    var now = num(data.s2_hp_now);
    return now > 0 ? decFromNow(now) : 0;
  }

  /* ── 화면 만들기: STEP 3 · STEP 4 · 연간목표표 ─────────────────────── */
  function buildLegs() {
    var wrap = $("#legGrid");
    if (!wrap) return;
    LEGS.forEach(function (leg) {
      var card = document.createElement("article");
      card.className = "legcard" + (leg.n === 5 ? " legcard--side" : "");
      card.innerHTML =
        '<h3 class="legcard-h"><span class="legno">' + leg.name + "</span>" +
        (leg.sub ? '<span class="legsub">' + leg.sub + "</span>" : "") + "</h3>" +
        '<label class="f"><span class="fl">핵심 리더명</span>' +
        '<input class="input" type="text" autocomplete="off" data-k="s3_' + leg.n + '_leader" placeholder="' + leg.leaderPh + '"></label>' +
        '<label class="f"><span class="fl">현재 직급 / HP</span>' +
        '<input class="input" type="text" autocomplete="off" data-k="s3_' + leg.n + '_cur" placeholder="' + leg.curPh + '"></label>' +
        '<label class="f"><span class="fl">2027 목표 직급 / HP</span>' +
        '<input class="input" type="text" autocomplete="off" data-k="s3_' + leg.n + '_goal" placeholder="' + leg.goalPh + '"></label>';
      wrap.appendChild(card);
    });
  }

  function buildQuarters() {
    var wrap = $("#quarterList");
    if (!wrap) return;
    QUARTERS.forEach(function (q) {
      var card = document.createElement("article");
      card.className = "qcard";
      card.innerHTML =
        '<h3 class="qcard-h"><b>' + q.label + '</b><span class="qcard-period">' + q.period + "</span>" +
        '<span class="qsug" id="qsug' + q.n + '"><span class="qsug-text">제안값 —</span>' +
        '<button type="button" class="chip" data-fillq="s4_q' + q.n + '_hp" data-qend="' + q.endMonth + '" hidden>넣기</button></span></h3>' +
        '<label class="f"><span class="fl">목표 핀(Pin) 및 매출(HP)</span>' +
        '<input class="input" type="text" autocomplete="off" data-k="s4_q' + q.n + '_hp" placeholder="예: 2레그 오너 2명 · 월 84만 HP"></label>' +
        '<label class="f"><span class="fl">핵심 실행 전략 <span class="fl-note">(비전파정, 아카데미, 53235 후원 등)</span></span>' +
        '<textarea class="input ta" rows="2" data-k="s4_q' + q.n + '_strategy" placeholder="이 분기에 반드시 해 둘 일"></textarea></label>';
      wrap.appendChild(card);
    });
  }

  var yearLeg = 1;
  var yearNarrow = null;

  function isNarrow() { return window.innerWidth < 900; }

  function buildYear() {
    var table = $("#yearTable");
    if (!table) return;
    var narrow = isNarrow();
    var legs = narrow ? LEGS.filter(function (l) { return l.n === yearLeg; }) : LEGS;
    var colW = narrow ? 92 : 108;

    var cg = '<colgroup><col style="width:' + (narrow ? 54 : 60) + 'px">';
    legs.forEach(function () {
      for (var k = 0; k < 3; k++) cg += '<col style="width:' + colW + 'px">';
    });
    cg += "</colgroup>";

    var head = '<thead><tr><th rowspan="2">월</th>';
    legs.forEach(function (leg) {
      head += '<th colspan="3">' + leg.name + (leg.sub ? " · " + leg.sub : "") + "</th>";
    });
    head += "</tr><tr>";
    legs.forEach(function () { head += "<th>직급</th><th>매출</th><th>세미나</th>"; });
    head += "</tr></thead><tbody>";
    var rows = "";
    for (var m = 1; m <= 12; m++) {
      rows += '<tr><th scope="row">' + m + "월</th>";
      legs.forEach(function (leg) {
        ["grade", "sales", "seminar"].forEach(function (f) {
          var label = m + "월 " + leg.name + " " + (f === "grade" ? "직급" : f === "sales" ? "매출" : "세미나");
          rows += '<td><input class="yk" type="text" autocomplete="off" data-k="y_' + m + "_" + leg.n + "_" + f +
            '" aria-label="' + label + '"></td>';
        });
      });
      rows += "</tr>";
    }
    table.innerHTML = cg + head + rows + "</tbody>";
    yearNarrow = narrow;

    var pick = $("#legPick");
    if (pick) {
      $$("[data-leg]", pick).forEach(function (b) {
        b.setAttribute("aria-pressed", b.getAttribute("data-leg") === String(yearLeg) ? "true" : "false");
      });
    }

    var me = $("#yearMe");
    if (!me) return;
    var mcol = narrow
      ? '<colgroup><col style="width:52px"><col style="width:72px"><col style="width:72px"><col style="width:72px"><col style="width:73px"></colgroup>'
      : '<colgroup><col style="width:60px"><col style="width:175px"><col style="width:175px"><col style="width:175px"><col style="width:175px"></colgroup>';
    var mh = '<thead><tr><th>월</th><th>개인매출</th><th>총매출</th><th>직급</th><th>세미나<br>(인원/레그)</th></tr></thead><tbody>';
    var mr = "";
    for (var i = 1; i <= 12; i++) {
      mr += '<tr><th scope="row">' + i + "월</th>";
      [["me", "개인매출"], ["total", "총매출"], ["grade", "직급"], ["seminar", "세미나"]].forEach(function (f) {
        mr += '<td><input class="yk" type="text" autocomplete="off" data-k="n_' + i + "_" + f[0] +
          '" aria-label="' + i + "월 " + f[1] + '"></td>';
      });
      mr += "</tr>";
    }
    me.innerHTML = mcol + mh + mr + "</tbody>";
  }

  /* ── 저장 ──────────────────────────────────────────────────────────── */
  function load() {
    try {
      var rawStr = localStorage.getItem(KEY);
      if (!rawStr) return;
      var o = JSON.parse(rawStr);
      if (o && o.fields && typeof o.fields === "object") {
        Object.keys(o.fields).forEach(function (k) { data[k] = o.fields[k]; });
      }
      if (o && o.savedAt) savedAt = o.savedAt;
    } catch (e) { /* 저장이 막힌 브라우저 */ }
  }

  function applyToDOM() {
    $$("[data-k]").forEach(function (el) {
      var k = el.getAttribute("data-k");
      if (!(k in data)) return;
      if (el.type === "checkbox") el.checked = !!data[k];
      else el.value = data[k];
    });
  }

  function timeLabel(ts) {
    try {
      return new Date(ts).toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" });
    } catch (e) {
      var d = new Date(ts);
      var h = d.getHours() % 12 || 12;
      return (d.getHours() < 12 ? "오전 " : "오후 ") + h + ":" + ("0" + d.getMinutes()).slice(-2);
    }
  }

  function setStatus(kind) {
    var box = $(".bottombar .save");
    var text = $("#saveText");
    if (!text) return;
    box.classList.toggle("is-saving", kind === "saving");
    if (kind === "saving") text.textContent = "저장 중…";
    else if (kind === "error") text.textContent = "이 브라우저에서는 자동 저장이 막혀 있습니다";
    else if (kind === "saved") text.textContent = "저장됨 · " + timeLabel(savedAt);
    else text.textContent = "자동 저장 켜짐";
  }

  function scheduleSave() {
    setStatus("saving");
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 400);
  }

  function saveNow() {
    clearTimeout(saveTimer);
    saveTimer = null;
    try {
      savedAt = Date.now();
      localStorage.setItem(KEY, JSON.stringify({ v: 1, fields: data, savedAt: savedAt }));
      setStatus("saved");
    } catch (e) {
      setStatus("error");
    }
  }

  function saveUI() {
    try {
      localStorage.setItem(KEY_UI, JSON.stringify({ screen: cur, font: document.documentElement.getAttribute("data-fs") }));
    } catch (e) { /* 무시 */ }
  }

  /* ── 계산 · 표시 ───────────────────────────────────────────────────── */
  function updateReadback() {
    var el = $("#rbGrade");
    if (!el) return;
    var m = raw("s2_month") || "__";
    var g = raw("s2_grade") || "______";
    el.innerHTML = "2027년 <b>" + esc(m) + "</b>월 [ <b>" + esc(g) + "</b> ] 직급 달성 및 안정적 유지";
  }

  function moneyBlock(cfg) {
    var now = num(data[cfg.nowK]);
    var tgt = num(data[cfg.targetK]);
    var textEl = $(cfg.textEl);
    var btn = $(cfg.btnEl);
    var badge = $(cfg.badgeEl);
    var dec = cfg.compound ? decFromNow(now) : now * GROWTH;

    if (btn) btn.hidden = !(now > 0);
    if (textEl) {
      if (now > 0) {
        if (cfg.compound) {
          textEl.innerHTML = "매월 20%씩 12개월 → 12월 <b>" + fmtNum(dec) + cfg.unit + "</b>" +
            " <span class=\"sug-hint\">(1월 " + fmtNum(dec / growthPow(GROWTH_MONTHS - 1)) + cfg.unit + ")</span>";
        } else {
          textEl.innerHTML = "120% 제안: <b>" + fmtNum(dec) + cfg.unit + "</b>";
        }
      } else {
        textEl.textContent = cfg.emptySuggest;
      }
    }

    if (!badge) return;
    badge.classList.remove("is-ok", "is-warn");

    if (tgt <= 0 && now <= 0) {
      badge.textContent = cfg.emptyBadge;
      return;
    }
    if (tgt > 0 && now <= 0) {
      badge.innerHTML = "12월 목표는 <b>" + fmtNum(tgt) + cfg.unit + "</b>입니다. 현재 값을 적으면 매월 몇 %씩 성장해야 하는지 계산해 드립니다.";
      return;
    }
    if (tgt <= 0 && now > 0) {
      badge.innerHTML = cfg.compound
        ? "매월 20% 기준 12월 목표는 <b>" + fmtNum(dec) + cfg.unit + "</b>입니다. ‘이 값 넣기’를 누르면 채워집니다."
        : "120% 제안은 <b>" + fmtNum(dec) + cfg.unit + "</b>입니다. 목표 칸에 적어 성장률을 확인해 보세요.";
      return;
    }

    if (!cfg.compound) {
      var g1 = (tgt / now - 1) * 100;
      if (g1 >= 19.95) {
        badge.classList.add("is-ok");
        badge.innerHTML = "✓ <b>" + fmtPct(g1) + " 성장</b> — 120% 기준(+20%)을 넘었습니다.";
      } else {
        badge.classList.add("is-warn");
        badge.innerHTML = "▲ <b>" + fmtPct(g1) + " 성장</b> — 120% 기준(+20%)보다 " + fmtNum(20 - g1) + "p 낮습니다.";
      }
      return;
    }

    /* 매월 성장률 = (12월 목표 ÷ 이번 달)^(1/12) − 1 */
    var gm = (Math.pow(tgt / now, 1 / GROWTH_MONTHS) - 1) * 100;
    if (gm >= 19.9) {
      badge.classList.add("is-ok");
      badge.innerHTML = "✓ <b>매월 " + fmtPct(gm) + " 성장</b> — 매월 20% 기준을 넘었습니다. 이대로면 12월 도착점에 닿습니다.";
    } else {
      badge.classList.add("is-warn");
      badge.innerHTML = "▲ <b>매월 " + fmtPct(gm) + " 성장</b> — 20%보다 " + fmtNum(20 - gm) +
        "p 낮습니다. 12월 목표를 <b>" + fmtNum(dec) + cfg.unit + "</b>로 올려 보세요.";
    }
  }

  function updateMoney() {
    moneyBlock({
      nowK: "s2_hp_now", targetK: "s2_hp_target", unit: "만 HP", compound: true,
      textEl: "#hpSugText", btnEl: '[data-fill120="s2_hp_target"]', badgeEl: "#hpBadge",
      emptySuggest: "현재 월 HP를 적으면 매월 20%씩 12개월 목표를 계산해 드립니다.",
      emptyBadge: "현재와 목표를 적으면 매월 성장률을 계산해 드립니다."
    });
    moneyBlock({
      nowK: "s2_income_now", targetK: "s2_income", unit: "만 원", compound: true,
      textEl: "#incomeSugText", btnEl: '[data-fill120="s2_income"]', badgeEl: "#incomeBadge",
      emptySuggest: "현재 수입을 적으면 매월 20%씩 12개월 목표를 함께 계산해 드립니다.",
      emptyBadge: "현재와 목표를 적으면 매월 성장률을 계산해 드립니다."
    });
  }

  function updateQuarters() {
    var dec = chainDec();
    var fromNow = !(num(data.s2_hp_target) > 0) && dec > 0;
    var recap = $("#targetRecap");
    if (recap) {
      recap.hidden = dec <= 0;
      var valEl = $("#recapHp");
      if (valEl) valEl.textContent = dec > 0 ? fmtNum(dec) + "만 HP" : "—";
      var noteEl = $("#recapNote");
      if (noteEl) {
        noteEl.textContent = fromNow
          ? "현재 월 HP에서 매월 20%씩 12개월 계산한 도착점입니다 · 제안값(수정 가능)"
          : "이 도착점에서 매월 20%씩 거꾸로 내려온 제안값입니다 · 제안값(수정 가능)";
      }
    }
    QUARTERS.forEach(function (q) {
      var box = $("#qsug" + q.n);
      if (!box) return;
      var textEl = box.querySelector(".qsug-text");
      var btn = box.querySelector(".chip");
      if (dec > 0) {
        if (textEl) textEl.innerHTML = "제안 <b>" + fmtNum(hpAtMonth(dec, q.endMonth)) + "만 HP</b> · " + q.endMonth + "월 말";
        if (btn) btn.hidden = false;
      } else {
        if (textEl) textEl.textContent = "제안값 —";
        if (btn) btn.hidden = true;
      }
    });
  }

  function renderMonthTable() {
    var table = $("#monthTable");
    if (!table) return;
    var dec = chainDec();
    var now = num(data.s2_hp_now);
    var block = $("#monthBlock");
    if (block) block.hidden = dec <= 0;
    var note = $("#monthNote");
    if (note) {
      if (dec <= 0) note.textContent = "";
      else if (now > 0 && num(data.s2_hp_target) <= 0) {
        note.innerHTML = "이번 달(2026년 12월) <b>" + fmtNum(now) + "만 HP</b>에서 매월 20%씩 키운 값입니다.";
      } else {
        note.innerHTML = "12월 도착점 <b>" + fmtNum(dec) + "만 HP</b>에서 매월 20%씩 거꾸로 내려온 값입니다.";
      }
    }
    if (dec <= 0) { table.innerHTML = ""; return; }
    var rows = '<thead><tr><th scope="col">월</th><th scope="col">목표 HP</th><th scope="col">전월 대비</th></tr></thead><tbody>';
    for (var m = 1; m <= 12; m++) {
      rows += '<tr' + (m === 12 ? ' class="is-dest"' : "") + '><th scope="row">' + m + "월</th><td>" +
        fmtNum(hpAtMonth(dec, m)) + '만</td><td class="mt-rate">+20%</td></tr>';
    }
    rows += "</tbody>";
    table.innerHTML = rows;
  }

  /* 연간목표표 ‘나 (개인) > 총매출’을 매월 20% 제안값으로 채웁니다.
     이미 적어 둔 값이 있으면 먼저 물어보고, 넣은 뒤에도 칸마다 고칠 수 있습니다. */
  function fillYearTotals() {
    var dec = chainDec();
    var note = $("#fillYearNote");
    if (dec <= 0) {
      if (note) note.textContent = "STEP 2에 현재 월 HP나 12월 목표를 먼저 적어 주세요.";
      return;
    }
    var pairs = [];
    for (var m = 1; m <= 12; m++) {
      pairs.push(["n_" + m + "_total", fmtNum(hpAtMonth(dec, m)) + "만"]);
    }
    var hasAny = pairs.some(function (p) { return raw(p[0]) !== ""; });
    if (hasAny) {
      var ok = window.confirm("이미 적어 둔 총매출 값이 있습니다.\n매월 20% 제안값으로 바꿀까요?");
      if (!ok) return;
    }
    pairs.forEach(function (p) { data[p[0]] = p[1]; });
    scheduleSave();
    applyToDOM();
    updateAll();
    if (note) note.textContent = "매월 20% 기준 12개월 값을 총매출에 넣었습니다. 칸에서 직접 고칠 수 있습니다.";
  }

  /* 예전 ‘1년 120%’ 계산값을 매월 20% 기준으로 한 번만 옮깁니다.
     예전 자동 계산값(현재 × 1.2)과 같은 때만 바꾸므로, 직접 적은 값은 건드리지 않습니다. */
  function migrateOld120() {
    if (data.mig20) return;
    var changed = false;
    [["s2_hp_now", "s2_hp_target"], ["s2_income_now", "s2_income"]].forEach(function (p) {
      var now = num(data[p[0]]);
      var tgt = num(data[p[1]]);
      if (now > 0 && tgt > 0 &&
          Math.abs(tgt - now * GROWTH) <= 0.51 &&
          Math.abs(tgt - decFromNow(now)) > 0.51) {
        data[p[1] + "_prev120"] = data[p[1]];
        data[p[1]] = String(Math.round(decFromNow(now)));
        changed = true;
      }
    });
    data.mig20 = 1;
    if (changed) {
      var n = $("#migNote");
      if (n) n.hidden = false;
      saveNow();
    }
  }

  function minLabel(mins) {
    if (mins <= 0) return "0분";
    var h = Math.floor(mins / 60);
    var m = Math.round(mins % 60);
    return h > 0 ? h + "시간" + (m ? " " + m + "분" : "") : m + "분";
  }

  function updateStep5() {
    var line = $("#sumLine");
    var book = num(data.s5_book_min);
    var media = num(data.s5_media);
    if (line) {
      if (book <= 0 && media <= 0) {
        line.innerHTML = "숫자를 적으면 주간·월간 합계가 나옵니다.";
      } else {
        line.innerHTML =
          "책 읽기 — 주 <b>" + fmtNum(book * 7) + "분</b> (" + minLabel(book * 7) + ") · 월 <b>" + fmtNum(book * 30) + "분</b> (" + minLabel(book * 30) + ")<br>" +
          "미디어 — 주 <b>" + fmtNum(media * 7) + "편</b> · 월 <b>" + fmtNum(media * 30) + "편</b>";
      }
    }
    var done = 0;
    S5_KEYS.forEach(function (k) { if (isFilled(k)) done++; });
    var cnt = $("#s5Count");
    if (cnt) cnt.innerHTML = "약속 " + S5_KEYS.length + "개 중 <b>" + done + "개</b> 정함";
    return done;
  }

  function stepDone() {
    var d = [];
    d[0] = ["i_name", "i_team", "i_date", "i_vision"].filter(isFilled).length;
    d[1] = ["s1_grade", "s1_economy", "s1_family", "s1_travel"].filter(isFilled).length;
    d[2] = ["s2_month", "s2_grade", "s2_hp_target", "s2_income"].filter(isFilled).length;
    d[3] = [1, 2, 3, 4, 5].filter(function (n) { return isFilled("s3_" + n + "_leader"); }).length;
    d[4] = [1, 2, 3, 4].filter(function (n) {
      return isFilled("s4_q" + n + "_hp") || isFilled("s4_q" + n + "_strategy");
    }).length;
    d[5] = S5_KEYS.filter(isFilled).length;
    d[6] = ["s6_sign", "s6_sponsor", "s6_day"].filter(isFilled).length;
    return d;
  }

  var TOTAL = 4 + 4 + 4 + 5 + 4 + 11 + 3;

  function updateProgress() {
    var d = stepDone();
    var done = d.reduce(function (a, b) { return a + b; }, 0);
    var pct = Math.round(done / TOTAL * 100);
    var pctEl = $("#progPct");
    var cntEl = $("#progCount");
    var fill = $("#progFill");
    if (pctEl) pctEl.textContent = pct + "%";
    if (cntEl) cntEl.textContent = done + "/" + TOTAL + "칸";
    if (fill) fill.style.width = pct + "%";
    return done;
  }

  function updateOath() {
    var el = $("#oathText");
    if (!el) return;
    var m = raw("s2_month") || "__";
    var g = raw("s2_grade") || "______";
    el.innerHTML = "“나는 어떤 대가를 치르더라도, 무슨 일이 있어도 2027년 <b>" + esc(m) +
      "</b>월 반드시 [ <b>" + esc(g) + "</b> ] 직급을 달성하여, 내 인생과 우리 가문의 역사를 바꾸고 " +
      "그룹의 주인공으로 우뚝 설 것을 엄숙히 결단합니다!”";
  }

  function updateAll() {
    updateReadback();
    updateMoney();
    updateQuarters();
    renderMonthTable();
    updateStep5();
    updateOath();
    updateProgress();
  }

  /* ── 드림북(인쇄용 책) ─────────────────────────────────────────────── */
  function v(k, w) {
    var s = raw(k);
    if (!s) return '<span class="bk-blank" style="min-width:' + (w || 6) + 'em"></span>';
    return '<span class="bk-val-plain">' + esc(s) + "</span>";
  }
  function vUnit(k, w, unit) {
    var s = raw(k);
    if (!s) return '<span class="bk-blank" style="min-width:' + (w || 2) + 'em"></span>' + unit;
    return '<span class="bk-val">' + esc(s) + "</span>" + unit;
  }
  function mark(k) { return data[k] ? "✓" : "&nbsp;"; }
  function cell(text) {
    var s = String(text == null ? "" : text).trim();
    return s ? esc(s) : "&nbsp;";
  }
  function line(html) { return '<span class="bk-cell-line">' + html + "</span>"; }

  function bookCover() {
    var name = raw("i_name");
    var team = raw("i_team");
    var date = raw("i_date") || "2026년 12월 5일 (토)";
    var vision = raw("i_vision");
    return '<div class="bk-page bk-cover">' +
      '<p class="bk-kicker">2026년 12월 5일 포커스데이 특별 워크숍<br>하이리빙 우리 그룹</p>' +
      '<div class="bk-compass" aria-hidden="true">✦</div>' +
      '<p class="bk-year">2027</p>' +
      '<h1 class="bk-title">두 번째 인생을 여는 나침반</h1>' +
      '<p class="bk-sub">연간 목표 설계 워크시트 · 드림북</p>' +
      '<div class="bk-rule"></div>' +
      '<p class="bk-vision">' + (vision ? "“" + esc(vision) + "”" : '<span class="bk-blank" style="min-width:15em"></span>') + "</p>" +
      '<p class="bk-cover-meta"><b>' + (name ? esc(name) : '<span class="bk-blank" style="min-width:6em"></span>') + "</b><br>" +
      (team ? esc(team) : '<span class="bk-blank" style="min-width:8em"></span>') + " · " + esc(date) + "</p>" +
      '<p class="bk-quote">“목표가 없으면 생각이 많아져 주변인이 되고, 목표가 있으면 행동이 많아져 주인공이 된다.”</p>' +
      "</div>";
  }

  function bookStep12() {
    var hpNow = num(data.s2_hp_now), hpTgt = num(data.s2_hp_target);
    var m = raw("s2_month") || "&nbsp;&nbsp;";
    var g = raw("s2_grade") || "&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;";

    return '<section class="bk-sec">' +
      '<h2 class="bk-h2">STEP 1. 장기 비전 연결<span>(3~5년 후 나의 ‘두 번째 인생’)</span></h2>' +
      '<p class="bk-guide">2027년의 목표는 내 최종 꿈으로 가는 ‘이정표’입니다. 3~5년 후 반드시 이루고 싶은 삶의 모습을 적으세요.</p>' +
      '<table class="bk-kv"><tbody>' +
      "<tr><th>최종 목표 직급</th><td>" + v("s1_grade", 12) + "</td></tr>" +
      "<tr><th>드림북 ① 경제/자산</th><td>" + v("s1_economy", 22) + "</td></tr>" +
      "<tr><th>드림북 ② 가족/관계</th><td>" + v("s1_family", 22) + "</td></tr>" +
      "<tr><th>드림북 ③ 여행/자유</th><td>" + v("s1_travel", 22) + "</td></tr>" +
      "</tbody></table></section>" +

      '<section class="bk-sec">' +
      '<h2 class="bk-h2">STEP 2. 2027년 12월 최종 도착점<span>(매월 20% 성장 · 전월 대비 ×1.2)</span></h2>' +
      '<p class="bk-guide">‘유지’가 아닌 ‘성장’입니다. 매월 전월보다 20% 더(×1.2) 키워 12개월을 이어 가면, 12월에는 이번 달의 약 8.9배가 됩니다.</p>' +
      '<table class="bk-kv"><tbody>' +
      "<tr><th>2027년 목표 직급</th><td>2027년 " + m + "월 [ " + g + " ] 직급 달성 및 안정적 유지</td></tr>" +
      "<tr><th>목표 그룹 매출(HP)</th><td>2027년 12월 기준 월 " +
      (hpTgt > 0 ? '<span class="bk-val">' + fmtNum(hpTgt) + "</span>만 HP" : '<span class="bk-blank" style="min-width:4em"></span> 만 HP') +
      (hpNow > 0
        ? "<br>이번 달 " + fmtNum(hpNow) + "만 HP에서 매월 +20%씩 12개월 (1월 " + fmtNum(hpNow * GROWTH) + "만 HP)"
        : "<br>매월 전월 대비 +20%씩 12개월") +
      "</td></tr>" +
      "<tr><th>목표 수입 및 보상</th><td>월 시스템 수입 " + vUnit("s2_income", 4, "만 원") +
      " / 2028년 비전 세미나(가족여행) 달성 [ " + mark("s2_seminar") + " ]</td></tr>" +
      "</tbody></table></section>";
  }

  function bookStep3() {
    var head = '<table class="bk-table"><colgroup><col style="width:15%">' +
      '<col style="width:23%"><col style="width:15%"><col style="width:15%"><col style="width:16%"><col style="width:16%"></colgroup>' +
      '<thead><tr><th>구분</th><th>1레그 (주력)</th><th>2레그</th><th>3레그</th><th>4레그 (육성)</th><th>비독립 (사이드)</th></tr></thead><tbody>';
    var rows = "";
    var labels = [["leader", "핵심 리더명"], ["cur", "현재 직급 / HP"], ["goal", "2027 목표 직급/HP"]];
    labels.forEach(function (row) {
      rows += "<tr><th>" + row[1] + "</th>";
      LEGS.forEach(function (leg) {
        rows += "<td>" + cell(raw("s3_" + leg.n + "_" + row[0])) + "</td>";
      });
      rows += "</tr>";
    });
    return '<section class="bk-sec bk-sec--keep">' +
      '<h2 class="bk-h2">STEP 3. 2027년 목표 달성을 위한 ‘레그(조직) 설계도’</h2>' +
      '<p class="bk-guide">나를 포함해, 각 레그의 리더와 직급·HP가 어디까지 와야 하는지 적습니다.</p>' +
      head + rows + "</tbody></table></section>";
  }

  function bookStep4() {
    var rows = "";
    QUARTERS.forEach(function (q) {
      rows += "<tr><th>" + q.label + "</th><td>" + q.period + "</td>" +
        "<td>" + cell(raw("s4_q" + q.n + "_hp")) + "</td>" +
        "<td>" + cell(raw("s4_q" + q.n + "_strategy")) + "</td></tr>";
    });
    return '<section class="bk-sec bk-sec--keep">' +
      '<h2 class="bk-h2">STEP 4. 2027년 분기별 로드맵<span>(12월에서 매월 20%씩 거꾸로 역산)</span></h2>' +
      '<p class="bk-guide">12월의 도착점에서 매월 20%씩 거꾸로 계산해, 분기 말에 어디까지 와 있어야 하는지 적습니다.</p>' +
      '<table class="bk-table"><colgroup><col style="width:13%"><col style="width:12%"><col style="width:38%"><col style="width:37%"></colgroup>' +
      "<thead><tr><th>분기</th><th>기간</th><th>목표 핀(Pin) 및 매출(HP)</th><th>핵심 실행 전략 (비전파정, 아카데미, 53235 후원 등)</th></tr></thead>" +
      "<tbody>" + rows + "</tbody></table></section>";
  }

  function bookStep5() {
    var day = raw("s5_face_day");
    var rows = [
      ["8-코어(8-Core) 실천", "책 읽기: 매일 " + vUnit("s5_book_min", 2, "분") + " / 미디어 듣기: 매일 " +
        vUnit("s5_media", 2, "편") + " / 전체품 100% 애용 [ " + mark("s5_allproduct") + " ]"],
      ["비즈니스 행동 수치", "쇼더플랜(STP) &amp; 제품 데모: 주 " + vUnit("s5_stp", 2, "회") +
        " / 신규 멤버 소개 받기: 주 " + vUnit("s5_new", 2, "명")],
      ["시스템 플러그인", "금요미팅·포커스데이·세미나 랠리 100% 참석 [ " + mark("s5_attend") + " ] 및 파트너 " +
        vUnit("s5_partners", 2, "명") + " 동반"],
      ["스폰서 상담 약속", "매일 전화 상담 1통 [ " + mark("s5_call") + " ] / 주 1회 대면 로드맵 점검 (매주 " +
        (day ? '<span class="bk-val">' + esc(day) + "</span>" : '<span class="bk-blank" style="min-width:3em"></span>') + ")"],
      ["고객관리", "소비자 만나기 주 " + vUnit("s5_consumers", 2, "명") + " / 명단 관리(신뢰쌓기) 주 " + vUnit("s5_list", 2, "회")]
    ];
    var body = rows.map(function (r) {
      return "<tr><th>" + r[0] + "</th><td>" + r[1] + "</td></tr>";
    }).join("");
    return '<section class="bk-sec bk-sec--keep">' +
      '<h2 class="bk-h2">STEP 5. 단기 행동 목표<span>: 매월 20% 성장을 위한 나의 주간·일일 약속</span></h2>' +
      '<p class="bk-guide">큰 목표는 매일의 작은 약속으로만 닿습니다. 지킬 수 있는 숫자로 적었습니다.</p>' +
      '<table class="bk-table"><colgroup><col style="width:22%"><col style="width:78%"></colgroup><tbody>' +
      body + "</tbody></table></section>";
  }

  function bookStep6() {
    var m = raw("s2_month") || "&nbsp;&nbsp;";
    var g = raw("s2_grade") || "&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;";
    var sign = raw("s6_sign");
    var sponsor = raw("s6_sponsor");
    var day = raw("s6_day");
    return '<section class="bk-sec bk-sec--keep">' +
      '<h2 class="bk-h2">STEP 6. 나의 2027년 결단문 및 스피치 선포</h2>' +
      '<p class="bk-guide">소리 내어 세 번 읽고, 서명합니다.</p>' +
      '<p class="bk-oath">“나는 어떤 대가를 치르더라도, 무슨 일이 있어도 2027년 ' + m +
      "월 반드시 [ " + g + " ] 직급을 달성하여, 내 인생과 우리 가문의 역사를 바꾸고 " +
      "그룹의 주인공으로 우뚝 설 것을 엄숙히 결단합니다!”</p>" +
      '<div class="bk-signs">' +
      '<div class="bk-signrow"><span>작성자 결단 서명 :</span><span class="bk-line">' + (sign ? esc(sign) : "") + "</span><span>(인)</span></div>" +
      '<div class="bk-signrow"><span>스폰서 상담 확인 :</span><span class="bk-line">' + (sponsor ? esc(sponsor) : "") + "</span><span>스폰서님</span></div>" +
      '<div class="bk-signrow bk-date"><span>(2026. 12. </span><span class="bk-line" style="flex:0 0 3.2em;min-width:3.2em;text-align:center">' +
      (day ? esc(day) : "") + "</span><span> )</span></div>" +
      "</section>";
  }

  function yearHead() {
    var head = '<table class="bk-table"><colgroup><col style="width:5%">';
    LEGS.forEach(function () { head += '<col style="width:19%">'; });
    head += "</colgroup><thead><tr><th>월</th>";
    LEGS.forEach(function (leg) { head += "<th>" + leg.name + (leg.sub ? " (" + leg.sub + ")" : "") + "</th>"; });
    head += "</tr></thead><tbody>";
    return head;
  }

  function bookYear() {
    var rows = "";
    for (var m = 1; m <= 12; m++) {
      rows += '<tr><th scope="row">' + m + "</th>";
      LEGS.forEach(function (leg) {
        var g = raw("y_" + m + "_" + leg.n + "_grade");
        var s = raw("y_" + m + "_" + leg.n + "_sales");
        var semi = raw("y_" + m + "_" + leg.n + "_seminar");
        rows += "<td>" + line(g ? esc(g) : "&nbsp;") + line(s ? esc(s) : "&nbsp;") +
          line(semi ? esc(semi) : "&nbsp;") + "</td>";
      });
      rows += "</tr>";
    }
    var who = (raw("i_name") ? esc(raw("i_name")) : '<span class="bk-blank" style="min-width:5em"></span>') +
      " · " + (raw("i_date") ? esc(raw("i_date")) : "2026.");
    return '<div class="bk-page bk-yearpage">' +
      '<p class="bk-kicker" style="margin-bottom:8px">2027년 연간목표표 · ' + who + "</p>" +
      yearHead() + rows + "</tbody></table>" +
      '<p class="bk-guide" style="margin:6px 0 0">레그별 월 목표 — 각 칸 위에서부터 직급 / 매출(만 HP) / 세미나 · 목표는 매월 20% 성장 기준</p>' +
      "</div>";
  }

  function bookMe() {
    var mh = '<table class="bk-table bk-metable"><colgroup><col style="width:9%">' +
      '<col style="width:24%"><col style="width:23%"><col style="width:22%"><col style="width:22%"></colgroup>' +
      "<thead><tr><th>월</th><th>개인매출</th><th>총매출</th><th>직급</th><th>세미나 (인원/레그)</th></tr></thead><tbody>";
    for (var i = 1; i <= 12; i++) {
      mh += '<tr><th scope="row">' + i + "</th>";
      ["me", "total", "grade", "seminar"].forEach(function (f) {
        var val = raw("n_" + i + "_" + f);
        mh += "<td>" + (val ? esc(val) : "&nbsp;") + "</td>";
      });
      mh += "</tr>";
    }
    mh += "</tbody></table>";
    return '<section class="bk-sec bk-sec--keep">' +
      '<h2 class="bk-h2">2027년 연간목표표<span>나 (개인) · 월별 개인매출 · 총매출 · 직급 · 세미나</span></h2>' +
      mh + "</section>";
  }

  function renderBook() {
    var sheet = $("#sheet");
    if (!sheet) return;
    sheet.innerHTML = bookCover() +
      '<div class="bk-page">' + bookStep12() + bookStep3() + "</div>" +
      '<div class="bk-page">' + bookStep4() + bookStep5() + "</div>" +
      '<div class="bk-page">' + bookStep6() + bookMe() + "</div>" +
      bookYear();
    var done = updateProgress();
    var hint = $("#bookHint");
    if (hint) {
      hint.textContent = done >= TOTAL
        ? "모든 칸을 채웠습니다. 그대로 인쇄하세요."
        : "아직 " + (TOTAL - done) + "칸이 비어 있습니다. 빈칸은 밑줄로 인쇄됩니다.";
    }
  }

  /* ── 화면 이동 ─────────────────────────────────────────────────────── */
  var cur = 0;

  function go(i, remember) {
    if (i < 0) i = 0;
    if (i > SCREENS.length - 1) i = SCREENS.length - 1;
    cur = i;
    SCREENS.forEach(function (id, k) {
      var el = document.getElementById(id);
      if (el) el.hidden = k !== i;
    });
    var prev = $("#prevBtn"), next = $("#nextBtn"), bookBtn = $("#bookBtn");
    if (prev) prev.disabled = i === 0;
    if (next) next.disabled = i === SCREENS.length - 1;
    if (bookBtn) {
      if (i === SCREENS.length - 1) {
        bookBtn.textContent = "인쇄 · PDF 저장";
      } else {
        bookBtn.textContent = "드림북 만들기";
      }
    }
    if (i === SCREENS.length - 1) renderBook();
    try { window.scrollTo({ top: 0, behavior: "instant" }); }
    catch (e) { window.scrollTo(0, 0); }
    if (remember !== false) saveUI();
  }

  /* ── 복사 ──────────────────────────────────────────────────────────── */
  function oathPlain() {
    var m = raw("s2_month") || "__";
    var g = raw("s2_grade") || "______";
    return "나는 어떤 대가를 치르더라도, 무슨 일이 있어도 2027년 " + m + "월 반드시 [ " + g +
      " ] 직급을 달성하여, 내 인생과 우리 가문의 역사를 바꾸고 그룹의 주인공으로 우뚝 설 것을 엄숙히 결단합니다!";
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () {
        return legacyCopy(text);
      });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-1000px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  /* ── 이벤트 ────────────────────────────────────────────────────────── */
  function bind() {
    document.addEventListener("input", function (e) {
      var el = e.target;
      if (!el || !el.getAttribute || !el.getAttribute("data-k")) return;
      var k = el.getAttribute("data-k");
      data[k] = el.type === "checkbox" ? el.checked : el.value;
      scheduleSave();
      updateAll();
    });

    document.addEventListener("change", function (e) {
      var el = e.target;
      if (!el || !el.getAttribute || !el.getAttribute("data-k")) return;
      var k = el.getAttribute("data-k");
      data[k] = el.type === "checkbox" ? el.checked : el.value;
      scheduleSave();
      updateAll();
    });

    document.addEventListener("click", function (e) {
      var t = e.target.closest ? e.target.closest("[data-goto],[data-fill120],[data-fillq],[data-size]") : null;
      if (!t) return;

      if (t.hasAttribute("data-size")) {
        setFont(t.getAttribute("data-size"), true);
        return;
      }
      if (t.hasAttribute("data-goto")) {
        go(parseInt(t.getAttribute("data-goto"), 10) || 0);
        return;
      }
      if (t.hasAttribute("data-fill120")) {
        var nowK = t.getAttribute("data-fill120") === "s2_hp_target" ? "s2_hp_now" : "s2_income_now";
        var now = num(data[nowK]);
        if (now > 0) {
          var tgtK = t.getAttribute("data-fill120");
          var val = String(Math.round(decFromNow(now)));
          data[tgtK] = val;
          var input = $('[data-k="' + tgtK + '"]');
          if (input) input.value = val;
          scheduleSave();
          updateAll();
        }
        return;
      }
      if (t.hasAttribute("data-fillq")) {
        var endMonth = parseFloat(t.getAttribute("data-qend")) || 0;
        var dec = chainDec();
        if (dec > 0) {
          var key = t.getAttribute("data-fillq");
          var text = "월 " + fmtNum(hpAtMonth(dec, endMonth)) + "만 HP";
          data[key] = text;
          var inp = $('[data-k="' + key + '"]');
          if (inp) inp.value = text;
          scheduleSave();
          updateAll();
        }
      }
    });

    var startBtn = $("#startBtn");
    if (startBtn) startBtn.addEventListener("click", function () { go(1); });

    var prev = $("#prevBtn"), next = $("#nextBtn");
    if (prev) prev.addEventListener("click", function () { go(cur - 1); });
    if (next) next.addEventListener("click", function () { go(cur + 1); });

    var bookBtn = $("#bookBtn");
    if (bookBtn) {
      bookBtn.addEventListener("click", function () {
        if (cur !== SCREENS.length - 1) {
          go(SCREENS.length - 1);
        } else {
          window.print();
        }
      });
    }

    var printBtn = $("#printBtn");
    if (printBtn) printBtn.addEventListener("click", function () {
      renderBook();
      window.print();
    });

    var copyBtn = $("#copyOath");
    if (copyBtn) copyBtn.addEventListener("click", function () {
      copyText(oathPlain()).then(function (ok) {
        copyBtn.textContent = ok ? "복사됨 ✓" : "복사가 안 되면 길게 눌러 선택하세요";
        setTimeout(function () { copyBtn.textContent = "결단문 복사"; }, 2200);
      });
    });

    var fillYearBtn = $("#fillYearTotal");
    if (fillYearBtn) fillYearBtn.addEventListener("click", fillYearTotals);

    var pick = $("#legPick");
    if (pick) {
      pick.addEventListener("click", function (e) {
        var b = e.target.closest ? e.target.closest("[data-leg]") : null;
        if (!b) return;
        var n = parseInt(b.getAttribute("data-leg"), 10) || 1;
        if (n === yearLeg) return;
        yearLeg = n;
        buildYear();
        applyToDOM();
      });
    }

    var rz = null;
    window.addEventListener("resize", function () {
      clearTimeout(rz);
      rz = setTimeout(function () {
        if (isNarrow() !== yearNarrow) { buildYear(); applyToDOM(); }
      }, 250);
    });

    var resetBtn = $("#resetBtn");    if (resetBtn) resetBtn.addEventListener("click", function () {
      var ok = window.confirm("이 기기에 저장된 드림북 작성 내용을 모두 지웁니다.\n지우면 되돌릴 수 없습니다. 계속할까요?");
      if (!ok) return;
      try {
        localStorage.removeItem(KEY);
        localStorage.removeItem(KEY_UI);
      } catch (e) { /* 무시 */ }
      window.location.reload();
    });

    window.addEventListener("pagehide", function () { if (saveTimer) saveNow(); });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden && saveTimer) saveNow();
    });
  }

  /* ── 글자 크기 ─────────────────────────────────────────────────────── */
  function setFont(size, remember) {
    if (["md", "lg", "xl"].indexOf(size) < 0) size = "md";
    document.documentElement.setAttribute("data-fs", size);
    $$("[data-size]").forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-size") === size ? "true" : "false");
    });
    if (remember) saveUI();
  }

  function restoreUI() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(KEY_UI) || "null"); } catch (e) { s = null; }
    setFont((s && s.font) || "md", false);
    var screen = s && typeof s.screen === "number" ? s.screen : 0;
    go(screen, false);
  }

  /* ── 시작 ──────────────────────────────────────────────────────────── */
  buildLegs();
  buildQuarters();
  buildYear();
  load();
  migrateOld120();
  applyToDOM();
  bind();
  updateAll();
  setStatus(savedAt ? "saved" : "idle");
  restoreUI();
})();
