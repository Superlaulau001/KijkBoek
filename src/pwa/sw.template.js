// Service worker: bewaart de app (en posters) op de telefoon, zodat hij ook offline opent.
// Sjabloon: tools/pwa-plugin.js vult VERSIE, BESTANDEN en de posterbakken bij elke build automatisch in.
// Een nieuwe build geeft een nieuwe VERSIE, dan haalt de app de nieuwe bestanden op.
// PADEN = het eerste woord van elk adres van de app ('' = Start, 'film', 'profiel', …).
const VERSIE = __VERSIE__;
const BESTANDEN = __BESTANDEN__;
const PADEN = __PADEN__;

// De host stuurt /index.html door naar / en /privacy.html naar /privacy. Een doorgestuurd antwoord uit de cache weigert de browser als pagina: dan
// opent de website na het eerste bezoek niet meer. Daarom bewaren we er een schone kopie van (nagespeeld in tools/rooktest/website.mjs).
const schoon = r => (r.redirected ? new Response(r.body, { status: r.status, statusText: r.statusText, headers: r.headers }) : r);

// Is een bestand er niet (meer), dan stuurt de host index.html, met status 200 (website/live/wrangler.jsonc). Dat gebeurt als er een andere versie online
// komt terwijl een browser deze nog aan het bewaren is. Bewaren we die pagina onder de naam van een script, dan opent de website daarna niet meer.
const html = r => (r.headers.get('content-type') || '').includes('text/html');
/** Is dit antwoord echt bestand u van deze versie? */
async function klopt(u, r) {
  if (!r.ok) return false;
  if (u !== './' && !u.endsWith('.html')) return !html(r);
  return [...(await r.clone().text()).matchAll(/"\/(assets\/[^"]+)"/g)].every(m => BESTANDEN.includes(m[1]));   // de pagina van een andere versie vraagt om scripts die wij niet hebben
}
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSIE).then(c => Promise.all(BESTANDEN.map(async u => {
    const r = await fetch(new Request(u, { cache: 'reload' }));
    if (!await klopt(u, r)) throw new Error(`${u}: ${r.status}`);   // één bestand mist: dan blijft de vorige versie gewoon werken, en probeert de browser het later nog eens
    await c.put(u, schoon(r));
  }))));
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
    // Adressen van de app: meteen de bewaarde app. Al het andere (het privacybeleid, ook in een kader) komt gewoon van de server; zonder
    // internet de bewaarde pagina als we die hebben, en anders de app, die zegt dat hij dat adres niet kent.
    const app = () => caches.match('index.html');
    e.respondWith(PADEN.includes(url.pathname.split('/')[1])
      ? app().then(r => r || fetch(req))
      : fetch(req).catch(async err => await caches.match(url.pathname) || await caches.match(url.pathname + '.html') || await app() || Promise.reject(err)));
    return;
  }
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
      if (res.ok && !html(res)) { const copy = res.clone(); caches.open(VERSIE).then(c => c.put(req, copy)); }
      return res;
    }))
  );
});

// posterbakken (BAK, bakVan, houdBakken, MAX_PER_BAK, NA_TRIM): tools/pwa-plugin.js zet hier src/core/posterbakken.js
__POSTERBAKKEN__
let puts = 0, opgeruimd = '';
async function ruimBakkenOp(nu) {
  const houd = houdBakken(nu);
  for (const k of await caches.keys()) if (k.startsWith('kijkboek-posters') && !houd.includes(k)) await caches.delete(k);
}
/** Bewaren lukt niet (de opslag is vol): de oudste helft weg, niet meteen alles. Lukt dat ook niet, dan de bak. Zelfde als in core/posters.js. */
async function krimp(c, naam) {
  try { const keys = await c.keys(); for (const k of keys.slice(0, Math.ceil(keys.length / 2))) await c.delete(k); }
  catch (err) { await caches.delete(naam).catch(() => {}); }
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
      const heel = res.clone().blob().then(() => true, () => false);   // niet helemaal binnen? Dan lag het aan de verbinding, en valt er niets op te ruimen
      c.put(req.url, res.clone()).then(() => { if (++puts % 40 === 0) trim(c); }).catch(async () => { if (await heel) await krimp(c, huidig); });
    }
    return res;
  } catch (err) {
    return fetch(req); // geen CORS mogelijk: gewoon tonen, niet bewaren
  }
}
async function trim(c) {
  const keys = await c.keys();
  if (keys.length > MAX_PER_BAK) for (const k of keys.slice(0, keys.length - NA_TRIM)) await c.delete(k);
}
