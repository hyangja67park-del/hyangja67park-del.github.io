/* ==========================================================================
   프롤로그 — 독자가 쓰는 칸 (YOUR RECORD · 7일 실험 · 모아보기 · 인쇄)
   적은 글은 이 기기의 브라우저(localStorage)에만 저장됩니다.
   ========================================================================== */
(function () {
  "use strict";

  var KEY_RECORD = "sap.book.prologue.record.v1";
  var KEY_DAYS = "sap.book.prologue.days.v1";

  var STORAGE_OK = (function () {
    try {
      window.localStorage.setItem("sap.check", "1");
      window.localStorage.removeItem("sap.check");
      return true;
    } catch (e) { return false; }
  })();

  function load(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function save(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) { return false; }
  }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function timeText(d) {
    var h = d.getHours(), m = d.getMinutes();
    var ap = h < 12 ? "오전" : "오후";
    var hh = h % 12; if (hh === 0) hh = 12;
    return ap + " " + hh + ":" + (m < 10 ? "0" : "") + m;
  }
  function dateText(d) {
    return d.getFullYear() + "년 " + (d.getMonth() + 1) + "월 " + d.getDate() + "일";
  }

  /* ── 나의 기록 ─────────────────────────────────────────────────────── */
  var record = load(KEY_RECORD, { dream: "", one: "", savedAt: null });
  if (!record || typeof record !== "object") record = { dream: "", one: "", savedAt: null };

  var dreamEl = document.getElementById("recDream");
  var oneEl = document.getElementById("recOne");
  var saveLine = document.querySelector("[data-save-line]");
  var saveText = document.querySelector("[data-save-text]");
  var saveTimer = null;

  function status(msg, saved) {
    if (!saveText) return;
    saveText.textContent = msg;
    if (saveLine) {
      saveLine.classList.toggle("is-saved", !!saved);
      saveLine.classList.toggle("is-warn", !STORAGE_OK);
    }
  }

  function stamp() {
    record.dream = dreamEl ? dreamEl.value : record.dream;
    record.one = oneEl ? oneEl.value : record.one;
    record.savedAt = Date.now();
    return save(KEY_RECORD, record);
  }

  function queueSave() {
    if (!STORAGE_OK) {
      status("이 브라우저에는 저장할 수 없습니다. 창을 닫으면 적은 글이 사라집니다.", false);
      return;
    }
    status("저장하는 중…", false);
    if (saveTimer) window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(function () {
      if (stamp()) status("저장됨 · " + timeText(new Date(record.savedAt)), true);
      else status("저장하지 못했습니다. 잠시 뒤 다시 적어 주세요.", false);
    }, 450);
  }

  if (dreamEl) {
    dreamEl.value = record.dream || "";
    dreamEl.addEventListener("input", queueSave);
  }
  if (oneEl) {
    oneEl.value = record.one || "";
    oneEl.addEventListener("input", queueSave);
  }

  if (!STORAGE_OK) {
    status("이 브라우저에는 저장할 수 없습니다. 창을 닫으면 적은 글이 사라집니다.", false);
  } else if (record.savedAt && (record.dream || record.one)) {
    status("저장됨 · " + timeText(new Date(record.savedAt)), true);
  } else {
    status("아직 적지 않았습니다", false);
  }

  /* 창을 닫거나 다른 곳으로 갈 때 마지막 글자를 남긴다 */
  function flush() {
    if (!STORAGE_OK) return;
    if (dreamEl && oneEl && (dreamEl.value || oneEl.value)) stamp();
  }
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") flush();
  });

  /* ── 7일 실험 ──────────────────────────────────────────────────────── */
  var dayList = document.getElementById("dayList");
  var dayCount = document.getElementById("dayCount");

  var days = load(KEY_DAYS, null);
  if (!Array.isArray(days) || days.length !== 7) {
    days = [];
    for (var i = 0; i < 7; i++) days.push({ done: false, memo: "" });
  }

  var dayTimer = null;
  function saveDays() {
    if (!STORAGE_OK || !save(KEY_DAYS, days)) return;
  }
  function saveDaysSoon() {
    if (dayTimer) window.clearTimeout(dayTimer);
    dayTimer = window.setTimeout(saveDays, 400);
  }

  function updateDayCount() {
    if (!dayCount) return;
    var done = days.filter(function (d) { return d.done; }).length;
    dayCount.innerHTML = "<b>" + done + "</b> / 7일";
    dayCount.setAttribute("aria-label", "7일 중 " + done + "일 했어요");
  }

  function renderDays() {
    if (!dayList) return;
    dayList.innerHTML = "";

    days.forEach(function (d, idx) {
      var n = idx + 1;

      var row = document.createElement("div");
      row.className = "day" + (d.done ? " is-done" : "");

      var cb = document.createElement("input");
      cb.type = "checkbox";
      cb.id = "day" + n;
      cb.checked = !!d.done;
      cb.setAttribute("aria-label", "DAY " + n + " 했어요");

      var label = document.createElement("label");
      label.className = "day-no";
      label.setAttribute("for", cb.id);
      label.textContent = "DAY " + n;

      var memo = document.createElement("input");
      memo.type = "text";
      memo.value = d.memo || "";
      memo.maxLength = 120;
      memo.placeholder = "한 줄 메모 (선택)";
      memo.setAttribute("aria-label", "DAY " + n + " 한 줄 메모");

      cb.addEventListener("change", function () {
        d.done = cb.checked;
        row.classList.toggle("is-done", d.done);
        saveDays();
        updateDayCount();
      });
      memo.addEventListener("input", function () {
        d.memo = memo.value;
        saveDaysSoon();
      });

      row.appendChild(cb);
      row.appendChild(label);
      row.appendChild(memo);
      dayList.appendChild(row);
    });

    updateDayCount();
  }
  renderDays();

  /* ── 모아보기 ──────────────────────────────────────────────────────── */
  var view = document.getElementById("kbView");
  var viewBody = document.getElementById("kbBody");
  var openBtn = document.getElementById("openSheet");
  var viewCloseBtns = Array.prototype.slice.call(document.querySelectorAll("[data-kb-close]"));
  var viewPrint = document.getElementById("kbPrint");
  var lastFocus = null;

  function item(title, value) {
    var wrap = document.createElement("div");
    wrap.className = "kb-item";
    var h = document.createElement("h3");
    h.textContent = title;
    var p = document.createElement("p");
    p.className = "body";
    if (value && String(value).trim()) {
      p.textContent = value;
    } else {
      p.classList.add("is-empty");
      p.textContent = "아직 적지 않았습니다.";
    }
    wrap.appendChild(h);
    wrap.appendChild(p);
    return wrap;
  }

  function fillView() {
    if (!viewBody) return;
    viewBody.innerHTML = "";

    flush();
    viewBody.appendChild(item("나의 2046년, 80세의 하루", record.dream));
    viewBody.appendChild(item("오늘 시작할 한 가지", record.one));

    var wrap = document.createElement("div");
    wrap.className = "kb-item";
    var h = document.createElement("h3");
    h.textContent = "7일 실험";
    var ul = document.createElement("ul");
    ul.className = "kb-days";
    days.forEach(function (d, idx) {
      var li = document.createElement("li");
      var b = document.createElement("b");
      b.textContent = "DAY " + (idx + 1);
      var s = document.createElement("span");
      s.textContent = (d.done ? "했어요" : "아직") + (d.memo ? " · " + d.memo : "");
      li.appendChild(b);
      li.appendChild(s);
      ul.appendChild(li);
    });
    wrap.appendChild(h);
    wrap.appendChild(ul);
    viewBody.appendChild(wrap);
  }

  function openView() {
    if (!view) return;
    lastFocus = document.activeElement;
    fillView();
    view.hidden = false;
    document.body.style.overflow = "hidden";
    if (viewCloseBtns[0]) viewCloseBtns[0].focus();
  }

  function closeView() {
    if (!view) return;
    view.hidden = true;
    document.body.style.overflow = "";
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  if (openBtn) openBtn.addEventListener("click", openView);
  viewCloseBtns.forEach(function (b) { b.addEventListener("click", closeView); });
  if (view) {
    view.addEventListener("click", function (e) {
      if (e.target === view) closeView();
    });
  }

  /* ── 인쇄 ──────────────────────────────────────────────────────────── */
  function buildPrint() {
    var sheet = document.getElementById("printSheet");
    if (!sheet) return;
    flush();

    var rows = days.map(function (d, idx) {
      return '<li class="p-day"><b>DAY ' + (idx + 1) + "</b><span>" +
        (d.done ? "했어요" : "아직") + (d.memo ? " · " + esc(d.memo) : "") +
        "</span></li>";
    }).join("");

    sheet.innerHTML =
      '<p class="p-kicker">슈퍼에이저 지니 · 프롤로그</p>' +
      "<h1>2046년, 80세의 나를 먼저 만나다</h1>" +
      "<p>" + dateText(new Date()) + " · 나의 기록</p>" +
      "<h2>나의 2046년, 80세의 하루</h2>" +
      "<p>" + (record.dream ? esc(record.dream) : "—") + "</p>" +
      "<h2>오늘 시작할 한 가지</h2>" +
      "<p>" + (record.one ? esc(record.one) : "—") + "</p>" +
      "<h2>7일 실험</h2><ul>" + rows + "</ul>" +
      '<p class="p-foot">이 종이는 이 기기의 브라우저에 저장된 나의 기록을 그대로 옮긴 것입니다. ' +
      "적은 글은 다른 사람에게 저절로 보내지지 않습니다.</p>";
  }

  function doPrint() {
    buildPrint();
    window.print();
  }

  if (viewPrint) viewPrint.addEventListener("click", doPrint);

  var printBtn = document.getElementById("printBtn");
  if (printBtn) {
    printBtn.addEventListener("click", function () {
      if (view && !view.hidden) closeView();
      doPrint();
    });
  }

  /* Esc 로 모아보기 닫기 */
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && view && !view.hidden) {
      e.preventDefault();
      closeView();
    }
  });

  /* 확인용 창구 : 인쇄 종이만 만들고 인쇄 창은 열지 않는다 */
  window.SUPERAGER_PROLOGUE = { buildPrint: buildPrint };
})();
