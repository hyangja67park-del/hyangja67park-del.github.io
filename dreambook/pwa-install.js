/* ==========================================================================
   홈 화면에 앱으로 추가 (PWA 설치 안내)
   드림북 · 우리체험담 공용 스크립트
   · 서비스 워커(./sw.js) 등록
   · 안드로이드 크롬/엣지: 설치 창을 바로 띄움 (beforeinstallprompt)
   · 카카오톡 · 아이폰 사파리 · 삼성 인터넷 · 그 밖의 브라우저: 단계별 안내
   ========================================================================== */
(function () {
  'use strict';

  var bar = document.getElementById('installBar');
  if (!bar) return;

  var DISMISS_KEY = 'pwa-install-hide:' + location.pathname;
  var deferredPrompt = null;
  var lastFocus = null;

  /* ── 실행 상태 확인 ───────────────────────────────────────────── */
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

  function detectEnv() {
    var ua = navigator.userAgent || '';
    var iOS = /iPad|iPhone|iPod/.test(ua) ||
              (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (/KAKAOTALK/i.test(ua)) return 'kakao';
    if (iOS) {
      if (/CriOS|FxiOS|EdgiOS|Whale|NAVER|DaumApps/i.test(ua)) return 'ios-other';
      return 'ios-safari';
    }
    if (/SamsungBrowser/i.test(ua)) return 'samsung';
    if (/Android/i.test(ua)) return 'android';
    return 'desktop';
  }

  /* ── 서비스 워커 등록 ─────────────────────────────────────────── */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').then(function (reg) {
        if (reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
      }).catch(function (err) {
        console.warn('[pwa] 서비스 워커를 등록하지 못했습니다:', err);
      });
    });
  }

  /* ── 안내 막대 보이기 / 숨기기 ────────────────────────────────── */
  function hiddenByUser() {
    try { return localStorage.getItem(DISMISS_KEY) === '1'; } catch (e) { return false; }
  }
  function rememberHide() {
    try { localStorage.setItem(DISMISS_KEY, '1'); } catch (e) {}
  }

  function showBar() {
    if (isStandalone() || hiddenByUser()) { bar.hidden = true; return; }
    bar.hidden = false;
  }
  function hideBar() {
    bar.hidden = true;
  }

  var closeBtn = document.getElementById('installClose');
  if (closeBtn) {
    closeBtn.addEventListener('click', function () {
      hideBar();
      rememberHide();
    });
  }

  /* ── 안내 내용 ───────────────────────────────────────────────── */
  var K = function (t) { return '<span class="pwa-kbd">' + t + '</span>'; };

  var GUIDES = {
    kakao: {
      title: '카카오톡 안에서는 바로 추가되지 않아요',
      steps: [
        '채팅 화면 오른쪽 위(또는 아래) ' + K('⋮') + ' 메뉴를 누르세요.',
        '메뉴에서 <b>다른 브라우저로 열기</b>를 누르세요. (크롬 · 삼성 인터넷 · 사파리)',
        '열린 브라우저에서 이 화면의 <b>홈 화면에 앱으로 추가</b>를 다시 누르면 끝!'
      ],
      note: '주소를 복사해 크롬 주소창에 붙여넣어도 같은 화면이 열립니다.'
    },
    'ios-safari': {
      title: '아이폰은 두 번만 누르면 추가됩니다',
      steps: [
        '화면 <b>아래 가운데 공유 버튼</b> ' + K('□↑') + ' 을 누르세요.',
        '목록을 조금 내려 <b>홈 화면에 추가</b>를 누르세요.',
        "오른쪽 위 <b>추가</b>를 누르면 끝!"
      ],
      note: '카카오톡이나 네이버 앱 안에서 열려 있다면, 먼저 사파리로 열어 주세요.'
    },
    'ios-other': {
      title: '아이폰은 사파리에서 추가할 수 있어요',
      steps: [
        '주소를 복사한 뒤 <b>사파리(Safari)</b> 주소창에 붙여넣어 여세요.',
        '화면 <b>아래 가운데 공유 버튼</b> ' + K('□↑') + ' → <b>홈 화면에 추가</b>.',
        "오른쪽 위 <b>추가</b>를 누르면 끝!"
      ],
      note: ''
    },
    samsung: {
      title: '삼성 인터넷에서 홈 화면에 추가',
      steps: [
        '오른쪽 아래 ' + K('≡') + ' (또는 ' + K('⋮') + ') 메뉴를 누르세요.',
        "<b>현재 페이지 추가</b>를 누르세요.",
        "<b>홈 화면에 추가</b> → <b>추가</b>를 누르면 끝!"
      ],
      note: ''
    },
    android: {
      title: '크롬에서 홈 화면에 추가',
      steps: [
        '오른쪽 위 ' + K('⋮') + ' 메뉴를 누르세요.',
        "<b>앱 설치</b> 또는 <b>홈 화면에 추가</b>를 누르세요.",
        "<b>설치</b>를 누르면 끝!"
      ],
      note: '이미 추가되어 있다면 휴대폰 홈 화면에서 아이콘을 찾아보세요.'
    },
    desktop: {
      title: 'PC 브라우저에 앱으로 설치',
      steps: [
        '주소창 오른쪽의 <b>설치 아이콘</b>을 누르세요. (없으면 ' + K('⋮') + ' → <b>앱 설치</b>)',
        "<b>설치</b>를 누르면 바탕화면과 시작 메뉴에 앱이 생깁니다."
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
        '<p class="pwa-modal-kicker">홈 화면에 앱으로 추가</p>' +
        '<h2 class="pwa-modal-title" id="pwaModalTitle"></h2>' +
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

  function openGuide(key) {
    var g = GUIDES[key] || GUIDES.desktop;
    buildModal();
    var title = modal.querySelector('#pwaModalTitle');
    var steps = modal.querySelector('#pwaModalSteps');
    var note = modal.querySelector('#pwaModalNote');

    title.textContent = g.title;
    steps.innerHTML = g.steps.map(function (s) {
      return '<li><span class="pwa-num" aria-hidden="true"></span><span class="pwa-step">' + s + '</span></li>';
    }).join('');
    note.textContent = g.note || '';
    note.hidden = !g.note;

    lastFocus = document.activeElement;
    modal.hidden = false;
    document.body.classList.add('pwa-modal-open');
    var ok = modal.querySelector('.pwa-modal-ok');
    if (ok) ok.focus();
  }

  function closeModal() {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    document.body.classList.remove('pwa-modal-open');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  /* ── 알림 토스트 ─────────────────────────────────────────────── */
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
    toastTimer = setTimeout(function () { el.classList.remove('is-on'); }, 4200);
  }

  /* ── 설치 창 띄우기 ──────────────────────────────────────────── */
  function startInstall() {
    var env = detectEnv();

    if (env === 'kakao') { openGuide('kakao'); return; }

    if (deferredPrompt) {
      var ev = deferredPrompt;
      deferredPrompt = null;
      ev.prompt();
      ev.userChoice.then(function (choice) {
        if (choice && choice.outcome === 'accepted') {
          hideBar();
          toast('✓ 앱으로 추가되었습니다. 홈 화면에서 열어 보세요.');
        } else {
          openGuide(env === 'ios-safari' ? 'ios-safari' : env);
        }
      }).catch(function () {
        openGuide(env);
      });
      return;
    }

    openGuide(env);
  }

  var goBtn = document.getElementById('installGo');
  if (goBtn) goBtn.addEventListener('click', startInstall);

  /* ── 브라우저 설치 창 신호 ───────────────────────────────────── */
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
    showBar();
  });

  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    hideBar();
    try { localStorage.setItem(DISMISS_KEY, '1'); } catch (e) {}
    toast('✓ 홈 화면에 추가되었습니다. 이제 아이콘으로 바로 열 수 있어요.');
  });

  if (window.matchMedia) {
    try {
      var mq = window.matchMedia('(display-mode: standalone)');
      if (mq.addEventListener) mq.addEventListener('change', function () { if (isStandalone()) hideBar(); });
    } catch (e) {}
  }

  /* ── 시작 ────────────────────────────────────────────────────── */
  if (isStandalone()) {
    hideBar();
  } else {
    showBar();
  }

  // 확인용(개발·검수): 콘솔에서 pwaInstall.showGuide('kakao') 등으로 안내를 볼 수 있습니다.
  window.pwaInstall = {
    env: detectEnv,
    isStandalone: isStandalone,
    showGuide: openGuide,
    close: closeModal
  };
})();
