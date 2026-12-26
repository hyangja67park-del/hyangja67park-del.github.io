/* ==========================================================================
   슈퍼에이저 지니 — 공통 메뉴 줄   assets/js/jini-roof.js
   「지니의 하루 마을」 기획안 1단계 기준: 메뉴 여섯 개, 이 순서.
   (2026-12-26: 첫 방문자가 광고를 먼저 보지 않도록 웹책을 앞에, 지니숍을 뒤로 —
    하루 마을 · 웹책 · 동네가게 살리기 · 지니숍 · 영상·음악 · 함께하기)

   붙이는 법: 각 페이지 <head> 안에 한 줄
     <script src="https://superagers80.com/assets/js/jini-roof.js" defer></script>
   (같은 저장소 안의 페이지는 "/assets/js/jini-roof.js" 로 써도 됩니다.)

   · 메뉴 이름과 주소는 아래 MENU 한 곳만 고치면 세 사이트가 함께 바뀝니다.
   · 페이지의 원래 메뉴(온기웹의 포트폴리오·요금제 등)는 그대로 두고 그 위에 얹습니다.
   · 페이지에 position:fixed 인 .site-header 가 있으면, 이 줄이 화면에서 사라질 때까지
     그 헤더를 이 줄 아래로 내려 줍니다.
   · 지금 있는 곳은 주소로 알아서 표시합니다.
     직접 정하려면 <script ... data-active="shop"> 처럼 적습니다.
   ========================================================================== */
(function () {
  "use strict";
  if (document.getElementById("jiniRoof")) return;

  var me = document.currentScript;
  var LIVE = "https://superagers80.com/";
  /* 하루 마을·지니숍·영상·함께하기는 이 파일이 놓인 사이트 기준,
     웹책은 실제 주소, 온기웍스는 ongi-web 저장소 주소 기준 (미리보기에서도 진짜 페이지로 갑니다) */
  var here = me && me.src ? new URL("../../", me.src).href : LIVE;

  var MENU = [
    { id: "town",     label: "하루 마을",       href: here },
    { id: "book",     label: "웹책",            href: LIVE + "book/" },
    { id: "ongi",     label: "동네가게 살리기", href: "https://hyangja67park-del.github.io/ongi-web/" },
    { id: "shop",     label: "지니숍",          href: here + "shop/" },
    { id: "media",    label: "영상·음악",       href: here + "#window" },
    { id: "together", label: "함께하기",        href: here + "#plaza" }
  ];

  var path = location.pathname;
  var active = (me && me.getAttribute("data-active")) ||
    (/\/shop\//.test(path) ? "shop" :
     /\/book\//.test(path) ? "book" :
     /\/ongi-web\//.test(path) ? "ongi" :
     /^\/(index\.html)?$/.test(path) ? "town" : "");

  var css =
    ".jr{position:relative;z-index:120;background:#FBF3E8;color:#2E241E;border-bottom:1px solid #ECD6BD;" +
      "font:600 16px/1.2 Pretendard,'Pretendard Variable',-apple-system,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;letter-spacing:-.01em}" +
    ".jr *{box-sizing:border-box}" +
    ".jr-in{max-width:1240px;margin:0 auto;padding:6px max(16px,4vw);display:flex;align-items:center;gap:8px;min-height:56px}" +
    ".jr-logo{display:inline-flex;align-items:center;gap:10px;margin-right:auto;padding-right:8px;color:#2E241E;text-decoration:none;white-space:nowrap;font-weight:800;font-size:18px}" +
    ".jr-logo i{width:13px;height:13px;border-radius:50%;background:#FF6B57;box-shadow:0 0 0 4px rgba(255,107,87,.2);flex:none}" +
    ".jr-nav{display:flex;align-items:center;gap:2px;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch}" +
    ".jr-nav::-webkit-scrollbar{display:none}" +
    ".jr-nav a{flex:none;display:inline-flex;align-items:center;min-height:44px;padding:0 13px;color:#7B685B;text-decoration:none;border-radius:999px;white-space:nowrap}" +
    ".jr-nav a:hover{color:#2E241E;background:#F3E4D0}" +
    ".jr-nav a[aria-current=page]{color:#2E241E;background:#F3E4D0;font-weight:800}" +
    ".jr a:focus-visible{outline:3px solid #1D8A87;outline-offset:2px}" +
    "@media(max-width:760px){.jr-in{flex-wrap:wrap;gap:0;padding-block:4px}.jr-logo{min-height:40px}.jr-nav{width:100%;margin-inline:-6px}.jr-nav a{padding:0 11px;font-size:15px}}";

  function build() {
    var style = document.createElement("style");
    style.textContent = css;
    document.head.appendChild(style);

    var bar = document.createElement("div");
    bar.className = "jr";
    bar.id = "jiniRoof";
    bar.innerHTML =
      '<div class="jr-in">' +
        '<a class="jr-logo" href="' + MENU[0].href + '" aria-label="슈퍼에이저 지니 처음으로"><i></i>슈퍼에이저 지니</a>' +
        '<nav class="jr-nav" aria-label="슈퍼에이저 지니 공통 메뉴">' +
          MENU.map(function (m) {
            return '<a href="' + m.href + '"' + (m.id === active ? ' aria-current="page"' : "") + ">" + m.label + "</a>";
          }).join("") +
        "</nav>" +
      "</div>";
    document.body.insertBefore(bar, document.body.firstChild);

    /* 고정 헤더가 있으면 이 줄 아래로 내리기 */
    var header = document.querySelector(".site-header");
    if (header && getComputedStyle(header).position === "fixed") {
      var ticking = false;
      var place = function () {
        ticking = false;
        header.style.top = Math.max(0, bar.offsetHeight - window.scrollY) + "px";
      };
      place();
      window.addEventListener("scroll", function () {
        if (!ticking) { ticking = true; window.requestAnimationFrame(place); }
      }, { passive: true });
      window.addEventListener("resize", place);
    }
  }

  if (document.body) build();
  else document.addEventListener("DOMContentLoaded", build);
})();
