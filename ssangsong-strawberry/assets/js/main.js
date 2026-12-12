/* 쌍송 무농약 딸기체험농장 — main.js */
(function () {
  'use strict';

  /* ── header ── */
  var head = document.querySelector('.site-head');
  var navToggle = document.getElementById('navToggle');
  var onScroll = function () {
    head.classList.toggle('is-scrolled', window.scrollY > 8);
  };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  if (navToggle) {
    navToggle.addEventListener('click', function () {
      var open = head.classList.toggle('open');
      navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      navToggle.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
    });
    document.querySelectorAll('.nav a').forEach(function (a) {
      a.addEventListener('click', function () {
        head.classList.remove('open');
        navToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  /* ── copy buttons ── */
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy') ? resolve() : reject();
      } catch (e) { reject(e); }
      document.body.removeChild(ta);
    });
  }

  document.querySelectorAll('.copy-btn').forEach(function (btn) {
    var label = btn.textContent;
    btn.addEventListener('click', function () {
      copyText(btn.dataset.copy).then(function () {
        btn.textContent = '복사했습니다';
        setTimeout(function () { btn.textContent = label; }, 1800);
      }).catch(function () {
        btn.textContent = '복사가 안 되면 길게 눌러 선택해 주세요';
      });
    });
  });

  /* ── booking form ── */
  var form = document.getElementById('bookForm');
  if (!form) return;

  var el = {
    name: document.getElementById('fName'),
    phone: document.getElementById('fPhone'),
    date: document.getElementById('fDate'),
    adults: document.getElementById('fAdults'),
    kids: document.getElementById('fKids'),
    babies: document.getElementById('fBabies'),
    jam: document.getElementById('fJam'),
    memo: document.getElementById('fMemo'),
    hp: document.getElementById('fHp'),
    err: document.getElementById('formError')
  };
  var summaryEmpty = document.getElementById('summaryEmpty');
  var summaryBody = document.getElementById('summaryBody');
  var sDate = document.getElementById('sDate');
  var sTime = document.getElementById('sTime');
  var sPeople = document.getElementById('sPeople');
  var sName = document.getElementById('sName');
  var sPhone = document.getElementById('sPhone');
  var sPrice = document.getElementById('sPrice');
  var sWarn = document.getElementById('sWarn');
  var sSms = document.getElementById('sSms');
  var sCopy = document.getElementById('sCopy');
  var loadedAt = Date.now();
  var lastText = '';

  // 오늘 날짜를 최소값으로
  var today = new Date();
  var pad = function (n) { return String(n).padStart(2, '0'); };
  el.date.min = today.getFullYear() + '-' + pad(today.getMonth() + 1) + '-' + pad(today.getDate());

  var won = function (n) { return n.toLocaleString('ko-KR') + '원'; };

  // 1월(과 12월) 요금만 확정. 2~6월은 철에 따라 달라 전화 확인.
  var JAM_PRICE = 9000;
  function priceFor(month) {
    if (month === 12 || month === 1) return { adult: 18000, kid: 15000 };
    return null;
  }

  function formatDate(value) {
    var p = value.split('-');
    if (p.length !== 3) return value;
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    var days = ['일', '월', '화', '수', '목', '금', '토'];
    return p[0] + '년 ' + Number(p[1]) + '월 ' + Number(p[2]) + '일 (' + days[d.getDay()] + ')';
  }

  function showError(msg) {
    el.err.textContent = msg;
    el.err.hidden = false;
    el.err.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    el.err.hidden = true;

    // 봇 차단: 숨김 필드 + 너무 빠른 제출
    if (el.hp.value.trim() !== '' || Date.now() - loadedAt < 2500) {
      showError('신청을 접수하지 못했습니다. 잠시 후 다시 시도해 주세요.');
      return;
    }

    var name = el.name.value.trim();
    var phoneRaw = el.phone.value.trim();
    var phone = phoneRaw.replace(/[^0-9]/g, '');
    var dateVal = el.date.value;
    var adults = Math.max(0, parseInt(el.adults.value || '0', 10) || 0);
    var kids = Math.max(0, parseInt(el.kids.value || '0', 10) || 0);
    var babies = Math.max(0, parseInt(el.babies.value || '0', 10) || 0);
    var jams = Math.max(0, parseInt(el.jam.value || '0', 10) || 0);
    var time = form.querySelector('input[name="time"]:checked').value;
    var memo = el.memo.value.trim();

    if (name.length < 2) return showError('예약자 성함을 두 글자 이상 적어 주세요.');
    if (phone.length < 9 || phone.length > 11) return showError('연락처를 확인해 주세요. 숫자만으로 9~11자리여야 합니다.');
    if (!dateVal) return showError('체험 날짜를 골라 주세요.');
    if (adults + kids + babies === 0) return showError('인원을 한 명 이상 적어 주세요.');

    var parts = dateVal.split('-');
    var month = Number(parts[1]);
    var picked = new Date(Number(parts[0]), month - 1, Number(parts[2]));
    var todayMid = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    if (picked < todayMid) return showError('지난 날짜는 신청할 수 없습니다. 다른 날짜를 골라 주세요.');

    var closed = (month >= 7 && month <= 11);
    var rates = priceFor(month);
    var priceLine, warnLine = '';

    if (closed) {
      priceLine = '전화 확인';
      warnLine = '체험 시즌은 12월부터 6월까지입니다. 이 날짜는 농장에 먼저 확인해 주세요.';
    } else if (!rates) {
      priceLine = '전화 확인';
      warnLine = '2월~6월 요금은 철에 따라 다릅니다. 예약 전에 전화로 확인해 주세요.';
    } else {
      priceLine = won(adults * rates.adult + kids * rates.kid + jams * JAM_PRICE);
      if (jams) warnLine = '딸기잼 ' + jams + '병(9,000원)이 포함된 금액입니다.';
    }

    var people = [];
    if (adults) people.push('어린이·성인 ' + adults + '명');
    if (kids) people.push('유아 ' + kids + '명');
    if (babies) people.push('24개월 미만 ' + babies + '명(무료)');
    if (jams) people.push('딸기잼 ' + jams + '병');
    var peopleLine = people.join(', ');

    sDate.textContent = formatDate(dateVal);
    sTime.textContent = time;
    sPeople.textContent = peopleLine;
    sName.textContent = name;
    sPhone.textContent = phoneRaw;
    sPrice.textContent = priceLine;
    if (warnLine) {
      sWarn.textContent = warnLine;
      sWarn.hidden = false;
    } else {
      sWarn.hidden = true;
    }

    lastText =
      '[쌍송딸기농장 체험 신청]\n' +
      '날짜: ' + formatDate(dateVal) + '\n' +
      '시간: ' + time + '\n' +
      '인원: ' + peopleLine + '\n' +
      '예약자: ' + name + '\n' +
      '연락처: ' + phoneRaw + '\n' +
      '예상 금액: ' + priceLine + '\n' +
      (memo ? '남길 말: ' + memo + '\n' : '') +
      '\n예약금 1만 원(또는 전액)을 예약일 하루 전까지 입금하겠습니다.\n' +
      '농협 204041-52-022339 이향교';

    sSms.href = 'sms:+821053508245?body=' + encodeURIComponent(lastText);

    summaryEmpty.hidden = true;
    summaryBody.hidden = false;
    if (window.matchMedia('(max-width: 860px)').matches) {
      document.getElementById('summary').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });

  sCopy.addEventListener('click', function () {
    copyText(lastText).then(function () {
      var old = sCopy.textContent;
      sCopy.textContent = '복사했습니다 — 문자에 붙여넣기';
      setTimeout(function () { sCopy.textContent = old; }, 2200);
    });
  });
})();
