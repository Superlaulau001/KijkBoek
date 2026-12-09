// KijkBoek service worker: bewaart de app en de filmlijst op de telefoon, zodat alles offline werkt.
// Sjabloon: tools/pwa-plugin.js vult VERSIE en BESTANDEN bij elke build automatisch in.
// Een nieuwe build geeft een nieuwe VERSIE, dan haalt de app de nieuwe bestanden op.
const VERSIE = __VERSIE__;
const BESTANDEN = __BESTANDEN__;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSIE).then(c => c.addAll(BESTANDEN.map(u => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('kijkboek-') && k !== VERSIE && !houdBakken(Date.now()).includes(k)).map(k => caches.delete(k))))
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

// --- posterbakken (6-maandenregel; getest in test/bewaar.test.js) ---
// Een cache onthoudt geen datum. Daarom komen posters in een 'bak' per 90 dagen: nieuwe posters in de
// huidige bak, lezen uit de huidige en de vorige, oudere bakken gaan weg. Zo is een poster nooit ouder dan 180 dagen.
const BAK = 90 * 864e5;
const bakVan = t => 'kijkboek-posters-' + Math.floor(t / BAK);
const houdBakken = t => [bakVan(t), bakVan(t - BAK)];
// --- einde posterbakken ---
let puts = 0, opgeruimd = '';
async function ruimBakkenOp(nu) {
  const houd = houdBakken(nu);
  for (const k of await caches.keys()) if (k.startsWith('kijkboek-posters') && !houd.includes(k)) await caches.delete(k);
}
async function posterFetch(req) {
  const nu = Date.now(), [huidig, vorig] = houdBakken(nu);
  if (opgeruimd !== huidig) { opgeruimd = huidig; ruimBakkenOp(nu).catch(() => {}); }
  const c = await caches.open(huidig);
  const hit = await c.match(req.url) || await caches.open(vorig).then(v => v.match(req.url));
  if (hit) return hit;
  try {
    const res = await fetch(req.url, { mode: 'cors', credentials: 'omit' });
    if (res.ok) {
      c.put(req.url, res.clone()).then(() => { if (++puts % 40 === 0) trim(c); }).catch(() => caches.delete(huidig));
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
