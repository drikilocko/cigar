/* Sea Cave service worker — offline app shell + fast repeat loads. */
const VERSION = 'vitola-v6';
const SHELL = `${VERSION}-shell`;
const RUNTIME = `${VERSION}-runtime`;
const SHELL_URLS = ['/', '/manifest.json', '/fonts/IBMPlexMono_400Regular.woff2', '/fonts/SpaceGrotesk_700Bold.woff2', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/apple-touch-icon.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((c) => c.addAll(SHELL_URLS))
      .catch(() => {})
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k)));
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable().catch(() => {});
      await self.clients.claim();
    })(),
  );
});

const isStaticAsset = (url) =>
  url.pathname.startsWith('/_expo/static/') ||
  url.pathname.startsWith('/assets/') ||
  url.pathname.startsWith('/icons/') ||
  /\.(?:js|css|woff2?|ttf|otf|png|jpe?g|webp|svg|ico)$/.test(url.pathname);

async function cacheFirst(req) {
  const cached = await caches.match(req);
  if (cached) return cached;
  const res = await fetch(req);
  if (res && res.ok && res.type === 'basic') {
    const copy = res.clone();
    caches.open(RUNTIME).then((c) => c.put(req, copy));
  }
  return res;
}

async function networkFirst(event) {
  const req = event.request;
  try {
    const preload = event.preloadResponse ? await event.preloadResponse : undefined;
    const res = preload || (await fetch(req));
    if (res && res.ok) {
      const copy = res.clone();
      caches.open(RUNTIME).then((c) => c.put(req, copy));
    }
    return res;
  } catch {
    return (
      (await caches.match(req)) ||
      (await caches.match('/', { ignoreSearch: true })) ||
      new Response('<h1>Hors ligne</h1>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
    );
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // e.g. reverse geocoding: always network
  if (req.mode === 'navigate') {
    event.respondWith(networkFirst(event));
    return;
  }
  if (isStaticAsset(url)) event.respondWith(cacheFirst(req));
});
