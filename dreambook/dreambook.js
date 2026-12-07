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
  var updatedAt = 0;   /* 연동할 때 ‘어느 기기가 더 최근인지’ 가르는 값 */
  var saveTimer = null;

  var LEGS = [
    { n: 1, name: "1레그", sub: "주력", leaderPh: "리더 이름", curPh: "예: 오너 · 60만 HP", goalPh: "예: 로열 오너 · 90만 HP" },
    { n: 2, name: "2레그", sub: "", leaderPh: "리더 이름", curPh: "예: 오너 · 40만 HP", goalPh: "예: 오너 · 60만 HP" },
    { n: 3, name: "3레그", sub: "", leaderPh: "리더 이름", curPh: "직급 / HP", goalPh: "직급 / HP" },
    { n: 4, name: "4레그", sub: "육성", leaderPh: "리더 이름", curPh: "직급 / HP", goalPh: "직급 / HP" },
    { n: 5, name: "5레그", sub: "", leaderPh: "리더 이름", curPh: "직급 / HP", goalPh: "직급 / HP" },
    { n: 6, name: "6레그", sub: "", leaderPh: "리더 이름", curPh: "직급 / HP", goalPh: "직급 / HP" },
    { n: 7, name: "7레그", sub: "", leaderPh: "리더 이름", curPh: "직급 / HP", goalPh: "직급 / HP" },
    { n: 8, name: "사이드", sub: "비독립", leaderPh: "신규 소비자 / 사업자", curPh: "직급 / HP", goalPh: "예: 20만 HP" }
  ];
  var SIDE_LEG = 8;   /* 예전에는 비독립이 5번이었습니다. 기존 저장값은 8번으로 옮깁니다. */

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
    "screen-intro", "screen-step1", "screen-step2", "screen-step3", "screen-legmap",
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

  /* 매월 120% 계산 도우미
     이번 달(2026년 12월) HP → 1월 목표 = ×1.2 → 2월 목표 = 1월 값의 ×1.2 …
     1월 실제를 적으면 그 값에서 2월 목표를 다시 잡습니다. */
  function growthPow(steps) { return Math.pow(GROWTH, steps); }
  function decFromNow(now) { return now * growthPow(GROWTH_MONTHS); }

  function monthTargetKey(m) { return "m_" + m + "_t"; }
  function monthAutoKey(m) { return "m_" + m + "_auto"; }
  function monthActualKey(m) { return "m_" + m + "_actual"; }

  /* 12개월 체인 (읽기 전용). 달마다 목표 t · 자동값 auto · 실제 actual · 직접 고쳤는지 over */
  function monthChain() {
    var now = num(data.s2_hp_now);
    var anchor = num(data.s2_hp_target);
    var useAnchor = !(now > 0) && anchor > 0;
    var prev = now;
    var broke = false;
    var out = [];
    for (var m = 1; m <= 12; m++) {
      var autoT;
      if (useAnchor && !broke) autoT = anchor / growthPow(GROWTH_MONTHS - m);
      else autoT = prev > 0 ? prev * GROWTH : 0;

      var storedT = num(data[monthTargetKey(m)]);
      var storedAuto = num(data[monthAutoKey(m)]);
      var over = storedT > 0 && Math.abs(storedT - storedAuto) > 0.001;
      var t = over ? storedT : autoT;
      var act = num(data[monthActualKey(m)]);
      out.push({ m: m, t: t, auto: autoT, actual: act, over: over });

      if (act > 0) { prev = act; broke = true; }
      else if (over) { prev = t; broke = true; }
      else if (broke || !useAnchor) { prev = t; }
    }
    return out;
  }

  function chainEnd(chain) {
    chain = chain || monthChain();
    return chain[11] ? chain[11].t : 0;
  }

  /* 자동 목표를 저장·표시합니다. 직접 고친 달(over)은 건드리지 않습니다. */
  function syncMonthTargets() {
    var chain = monthChain();
    var now = num(data.s2_hp_now);
    var touched = false;
    chain.forEach(function (c) {
      if (!c.over && c.auto > 0) {
        var s = fmtNum(c.auto);
        if (data[monthTargetKey(c.m)] !== s || data[monthAutoKey(c.m)] !== s) {
          data[monthTargetKey(c.m)] = s;
          data[monthAutoKey(c.m)] = s;
          touched = true;
        }
      }
      var inp = monthInput(c.m, "t");
      if (inp && document.activeElement !== inp && !c.over) {
        inp.dataset.auto = c.auto > 0 ? fmtNum(c.auto) : "";
        inp.value = c.auto > 0 ? fmtNum(c.auto) : "";
        inp.placeholder = "";
      }
    });
    if (now > 0) {
      var end = chainEnd(chain);
      var es = end > 0 ? fmtNum(end) : "";
      if (data.s2_hp_target !== es) { data.s2_hp_target = es; touched = true; }
    }
    if (touched) scheduleSave();
    return chain;
  }

  function monthInput(m, kind) {
    var table = $("#monthTable");
    if (!table) return null;
    return table.querySelector('tr[data-m="' + m + '"] .mt-in--' + kind);
  }

  function clearMonthOverrides() {
    for (var m = 1; m <= 12; m++) {
      delete data[monthTargetKey(m)];
      delete data[monthAutoKey(m)];
    }
  }

  /* ── 화면 만들기: STEP 3 · STEP 4 · 연간목표표 ─────────────────────── */
  function buildLegs() {
    var wrap = $("#legGrid");
    if (!wrap) return;
    LEGS.forEach(function (leg) {
      var card = document.createElement("article");
      card.className = "legcard" + (leg.n === SIDE_LEG ? " legcard--side" : "");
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

  function buildLegPick() {
    var pick = $("#legPick");
    if (!pick) return;
    pick.innerHTML = LEGS.map(function (leg) {
      return '<button type="button" data-leg="' + leg.n + '" aria-pressed="false">' +
        esc(leg.name + (leg.sub ? " · " + leg.sub : "")) + "</button>";
    }).join("");
  }

  /* 레그 이름(핵심 리더명)을 모바일 탭에도 보여 줍니다. */
  function updateLegLabels() {
    var pick = $("#legPick");
    if (pick) {
      LEGS.forEach(function (leg) {
        var b = pick.querySelector('[data-leg="' + leg.n + '"]');
        if (!b) return;
        var nm = raw("s3_" + leg.n + "_leader");
        b.innerHTML = esc(leg.name + (leg.sub ? " · " + leg.sub : "")) +
          (nm ? '<span class="legp-name">' + esc(nm) + "</span>" : "");
        b.setAttribute("aria-pressed", leg.n === yearLeg ? "true" : "false");
      });
    }
    $$("[data-vdlegname]").forEach(function (el) {
      var nm2 = raw("s3_" + el.getAttribute("data-vdlegname") + "_leader");
      el.textContent = nm2 || "이름 없음";
    });
  }

  /* 같은 data-k를 쓰는 칸(STEP 3 리더명 ↔ 연간목표표 레그 이름)을 바로 맞춥니다. */
  function syncKeyEls(k) {
    $$('[data-k="' + k + '"]').forEach(function (el) {
      if (el === document.activeElement) return;
      if (el.type === "checkbox") el.checked = !!data[k];
      else el.value = data[k] == null ? "" : data[k];
    });
  }

  function buildYear() {
    var table = $("#yearTable");
    if (!table) return;
    var narrow = isNarrow();
    var legs = narrow ? LEGS.filter(function (l) { return l.n === yearLeg; }) : LEGS;
    var colW = narrow ? 92 : 72;

    var cg = '<colgroup><col style="width:' + (narrow ? 54 : 58) + 'px">';
    legs.forEach(function () {
      for (var k = 0; k < 3; k++) cg += '<col style="width:' + colW + 'px">';
    });
    cg += "</colgroup>";

    var head = '<thead><tr><th rowspan="2">월</th>';
    legs.forEach(function (leg) {
      head += '<th colspan="3" class="yleg">' +
        '<span class="yleg-no">' + leg.name + (leg.sub ? " · " + leg.sub : "") + "</span>" +
        '<input class="yleg-name" type="text" autocomplete="off" data-k="s3_' + leg.n + '_leader"' +
        ' data-legname="' + leg.n + '" placeholder="이름" aria-label="' + leg.name + ' 이름"></th>';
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
    updateLegLabels();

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

  /* ── 가상 레그도 ─────────────────────────────────────────────────── */
  var VD_MONTHS = ["base", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"];

  function legs7() {
    return LEGS.filter(function (l) { return l.n !== SIDE_LEG; });
  }
  function vdMonth() {
    var m = String(data.vd_month || "base");
    return VD_MONTHS.indexOf(m) >= 0 ? m : "base";
  }
  function vdLabel(m) {
    return m === "base" ? "기준" : "2027년 " + m + "월";
  }
  function vdKey(m, leg) { return "vd_" + m + "_" + leg; }
  function vdGet(m, leg) {
    try {
      var a = JSON.parse(String(data[vdKey(m, leg)] || "[]"));
      if (!Array.isArray(a)) return [];
      return a.map(function (p) {
        return { n: String((p && p.n) || ""), r: String((p && p.r) || ""), h: String((p && p.h) || "") };
      });
    } catch (e) { return []; }
  }
  function vdSet(m, leg, arr) {
    data[vdKey(m, leg)] = JSON.stringify(arr);
  }
  function vdHas(m) {
    return legs7().some(function (leg) { return vdGet(m, leg.n).length > 0; });
  }

  function renderLegMap() {
    var box = $("#vdCanvas");
    if (!box) return;
    var m = vdMonth();

    var mb = $("#vdMonths");
    if (mb && !mb.getAttribute("data-built")) {
      mb.innerHTML = VD_MONTHS.map(function (x) {
        return '<button type="button" data-vdmonth="' + x + '" aria-pressed="false">' +
          (x === "base" ? "기준" : x + "월") + "</button>";
      }).join("");
      mb.setAttribute("data-built", "1");
    }
    if (mb) {
      $$("[data-vdmonth]", mb).forEach(function (b) {
        b.setAttribute("aria-pressed", b.getAttribute("data-vdmonth") === m ? "true" : "false");
      });
    }
    var lbl = $("#vdMonthLabel");
    if (lbl) lbl.textContent = vdLabel(m) + " 레그도";
    var copyBtn = $("#vdCopyPrev");
    if (copyBtn) copyBtn.disabled = m === "base";
    var hint = $("#vdHint");
    if (hint) {
      var empty = m !== "base" && !vdHas(m);
      hint.hidden = !empty;
      if (empty) hint.textContent = "아직 이 달 레그도가 비어 있습니다. ‘전월 레그도 복사’를 누르면 지난달 그대로 시작합니다.";
    }

    var myName = raw("i_name");
    var html = '<div class="vd-root">' +
      (myName ? "<small>나 (본인)</small><b>" + esc(myName) + "</b>" : "<b>나 (본인)</b>") + "</div>" +
      '<div class="vd-stem" aria-hidden="true"></div>' +
      '<div class="vd-grid">';
    legs7().forEach(function (leg) {
      var mem = vdGet(m, leg.n);
      var nm = raw("s3_" + leg.n + "_leader");
      html += '<article class="vd-leg">' +
        '<h3 class="vd-leg-h"><span class="vd-leg-no">' + leg.name + '</span>' +
        '<span class="vd-leg-name" data-vdlegname="' + leg.n + '">' + esc(nm || "이름 없음") + "</span>" +
        '<span class="vd-leg-count">' + mem.length + "명</span></h3>" +
        '<ul class="vd-members">';
      if (!mem.length) {
        html += '<li class="vd-empty">아직 비어 있습니다 · ‘사람 추가’를 누르세요</li>';
      }
      mem.forEach(function (p, i) {
        var base = leg.n + "_" + i;
        html += '<li class="vd-member">' +
          '<input class="vd-m-name vd-in" type="text" autocomplete="off" data-vd="' + base + '_n" value="' + esc(p.n) +
          '" placeholder="성함" aria-label="' + leg.name + " " + (i + 1) + '번째 성함">' +
          '<input class="vd-m-role vd-in" type="text" autocomplete="off" data-vd="' + base + '_r" value="' + esc(p.r) +
          '" placeholder="직급 / 메모" aria-label="' + leg.name + " " + (i + 1) + '번째 직급·메모">' +
          '<input class="vd-m-hp vd-in" type="text" inputmode="numeric" autocomplete="off" data-vd="' + base + '_h" value="' + esc(p.h) +
          '" placeholder="목표 HP" aria-label="' + leg.name + " " + (i + 1) + '번째 목표 HP">' +
          '<button type="button" class="vd-del" data-vddel="' + base + '" aria-label="' + leg.name + " " + (i + 1) + '번째 삭제">×</button>' +
          "</li>";
      });
      html += "</ul>" +
        '<button type="button" class="vd-add" data-vdadd="' + leg.n + '">+ 사람 추가</button>' +
        "</article>";
    });
    html += "</div>";
    box.innerHTML = html;
  }

  function legMapCopyPrev() {
    var m = vdMonth();
    if (m === "base") return;
    var prev = m === "1" ? "base" : String(Number(m) - 1);
    if (vdHas(m)) {
      var ok = window.confirm("이번 달 레그도에 적어 둔 내용이 있습니다.\n" + vdLabel(prev) + " 레그도로 바꿀까요?");
      if (!ok) return;
    }
    legs7().forEach(function (leg) {
      data[vdKey(m, leg.n)] = data[vdKey(prev, leg.n)] || "[]";
    });
    scheduleSave();
    renderLegMap();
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
      if (o && o.updatedAt) updatedAt = o.updatedAt;
    } catch (e) { /* 저장이 막힌 브라우저 */ }
  }

  function applyToDOM() {
    $$("[data-k]").forEach(function (el) {
      var k = el.getAttribute("data-k");
      if (el.classList && el.classList.contains("mt-in--t")) return;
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
    updatedAt = Date.now();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(saveNow, 400);
  }

  function saveNow() {
    clearTimeout(saveTimer);
    saveTimer = null;
    try {
      savedAt = Date.now();
      localStorage.setItem(KEY, JSON.stringify({ v: 1, fields: data, savedAt: savedAt, updatedAt: updatedAt }));
      setStatus("saved");
      syncQueue();
    } catch (e) {
      setStatus("error");
    }
  }

  function saveUI() {
    try {
      localStorage.setItem(KEY_UI, JSON.stringify({
        screen: cur,
        name: SCREENS[cur] || "",
        font: document.documentElement.getAttribute("data-fs")
      }));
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

  function updateHpBlock(chain) {
    var now = num(data.s2_hp_now);
    var end = chainEnd(chain);
    var jan = chain && chain[0] ? chain[0].t : 0;
    var outEl = $("#hpTargetOut");
    var noteEl = $("#hpTargetNote");

    if (outEl) outEl.textContent = end > 0 ? fmtNum(end) + "만 HP" : "—";
    if (noteEl) {
      noteEl.textContent = (now > 0 && end > 0)
        ? "이번 달 " + fmtNum(now) + "만 HP에서 매월 120%씩 12개월 · 1월 " + fmtNum(jan) + "만 HP"
        : "이번 달 HP를 적으면 매월 120%씩 12개월 목표를 계산해 드립니다.";
    }

    var badge = $("#hpBadge");
    if (!badge) return;
    badge.classList.remove("is-ok", "is-warn");
    if (now <= 0 || end <= 0) {
      badge.textContent = "이번 달 HP를 적으면 매월 120% 도전 목표를 계산해 드립니다.";
      return;
    }
    var gm = (Math.pow(end / now, 1 / GROWTH_MONTHS) - 1) * 100;
    if (gm >= 19.9) {
      badge.classList.add("is-ok");
      badge.innerHTML = "✓ <b>매월 " + fmtPct(gm) + "</b> — 매월 120% 계획대로입니다. 12월 도착점 <b>" + fmtNum(end) + "만 HP</b>.";
    } else {
      badge.classList.add("is-warn");
      badge.innerHTML = "▲ <b>매월 " + fmtPct(gm) + "</b> — 고친 목표 때문에 20%보다 낮습니다. 12월 도착점 <b>" + fmtNum(end) + "만 HP</b>.";
    }
  }

  function updateIncome() {
    var now = num(data.s2_income_now);
    var tgt = num(data.s2_income);
    var dec = decFromNow(now);
    var textEl = $("#incomeSugText");
    var btn = $('[data-fill="s2_income"]');
    var badge = $("#incomeBadge");

    if (btn) btn.hidden = !(now > 0);
    if (textEl) {
      if (now > 0) {
        textEl.innerHTML = "매월 20%씩 12개월 → 12월 <b>" + fmtNum(dec) + "만 원</b>" +
          " <span class=\"sug-hint\">(1월 " + fmtNum(dec / growthPow(GROWTH_MONTHS - 1)) + "만 원)</span>";
      } else {
        textEl.textContent = "현재 수입을 적으면 매월 20%씩 12개월 목표를 함께 계산해 드립니다.";
      }
    }

    if (!badge) return;
    badge.classList.remove("is-ok", "is-warn");
    if (tgt <= 0 && now <= 0) {
      badge.textContent = "현재와 목표를 적으면 매월 성장률을 계산해 드립니다.";
      return;
    }
    if (tgt > 0 && now <= 0) {
      badge.innerHTML = "12월 목표는 <b>" + fmtNum(tgt) + "만 원</b>입니다. 현재 값을 적으면 매월 몇 %씩 성장해야 하는지 계산해 드립니다.";
      return;
    }
    if (tgt <= 0 && now > 0) {
      badge.innerHTML = "매월 20% 기준 12월 목표는 <b>" + fmtNum(dec) + "만 원</b>입니다. ‘이 값 넣기’를 누르면 채워집니다.";
      return;
    }
    var gm = (Math.pow(tgt / now, 1 / GROWTH_MONTHS) - 1) * 100;
    if (gm >= 19.9) {
      badge.classList.add("is-ok");
      badge.innerHTML = "✓ <b>매월 " + fmtPct(gm) + " 성장</b> — 매월 20% 기준을 넘었습니다.";
    } else {
      badge.classList.add("is-warn");
      badge.innerHTML = "▲ <b>매월 " + fmtPct(gm) + " 성장</b> — 20%보다 " + fmtNum(20 - gm) +
        "p 낮습니다. 12월 목표를 <b>" + fmtNum(dec) + "만 원</b>으로 올려 보세요.";
    }
  }

  function updateQuarters(chain) {
    chain = chain || monthChain();
    var end = chainEnd(chain);
    var recap = $("#targetRecap");
    if (recap) {
      recap.hidden = end <= 0;
      var valEl = $("#recapHp");
      if (valEl) valEl.textContent = end > 0 ? fmtNum(end) + "만 HP" : "—";
      var noteEl = $("#recapNote");
      if (noteEl) noteEl.textContent = "이번 달에서 매월 120%씩 이어 온 12월 도착점입니다 · STEP 4에서 달마다 고칠 수 있습니다";
    }
    QUARTERS.forEach(function (q) {
      var box = $("#qsug" + q.n);
      if (!box) return;
      var textEl = box.querySelector(".qsug-text");
      var btn = box.querySelector(".chip");
      var v = chain[q.endMonth - 1] ? chain[q.endMonth - 1].t : 0;
      if (v > 0) {
        if (textEl) textEl.innerHTML = "제안 <b>" + fmtNum(v) + "만 HP</b> · " + q.endMonth + "월 말";
        if (btn) btn.hidden = false;
      } else {
        if (textEl) textEl.textContent = "제안값 —";
        if (btn) btn.hidden = true;
      }
    });
  }

  function buildMonthTable() {
    var table = $("#monthTable");
    if (!table) return;
    var html = '<colgroup><col style="width:13%"><col style="width:30%"><col style="width:30%"><col style="width:27%"></colgroup>' +
      '<thead><tr><th scope="col">월</th><th scope="col">목표(만)</th><th scope="col">실제(만)</th><th scope="col">달성</th></tr></thead><tbody>';
    for (var m = 1; m <= 12; m++) {
      html += '<tr data-m="' + m + '">' +
        '<th scope="row">' + m + "월</th>" +
        '<td class="mt-t"><input class="mt-in mt-in--t" type="text" inputmode="numeric" data-k="m_' + m + '_t" data-numfmt aria-label="' + m + '월 목표 HP (만 HP)"></td>' +
        '<td class="mt-a"><input class="mt-in mt-in--a" type="text" inputmode="numeric" data-k="m_' + m + '_actual" data-numfmt placeholder="실제" aria-label="' + m + '월 실제 HP (만 HP)"></td>' +
        '<td class="mt-rate" data-mr="' + m + '">—</td>' +
        "</tr>";
    }
    html += "</tbody>";
    table.innerHTML = html;
  }

  function renderMonthTable(chain) {
    var table = $("#monthTable");
    if (!table) return;
    chain = chain || monthChain();
    var now = num(data.s2_hp_now);
    var end = chainEnd(chain);
    var block = $("#monthBlock");
    if (block) block.hidden = !(end > 0);
    var note = $("#monthNote");
    if (note) {
      if (!(end > 0)) note.textContent = "";
      else if (now > 0) {
        note.innerHTML = "이번 달(2026년 12월) <b>" + fmtNum(now) + "만 HP</b>에서 매월 120%씩 이어 갑니다. 그 달 실제를 적으면 다음 달 목표가 그 값의 120%로 따라갑니다.";
      } else {
        note.innerHTML = "12월 도착점 <b>" + fmtNum(end) + "만 HP</b>에서 매월 120%씩 거꾸로 내려온 값입니다.";
      }
    }
    chain.forEach(function (c) {
      var tr = table.querySelector('tr[data-m="' + c.m + '"]');
      if (!tr) return;
      var tInp = tr.querySelector(".mt-in--t");
      if (tInp) {
        tInp.dataset.auto = c.auto > 0 ? fmtNum(c.auto) : "";
        if (document.activeElement !== tInp) {
          if (c.over) {
            tInp.value = c.t > 0 ? fmtNum(c.t) : "";
          } else {
            tInp.value = c.auto > 0 ? fmtNum(c.auto) : "";
            tInp.placeholder = "";
          }
        } else if (c.over && tInp.value === "") {
          /* 새로 열었을 때 직접 고쳤던 목표가 비어 보이지 않게 */
          tInp.value = c.t > 0 ? fmtNum(c.t) : "";
        }
        tInp.classList.toggle("is-over", !!c.over);
      }
      tr.classList.toggle("is-dest", c.m === 12 && c.t > 0);
      var rateEl = tr.querySelector(".mt-rate");
      if (!rateEl) return;
      rateEl.classList.remove("is-over");
      if (c.t > 0 && c.actual > 0) {
        var pct = c.actual / c.t * 100;
        rateEl.textContent = Math.round(pct) + "%";
        rateEl.title = "목표 " + fmtNum(c.t) + "만 HP · 실제 " + fmtNum(c.actual) + "만 HP";
        if (pct >= 100) rateEl.classList.add("is-over");
      } else {
        rateEl.textContent = "—";
        rateEl.removeAttribute("title");
      }
    });
  }

  /* 연간목표표 ‘나 (개인) > 총매출’을 월별 목표 값으로 채웁니다.
     이미 적어 둔 값이 있으면 먼저 물어보고, 넣은 뒤에도 칸마다 고칠 수 있습니다. */
  function fillYearTotals() {
    var chain = monthChain();
    var note = $("#fillYearNote");
    if (!(num(data.s2_hp_now) > 0) && !(chainEnd(chain) > 0)) {
      if (note) note.textContent = "STEP 2에 이번 달 HP를 먼저 적어 주세요.";
      return;
    }
    var pairs = chain.map(function (c) {
      return ["n_" + c.m + "_total", c.t > 0 ? fmtNum(c.t) + "만" : ""];
    });
    var hasAny = pairs.some(function (p) { return raw(p[0]) !== ""; });
    if (hasAny) {
      var ok = window.confirm("이미 적어 둔 총매출 값이 있습니다.\n월별 목표(매월 120%) 값으로 바꿀까요?");
      if (!ok) return;
    }
    pairs.forEach(function (p) { data[p[0]] = p[1]; });
    scheduleSave();
    applyToDOM();
    updateAll();
    if (note) note.textContent = "월별 목표 값을 총매출에 넣었습니다. 칸에서 직접 고칠 수 있습니다.";
  }

  /* 예전 ‘1년 120%’ 계산값을 한 번만 정리합니다.
     예전 자동값(현재 × 1.2)은 버리고 새 체인으로 다시 계산되게 하고,
     직접 적은 12월 목표는 12월 행의 목표로 옮겨 살립니다. */
  function migrateOld120() {
    if (data.mig20) return;
    var changed = false;
    var now = num(data.s2_hp_now);
    var hpTgt = num(data.s2_hp_target);
    if (now > 0 && hpTgt > 0) {
      if (Math.abs(hpTgt - now * GROWTH) <= 0.51) {
        data.s2_hp_target_prev120 = data.s2_hp_target;
        delete data.s2_hp_target;
        changed = true;
      } else if (Math.abs(hpTgt - decFromNow(now)) > 0.51) {
        data.s2_hp_target_prev120 = data.s2_hp_target;
        data[monthTargetKey(12)] = String(hpTgt);
        data[monthAutoKey(12)] = String(decFromNow(now));
        changed = true;
      }
    }
    var incNow = num(data.s2_income_now), incTgt = num(data.s2_income);
    if (incNow > 0 && incTgt > 0 &&
        Math.abs(incTgt - incNow * GROWTH) <= 0.51 &&
        Math.abs(incTgt - decFromNow(incNow)) > 0.51) {
      data.s2_income_prev120 = data.s2_income;
      data.s2_income = String(Math.round(decFromNow(incNow)));
      changed = true;
    }
    data.mig20 = 1;
    if (changed) {
      var n = $("#migNote");
      if (n) n.hidden = false;
      saveNow();
    }
  }

  /* 예전 4레그 + 비독립(5번) 저장값을 7레그 + 사이드(8번)로 한 번만 옮깁니다. */
  function migrateLegs8() {
    if (data.legs8) return;
    var moved = 0;
    Object.keys(data).forEach(function (k) {
      var m = k.match(/^(s3|y_\d+)_5_(.+)$/);
      if (!m) return;
      var nk = m[1] + "_" + SIDE_LEG + "_" + m[2];
      if (!(nk in data)) data[nk] = data[k];
      delete data[k];
      moved++;
    });
    data.legs8 = 1;
    if (moved) saveNow();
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
    d[3] = LEGS.filter(function (leg) { return isFilled("s3_" + leg.n + "_leader"); }).length;
    d[4] = [1, 2, 3, 4].filter(function (n) {
      return isFilled("s4_q" + n + "_hp") || isFilled("s4_q" + n + "_strategy");
    }).length;
    d[5] = S5_KEYS.filter(isFilled).length;
    d[6] = ["s6_sign", "s6_sponsor", "s6_day"].filter(isFilled).length;
    return d;
  }

  var TOTAL = 4 + 4 + 4 + LEGS.length + 4 + 11 + 3;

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
    var chain = syncMonthTargets();
    updateReadback();
    updateHpBlock(chain);
    updateIncome();
    updateQuarters(chain);
    renderMonthTable(chain);
    updateStep5();
    updateOath();
    updateProgress();
    updateLegLabels();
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
    var hpNow = num(data.s2_hp_now);
    var chain = monthChain();
    var hpTgt = chainEnd(chain);
    var janHp = chain[0] ? chain[0].t : 0;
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
      '<h2 class="bk-h2">STEP 2. 2027년 12월 최종 도착점<span>(매월 전월의 120% · 내 현재 능력의 120%)</span></h2>' +
      '<p class="bk-guide">‘유지’가 아닌 ‘성장’입니다. 매월 전월의 120%씩 12개월을 이어 가면, 12월에는 이번 달의 약 8.9배가 됩니다. 120%는 도전 목표이며, 다 못 채워도 괜찮습니다.</p>' +
      '<table class="bk-kv"><tbody>' +
      "<tr><th>2027년 목표 직급</th><td>2027년 " + m + "월 [ " + g + " ] 직급 달성 및 안정적 유지</td></tr>" +
      "<tr><th>목표 그룹 매출(HP)</th><td>2027년 12월 기준 월 " +
      (hpTgt > 0 ? '<span class="bk-val">' + fmtNum(hpTgt) + "</span>만 HP" : '<span class="bk-blank" style="min-width:4em"></span> 만 HP') +
      (hpNow > 0
        ? "<br>이번 달 " + fmtNum(hpNow) + "만 HP에서 매월 120%씩 12개월 (1월 " + fmtNum(janHp) + "만 HP)"
        : "<br>매월 전월 대비 +20%씩 12개월") +
      "</td></tr>" +
      "<tr><th>목표 수입 및 보상</th><td>월 시스템 수입 " + vUnit("s2_income", 4, "만 원") +
      " / 2028년 비전 세미나(가족여행) 달성 [ " + mark("s2_seminar") + " ]</td></tr>" +
      "</tbody></table></section>";
  }

  function bookStep3() {
    var head = '<table class="bk-table"><colgroup><col style="width:9%">';
    LEGS.forEach(function () { head += '<col style="width:11.375%">'; });
    head += "</colgroup><thead><tr><th>구분</th>";
    LEGS.forEach(function (leg) {
      head += "<th>" + leg.name + (leg.sub ? " (" + leg.sub + ")" : "") + "</th>";
    });
    head += "</tr></thead><tbody>";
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
      '<h2 class="bk-h2">STEP 4. 2027년 월별·분기 로드맵<span>(매월 전월의 120% · 달마다 수정 가능)</span></h2>' +
      '<p class="bk-guide">이번 달에서 매월 120%씩 이어 가며, 그 달 실제가 나오면 다음 달 목표를 그 값의 120%로 다시 잡습니다.</p>' +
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
      '<h2 class="bk-h2">STEP 5. 단기 행동 목표<span>: 매월 120% 도전 목표를 위한 나의 주간·일일 약속</span></h2>' +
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
    var head = '<table class="bk-table"><colgroup><col style="width:4.5%">';
    LEGS.forEach(function () { head += '<col style="width:11.9375%">'; });
    head += "</colgroup><thead><tr><th>월</th>";
    LEGS.forEach(function (leg) {
      var nm = raw("s3_" + leg.n + "_leader");
      head += "<th>" + leg.name + (leg.sub ? " (" + leg.sub + ")" : "") +
        (nm ? "<br>" + esc(nm) : "") + "</th>";
    });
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
      '<p class="bk-guide" style="margin:6px 0 0">레그별 월 목표 — 각 칸 위에서부터 직급 / 매출(만 HP) / 세미나 · 목표는 매월 120% 기준</p>' +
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

  function bookLegMap() {
    var m = vdMonth();
    var myName = raw("i_name");
    var rows = "";
    legs7().forEach(function (leg) {
      var mem = vdGet(m, leg.n);
      var nm = raw("s3_" + leg.n + "_leader");
      var lines = mem.map(function (p) {
        return [p.n, p.r, p.h].filter(function (x) { return String(x || "").trim() !== ""; })
          .map(function (x) { return esc(x); }).join(" · ");
      }).filter(function (x) { return !!x; });
      var cell = lines.length ? lines.join("<br>") : '<span class="bk-blank" style="min-width:12em"></span>';
      rows += '<tr><th>' + leg.name + (nm ? "<br>" + esc(nm) : "") + "</th><td>" + cell + "</td></tr>";
    });
    return '<section class="bk-sec bk-sec--keep">' +
      '<h2 class="bk-h2">가상 레그도<span>(' + vdLabel(m) + ')</span></h2>' +
      '<p class="bk-guide">나를 중심으로 7개 레그에 함께할 사람을 미리 그려 둔 것입니다. 매달 고쳐 씁니다.</p>' +
      '<p class="bk-vd-root"><b>' + (myName ? esc(myName) : "나") + "</b> (본인) → 1~7레그</p>" +
      '<table class="bk-table"><colgroup><col style="width:22%"><col style="width:78%"></colgroup>' +
      "<thead><tr><th>레그</th><th>가상 파트너 (성함 · 직급/메모 · 목표 HP)</th></tr></thead><tbody>" +
      rows + "</tbody></table></section>";
  }

  function renderBook() {
    var sheet = $("#sheet");
    if (!sheet) return;
    sheet.innerHTML = bookCover() +
      '<div class="bk-page">' + bookStep12() + bookStep3() + "</div>" +
      '<div class="bk-page">' + bookLegMap() + "</div>" +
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
    if (SCREENS[i] === "screen-legmap") renderLegMap();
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

  /* ── ☁️ 기기 연동 (파일 백업 · 내 구글 시트 자동 동기화) ─────────────── */
  var KEY_SYNC_URL = "dreambook_sync_url";
  var KEY_SYNC_META = "dreambook_sync_meta";
  var KEY_ROLLBACK = "dreambook2027_v1.before_sync";
  var SYNC_WAIT = 1500;

  var syncUrl = "";
  var syncState = "idle";     /* idle · syncing · connected · offline */
  var syncLastAt = 0;
  var syncPushedAt = 0;
  var syncTimer = null;
  var syncBusy = false;
  var syncPending = false;

  function timeStamp(ts) {
    if (!(ts > 0)) return "—";
    var d = new Date(ts);
    var n = new Date();
    var same = d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
    return same ? timeLabel(ts) : (d.getMonth() + 1) + "월 " + d.getDate() + "일 " + timeLabel(ts);
  }

  function syncSaveMeta() {
    try {
      localStorage.setItem(KEY_SYNC_META, JSON.stringify({ lastAt: syncLastAt, pushedAt: syncPushedAt }));
    } catch (e) { /* 무시 */ }
  }

  function syncSetState(s) {
    syncState = s;
    syncPaint();
  }

  function syncMsg(text) {
    var el = $("#syncMsg");
    if (el) el.textContent = text || "";
  }
  function fileNote(text) {
    var el = $("#syncFileNote");
    if (el) el.textContent = text || "";
  }

  function syncPaint() {
    var st = syncUrl ? syncState : "off";
    var pill = $("#syncPill");
    var ptext = $("#syncPillText");
    if (pill) {
      pill.dataset.state = st;
      pill.title = syncUrl
        ? "기기 연동 · " + (syncState === "connected"
            ? "연결됨 (마지막 동기화 " + timeStamp(syncLastAt) + ")"
            : syncState === "syncing" ? "동기화 중"
            : syncState === "offline" ? "오프라인" : "연결됨")
        : "노트북·모바일 기기 연동";
    }
    if (ptext) {
      if (!syncUrl) ptext.textContent = "기기 연동";
      else if (syncState === "syncing") ptext.textContent = "동기화 중…";
      else if (syncState === "offline") ptext.textContent = "오프라인";
      else if (syncState === "connected") ptext.textContent = "연결됨 · " + timeStamp(syncLastAt);
      else ptext.textContent = "기기 연동";
    }

    var line = $("#syncStatus");
    if (line) {
      line.dataset.state = st;
      if (!syncUrl) {
        line.textContent = "아직 연동하지 않았습니다 · 이 기기에만 저장되고 있습니다.";
      } else if (syncState === "syncing") {
        line.textContent = "동기화 중…";
      } else if (syncState === "offline") {
        line.textContent = "⚠ 오프라인 · 인터넷이 닿으면 자동으로 다시 저장합니다.";
      } else {
        line.innerHTML = "✓ 연결됨 · 마지막 동기화 <b>" + timeStamp(syncLastAt) + "</b>";
      }
    }

    var nowBtn = $("#syncNow");
    if (nowBtn) nowBtn.disabled = !syncUrl;
    var dis = $("#syncDisconnect");
    if (dis) dis.hidden = !syncUrl;
    var urlInp = $("#syncUrl");
    if (urlInp && document.activeElement !== urlInp) urlInp.value = syncUrl;
  }

  /* 이 기기의 내용을 구글 시트로 올립니다. */
  function syncPush(note, keepalive) {
    if (!syncUrl) return;
    var at = updatedAt;
    if (!(at > 0)) return;
    if (at <= syncPushedAt) return;
    if (syncBusy) { syncPending = true; return; }
    clearTimeout(syncTimer);
    syncTimer = null;
    syncSetState("syncing");
    var body = JSON.stringify({ v: 1, updatedAt: at, savedAt: savedAt || at, fields: data });
    fetch(syncUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: body,
      redirect: "follow",
      cache: "no-store",
      keepalive: !!keepalive
    }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      syncPushedAt = at;
      syncLastAt = Date.now();
      syncSaveMeta();
      syncSetState("connected");
      if (note) syncMsg(note);
    }).catch(function () {
      syncSetState("offline");
      syncMsg("구글 시트에 저장하지 못했습니다. 인터넷 연결과 배포 상태(액세스: 모든 사용자)를 확인해 주세요.");
    });
  }

  /* 입력이 멈추고 1.5초 뒤에 자동 저장합니다. */
  function syncQueue() {
    if (!syncUrl) return;
    if (!(updatedAt > syncPushedAt)) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(function () {
      syncTimer = null;
      syncPush();
    }, SYNC_WAIT);
  }

  /* 창을 닫을 때 밀린 저장을 보냅니다. */
  function syncFlush() {
    if (!syncUrl || !syncTimer) return;
    syncPush(null, true);
  }

  function syncFinish() {
    syncBusy = false;
    if (syncPending) {
      syncPending = false;
      setTimeout(function () { syncPush(); }, 250);
    }
  }

  /* 구글 시트의 최신본을 확인해, 더 새로우면 이 기기에 반영합니다. */
  function syncPull(manual) {
    if (!syncUrl) {
      if (manual) syncMsg("웹 앱 URL을 먼저 저장해 주세요.");
      return;
    }
    if (syncBusy) {
      if (manual) syncMsg("지금 동기화 중입니다…");
      return;
    }
    if (saveTimer) saveNow();
    syncBusy = true;
    syncSetState("syncing");
    if (manual) syncMsg("동기화 중…");

    var url = syncUrl + (syncUrl.indexOf("?") >= 0 ? "&" : "?") + "t=" + Date.now();
    fetch(url, { method: "GET", cache: "no-store", redirect: "follow" })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.text();
      })
      .then(function (text) {
        var o = null;
        try { o = JSON.parse(text); } catch (e) { o = null; }
        if (!o || typeof o !== "object") throw new Error("bad response");
        var fields = (o.fields && typeof o.fields === "object") ? o.fields : null;
        var rAt = fields ? num(o.updatedAt) : 0;

        if (fields && rAt > (updatedAt || 0) + 1000) {
          applyFields(fields, rAt);
          syncLastAt = Date.now();
          syncSaveMeta();
          syncSetState("connected");
          syncMsg("✓ 다른 기기에서 저장한 최신 내용을 불러왔습니다 · " + timeStamp(rAt));
          syncFinish();
          return;
        }
        if (updatedAt > rAt) {
          syncBusy = false;
          if (manual) syncMsg("이 기기 내용이 더 새롭습니다. 구글 시트로 올리는 중…");
          syncPush(manual ? "✓ 이 기기 내용을 구글 시트에 올렸습니다 · " + timeStamp(updatedAt) : null);
          return;
        }
        syncLastAt = Date.now();
        syncSaveMeta();
        syncSetState("connected");
        if (!fields) {
          /* 서버가 비어 있으면 이 기기 내용을 처음 한 번 올려 둡니다. */
          var hasLocal = fieldKeysOf(data).some(function (k) { return isFilled(k); });
          if (hasLocal) {
            if (!(updatedAt > 0)) updatedAt = Date.now();
            syncBusy = false;
            syncPush(manual ? "✓ 이 기기 내용을 구글 시트에 올렸습니다 · " + timeStamp(updatedAt) : null);
            return;
          }
        }
        if (manual) syncMsg(fields ? "✓ 이미 최신 상태입니다 · " + timeStamp(syncLastAt) : "서버가 비어 있습니다. 이 기기에서 칸을 고치면 자동으로 올라갑니다.");
        syncFinish();
      })
      .catch(function () {
        syncSetState("offline");
        syncMsg("구글 시트에 연결하지 못했습니다. 인터넷 연결과 웹 앱 URL·배포 상태를 확인해 주세요.");
        syncFinish();
      });
  }

  /* 받은 내용으로 이 기기를 바꿉니다. (바꾸기 전 내용은 한 벌 남겨 둡니다) */
  function applyFields(fields, at) {
    try {
      localStorage.setItem(KEY_ROLLBACK, JSON.stringify({
        fields: data, savedAt: savedAt, updatedAt: updatedAt, at: Date.now()
      }));
    } catch (e) { /* 무시 */ }
    data = {};
    Object.keys(fields).forEach(function (k) { data[k] = fields[k]; });
    updatedAt = at;
    savedAt = at;
    syncPushedAt = at;
    try {
      localStorage.setItem(KEY, JSON.stringify({ v: 1, fields: data, savedAt: savedAt, updatedAt: updatedAt }));
    } catch (e) { /* 무시 */ }
    paintFromData();
  }

  function paintFromData() {
    $$("[data-k]").forEach(function (el) {
      var k = el.getAttribute("data-k");
      if (el.classList && el.classList.contains("mt-in--t")) return;
      if (el.type === "checkbox") { el.checked = !!data[k]; return; }
      el.value = (k in data) ? data[k] : "";
    });
    updateAll();
    renderLegMap();
    if (cur === SCREENS.length - 1) renderBook();
    syncPaint();
  }

  /* ── ① 파일로 백업 / 불러오기 ─────────────────────────────────────── */
  function stampForFile(ts) {
    var d = new Date(ts);
    function p(x) { return ("0" + x).slice(-2); }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "_" + p(d.getHours()) + p(d.getMinutes());
  }

  function syncExport() {
    if (saveTimer) saveNow();
    var nowTs = Date.now();
    var payload = {
      app: "2027 드림북 빌더",
      kind: "dreambook-backup",
      v: 1,
      exportedAt: new Date(nowTs).toISOString(),
      updatedAt: updatedAt || savedAt || nowTs,
      savedAt: savedAt || nowTs,
      fields: data
    };
    var text = JSON.stringify(payload, null, 2);
    var name = "dreambook2027-" + stampForFile(nowTs) + ".json";
    try {
      var blob = new Blob([text], { type: "application/json" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      setTimeout(function () {
        try { URL.revokeObjectURL(a.href); } catch (e) { /* 무시 */ }
        if (a.parentNode) a.parentNode.removeChild(a);
      }, 2000);
      fileNote("📤 백업 파일을 내려받았습니다 · " + name + " · 저장된 칸 " + Object.keys(data).length + "개");
    } catch (e) {
      fileNote("내려받기가 막혔습니다. 브라우저 설정에서 다운로드를 허용해 주세요.");
    }
  }

  function fieldKeysOf(o) {
    return Object.keys(o).filter(function (k) {
      return /^(i_|s1_|s2_|s3_|s4_|s5_|s6_|y_\d|n_\d|m_\d|vd_)/.test(k);
    });
  }

  function syncImportFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onerror = function () { fileNote("파일을 읽지 못했습니다. 다른 파일로 다시 해 보세요."); };
    reader.onload = function () {
      var o = null;
      try { o = JSON.parse(String(reader.result)); } catch (e) { o = null; }
      if (!o || typeof o !== "object" || Array.isArray(o)) {
        fileNote("❌ 드림북 백업 파일이 아닙니다. .json 파일을 골라 주세요.");
        return;
      }
      var fields = null;
      if (o.fields && typeof o.fields === "object") fields = o.fields;
      else if (o.dreambook && o.dreambook.fields && typeof o.dreambook.fields === "object") fields = o.dreambook.fields;
      else if (fieldKeysOf(o).length >= 3) fields = o;
      if (!fields) {
        fileNote("❌ 이 파일에서 드림북 칸을 찾지 못했습니다.");
        return;
      }
      var keys = fieldKeysOf(fields);
      if (!keys.length) {
        fileNote("❌ 백업 파일에 담긴 칸이 없습니다.");
        return;
      }
      var filled = fieldKeysOf(data).filter(function (k) { return isFilled(k); }).length;
      if (filled > 0) {
        var ok = window.confirm("이 기기에 작성 중인 내용이 있습니다.\n백업 파일 내용으로 바꿀까요?\n\n(지금 내용은 이 기기 안에 한 벌 남겨 둡니다.)");
        if (!ok) { fileNote("불러오기를 취소했습니다."); return; }
      }
      applyFields(fields, Date.now());
      syncPushedAt = 0;           /* 불러온 내용은 다른 기기로도 올립니다 */
      syncSaveMeta();
      syncQueue();
      var vdMonths = 0;
      ["base", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"].forEach(function (m) {
        for (var n = 1; n <= 7; n++) {
          var s = fields["vd_" + m + "_" + n];
          if (s && s !== "[]") { vdMonths++; break; }
        }
      });
      fileNote("✓ 백업 파일을 불러왔습니다 · 칸 " + keys.length + "개" +
        (vdMonths ? " · 가상 레그도 " + vdMonths + "개월분" : ""));
    };
    reader.readAsText(file);
  }

  /* ── ② 웹 앱 URL 저장 · 동기화 · 해제 ───────────────────────────────── */
  function syncSaveUrl() {
    var inp = $("#syncUrl");
    var v = String(inp ? inp.value : "").trim();
    if (!v) { syncMsg("웹 앱 URL을 붙여넣어 주세요."); return; }
    if (!/^https:\/\/\S+\/exec(\?\S*)?$/.test(v)) {
      syncMsg("https://script.google.com/macros/s/…/exec 형태의 주소를 넣어 주세요.");
      return;
    }
    syncUrl = v;
    try { localStorage.setItem(KEY_SYNC_URL, v); } catch (e) { /* 무시 */ }
    syncPushedAt = 0;
    syncLastAt = 0;
    syncSaveMeta();
    syncSetState("syncing");
    syncMsg("저장했습니다. 구글 시트와 맞춰 보는 중…");
    syncPull(true);
  }

  function syncDisconnect() {
    var ok = window.confirm("기기 연동을 끊을까요?\n이 기기의 작성 내용은 그대로 남고, 더 이상 구글 시트로 자동 저장·불러오기를 하지 않습니다.");
    if (!ok) return;
    syncUrl = "";
    syncLastAt = 0;
    syncPushedAt = 0;
    try {
      localStorage.removeItem(KEY_SYNC_URL);
      localStorage.removeItem(KEY_SYNC_META);
    } catch (e) { /* 무시 */ }
    var inp = $("#syncUrl");
    if (inp) inp.value = "";
    clearTimeout(syncTimer);
    syncTimer = null;
    syncSetState("idle");
    syncMsg("연동을 끊었습니다. 이 기기에만 저장합니다.");
  }

  function syncOpen() {
    var m = $("#syncModal");
    if (!m) return;
    m.hidden = false;
    document.body.classList.add("sync-open");
    syncPaint();
    var x = m.querySelector(".sync-x");
    if (x) x.focus();
  }

  function syncClose() {
    var m = $("#syncModal");
    if (!m) return;
    m.hidden = true;
    document.body.classList.remove("sync-open");
    var pill = $("#syncPill");
    if (pill) pill.focus();
  }

  function syncInit() {
    try { syncUrl = String(localStorage.getItem(KEY_SYNC_URL) || "").trim(); } catch (e) { syncUrl = ""; }
    var meta = null;
    try { meta = JSON.parse(localStorage.getItem(KEY_SYNC_META) || "null"); } catch (e) { meta = null; }
    if (meta) {
      syncLastAt = num(meta.lastAt);
      syncPushedAt = num(meta.pushedAt);
    }
    var inp = $("#syncUrl");
    if (inp) inp.value = syncUrl;
    syncPaint();
    if (syncUrl) {
      syncSetState("syncing");
      setTimeout(function () { syncPull(false); }, 700);
    }
  }

  /* ── 이벤트 ────────────────────────────────────────────────────────── */
  function bind() {
    document.addEventListener("input", function (e) {
      var el = e.target;
      if (!el || !el.getAttribute || !el.getAttribute("data-k")) return;
      var k = el.getAttribute("data-k");
      data[k] = el.type === "checkbox" ? el.checked : el.value;
      scheduleSave();
      syncKeyEls(k);
      if (k.indexOf("s3_") === 0) updateLegLabels();
      /* 월별 표 칸은 입력 중에 다음 달까지 다시 계산하지 않고, 입력을 마칠 때 반영합니다. */
      if (el.classList && el.classList.contains("mt-in")) return;
      updateAll();
    });

    document.addEventListener("change", function (e) {
      var el = e.target;
      if (!el || !el.getAttribute || !el.getAttribute("data-k")) return;
      var k = el.getAttribute("data-k");
      data[k] = el.type === "checkbox" ? el.checked : el.value;
      scheduleSave();
      syncKeyEls(k);
      if (k.indexOf("s3_") === 0) updateLegLabels();
      updateAll();
    });

    document.addEventListener("focusin", function (e) {
      var el = e.target;
      if (!el || !el.classList || !el.classList.contains("mt-in")) return;
      el.dataset.fresh = "1";
      /* 자동으로 계산된 목표는 칸을 누를 때 비우고, 계산값을 회색 안내로 보여 줍니다. */
      if (el.classList.contains("mt-in--t") && !el.classList.contains("is-over") && el.dataset.auto) {
        el.placeholder = el.dataset.auto;
        el.value = "";
      } else {
        setTimeout(function () { try { el.select(); } catch (err) { /* 무시 */ } }, 0);
      }
    });

    /* 칸을 막 누르고 첫 글자를 칠 때는 기존 숫자를 밀어내고 새로 씁니다. */
    document.addEventListener("keydown", function (e) {
      var el = e.target;
      if (!el || !el.classList || !el.classList.contains("mt-in")) return;
      if (el.dataset.fresh !== "1") return;
      if (e.key === "Tab" || e.key === "Shift" || e.key === "Enter" || e.key === "Escape" ||
          e.key === "ArrowLeft" || e.key === "ArrowRight") return;
      try { el.select(); } catch (err) { /* 무시 */ }
      el.dataset.fresh = "0";
    });

    document.addEventListener("focusout", function (e) {
      var el = e.target;
      if (!el || !el.hasAttribute || !el.hasAttribute("data-numfmt")) return;
      var k = el.getAttribute("data-k");
      var v = num(el.value);
      if (String(el.value).trim() === "") {
        data[k] = "";
        el.value = "";
      } else if (v > 0) {
        data[k] = fmtNum(v);
        el.value = fmtNum(v);
      } else {
        data[k] = el.value;
      }
      scheduleSave();
      updateAll();
    });

    document.addEventListener("click", function (e) {
      var t = e.target.closest ? e.target.closest("[data-goto],[data-fill],[data-fillq],[data-size]") : null;
      if (!t) return;

      if (t.hasAttribute("data-size")) {
        setFont(t.getAttribute("data-size"), true);
        return;
      }
      if (t.hasAttribute("data-goto")) {
        go(parseInt(t.getAttribute("data-goto"), 10) || 0);
        return;
      }
      if (t.hasAttribute("data-fill")) {
        var tgtK = t.getAttribute("data-fill");
        var nowK = tgtK === "s2_hp_target" ? "s2_hp_now" : "s2_income_now";
        var now = num(data[nowK]);
        if (now > 0) {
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
        var qc = monthChain();
        var qv = qc[endMonth - 1] ? qc[endMonth - 1].t : 0;
        if (qv > 0) {
          var key = t.getAttribute("data-fillq");
          var text = "월 " + fmtNum(qv) + "만 HP";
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

    var vdBox = $("#vdCanvas");
    if (vdBox) {
      vdBox.addEventListener("input", function (e) {
        var el = e.target;
        if (!el || !el.getAttribute || !el.getAttribute("data-vd")) return;
        var p = el.getAttribute("data-vd").split("_");
        var arr = vdGet(vdMonth(), p[0]);
        var idx = parseInt(p[1], 10);
        if (!arr[idx]) return;
        arr[idx][p[2]] = el.value;
        vdSet(vdMonth(), p[0], arr);
        scheduleSave();
      });
      vdBox.addEventListener("click", function (e) {
        var t = e.target.closest ? e.target.closest("[data-vdadd],[data-vddel]") : null;
        if (!t) return;
        var m = vdMonth();
        var focusLeg = null, focusIdx = 0;
        if (t.hasAttribute("data-vdadd")) {
          var leg = t.getAttribute("data-vdadd");
          var arr = vdGet(m, leg);
          arr.push({ n: "", r: "", h: "" });
          vdSet(m, leg, arr);
          focusLeg = leg;
          focusIdx = arr.length - 1;
        } else {
          var q = t.getAttribute("data-vddel").split("_");
          var arr2 = vdGet(m, q[0]);
          arr2.splice(parseInt(q[1], 10), 1);
          vdSet(m, q[0], arr2);
        }
        scheduleSave();
        renderLegMap();
        if (focusLeg) {
          var inp = vdBox.querySelector('input[data-vd="' + focusLeg + "_" + focusIdx + '_n"]');
          if (inp) inp.focus();
        }
      });
    }

    var vdMonths = $("#vdMonths");
    if (vdMonths) vdMonths.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest("[data-vdmonth]") : null;
      if (!b) return;
      data.vd_month = b.getAttribute("data-vdmonth");
      scheduleSave();
      renderLegMap();
    });

    var vdCopy = $("#vdCopyPrev");
    if (vdCopy) vdCopy.addEventListener("click", legMapCopyPrev);

    var recalcBtn = $("#recalcMonths");
    if (recalcBtn) recalcBtn.addEventListener("click", function () {
      var chain = monthChain();
      var hasOver = chain.some(function (c) { return c.over; });
      if (hasOver) {
        var ok = window.confirm("직접 고친 목표가 있습니다.\n지금 실제 값에서 매월 120%로 12개월 목표를 다시 계산할까요?\n(실제 값은 그대로 둡니다.)");
        if (!ok) return;
      }
      clearMonthOverrides();
      scheduleSave();
      updateAll();
      var note = $("#monthNote");
      if (note) note.innerHTML = "<b>다시 계산했습니다.</b> 이번 달과 실제 값에서 매월 120%로 12개월 목표를 새로 잡았습니다.";
    });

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
      var ask = "이 기기에 저장된 드림북 작성 내용을 모두 지웁니다.\n지우면 되돌릴 수 없습니다. 계속할까요?";
      if (syncUrl) ask += "\n\n☁️ 기기 연동도 함께 끊깁니다. (구글 시트에 저장된 내용은 그대로 남습니다)";
      var ok = window.confirm(ask);
      if (!ok) return;
      clearTimeout(syncTimer);
      syncTimer = null;
      syncUrl = "";
      try {
        localStorage.removeItem(KEY);
        localStorage.removeItem(KEY_UI);
        localStorage.removeItem(KEY_SYNC_URL);
        localStorage.removeItem(KEY_SYNC_META);
        localStorage.removeItem(KEY_ROLLBACK);
      } catch (e) { /* 무시 */ }
      window.location.reload();
    });

    window.addEventListener("pagehide", function () { if (saveTimer) saveNow(); syncFlush(); });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden && saveTimer) saveNow();
      if (document.hidden) syncFlush();
    });
  }

  /* ── 기기 연동 창 이벤트 ─────────────────────────────────────────────── */
  function syncBind() {
    var pill = $("#syncPill");
    if (pill) pill.addEventListener("click", syncOpen);

    $$("[data-sync-close]").forEach(function (el) {
      el.addEventListener("click", syncClose);
    });

    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      var m = $("#syncModal");
      if (m && !m.hidden) syncClose();
    });

    var ex = $("#syncExport");
    if (ex) ex.addEventListener("click", syncExport);

    var imBtn = $("#syncImportBtn");
    var imFile = $("#syncImportFile");
    if (imBtn && imFile) {
      imBtn.addEventListener("click", function () { fileNote(""); imFile.click(); });
      imFile.addEventListener("change", function () {
        var f = imFile.files && imFile.files[0];
        if (f) syncImportFile(f);
        imFile.value = "";
      });
    }

    var saveBtn = $("#syncSaveUrl");
    if (saveBtn) saveBtn.addEventListener("click", syncSaveUrl);

    var urlInp = $("#syncUrl");
    if (urlInp) urlInp.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); syncSaveUrl(); }
    });

    var nowBtn = $("#syncNow");
    if (nowBtn) nowBtn.addEventListener("click", function () {
      if (saveTimer) saveNow();
      syncPull(true);
    });

    var dis = $("#syncDisconnect");
    if (dis) dis.addEventListener("click", syncDisconnect);

    var codeEl = $("#syncCode");
    var copyBtn = $("#syncCopyCode");
    if (copyBtn) copyBtn.addEventListener("click", function () {
      var src = codeEl ? codeEl.value : "";
      copyText(src).then(function (ok) {
        copyBtn.textContent = ok ? "복사됨 ✓" : "길게 눌러 전체 선택";
        if (ok) syncMsg("Code.gs를 복사했습니다. Apps Script 편집기에 붙여넣으세요.");
        setTimeout(function () { copyBtn.textContent = "복사"; }, 2200);
      });
    });

    window.addEventListener("online", function () {
      if (!syncUrl) return;
      if (syncState === "offline") syncPull(false);
    });
    window.addEventListener("offline", function () {
      if (syncUrl) syncSetState("offline");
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
    var screen = 0;
    if (s && typeof s.name === "string" && s.name) {
      var idx = SCREENS.indexOf(s.name);
      screen = idx >= 0 ? idx : 0;
    } else if (s && typeof s.screen === "number") {
      /* 가상 레그도 화면이 STEP 3 뒤에 들어오면서 뒤 화면 번호가 하나씩 밀렸습니다. */
      screen = s.screen;
      if (!data.uiLegmap && screen >= 4) screen += 1;
    }
    if (!data.uiLegmap) { data.uiLegmap = 1; saveNow(); }
    go(screen, false);
  }

  /* ── 시작 ──────────────────────────────────────────────────────────── */
  buildLegPick();
  buildLegs();
  buildQuarters();
  buildMonthTable();
  buildYear();
  load();
  migrateOld120();
  migrateLegs8();
  applyToDOM();
  bind();
  updateAll();
  renderLegMap();
  setStatus(savedAt ? "saved" : "idle");
  restoreUI();
  syncBind();
  syncInit();
})();
