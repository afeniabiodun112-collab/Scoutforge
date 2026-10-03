// Scoutforge SW — caches all static HTML + assets so the app NEVER reloads when you
// switch away and come back. API /api/* calls always go to the network.
const SHELL = 'scoutforge-shell-v3';
const STATIC = 'scoutforge-static-v3';

const PRECACHE = [
  '/dashboard/',
  '/login/',
  '/signup/',
  '/billing/',
  '/referrals/',
  '/settings/',
  '/share/',
  '/upload-history/',
  '/feedback/',
  '/email-tools/',
  '/',
];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(SHELL).then((c) => c.addAll(PRECACHE).catch(() => {}))
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL && k !== STATIC).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const { request: req } = e;
  const url = new URL(req.url);

  // Never intercept API calls — always live network
  if (url.pathname.startsWith('/api/') || req.method !== 'GET') return;

  // _next/static assets — cache-first (they're immutable with content hashes)
  if (url.pathname.startsWith('/_next/static') || url.pathname.startsWith('/icons')) {
    e.respondWith(
      caches.open(STATIC).then(async (c) => {
        const hit = await c.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) c.put(req, res.clone());
        return res;
      })
    );
    return;
  }

  // HTML pages — network-first with cache fallback so the page is always
  // fresh when online, but works (and doesn't reload) when offline / in background.
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) caches.open(SHELL).then((c) => c.put(req, res.clone()));
        return res;
      })
      .catch(() => caches.match(req).then((r) => r || caches.match('/dashboard/')))
  );
});
