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

          /* 공개된 글은 '다듬는 중' 같은 과정 표시를 살리되, 눌러서 읽을 수 있음을 함께 보여 줍니다 */
          var badge = el("span", "badge badge--" + toneOf(ch) + (ch.url ? " badge--link" : ""));
          badge.appendChild(document.createTextNode(ch.status || "준비 중"));
          if (ch.url) badge.appendChild(el("span", "badge-go", " · 읽기 ↗"));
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

  /* ── 4. 인트로 영상 : 무음 자동재생 · 소리 켜기 · 진행률 ───────────── */
  (function intro() {
    var video = document.getElementById("introVideo");
    if (!video || !video.play) return;

    var playBtn = document.getElementById("introPlay");
    var playTool = document.getElementById("introPlayBtn");
    var playLabel = document.getElementById("introPlayLabel");
    var soundBtn = document.getElementById("introSound");
    var soundLabel = document.getElementById("introSoundLabel");
    var bar = document.getElementById("introBar");
    var hasPlayed = false;   /* 한 번이라도 재생했는지 (자동재생 차단 판단용) */
    var blocked = false;

    function icon(el, name, on) {
      var svg = el ? el.querySelector("." + name) : null;
      if (svg) svg.hidden = !on;
    }

    function sync() {
      var playing = !video.paused && !video.ended;
      if (playBtn) playBtn.hidden = playing || !(hasPlayed || blocked);
      if (playLabel) playLabel.textContent = playing ? "일시정지" : "재생";
      icon(playTool, "ico-pause", playing);
      icon(playTool, "ico-play", !playing);
      if (playTool) {
        var label = playing ? "인트로 영상 일시정지" : "인트로 영상 재생";
        playTool.setAttribute("aria-label", label);
      }
    }

    function toggle() {
      if (video.paused) {
        var p = video.play();
        if (p && p.catch) {
          p.catch(function () {
            video.muted = true;
            var q = video.play();
            if (q && q.catch) q.catch(function () {});
          });
        }
      } else {
        video.pause();
      }
    }

    function syncSound() {
      var on = !video.muted;
      if (soundBtn) {
        soundBtn.setAttribute("aria-pressed", on ? "true" : "false");
        soundBtn.setAttribute("aria-label", on ? "영상 소리 끄기" : "영상 소리 켜기");
      }
      if (soundLabel) soundLabel.textContent = on ? "소리 끄기" : "소리 켜기";
      icon(soundBtn, "ico-sound-on", on);
      icon(soundBtn, "ico-sound-off", !on);
    }

    video.addEventListener("play", function () { hasPlayed = true; sync(); });
    video.addEventListener("pause", sync);
    video.addEventListener("ended", sync);
    video.addEventListener("click", toggle);
    if (playBtn) playBtn.addEventListener("click", toggle);
    if (playTool) playTool.addEventListener("click", toggle);

    if (soundBtn) {
      soundBtn.addEventListener("click", function () {
        video.muted = !video.muted;
        if (!video.muted) {
          video.volume = 1;
          if (video.paused) toggle();
        }
        syncSound();
      });
    }

    video.addEventListener("timeupdate", function () {
      if (!bar) return;
      var d = video.duration || 8;
      bar.style.width = Math.min(100, (video.currentTime / d) * 100) + "%";
    });

    video.addEventListener("loadedmetadata", sync);

    /* 움직임 줄이기를 켠 분에게는 자동재생하지 않습니다 */
    if (reduceMotion) {
      video.autoplay = false;
      video.removeAttribute("autoplay");
      video.pause();
      blocked = true;
    } else {
      var attempt = video.play();
      if (attempt && attempt.catch) {
        attempt.catch(function () { blocked = true; sync(); });
      }
    }

    sync();
    syncSound();
  })();

  /* ── 5. 스크롤 등장 ───────────────────────────────────────────────── */
  (function reveal() {
    if (reduceMotion || !("IntersectionObserver" in window)) return;

    var targets = document.querySelectorAll([
      ".section-head", ".intro-card", ".journey-days", ".sky", ".pillar",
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
