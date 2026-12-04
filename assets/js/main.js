/* ==========================================================================
   슈퍼에이저 지니 — page behaviour
   1) 1년의 여정 진행률   2) 지금 쓰고 있는 장 렌더링
   3) 헤더·모바일 메뉴     4) 스크롤 등장
   ========================================================================== */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ── 1. 1년의 여정 : 2026-10-01 ~ 2027-09-30 ───────────────────────── */
  (function journey() {
    var dday = document.getElementById("dday");
    var dnote = document.getElementById("dnote");
    var dbar = document.getElementById("dbar");
    if (!dday) return;

    var START = new Date(2026, 9, 1);   // 2026. 10. 1.
    var TOTAL = 365;
    var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var day = Math.floor((today - START) / 864e5) + 1;
    var started = day >= 1;
    day = Math.max(1, Math.min(TOTAL, day));

    dday.textContent = day + " / " + TOTAL + "일";
    if (dnote) {
      dnote.textContent = day >= TOTAL
        ? "1년의 기록을 마쳤습니다"
        : "남은 " + (TOTAL - day) + "일" + (started ? "" : " · 시작을 기다리는 중");
    }
    if (dbar) {
      var pct = Math.max(1.5, Math.round((day / TOTAL) * 1000) / 10);
      window.setTimeout(function () { dbar.style.width = pct + "%"; }, 180);
    }
  })();

  /* ── 2. 지금 쓰고 있는 장 ──────────────────────────────────────────── */
  (function chapters() {
    var list = document.getElementById("chapList");
    var countEl = document.getElementById("chapCount");
    var filter = document.getElementById("chapFilter");
    var book = window.SUPERAGER_BOOK;
    if (!list) return;
    if (!book || !book.parts) {
      var err = document.createElement("p");
      err.className = "part-empty";
      err.textContent = "장 목록을 불러오지 못했습니다. chapters.js 파일을 확인해 주세요.";
      list.appendChild(err);
      return;
    }

    var TONES = [
      [/완성/, "gold"],
      [/집필|쓰는|작성/, "sea"],
      [/다듬|고치|퇴고|교정/, "ink"],
      [/예정|채움|채울|준비|곧|미정|예고/, "muted"]
    ];

    function toneOf(ch) {
      if (ch.tone) return ch.tone;
      var s = String(ch.status || "");
      for (var i = 0; i < TONES.length; i++) {
        if (TONES[i][0].test(s)) return TONES[i][1];
      }
      return "muted";
    }

    function el(tag, cls, text) {
      var n = document.createElement(tag);
      if (cls) n.className = cls;
      if (text != null) n.textContent = text;
      return n;
    }

    var totalChapters = 0;
    var filledParts = 0;

    book.parts.forEach(function (part) {
      var items = Array.isArray(part.chapters) ? part.chapters : [];
      if (items.length) { filledParts++; totalChapters += items.length; }

      var sec = el("section", "part");
      sec.setAttribute("data-part", part.id || "");

      var head = el("header", "part-head");
      head.appendChild(el("h4", "part-label", part.label || ""));
      head.appendChild(el("p", "part-line", part.line || ""));
      head.appendChild(el("p", "part-count",
        items.length ? items.length + "장" : "아직"));
      sec.appendChild(head);

      if (items.length) {
        var ol = el("ol", "chaps");
        items.forEach(function (ch, i) {
          var li = el("li", "chap");
          var wrap = ch.url ? el("a") : el("div", "static");
          if (ch.url) {
            wrap.href = ch.url;
            wrap.target = "_blank";
            wrap.rel = "noopener";
          }

          wrap.appendChild(el("span", "chap-no", String(i + 1).padStart(2, "0")));

          var title = el("span", "chap-title", ch.title || "제목 없는 장");
          if (ch.note) title.appendChild(el("span", "chap-note", ch.note));
          wrap.appendChild(title);

          var badge = el("span", "badge badge--" + toneOf(ch), ch.status || "준비 중");
          wrap.appendChild(badge);

          wrap.appendChild(el("span", "chap-arrow", "↗"));
          li.appendChild(wrap);
          ol.appendChild(li);
        });
        sec.appendChild(ol);
      } else {
        sec.appendChild(el("p", "part-empty",
          "아직 공개된 장이 없습니다 — 쓰는 대로 이 자리에 올라갑니다."));
      }

      list.appendChild(sec);
    });

    if (countEl) {
      countEl.innerHTML = "전체 <b>" + book.parts.length + "</b>개 파트 · <b>" +
        totalChapters + "</b>장 공개";
    }

    /* 파트별 보기 */
    if (filter) {
      filter.innerHTML = "";
      var groups = [["all", "전체", totalChapters]];
      book.parts.forEach(function (p) {
        groups.push([p.id, p.label, (p.chapters || []).length]);
      });

      groups.forEach(function (g) {
        var b = el("button");
        b.type = "button";
        b.setAttribute("data-part", g[0]);
        b.setAttribute("aria-pressed", g[0] === "all" ? "true" : "false");
        b.setAttribute("aria-label", g[1] + " " + g[2] + "장");
        b.appendChild(document.createTextNode(g[1]));
        var c = el("span", "cnt", String(g[2]));
        c.setAttribute("aria-hidden", "true");
        b.appendChild(c);
        filter.appendChild(b);
      });

      filter.addEventListener("click", function (e) {
        var btn = e.target.closest("button[data-part]");
        if (!btn) return;
        var want = btn.getAttribute("data-part");
        Array.prototype.forEach.call(filter.querySelectorAll("button"), function (b) {
          b.setAttribute("aria-pressed", b === btn ? "true" : "false");
        });
        Array.prototype.forEach.call(list.querySelectorAll(".part"), function (p) {
          p.hidden = !(want === "all" || p.getAttribute("data-part") === want);
        });
      });
    }
  })();

  /* ── 3. 헤더 · 모바일 메뉴 · 현재 위치 표시 ────────────────────────── */
  (function navigation() {
    var header = document.getElementById("header");
    var menuBtn = document.getElementById("menuBtn");
    var mobileNav = document.getElementById("mobileNav");

    function onScroll() {
      if (!header) return;
      header.classList.toggle("is-stuck", window.scrollY > 24);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    function closeMenu() {
      if (!mobileNav || mobileNav.hidden) return;
      mobileNav.classList.remove("is-open");
      document.body.classList.remove("menu-open");
      document.body.style.overflow = "";
      if (menuBtn) menuBtn.setAttribute("aria-expanded", "false");
      window.setTimeout(function () { mobileNav.hidden = true; }, 320);
    }

    if (menuBtn && mobileNav) {
      menuBtn.addEventListener("click", function () {
        var open = menuBtn.getAttribute("aria-expanded") === "true";
        if (open) { closeMenu(); return; }
        mobileNav.hidden = false;
        document.body.classList.add("menu-open");
        document.body.style.overflow = "hidden";
        menuBtn.setAttribute("aria-expanded", "true");
        window.requestAnimationFrame(function () { mobileNav.classList.add("is-open"); });
      });

      mobileNav.addEventListener("click", function (e) {
        if (e.target.closest("a")) closeMenu();
      });

      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") closeMenu();
      });

      window.addEventListener("resize", function () {
        if (window.innerWidth > 1080) closeMenu();
      });
    }

    /* 현재 섹션 표시 (스크롤 위치 기준) */
    var links = Array.prototype.slice.call(document.querySelectorAll(".nav a"));
    var targets = links
      .map(function (a) {
        var id = a.getAttribute("href");
        return id && id.charAt(0) === "#" ? { link: a, el: document.querySelector(id) } : null;
      })
      .filter(function (t) { return t && t.el; });

    if (targets.length) {
      var ticking = false;
      var mark = function () {
        ticking = false;
        var line = window.scrollY + window.innerHeight * 0.35;
        /* 마지막으로 화면 위쪽을 지난 섹션을 현재 섹션으로 */
        var current = null;
        targets.forEach(function (t) {
          if (t.el.offsetTop <= line) current = t;
        });
        links.forEach(function (a) {
          a.classList.toggle("is-active", !!current && a === current.link);
        });
      };
      window.addEventListener("scroll", function () {
        if (!ticking) { ticking = true; window.requestAnimationFrame(mark); }
      }, { passive: true });
      mark();
    }
  })();

  /* ── 4. 스크롤 등장 ───────────────────────────────────────────────── */
  (function reveal() {
    if (reduceMotion || !("IntersectionObserver" in window)) return;

    var targets = document.querySelectorAll([
      ".section-head", ".journey-days", ".sky", ".pillar",
      ".book-card", ".chapters-head", ".part",
      ".studio-grid > *", ".project",
      ".song", ".episodes li", ".split-media", ".split-copy > *",
      ".rule", ".pick-card", ".shop", ".step", ".nots-list li"
    ].join(","));

    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        obs.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });

    Array.prototype.forEach.call(targets, function (node, i) {
      /* 같은 영역 안에서 순서대로 조금씩 늦게 */
      var siblings = node.parentNode ? node.parentNode.children : [];
      var idx = Array.prototype.indexOf.call(siblings, node);
      node.style.transitionDelay = Math.min(idx, 5) * 90 + "ms";
      node.classList.add("reveal");
      obs.observe(node);
    });
  })();
})();
