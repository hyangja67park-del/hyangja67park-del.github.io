/* ==========================================================================
   지니숍 — 시간대 선반 그리기   shop/shop.js
   ../assets/data/products.json 한 파일을 읽어 아침 식탁 · 낮 · 저녁 · 밤 선반을 그립니다.
   제품이 없는 시간대는 숨깁니다. 제품을 더하거나 링크를 바꿀 때는 products.json 만 고칩니다.
   ========================================================================== */
(function () {
  "use strict";

  var DATA_URL = "../assets/data/products.json?v=20270102a";
  var LINE_PARTNER = "이 링크로 구매하시면 쿠팡 파트너스 활동의 일환으로 제가 일정액의 수수료를 받습니다.";
  var LINE_CONNECT = "이 포스팅은 네이버 쇼핑 커넥트 활동의 일환으로, 판매 발생 시 수수료를 제공받습니다.";

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function link(u) { return /^https:\/\//.test(u || "") ? esc(u) : ""; }
  function outLink(u) { return /^https?:\/\//i.test(u || "") ? esc(u) : ""; }
  function imgSrc(u) { return /^(https:\/\/|[a-z0-9._\/-]+(\?[a-z0-9._=&-]*)?$)/i.test(u || "") ? esc(u) : ""; }

  var BOOKS = {}, RECIPE_OF = {};

  function blankBox(text) {
    return text ? '<p class="blank"><b>지니님 한마디</b>' + esc(text) + " (공개 전에 채울 자리)</p>" : "";
  }

  function mediaStrip(st) {
    var items = (st.media || []).map(function (m) {
      var src = imgSrc(m.src);
      if (!src) return "";
      var inner = m.type === "video"
        ? '<video src="' + src + '" poster="' + imgSrc(m.poster) + '" muted loop playsinline preload="none" aria-label="' + esc(m.caption) + '"></video>'
        : '<img src="' + src + '" alt="' + esc(m.caption) + '" loading="lazy">';
      return '<figure class="clip clip--' + (m.type === "video" ? "video" : "image") + '">' + inner + "<figcaption>" + esc(m.caption) + "</figcaption></figure>";
    }).join("");
    return items ? '<div class="strip">' + items + "</div>" + (st.media_note ? '<p class="fine">' + esc(st.media_note) + "</p>" : "") : "";
  }

  function toolBox(t) {
    if (!t || !t.name) return "";
    var url = link(t.url), guide = /^skillet\/(#d-[a-z-]+)?$/.test(t.guide || "") ? esc(t.guide) : "";
    return '<div class="tool"><p class="story-label">같이 쓰는 도구</p><h4>' + esc(t.name) + "</h4>" +
      (t.label ? '<em class="tag ' + (t.label === "제가 판매" ? "tag--own" : "tag--partner") + '">' + esc(t.label) + "</em>" : "") +
      (guide ? (t.guide_lead ? '<p class="tool-guide-lead">' + esc(t.guide_lead) + "</p>" : "") +
        '<a class="tool-guide-btn" href="' + guide + '">' +
          '<span class="tg-ico" aria-hidden="true">🌡️</span>' +
          '<span class="tg-label">' + esc(t.guide_text || "재료별 온도·시간표 눌러\u00a0보기") + "</span>" +
          '<span class="tg-arrow" aria-hidden="true">→</span>' +
        "</a>" : "") +
      (url ? '<a class="go go--small go--line" href="' + url + '" target="_blank" rel="noopener sponsored">' + esc(t.cta || "보러 가기") + "</a>" +
             (t.fine ? '<p class="fine">' + esc(t.fine) + "</p>" : "")
           : '<span class="go go--small go--wait">링크 준비 중</span>') + "</div>";
  }

  function bookBox(b) {
    if (!b || b.show !== true) return "";
    var img = imgSrc(b.image), url = link(b.url);
    return '<div class="book">' +
      (img ? '<img src="' + img + '" alt="' + esc(b.title) + ' 표지" loading="lazy">' : "") +
      '<div class="book-body">' +
        '<p class="story-label">더 자세히 알고 싶다면</p>' +
        "<h4>『" + esc(b.title) + "』</h4>" +
        '<p class="book-by">' + esc(b.author) + (b.publisher ? " · " + esc(b.publisher) : "") + "</p>" +
        (b.note ? '<p class="book-note">' + esc(b.note) + "</p>" : "") +
        blankBox(b.blank) +
        (url ? '<a class="go go--small" href="' + url + '" target="_blank" rel="noopener sponsored">책 보러 가기</a>'
             : '<span class="go go--small go--wait">책 링크 준비 중</span>') +
        (url ? '<p class="fine">' + LINE_PARTNER + "</p>" : "") +
      "</div></div>";
  }

  function card(p, n) {
    var own = p.label === "제가 판매";
    var url = link(p.url);
    var pending = !url;
    var img = imgSrc(p.image);
    var st = p.story || {};
    var short = String(p.name || "").split("·")[0].trim();
    var fine = pending ? "" : (p.connect ? LINE_CONNECT : (!own ? LINE_PARTNER : ""));
    var tagCls = pending ? "tag--wait" : (own ? "tag--own" : "tag--partner");
    var why = (st.why || (p.note ? [p.note] : [])).map(function (t) { return "<p>" + esc(t) + "</p>"; }).join("");
    var rec = RECIPE_OF[p.id];
    var noLink = p.no_buy || pending;
    var hue = ["#FFE9D6", "#E3F2EF", "#FFF3C9", "#F4E6F1", "#E8EEFF"][(n - 1) % 5];
    var sid = "s-" + esc(p.id);
    return '<article class="card" id="p-' + esc(p.id) + '">' +
      '<button class="face" type="button" aria-expanded="false" aria-controls="' + sid + '">' +
        (img
          ? '<span class="photo"><img src="' + img + '" alt="" loading="lazy"></span>'
          : '<span class="photo empty" aria-hidden="true" style="--hue:' + hue + '"><i>“</i><b>' + esc(short) + "</b></span>") +
        (img && p.ai_photo ? '<span class="ai-badge">AI 연출 사진</span>' : "") +
        '<span class="face-body">' +
          '<span class="num">이야기 ' + (n < 10 ? "0" + n : n) + "</span>" +
          '<span class="hook">' + esc(st.hook || short) + "</span>" +
          '<span class="name">' + esc(p.name) + "</span>" +
          '<span class="tags">' + (noLink ? (rec ? '<em class="tag tag--recipe">따라 하기 레시피</em>' : "") : '<em class="tag ' + tagCls + '">' + esc(p.label) + "</em>") +
            (p.kind ? '<em class="tag tag--kind">' + esc(p.kind) + "</em>" : "") + "</span>" +
          '<span class="open-hint"><span class="when-closed">이야기 펼치기</span><span class="when-open">접기</span></span>' +
        "</span>" +
      "</button>" +
      '<div class="story" id="' + sid + '" hidden>' +
        '<p class="story-label">왜 먹냐면</p>' + why + mediaStrip(st) +
        blankBox(st.blank) +
        (st.how ? '<p class="story-label">이렇게 먹어요</p><p class="how">' + esc(st.how) + "</p>" : "") +
        /* 이 제품의 구매 버튼과 고지 문구 : 같이 쓰는 도구·레시피 안내보다 위에 */
        (url && !p.no_buy ? '<a class="go" href="' + url + '" target="_blank" rel="noopener sponsored">' + esc(p.store) + "에서 보기</a>"
             : (rec ? '<a class="go go--recipe" href="#r-' + esc(rec.id) + '">' + esc(rec.title) + " 따라 하기</a>" : "")) +
        (url && !p.no_buy && p.buy_note ? '<p class="fine buy-note">' + esc(p.buy_note) + "</p>" : "") +
        (fine ? '<p class="fine">' + fine + "</p>" : "") +
        (p.review_no ? '<p class="review">의료기기 광고 심의필 ' + esc(p.review_no) + "</p>" : "") +
        toolBox(st.tool) +
        (rec && !noLink ? '<p class="in-recipe">이 제품이 들어가는 레시피 · <a href="#r-' + esc(rec.id) + '">' + esc(rec.title) + "</a></p>" : "") +
        bookBox(BOOKS[p.book]) +
        '<button class="next" type="button">다음 이야기</button>' +
      "</div>" +
    "</article>";
  }

  function setOpen(cardEl, open, scroll) {
    var face = cardEl.querySelector(".face"), story = cardEl.querySelector(".story");
    face.setAttribute("aria-expanded", open ? "true" : "false");
    story.hidden = !open;
    cardEl.classList.toggle("open", open);
    Array.prototype.forEach.call(story.querySelectorAll("video"), function (v) {
      v.muted = true;
      if (open && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
      else if (!open) v.pause();
    });
    if (open && scroll) cardEl.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function openOnly(cardEl, scroll) {
    Array.prototype.forEach.call(document.querySelectorAll(".card.open"), function (c) { if (c !== cardEl) setOpen(c, false); });
    setOpen(cardEl, true, scroll);
  }
  function wire() {
    var cards = Array.prototype.slice.call(document.querySelectorAll(".card"));
    cards.forEach(function (c, i) {
      c.querySelector(".face").addEventListener("click", function () {
        if (c.classList.contains("open")) setOpen(c, false); else openOnly(c, false);
      });
      c.querySelector(".next").addEventListener("click", function () {
        openOnly(cards[(i + 1) % cards.length], true);
        cards[(i + 1) % cards.length].querySelector(".face").focus({ preventScroll: true });
      });
    });
    function fromHash() {
      var m = /^#p-([\w-]+)$/.exec(location.hash);
      if (m) {
        var el = document.getElementById("p-" + m[1]);
        if (el && el.classList.contains("card")) openOnly(el, true);
        return;
      }
      var r = /^#(r-[\w-]+)$/.exec(location.hash);
      if (r) {
        var rec = document.getElementById(r[1]);
        if (rec) rec.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
    window.addEventListener("hashchange", fromHash);
    fromHash();
  }

  function recipe(r, byId, idx) {
    var img = imgSrc(r.image);
    var ing = (r.ingredients || []).map(function (i) {
      var p = i.product && byId[i.product];
      if (p) return '<li class="ing-pill"><a class="ing-btn" href="#p-' + esc(p.id) + '">' + esc(i.text) + "</a></li>";
      var ext = outLink(i.url);
      if (ext) return '<li class="ing-pill"><a class="ing-btn ing-btn--out" href="' + ext + '" target="_blank" rel="noopener sponsored">' + esc(i.text) +
        (i.label ? '<em class="ing-tag">' + esc(i.label) + "</em>" : "") + "</a></li>";
      return "<li>" + esc(i.text) + "</li>";
    }).join("");
    var steps = (r.steps || []).map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("");
    var sm = r.small;
    var smallHtml = sm ? '<section class="recipe-small" aria-label="' + esc(sm.title || "소량 기준 레시피") + '">' +
      "<h4>" + esc(sm.title) + "</h4>" +
      (sm.intro ? '<p class="rs-intro">' + esc(sm.intro) + "</p>" : "") +
      (sm.ingredients && sm.ingredients.length ? '<p class="recipe-label">준비 재료</p><ul>' + sm.ingredients.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul>" : "") +
      (sm.steps && sm.steps.length ? '<p class="recipe-label">조리 순서</p><ol>' + sm.steps.map(function (s) {
        return "<li>" + (s && s.b ? "<b>" + esc(s.b) + ".</b> " : "") + esc(s && s.t ? s.t : s) + "</li>";
      }).join("") + "</ol>" : "") +
      (sm.tip ? '<p class="rs-tip"><b>마무리 팁</b> ' + esc(sm.tip) + "</p>" : "") +
    "</section>" : "";
    var alt = r.image_alt || (r.title + " 재료가 놓인 아침 식탁");
    var vols = r.volumes && r.volumes.length ? '<div class="recipe-vols" role="group" aria-label="용량별 온도 기준">' +
      '<p class="rv-h">용량별 온도 기준</p><dl>' + r.volumes.map(function (v) {
        return '<div><dt><b>' + esc(v.name) + '</b>' + (v.when ? '<span>' + esc(v.when) + '</span>' : '') + '</dt>' +
          '<dd><strong>' + esc(v.temp) + '</strong>' + (v.how ? '<span>' + esc(v.how) + '</span>' : '') + '</dd></div>';
      }).join("") + "</dl></div>" : "";
    return '<article class="recipe' + (idx % 2 ? " recipe--flip" : "") + '" id="r-' + esc(r.id) + '">' +
      (img ? '<figure class="recipe-photo"><img src="' + img + '" alt="' + esc(alt) + '" loading="lazy">' +
        (r.ai_photo ? "<figcaption>" + esc(r.ai_photo_note || "실제 제품 사진을 바탕으로 AI로 다듬은 연출 사진입니다.") + "</figcaption>" : "") + "</figure>" : "") +
      '<div class="recipe-body">' +
        '<p class="recipe-when"><span class="recipe-no">' + (idx + 1 < 10 ? "0" + (idx + 1) : idx + 1) + "</span>" + esc(r.when) + "</p>" +
        "<h3>" + esc(r.title) + "</h3>" +
        (r.lead ? '<p class="recipe-lead">' + esc(r.lead) + "</p>" : "") +
        vols +
        '<p class="recipe-label">재료</p><ul class="recipe-ing">' + ing + "</ul>" +
        (steps ? '<p class="recipe-label">만드는 법</p><ol class="recipe-steps">' + steps + "</ol>" : "") +
        smallHtml +
        mediaStrip(r) +
        toolBox(r.tool) +
        '<p class="fine">재료를 누르면 아래에서 그 제품 이야기가 펼쳐지고, 판매처 링크는 새 창에서 열립니다.</p>' +
      "</div></article>";
  }

  function render(data) {
    var shown = (data.products || []).filter(function (p) { return p.show === true; });
    var byId = {};
    shown.forEach(function (p) { byId[p.id] = p; });
    var recipes = (data.recipes || []).filter(function (r) { return r.show === true; });
    (data.books || []).forEach(function (b) { BOOKS[b.id] = b; });
    recipes.forEach(function (r) { (r.ingredients || []).forEach(function (i) { if (i.product && !RECIPE_OF[i.product]) RECIPE_OF[i.product] = { id: r.id, title: r.title }; }); });
    var counter = 0;
    if (recipes.length) {
      document.getElementById("recipeList").innerHTML = recipes.map(function (r, i) { return recipe(r, byId, i); }).join("");
      document.getElementById("recipes").hidden = false;
    }
    var slots = (data.slots || []).filter(function (s) {
      return shown.some(function (p) { return p.slot === s.id; });
    });

    document.getElementById("jump").innerHTML = (recipes.length ? '<a href="#recipes" class="jump-recipe"><span class="time">' + recipes.length + '가지</span>따라 하기</a>' : "") + slots.map(function (s) {
      return '<a href="#slot-' + esc(s.id) + '"><span class="time">' + esc(s.time) + "</span>" + esc(s.name) + "</a>";
    }).join("");

    document.getElementById("shelves").innerHTML = slots.map(function (s) {
      var items = shown.filter(function (p) { return p.slot === s.id; });
      return '<section class="band shelf" id="slot-' + esc(s.id) + '" aria-labelledby="h-' + esc(s.id) + '">' +
        '<div class="wrap">' +
          '<div class="shelf-head"><span class="time">' + esc(s.time) + '</span><h2 id="h-' + esc(s.id) + '">' + esc(s.name) + "</h2>" +
            "<p>" + items.length + "가지</p></div>" +
          '<div class="grid">' + items.map(function (p) { return card(p, ++counter); }).join("") + "</div>" +
        "</div></section>";
    }).join("");

    wire();
    Array.prototype.forEach.call(document.querySelectorAll(".recipe video"), function (v) {
      v.muted = true;
      if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      if ("IntersectionObserver" in window) {
        new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } else v.pause(); }); }, { threshold: .4 }).observe(v);
      }
    });

    /* 맨 위 수익 표시 : 실제로 보이는 링크 종류에 맞춰 */
    var box = document.getElementById("disclose");
    var partner = box.querySelector('[data-kind="partner"]');
    if (partner && !shown.some(function (p) { return p.label === "수익 링크" && !p.connect; })) partner.remove();
    if (shown.some(function (p) { return p.connect; })) {
      var c = document.createElement("p");
      c.className = "disclose-main";
      c.textContent = LINE_CONNECT;
      box.insertBefore(c, box.querySelector(".disclose-sub"));
    }
  }

  fetch(DATA_URL, { cache: "no-cache" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(render)
    .catch(function () {
      document.getElementById("shelves").innerHTML =
        '<p class="band wrap error">제품을 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요.</p>';
    });
})();
