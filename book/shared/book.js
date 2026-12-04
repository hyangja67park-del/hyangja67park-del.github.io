/* ==========================================================================
   슈퍼에이저 지니 — 웹책 공통 껍데기 동작   book/shared/book.js

   하는 일
     · 글자 크기 (작게 / 보통 / 크게) — localStorage 에 기억
     · 한 단계씩 보여 주기 (이전 / 다음 · 키보드 ← → · 주소 #step-3)
     · 목차 서랍 (단계 이름은 각 .step 의 data-title)
     · 지난번에 보던 단계 기억

   새 장을 만들 때
     <body data-book="prologue" data-home="../../">
     안에 <section class="step" data-title="표지"> … </section> 을 9개 두고
     이 파일과 book.css 만 불러오면 됩니다.
     (두 파일을 고친 뒤에는 book.js?v=2 의 숫자를 올려 주세요. 캐시를 건너뜁니다.)
   ========================================================================== */
(function () {
  "use strict";

  var html = document.documentElement;
  var body = document.body;
  var steps = Array.prototype.slice.call(document.querySelectorAll(".wb-main .step"));
  if (!steps.length) return;

  var bookId = body.getAttribute("data-book") || "book";
  var home = body.getAttribute("data-home") || "../../";
  var KEY_FONT = "sap.book.font";
  var KEY_STEP = "sap.book." + bookId + ".step";

  function read(k) {
    try { return window.localStorage.getItem(k); } catch (e) { return null; }
  }
  function write(k, v) {
    try { window.localStorage.setItem(k, v); } catch (e) { /* 저장이 막힌 브라우저 */ }
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }

  function toTop() {
    try { window.scrollTo({ top: 0, behavior: "instant" }); }
    catch (e) { window.scrollTo(0, 0); }
  }

  /* ── 글자 크기 ──────────────────────────────────────────────────────── */
  var fsButtons = Array.prototype.slice.call(document.querySelectorAll("[data-size]"));
  function setFont(size, remember) {
    if (["sm", "md", "lg"].indexOf(size) < 0) size = "md";
    html.setAttribute("data-fs", size);
    fsButtons.forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-size") === size ? "true" : "false");
    });
    if (remember) write(KEY_FONT, size);
  }
  setFont(read(KEY_FONT) || "md", false);
  fsButtons.forEach(function (b) {
    b.addEventListener("click", function () {
      setFont(b.getAttribute("data-size"), true);
    });
  });

  /* ── 단계 ──────────────────────────────────────────────────────────── */
  var countEl = document.querySelector("[data-count]");
  var trackEl = document.querySelector(".wb-track i");
  var barEl = document.querySelector(".wb-nav-bar");
  var prevBtn = document.querySelector(".wb-btn--prev");
  var nextBtn = document.querySelector(".wb-btn--next");
  var tocBtn = document.querySelector("[data-toc]");
  var drawer = document.querySelector(".wb-drawer");
  var drawerClose = document.querySelector(".wb-close");
  var tocList = document.getElementById("wbTocList");
  var last = steps.length - 1;
  var current = 0;

  /* 목차 목록 만들기 */
  if (tocList) {
    steps.forEach(function (step, i) {
      var li = document.createElement("li");
      var b = document.createElement("button");
      b.type = "button";
      b.setAttribute("data-step", String(i));

      var no = document.createElement("span");
      no.className = "wb-toc-no";
      no.textContent = pad(i + 1);

      var title = document.createElement("span");
      title.textContent = step.getAttribute("data-title") || ("단계 " + (i + 1));

      b.appendChild(no);
      b.appendChild(title);
      b.addEventListener("click", function () {
        go(i);
        closeDrawer(true);
      });

      li.appendChild(b);
      tocList.appendChild(li);
    });
  }

  function render() {
    steps.forEach(function (s, i) {
      var on = i === current;
      s.classList.toggle("is-active", on);
      s.setAttribute("aria-hidden", on ? "false" : "true");
    });

    if (countEl) countEl.innerHTML = "<b>" + (current + 1) + "</b> / " + steps.length;

    var pct = ((current + 1) / steps.length) * 100;
    if (trackEl) trackEl.style.width = pct + "%";
    if (barEl) barEl.style.width = pct + "%";

    if (prevBtn) prevBtn.disabled = current === 0;

    if (nextBtn) {
      if (current === last) {
        nextBtn.textContent = "홈으로 →";
        nextBtn.setAttribute("aria-label", "홈페이지로 돌아가기");
      } else {
        nextBtn.textContent = "다음 →";
        nextBtn.setAttribute("aria-label", "다음 단계");
      }
    }

    if (tocList) {
      Array.prototype.forEach.call(tocList.querySelectorAll("button"), function (b) {
        b.setAttribute("aria-current",
          Number(b.getAttribute("data-step")) === current ? "true" : "false");
      });
    }

    write(KEY_STEP, String(current));
    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, "", "#step-" + (current + 1));
    }
  }

  function go(i) {
    i = Math.max(0, Math.min(last, Number(i) || 0));
    if (i === current) {
      toTop();
      return;
    }
    current = i;
    render();
    toTop();
  }

  /* 목차 서랍 */
  function drawerOpen() { return drawer && !drawer.hidden; }

  function openDrawer() {
    if (!drawer) return;
    drawer.hidden = false;
    body.style.overflow = "hidden";
    if (tocBtn) tocBtn.setAttribute("aria-expanded", "true");
    if (drawerClose) drawerClose.focus();
  }

  function closeDrawer(returnFocus) {
    if (!drawerOpen()) return;
    drawer.hidden = true;
    body.style.overflow = "";
    if (tocBtn) {
      tocBtn.setAttribute("aria-expanded", "false");
      if (returnFocus) tocBtn.focus();
    }
  }

  if (tocBtn) {
    tocBtn.addEventListener("click", function () {
      if (drawerOpen()) closeDrawer(true); else openDrawer();
    });
  }
  if (drawerClose) drawerClose.addEventListener("click", function () { closeDrawer(true); });
  if (drawer) {
    drawer.addEventListener("click", function (e) {
      if (e.target === drawer) closeDrawer(true);
    });
  }

  /* 이전 / 다음 */
  if (prevBtn) prevBtn.addEventListener("click", function () { go(current - 1); });
  if (nextBtn) {
    nextBtn.addEventListener("click", function () {
      if (current === last) { window.location.href = home; return; }
      go(current + 1);
    });
  }

  /* 표지의 '읽기 시작' 같은 내부 이동 */
  document.addEventListener("click", function (e) {
    var t = e.target.closest ? e.target.closest("[data-goto]") : null;
    if (!t) return;
    e.preventDefault();
    go(Number(t.getAttribute("data-goto")) || 0);
  });

  /* 키보드 : ← → , Esc */
  document.addEventListener("keydown", function (e) {
    if (e.defaultPrevented) return;
    if (e.key === "Escape") {
      if (drawerOpen()) { e.preventDefault(); closeDrawer(true); }
      return;
    }
    var tag = (e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select" || e.target.isContentEditable) return;
    if (drawerOpen() || body.style.overflow === "hidden") return;
    if (e.key === "ArrowRight") { e.preventDefault(); go(current + 1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); go(current - 1); }
  });

  /* 처음 열 때 : 주소 → 지난번 단계 → 표지 */
  var start = 0;
  var m = (window.location.hash || "").match(/^#step-(\d+)$/);
  if (m) {
    start = Number(m[1]) - 1;
  } else {
    var saved = read(KEY_STEP);
    if (saved !== null && saved !== "") start = Number(saved);
  }
  current = isNaN(start) ? 0 : Math.max(0, Math.min(last, start));
  render();
  toTop();
  window.requestAnimationFrame(toTop);

  /* 주소만 바꿔 들어온 경우(같은 탭에서 #step-4 로 이동 등)도 따라간다 */
  window.addEventListener("hashchange", function () {
    var h = (window.location.hash || "").match(/^#step-(\d+)$/);
    if (!h) return;
    var target = Math.max(0, Math.min(last, Number(h[1]) - 1));
    if (target === current) return;
    current = target;
    render();
    toTop();
  });

  /* 다른 스크립트(기록 저장 등)가 쓸 수 있게 */
  window.SUPERAGER_BOOK_UI = {
    go: go,
    index: function () { return current; },
    total: steps.length
  };
})();
