/* ==========================================================================
   슈퍼에이저 지니 — 웹책 공통 '나의 변화 기록'   book/shared/change.js

   하는 일
     · 각 장의 ⑤ 변화 기록 안 [data-change-form] 의 [data-change-input] 글을
       이 기기의 브라우저(localStorage)에 자동 저장합니다.
     · 키는 장마다 따로: sap.book.<data-book>.change.v1
   안내 문구([data-change-status])가 저장 상태를 보여 줍니다.
   ========================================================================== */
(function () {
  "use strict";

  var body = document.body;
  if (!body) return;
  var form = document.querySelector("[data-change-form]");
  if (!form) return;
  var input = form.querySelector("[data-change-input]");
  if (!input) return;

  var bookId = body.getAttribute("data-book") || "book";
  var KEY = "sap.book." + bookId + ".change.v1";
  var line = form.querySelector("[data-change-save-line]");
  var statusEl = form.querySelector("[data-change-status]");
  var GUIDE = "이 브라우저에 저장됩니다";

  var STORAGE_OK = (function () {
    try {
      window.localStorage.setItem("sap.check", "1");
      window.localStorage.removeItem("sap.check");
      return true;
    } catch (e) { return false; }
  })();

  function load() {
    try {
      var raw = window.localStorage.getItem(KEY);
      if (!raw) return null;
      var v = JSON.parse(raw);
      if (typeof v === "string") return { text: v, savedAt: null };
      return (v && typeof v === "object") ? v : null;
    } catch (e) { return null; }
  }
  function save(value) {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(value));
      return true;
    } catch (e) { return false; }
  }
  function timeText(d) {
    var h = d.getHours(), m = d.getMinutes();
    var ap = h < 12 ? "오전" : "오후";
    var hh = h % 12; if (hh === 0) hh = 12;
    return ap + " " + hh + ":" + (m < 10 ? "0" : "") + m;
  }
  function setStatus(msg, saved, warn) {
    if (statusEl) statusEl.textContent = msg;
    if (line) {
      line.classList.toggle("is-saved", !!saved);
      line.classList.toggle("is-warn", !!warn);
    }
  }

  var data = load();
  if (data && typeof data.text === "string" && data.text !== "") {
    input.value = data.text;
  }

  var timer = null;

  function stamp() {
    var value = { text: input.value, savedAt: Date.now() };
    if (save(value)) data = value;
    return value;
  }

  function queueSave() {
    if (!STORAGE_OK) {
      setStatus("이 브라우저에는 저장할 수 없습니다. 창을 닫으면 적은 글이 사라집니다.", false, true);
      return;
    }
    setStatus("저장하는 중…", false, false);
    if (timer) window.clearTimeout(timer);
    timer = window.setTimeout(function () {
      timer = null;
      var saved = stamp();
      if (data && data.savedAt === saved.savedAt) {
        setStatus("저장됨 · " + timeText(new Date(saved.savedAt)), true, false);
      } else {
        setStatus("저장하지 못했습니다. 잠시 뒤 다시 적어 주세요.", false, true);
      }
    }, 450);
  }

  function flush() {
    if (!STORAGE_OK) return;
    if (timer) { window.clearTimeout(timer); timer = null; }
    // 바뀐 것이 없으면 다시 쓰지 않는다 (저장된 기록을 그대로 둔다)
    if (data && data.text === input.value) return;
    if (!data && input.value === "") return;
    stamp();
  }

  if (!STORAGE_OK) {
    setStatus("이 브라우저에는 저장할 수 없습니다. 창을 닫으면 적은 글이 사라집니다.", false, true);
  } else if (data && data.savedAt && input.value) {
    setStatus("저장됨 · " + timeText(new Date(data.savedAt)), true, false);
  } else {
    setStatus(GUIDE, false, false);
  }

  input.addEventListener("input", queueSave);
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") flush();
  });

  /* 확인용 창구 */
  window.SUPERAGER_CHANGE = { key: KEY, flush: flush };
})();
