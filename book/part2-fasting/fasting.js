/* ==========================================================================
   2부 몸 — 일주일, 숫자는 거의 그대로였습니다
   독자가 쓰는 칸 (YOUR RECORD · 7일 실험)
   적은 글은 이 기기의 브라우저(localStorage)에만 저장됩니다.
   ========================================================================== */
(function () {
  "use strict";

  var KEY_RECORD = "sap.book.part2-fasting.record.v1";
  var KEY_DAYS = "sap.book.part2-fasting.days.v1";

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
  function timeText(d) {
    var h = d.getHours(), m = d.getMinutes();
    var ap = h < 12 ? "오전" : "오후";
    var hh = h % 12; if (hh === 0) hh = 12;
    return ap + " " + hh + ":" + (m < 10 ? "0" : "") + m;
  }

  /* ── 나의 기록 ─────────────────────────────────────────────────────── */
  var FIELDS = ["choice", "kind", "measure"];
  var ELS = {
    choice: document.getElementById("recChoice"),
    kind: document.getElementById("recKind"),
    measure: document.getElementById("recMeasure")
  };

  var record = load(KEY_RECORD, { choice: "", kind: "", measure: "", savedAt: null });
  if (!record || typeof record !== "object") record = { choice: "", kind: "", measure: "", savedAt: null };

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

  function anyValue() {
    return FIELDS.some(function (k) { return ELS[k] && ELS[k].value; });
  }

  function stamp() {
    FIELDS.forEach(function (k) { if (ELS[k]) record[k] = ELS[k].value; });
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

  FIELDS.forEach(function (k) {
    var el = ELS[k];
    if (!el) return;
    el.value = record[k] || "";
    el.addEventListener("input", queueSave);
  });

  if (!STORAGE_OK) {
    status("이 브라우저에는 저장할 수 없습니다. 창을 닫으면 적은 글이 사라집니다.", false);
  } else if (record.savedAt && anyValue()) {
    status("저장됨 · " + timeText(new Date(record.savedAt)), true);
  } else {
    status("아직 적지 않았습니다", false);
  }

  /* 창을 닫거나 다른 곳으로 갈 때 마지막 글자를 남긴다 */
  function flush() {
    if (!STORAGE_OK) return;
    if (anyValue()) stamp();
  }
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") flush();
  });

  /* ── 7일 실험 ──────────────────────────────────────────────────────── */
  var DAY_TEXTS = [
    "오늘의 숫자 하나를 재서 적어 둡니다. 체중이든 허리둘레든 하나면 됩니다.",
    "한 끼만, 반찬부터 한 바퀴 돌고 밥을 마지막에 먹어 봅니다.",
    "아침에 일어나 5분 동안 몸을 폅니다.",
    "오늘 한 번은 엘리베이터 대신 계단으로 갑니다.",
    "간식 시간에 단백질이 든 것을 하나 챙깁니다.",
    "일하다가 두 번, 자리에서 일어나 스트레칭을 합니다.",
    "첫날의 숫자를 다시 재고, 숫자 말고 달라진 것을 한 줄 적습니다."
  ];

  var dayList = document.getElementById("dayList");
  var dayCount = document.getElementById("dayCount");

  var days = load(KEY_DAYS, null);
  if (!Array.isArray(days) || days.length !== 7) {
    days = [];
    for (var i = 0; i < 7; i++) days.push({ done: false });
  }

  function saveDays() {
    if (!STORAGE_OK || !save(KEY_DAYS, days)) return;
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
      cb.setAttribute("aria-label", n + "일째 했어요");

      var label = document.createElement("label");
      label.className = "day-no";
      label.setAttribute("for", cb.id);
      label.textContent = n + "일째";

      var txt = document.createElement("span");
      txt.className = "day-text";
      txt.textContent = DAY_TEXTS[idx];

      cb.addEventListener("change", function () {
        d.done = cb.checked;
        row.classList.toggle("is-done", d.done);
        saveDays();
        updateDayCount();
      });

      row.appendChild(cb);
      row.appendChild(label);
      row.appendChild(txt);
      dayList.appendChild(row);
    });

    updateDayCount();
  }
  renderDays();
})();
