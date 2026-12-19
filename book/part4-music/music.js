/* ==========================================================================
   4부 삶과 일 — 음치에 박치인 내가, 노래를 만듭니다
   독자가 쓰는 칸 (YOUR RECORD · 7일 실험)
   적은 글은 이 기기의 브라우저(localStorage)에만 저장됩니다.
   ========================================================================== */
(function () {
  "use strict";

  var KEY_RECORD = "sap.book.part4-music.record.v1";
  var KEY_DAYS = "sap.book.part4-music.days.v1";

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
  var FIELDS = ["folded", "wish"];
  var ELS = {
    folded: document.getElementById("recFolded"),
    wish: document.getElementById("recWish")
  };

  var record = load(KEY_RECORD, { folded: "", wish: "", savedAt: null });
  if (!record || typeof record !== "object") record = { folded: "", wish: "", savedAt: null };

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
    "접어 둔 일 하나를 고릅니다. 앞 장에 적은 것 중에서 고르면 됩니다.",
    "AI에게 말을 겁니다. “이걸 해 보고 싶은데 어디서부터 시작하면 좋을까?”",
    "아주 작게 하나 만들어 봅니다. 글 세 줄, 그림 한 장, 노래 한 소절이면 됩니다.",
    "마음에 안 드는 곳을 말로 고쳐 달라고 합니다. 잘 안 되면 그대로 적어 둡니다.",
    "어제 것을 조금 더 키웁니다. 한 편, 한 장, 한 곡을 끝까지 만들어 봅니다.",
    "가까운 한 사람에게 보여 줍니다.",
    "처음과 지금을 나란히 놓고 달라진 점을 한 줄로 적습니다."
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
