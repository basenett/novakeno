const CACHE_NAME = 'novakeno-pwa-v83';
const SUPABASE_CDN_HOST = 'cdn.jsdelivr.net';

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

async function fetchWithTimeout(input, init, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function cachePutSafe(req, res) {
  try {
    if (res && res.ok && res.status === 200) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(req, res.clone());
    }
  } catch (_) {}
}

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

  // Cache pinned @supabase/supabase-js ESM bundle stale-while-revalidate
  // so a brief CDN stall on iOS Safari wake-up can NEVER block app.js from booting.
  if (url.hostname === SUPABASE_CDN_HOST && url.pathname.includes('@supabase/supabase-js')) {
    event.respondWith((async () => {
      const cached = await caches.match(req);
      const netPromise = fetchWithTimeout(req, { mode: 'cors', credentials: 'omit' }, 4500)
        .then(async (res) => {
          if (res && res.ok && res.status === 200) {
            const cache = await caches.open(CACHE_NAME);
            cache.put(req, res.clone()).catch(() => {});
          }
          return res;
        })
        .catch(() => null);
      if (cached) {
        event.waitUntil(netPromise);
        return cached;
      }
      const net = await netPromise;
      return net || Response.error();
    })());
    return;
  }

  if (url.origin !== self.location.origin) return;

  const isNavigate = req.mode === 'navigate' || url.pathname === '/' || /\/(?:overview|livefootbalsport)\/?$/i.test(url.pathname);
  const isCodeAsset = /\.(?:html|js|mjs|css)$/i.test(url.pathname);

  if (isNavigate) {
    // Avoid `new Request(navigateReq, { cache: 'no-store' })` which can stall/fail on iOS Safari wake-up.
    // Network-first with a short timeout, falling back to last cached HTML shell.
    event.respondWith((async () => {
      try {
        const res = await fetchWithTimeout(req.url, { cache: 'no-cache', credentials: 'same-origin' }, 3500);
        if (res && res.ok) {
          event.waitUntil(cachePutSafe(req, res.clone()));
          return res;
        }
        const cached = (await caches.match(req)) || (await caches.match('./index.html'));
        return cached || res;
      } catch (_) {
        const cached = (await caches.match(req)) || (await caches.match('./index.html'));
        return cached || Response.error();
      }
    })());
    return;
  }

  if (isCodeAsset) {
    event.respondWith((async () => {
      try {
        const res = await fetchWithTimeout(req.url, { cache: 'no-cache', credentials: 'same-origin' }, 4000);
        if (res && res.ok) {
          event.waitUntil(cachePutSafe(req, res.clone()));
          return res;
        }
        const cached = await caches.match(req);
        return cached || res;
      } catch (_) {
        const cached = await caches.match(req);
        return cached || Response.error();
      }
    })());
    return;
  }

  event.respondWith(
    fetch(req).catch(() => caches.match(req).then((r) => r || Response.error()))
  );
});
