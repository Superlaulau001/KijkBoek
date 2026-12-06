// KijkBoek service worker: bewaart de app en de filmlijst op de telefoon, zodat alles offline werkt.
// Verhoog VERSIE bij elke update, dan haalt de app de nieuwe bestanden op.
const VERSIE = 'kijkboek-8.9';
const BESTANDEN = [
  './',
  'index.html',
  'films.json',
  'manifest.webmanifest',
  'fonts/marquee-800.woff2',
  'fonts/kop-700.woff2',
  'fonts/tekst-400.woff2',
  'fonts/tekst-700.woff2',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/tmdb.svg'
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
  // posters van TMDB: als gewone (CORS) afbeelding bewaren, zodat ze offline te zien zijn en weinig ruimte kosten
  if (req.method === 'GET' && url.hostname === 'image.tmdb.org') {
    e.respondWith(posterFetch(req));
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

const POSTERS = 'kijkboek-posters';
let puts = 0;
async function posterFetch(req) {
  const c = await caches.open(POSTERS);
  const hit = await c.match(req.url);
  if (hit) return hit;
  try {
    const res = await fetch(req.url, { mode: 'cors', credentials: 'omit' });
    if (res.ok) {
      c.put(req.url, res.clone()).then(() => { if (++puts % 40 === 0) trim(c); }).catch(() => caches.delete(POSTERS));
    }
    return res;
  } catch (err) {
    return fetch(req); // geen CORS mogelijk: gewoon tonen, niet bewaren
  }
}
async function trim(c) {
  const keys = await c.keys();
  if (keys.length > 1500) for (const k of keys.slice(0, keys.length - 1200)) await c.delete(k);
}
