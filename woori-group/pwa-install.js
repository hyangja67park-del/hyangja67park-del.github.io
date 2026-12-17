/* ==========================================================================
   홈 화면에 앱으로 추가 — 우리그룹 시스템 허브
   · 서비스 워커(./sw.js) 등록 — 범위는 /woori-group/ 안으로만
   · 안드로이드 크롬/엣지: 버튼 한 번이면 설치 창이 바로 뜸(beforeinstallprompt)
   · 카카오톡·아이폰 사파리·삼성 인터넷·PC: 큰 글씨 단계별 안내
   · 허브 화면(내용·디자인)은 건드리지 않고, 아래쪽 알약 버튼·안내 창만 더합니다.
   ========================================================================== */
(function () {
  'use strict';

  var APP_NAME = '우리그룹 시스템 허브';
  var SHORT_NAME = '우리그룹';
  var HIDE_KEY = 'woori-group.pwa-hide';
  var deferredPrompt = null;
  var lastFocus = null;

  var pill = document.getElementById('pwaPill');
  var pillGo = document.getElementById('pwaPillGo');
  var pillClose = document.getElementById('pwaPillClose');
  var foot = document.getElementById('pwaFoot');
  var footBtn = document.getElementById('pwaFootBtn');
  var footTitle = document.getElementById('pwaFootTitle');
  var footDesc = document.getElementById('pwaFootDesc');

  /* ── 서비스 워커 등록 ─────────────────────────────────────────── */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).then(function (reg) {
        if (reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        reg.addEventListener('updatefound', function () {
          var sw = reg.installing;
          if (!sw) return;
          sw.addEventListener('statechange', function () {
            if (sw.state === 'installed' && navigator.serviceWorker.controller) {
              sw.postMessage({ type: 'SKIP_WAITING' });
            }
          });
        });
      }).catch(function (err) {
        console.warn('[pwa] 서비스 워커를 등록하지 못했습니다:', err);
      });
    });
  }

  /* ── 실행 상태(이미 앱으로 열렸는지) ──────────────────────────── */
  function isStandalone() {
    try {
      if (window.matchMedia && (
        window.matchMedia('(display-mode: standalone)').matches ||
        window.matchMedia('(display-mode: minimal-ui)').matches ||
        window.matchMedia('(display-mode: fullscreen)').matches ||
        window.matchMedia('(display-mode: window-controls-overlay)').matches
      )) return true;
    } catch (e) {}
    return window.navigator.standalone === true;
  }

  /* ── 지금 어떤 브라우저인지 ───────────────────────────────────── */
  function detectEnv() {
    var ua = navigator.userAgent || '';
    var iOS = /iPad|iPhone|iPod/.test(ua) ||
              (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (/KAKAOTALK/i.test(ua)) return 'kakao';
    if (/NAVER|DaumApps|Instagram|FBAN|FBAV|Line\/|Twitter/i.test(ua)) return 'inapp';
    if (iOS) {
      if (/CriOS|FxiOS|EdgiOS|Whale|OPiOS/i.test(ua)) return 'ios-other';
      return 'ios-safari';
    }
    if (/SamsungBrowser/i.test(ua)) return 'samsung';
    if (/Android/i.test(ua)) return 'android';
    return 'desktop';
  }

  /* ── 닫아 둔 기억 ─────────────────────────────────────────────── */
  function hiddenByUser() {
    try { return localStorage.getItem(HIDE_KEY) === '1'; } catch (e) { return false; }
  }
  function rememberHide() {
    try { localStorage.setItem(HIDE_KEY, '1'); } catch (e) {}
  }
  function forgetHide() {
    try { localStorage.removeItem(HIDE_KEY); } catch (e) {}
  }

  /* ── 알약 버튼 · 푸터 카드 상태 ───────────────────────────────── */
  function showPill() {
    if (!pill) return;
    if (isStandalone() || hiddenByUser()) { pill.hidden = true; document.body.classList.remove('pwa-pill-on'); return; }
    pill.hidden = false;
    document.body.classList.add('pwa-pill-on');
  }
  function hidePill() {
    if (pill) pill.hidden = true;
    document.body.classList.remove('pwa-pill-on');
  }

  function syncFoot() {
    if (!foot) return;
    if (isStandalone()) {
      foot.classList.add('is-on');
      if (footTitle) footTitle.textContent = '지금 앱처럼 열고 있어요';
      if (footDesc) footDesc.textContent = '홈 화면의 ' + SHORT_NAME + ' 아이콘으로 열면 주소창 없이 바로 뜹니다.';
      if (footBtn) {
        footBtn.textContent = '설치 완료';
        footBtn.disabled = true;
      }
    } else {
      foot.classList.remove('is-on');
      if (footTitle) footTitle.textContent = '홈 화면에 앱으로 추가';
      if (footDesc) footDesc.textContent = '아이콘만 누르면 허브가 앱처럼 바로 열립니다. (카카오톡 안에서는 먼저 브라우저로 열어 주세요)';
      if (footBtn) {
        footBtn.textContent = '앱으로 추가';
        footBtn.disabled = false;
      }
    }
  }

  if (pillClose) {
    pillClose.addEventListener('click', function () {
      hidePill();
      rememberHide();
      toast('아래쪽 ‘홈 화면에 앱으로 추가’에서 언제든 다시 할 수 있어요.');
    });
  }

  /* ── 안내 내용 ───────────────────────────────────────────────── */
  var K = function (t) { return '<span class="pwa-kbd">' + t + '</span>'; };

  var GUIDES = {
    kakao: {
      kicker: '카카오톡 안에서는 바로 추가되지 않아요',
      title: '먼저 크롬(또는 사파리)으로 열어 주세요',
      big: '오른쪽 아래 ' + K('⋮') + ' → <b>다른 브라우저로 열기</b>',
      bigSub: 'Chrome · 삼성 인터넷 · Safari 중 하나를 고르면 됩니다.',
      steps: [
        '카카오톡 화면 <b>오른쪽 아래</b>의 ' + K('⋮') + ' 를 누르세요.',
        '<b>다른 브라우저로 열기</b>를 눌러 <b>Chrome</b>(아이폰은 <b>Safari</b>)을 고르세요.',
        '새로 열린 화면의 <b>홈 화면에 앱으로 추가</b>를 누르면 끝!'
      ],
      note: '주소를 복사해 크롬 주소창에 붙여넣어도 같은 화면이 열립니다.'
    },
    inapp: {
      kicker: '앱 안의 브라우저에서는 바로 추가되지 않아요',
      title: '먼저 크롬(또는 사파리)으로 열어 주세요',
      big: '오른쪽 위(또는 아래) ' + K('⋮') + ' → <b>다른 브라우저로 열기</b>',
      bigSub: 'Chrome · 삼성 인터넷 · Safari 중 하나를 고르면 됩니다.',
      steps: [
        '화면의 ' + K('⋮') + ' 메뉴를 누르세요.',
        '<b>다른 브라우저로 열기</b>를 눌러 <b>Chrome</b>(아이폰은 <b>Safari</b>)을 고르세요.',
        '새로 열린 화면의 <b>홈 화면에 앱으로 추가</b>를 누르면 끝!'
      ],
      note: ''
    },
    'ios-safari': {
      kicker: '아이폰 · 사파리',
      title: '세 번만 누르면 홈 화면에 생겨요',
      steps: [
        '화면 <b>아래 가운데</b>의 공유 버튼 ' + K('□↑') + ' 을 누르세요.',
        '목록을 조금 내려 <b>홈 화면에 추가</b>를 누르세요.',
        '오른쪽 위 <b>추가</b>를 누르면 끝!'
      ],
      note: '추가한 ' + SHORT_NAME + ' 아이콘은 아이폰 홈 화면(맨 마지막 페이지)에서 찾을 수 있어요.'
    },
    'ios-other': {
      kicker: '아이폰',
      title: '사파리에서 추가할 수 있어요',
      steps: [
        '주소를 복사해 <b>사파리(Safari)</b> 주소창에 붙여넣어 여세요.',
        '화면 <b>아래 가운데</b>의 공유 버튼 ' + K('□↑') + ' → <b>홈 화면에 추가</b>.',
        '오른쪽 위 <b>추가</b>를 누르면 끝!'
      ],
      note: ''
    },
    samsung: {
      kicker: '삼성 인터넷',
      title: '메뉴에서 홈 화면에 추가',
      steps: [
        '오른쪽 아래 ' + K('≡') + ' (또는 ' + K('⋮') + ') 메뉴를 누르세요.',
        '<b>현재 페이지 추가</b>를 누르세요.',
        '<b>홈 화면에 추가</b> → <b>추가</b>를 누르면 끝!'
      ],
      note: ''
    },
    android: {
      kicker: '안드로이드 · 크롬',
      title: '메뉴에서 홈 화면에 추가',
      steps: [
        '오른쪽 위 ' + K('⋮') + ' 메뉴를 누르세요.',
        '<b>홈 화면에 추가</b>(또는 <b>앱 설치</b>)를 누르세요.',
        '<b>설치</b>를 누르면 끝!'
      ],
      note: '버튼을 눌렀는데 아무 일도 없으면, 이 방법으로 추가해 주세요.'
    },
    desktop: {
      kicker: 'PC 브라우저',
      title: 'PC에서도 앱처럼 설치할 수 있어요',
      steps: [
        '주소창 오른쪽의 <b>설치 아이콘</b>을 누르세요. (없으면 ' + K('⋮') + ' → <b>앱 설치</b>)',
        '<b>설치</b>를 누르면 바탕화면과 시작 메뉴에 앱이 생깁니다.'
      ],
      note: ''
    }
  };

  /* ── 안내 창(모달) ───────────────────────────────────────────── */
  var modal = null;

  function buildModal() {
    if (modal) return modal;
    modal = document.createElement('div');
    modal.className = 'pwa-modal';
    modal.id = 'pwaModal';
    modal.hidden = true;
    modal.innerHTML =
      '<div class="pwa-modal-back" data-pwa-close></div>' +
      '<div class="pwa-modal-card" role="dialog" aria-modal="true" aria-labelledby="pwaModalTitle">' +
        '<button type="button" class="pwa-modal-x" data-pwa-close aria-label="닫기">✕</button>' +
        '<p class="pwa-modal-kicker" id="pwaModalKicker"></p>' +
        '<h2 class="pwa-modal-title" id="pwaModalTitle"></h2>' +
        '<div class="pwa-big" id="pwaModalBig" hidden></div>' +
        '<div class="pwa-done" id="pwaModalDone" hidden></div>' +
        '<ol class="pwa-steps" id="pwaModalSteps"></ol>' +
        '<p class="pwa-modal-note" id="pwaModalNote"></p>' +
        '<button type="button" class="pwa-modal-ok" data-pwa-close>확인했어요</button>' +
      '</div>';
    document.body.appendChild(modal);

    modal.addEventListener('click', function (e) {
      if (e.target.hasAttribute('data-pwa-close') || e.target.closest('[data-pwa-close]')) {
        closeModal();
      }
    });
    document.addEventListener('keydown', function (e) {
      if (!modal || modal.hidden) return;
      if (e.key === 'Escape') closeModal();
      if (e.key === 'Tab') trapFocus(e);
    });
    return modal;
  }

  function trapFocus(e) {
    var card = modal.querySelector('.pwa-modal-card');
    var items = card.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
    if (!items.length) return;
    var first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  function openModal() {
    buildModal();
    lastFocus = document.activeElement;
    modal.hidden = false;
    document.body.classList.add('pwa-modal-open');
    var ok = modal.querySelector('.pwa-modal-ok');
    if (ok) ok.focus();
  }

  function openGuide(key) {
    var g = GUIDES[key] || GUIDES.desktop;
    buildModal();
    modal.querySelector('#pwaModalKicker').textContent = g.kicker || '홈 화면에 앱으로 추가';
    modal.querySelector('#pwaModalTitle').textContent = g.title || '';

    var big = modal.querySelector('#pwaModalBig');
    if (g.big) {
      big.innerHTML = g.big + (g.bigSub ? '<small>' + g.bigSub + '</small>' : '');
      big.hidden = false;
    } else {
      big.hidden = true;
      big.innerHTML = '';
    }

    modal.querySelector('#pwaModalDone').hidden = true;

    var steps = modal.querySelector('#pwaModalSteps');
    steps.innerHTML = (g.steps || []).map(function (s) {
      return '<li><span class="pwa-num" aria-hidden="true"></span><span class="pwa-step">' + s + '</span></li>';
    }).join('');
    steps.hidden = !g.steps || !g.steps.length;

    var note = modal.querySelector('#pwaModalNote');
    note.textContent = g.note || '';
    note.hidden = !g.note;

    openModal();
  }

  /* 설치가 시작된 뒤 — 꼭 찾아야 할 곳을 큰 글씨로 */
  function openInstalled() {
    buildModal();
    modal.querySelector('#pwaModalKicker').textContent = '설치가 시작됐어요';
    modal.querySelector('#pwaModalTitle').textContent = '이제 앱처럼 열 수 있어요';
    modal.querySelector('#pwaModalBig').hidden = true;
    var done = modal.querySelector('#pwaModalDone');
    done.innerHTML = '홈 화면 맨 마지막 페이지나 앱 목록에서 <b>' + SHORT_NAME + '</b> 아이콘을 찾으세요.';
    done.hidden = false;
    modal.querySelector('#pwaModalSteps').hidden = true;
    modal.querySelector('#pwaModalSteps').innerHTML = '';
    var note = modal.querySelector('#pwaModalNote');
    note.textContent = '아이콘을 누르면 주소창 없이 앱처럼 바로 열려요. 허브 내용은 늘 새로 받아 옵니다.';
    note.hidden = false;
    openModal();
  }

  function closeModal() {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.classList.remove('pwa-modal-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  /* ── 짧은 알림 ───────────────────────────────────────────────── */
  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById('pwaToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'pwaToast';
      el.className = 'pwa-toast';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-on'); }, 4500);
  }

  /* ── 설치 시작 ───────────────────────────────────────────────── */
  function startInstall() {
    var env = detectEnv();

    if (env === 'kakao' || env === 'inapp') { openGuide(env); return; }

    if (isStandalone()) { syncFoot(); toast('이미 앱처럼 열려 있어요.'); return; }

    if (deferredPrompt) {
      var ev = deferredPrompt;
      deferredPrompt = null;
      ev.prompt();
      ev.userChoice.then(function (choice) {
        if (choice && choice.outcome === 'accepted') {
          hidePill();
          rememberHide();
          openInstalled();
        } else {
          openGuide(env);
        }
      }).catch(function () {
        openGuide(env);
      });
      return;
    }

    openGuide(env);
  }

  if (pillGo) pillGo.addEventListener('click', startInstall);
  if (footBtn) footBtn.addEventListener('click', startInstall);

  /* ── 브라우저가 알려 주는 설치 신호 ───────────────────────────── */
  /* index.html 맨 위에서 미리 받아 둔 신호가 있으면 그대로 사용합니다. */
  if (window.__pwaPrompt) deferredPrompt = window.__pwaPrompt;
  window.addEventListener('pwa-prompt-ready', function () {
    if (window.__pwaPrompt) {
      deferredPrompt = window.__pwaPrompt;
      showPill();
    }
  });
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    window.__pwaPrompt = e;
    deferredPrompt = e;
    showPill();
  });

  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    window.__pwaPrompt = null;
    hidePill();
    rememberHide();
    syncFoot();
    openInstalled();
    toast('✓ ' + SHORT_NAME + '이(가) 홈 화면에 추가되었습니다.');
  });

  if (window.matchMedia) {
    try {
      var mq = window.matchMedia('(display-mode: standalone)');
      var onChange = function () { if (isStandalone()) { hidePill(); syncFoot(); } };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
      else if (mq.addListener) mq.addListener(onChange);
    } catch (e) {}
  }

  /* ── 시작 ────────────────────────────────────────────────────── */
  syncFoot();
  if (isStandalone()) hidePill();
  else showPill();

  /* 필요한 곳에서 부를 수 있게 */
  window.pwaInstall = {
    env: detectEnv,
    isStandalone: isStandalone,
    start: startInstall,
    showGuide: openGuide,
    showInstalled: openInstalled,
    close: closeModal,
    showPill: function () { forgetHide(); showPill(); }
  };
})();
