const CACHE_NAME = 'novakeno-pwa-v80';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (req.headers.get('range')) return;
  let url;
  try {
    url = new URL(req.url);
  } catch (_) {
    return;
  }
  if (url.origin !== self.location.origin) return;
  const isFreshAsset =
    req.mode === 'navigate' ||
    /\.(?:html|js|mjs|css)$/i.test(url.pathname) ||
    url.pathname === '/' ||
    /\/(?:overview|livefootbalsport)\/?$/i.test(url.pathname);
  const netReq = isFreshAsset ? new Request(req, { cache: 'no-store' }) : req;
  event.respondWith(
    fetch(netReq).catch(() => caches.match(req).then((r) => r || Response.error()))
  );
});
