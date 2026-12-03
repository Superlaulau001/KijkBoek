// KijkBoek service worker: bewaart de app en de filmlijst op de telefoon, zodat alles offline werkt.
// Verhoog VERSIE bij elke update, dan haalt de app de nieuwe bestanden op.
const VERSIE = 'kijkboek-1.2';
const BESTANDEN = [
  './',
  'index.html',
  'films.json',
  'manifest.webmanifest',
  'fonts/marquee-800.woff2',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSIE).then(c => c.addAll(BESTANDEN.map(u => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('kijkboek-') && k !== VERSIE && k !== 'kijkboek-posters').map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', e => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  // posters van TMDB: na de eerste keer bewaren, zodat ze ook offline te zien zijn
  if (req.method === 'GET' && url.hostname === 'image.tmdb.org') {
    e.respondWith(caches.open('kijkboek-posters').then(c => c.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok || res.type === 'opaque') c.put(req, res.clone());
      return res;
    }))));
    return;
  }
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(caches.match('index.html').then(r => r || fetch(req)));
    return;
  }
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSIE).then(c => c.put(req, copy)); }
      return res;
    }))
  );
});
