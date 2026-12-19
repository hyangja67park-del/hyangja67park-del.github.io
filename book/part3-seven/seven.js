/* ==========================================================================
   3부 관계 — 일곱 명이면 충분합니다
   독자가 쓰는 칸 (YOUR RECORD · 7일 실험)
   적은 글은 이 기기의 브라우저(localStorage)에만 저장됩니다.
   ========================================================================== */
(function () {
  "use strict";

  var KEY_RECORD = "sap.book.part3-seven.record.v1";
  var KEY_DAYS = "sap.book.part3-seven.days.v1";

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
  var FIELDS = ["seven", "energy", "gift"];
  var ELS = {
    seven: document.getElementById("recSeven"),
    energy: document.getElementById("recEnergy"),
    gift: document.getElementById("recGift")
  };

  var record = load(KEY_RECORD, { seven: "", energy: "", gift: "", savedAt: null });
  if (!record || typeof record !== "object") record = { seven: "", energy: "", gift: "", savedAt: null };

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
    "여든에도 만나고 싶은 사람 한 명의 이름을 적습니다.",
    "그 사람에게 안부를 묻는 짧은 문자를 보냅니다.",
    "오랫동안 연락하지 못한 사람 한 명을 떠올리고, 왜 멀어졌는지 한 줄 적습니다.",
    "오늘 만난 사람에게 고마운 점 하나를 말로 전합니다.",
    "내가 나눌 수 있는 재주 하나를 누군가에게 알려 주겠다고 제안합니다.",
    "한 사람과 30분, 다른 일 없이 이야기하거나 함께 걷습니다.",
    "일주일을 돌아보고, 기운을 준 만남과 기운을 뺀 만남을 나누어 적습니다."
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
