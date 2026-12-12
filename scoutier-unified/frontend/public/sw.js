// Scoutforge SW — caches static HTML + assets so pages keep working, and reload with
// a last-known-good page instead of a blank screen, when offline or while the backend
// is waking from sleep. This cannot stop the OS from killing/suspending the tab itself
// while another app (e.g. Gmail) is in the foreground — nothing in a service worker can.
// API /api/* calls always go to the network.
const SHELL = 'scoutforge-shell-v4';
const STATIC = 'scoutforge-static-v4';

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

  const isHtml = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');

  if (!isHtml) {
    // Other static assets (manifest, favicon, robots.txt, …): try the network, then
    // whatever we have cached for that exact request — never substitute a page of
    // HTML for a request that wasn't asking for one.
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) caches.open(STATIC).then((c) => c.put(req, res.clone()));
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // HTML pages — network-first, but race a short timeout against a backend that's
  // asleep/restarting (Render free tier) so we show the last-known page instead of a
  // blank screen during wake-up, then keep waiting for the network in the background
  // to refresh the cache for next time.
  e.respondWith((async () => {
    const cached = await caches.match(req);
    const network = fetch(req).then((res) => {
      if (res.ok) caches.open(SHELL).then((c) => c.put(req, res.clone()));
      return res;
    }).catch(() => null);
    const timedOut = new Promise((resolve) => setTimeout(() => resolve('timeout'), 4000));
    const first = await Promise.race([network, timedOut]);
    if (first && first !== 'timeout') return first;
    if (cached) return cached;
    const res = await network;
    return res || caches.match('/dashboard/');
  })());
});
