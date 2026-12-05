/* ==========================================================================
   2027 드림북 빌더 — Service Worker
   · 범위(scope)는 이 파일이 있는 /dreambook/ 안으로만 한정됩니다.
   · 전략: network-first — 인터넷이 있으면 항상 새 파일을 받고,
     없을 때만 캐시로 엽니다. 그래서 고친 내용이 바로 반영됩니다.
   · 파일을 고쳐 배포할 때는 아래 VERSION 날짜만 바꾸면 옛 캐시가 지워집니다.
   ========================================================================== */

const VERSION = 'dreambook-2026-12-05-3';
const CACHE_NAME = VERSION;

const CORE = [
  './',
  './index.html',
  './dreambook.css?v=11',
  './dreambook.js?v=10',
  './pwa-install.css?v=2',
  './pwa-install.js?v=2',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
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
      keys.filter((k) => k.startsWith('dreambook-') && k !== CACHE_NAME)
          .map((k) => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;

  event.respondWith(networkFirst(req));
});

async function networkFirst(req) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const fresh = await fetch(req, { cache: 'no-store' });
    if (fresh && fresh.status === 200 && fresh.type === 'basic') {
      cache.put(req, fresh.clone()).catch(() => {});
    }
    return fresh;
  } catch (err) {
    const cached = await cache.match(req, { ignoreSearch: true });
    if (cached) return cached;

    if (req.mode === 'navigate') {
      const shell = (await cache.match('./index.html')) || (await cache.match('./'));
      if (shell) return shell;
    }

    return new Response('오프라인입니다. 인터넷에 연결한 뒤 다시 열어 주세요.', {
      status: 503,
      statusText: 'Offline',
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }
}
