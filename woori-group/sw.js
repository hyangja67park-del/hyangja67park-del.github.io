/* ==========================================================================
   우리그룹 시스템 허브 — Service Worker
   · 범위(scope)는 이 파일이 있는 /woori-group/ 안으로만 한정됩니다.
     (다른 폴더·다른 사이트는 건드리지 않습니다)
   · 전략: network-first — 인터넷이 있으면 항상 새 파일을 먼저 받습니다.
     그래서 허브 내용을 고쳐 배포하면 다음 접속에 바로 반영되고,
     인터넷이 끊겼을 때만 저장해 둔 화면을 꺼내 씁니다.
   · 이 파일이 있으면 안드로이드 크롬에서 '홈 화면에 앱으로 추가'
     (정식 PWA 설치)가 열립니다. (https + manifest + 192px 아이콘 + fetch 처리)
   · 내용을 크게 고쳐 배포할 때는 아래 VERSION 날짜만 바꾸면 옛 캐시가 지워집니다.
   ========================================================================== */

const VERSION = 'woori-group-2026-12-17-2';
const CACHE_NAME = VERSION;
const SCOPE_PATH = '/woori-group/';

/* 설치할 때 미리 담아 두는 최소 파일(앱의 껍데기) */
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/icon-maskable-192.png',
  './assets/icon-maskable-512.png',
  './assets/apple-touch-icon-180.png',
  './assets/woori-logo-mark.png',
  './pwa-install.css?v=2',
  './pwa-install.js?v=2'
];

/* 동영상처럼 큰 파일은 저장하지 않습니다(휴대폰 저장 공간 보호) */
const SKIP_CACHE = /\.(mp4|webm|mov|m4v|mp3|wav)$/i;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    /* 일부 파일이 없어도 설치는 계속 진행합니다 */
    await Promise.allSettled(
      CORE.map((url) => cache.add(new Request(url, { cache: 'reload' })))
    );
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys.filter((k) => k.startsWith('woori-group-') && k !== CACHE_NAME)
          .map((k) => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try { url = new URL(req.url); } catch (e) { return; }

  /* 같은 주소(우리그룹 허브 안)의 파일만 다룹니다.
     구글 폰트·jsDelivr 같은 바깥 파일은 브라우저가 그대로 처리합니다. */
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf(SCOPE_PATH) !== 0) return;

  event.respondWith(networkFirst(req));
});

async function networkFirst(req) {
  let cache = null;
  try { cache = await caches.open(CACHE_NAME); } catch (e) { cache = null; }

  try {
    const fresh = await fetch(req, { cache: 'no-store' });
    const url = new URL(req.url);
    if (cache && fresh && fresh.status === 200 && fresh.type === 'basic' &&
        !SKIP_CACHE.test(url.pathname) && !req.headers.has('range')) {
      cache.put(req, fresh.clone()).catch(() => {});
    }
    return fresh;
  } catch (err) {
    if (cache) {
      const cached = await cache.match(req, { ignoreSearch: true });
      if (cached) return cached;

      if (req.mode === 'navigate') {
        const shell = (await cache.match('./index.html')) || (await cache.match('./'));
        if (shell) return shell;
      }
    }

    return new Response('인터넷에 연결되어 있지 않습니다. 연결한 뒤 다시 열어 주세요.', {
      status: 503,
      statusText: 'Offline',
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }
}
