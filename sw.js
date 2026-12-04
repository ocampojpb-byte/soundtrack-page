const VERSION = 'v6';
const SHELL_CACHE = 'sbc-shell-' + VERSION;
const FONT_CACHE = 'sbc-fonts-' + VERSION;
const SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'floral-background.jpg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
  'icons/favicon-32.png',
  'icons/favicon.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL_CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => ![SHELL_CACHE, FONT_CACHE].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    // Network-first for the page so updates arrive; fall back to the cache offline.
    if (req.mode === 'navigate') {
      event.respondWith(
        fetch(req)
          .then((res) => {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((c) => c.put('index.html', copy));
            return res;
          })
          .catch(() => caches.match('index.html').then((r) => r || caches.match('./')))
      );
      return;
    }
    event.respondWith(
      caches.match(req, { ignoreSearch: true }).then((hit) => {
        const refresh = fetch(req).then((res) => {
          if (res.ok) caches.open(SHELL_CACHE).then((c) => c.put(req, res.clone()));
          return res;
        });
        return hit || refresh;
      })
    );
    return;
  }

  // Fonts can be cached. Spotify preview MP3s and the embed stay on the network:
  // those responses are cross-origin and range-based, and caching them breaks playback.
  if (url.hostname === 'p.scdn.co' || url.hostname === 'open.spotify.com') return;
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(FONT_CACHE).then((cache) =>
        cache.match(req).then((hit) => {
          const refresh = fetch(req).then((res) => { cache.put(req, res.clone()); return res; }).catch(() => hit);
          return hit || refresh;
        })
      )
    );
  }
});
