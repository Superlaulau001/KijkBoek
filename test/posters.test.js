// Postercache in de iOS-app (core/posters.js): bewaren in de juiste bak, één keer ophalen, tweede poging bij een
// CORS-fout, oude bakken opruimen, het geheugen begrenzen (zonder posters in gebruik) en een poster die niet laadt. Cache API en fetch zijn hier nagebootst.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startPosterCache, posterCacheAan, posterUrl, posterSrc, ruimOp, geefVrij, bijLaadfout, laadOpnieuw, posterMislukt, markeerGeladen, WEER } from '../src/core/posters.js';
import { BAK, bakVan, houdBakken } from '../src/core/posterbakken.js';
import { IMG } from '../src/core/tmdb/images.js';

const bakken = new Map();
globalThis.caches = {
  async open(n) {
    if (!bakken.has(n)) bakken.set(n, new Map());
    const b = bakken.get(n);
    return {
      match: async u => (b.has(u) ? b.get(u).clone() : undefined),
      put: async (u, r) => { b.set(u, r) },
      keys: async () => [...b.keys()].map(url => ({ url })),
      delete: async r => b.delete(typeof r === 'string' ? r : r.url)
    };
  },
  keys: async () => [...bakken.keys()],
  delete: async n => bakken.delete(n)
};
globalThis.MutationObserver ??= class {};

let net = [];                       // alle fetch-aanroepen: [url, cache]
let gedrag = () => 'ok';            // per aanroep: 'ok' | 'cors' (alleen bij cache 'default') | 'offline' | 404
globalThis.fetch = async (url, opt = {}) => {
  net.push([url, opt.cache]);
  const g = gedrag(url, opt);
  if (g === 'offline' || (g === 'cors' && opt.cache !== 'reload')) throw new TypeError('Failed to fetch');
  if (g === 404) return new Response('weg', { status: 404 });
  return new Response(new Blob(['poster ' + url], { type: 'image/jpeg' }));
};
const tick = () => new Promise(r => setTimeout(r, 0));
const inBak = (naam, k) => !!bakken.get(naam)?.has(IMG + k);

test('postercache: alleen in de iOS-app', () => {
  delete globalThis.Capacitor;
  assert.equal(posterCacheAan(), false, 'web: uit (daar doet de service worker het)');
  globalThis.Capacitor = { isNativePlatform: () => true };
  assert.equal(posterCacheAan(), true);
});

test('postercache: eerste keer ophalen en bewaren, daarna uit het geheugen; tegelijk maar één keer', async () => {
  net = []; gedrag = () => 'ok';
  const k = 'w154/een.jpg';
  const [a, b] = await Promise.all([posterUrl(k), posterUrl(k)]);
  assert.match(a, /^blob:/); assert.equal(a, b);
  assert.equal(net.length, 1, 'twee posters tegelijk: één aanvraag');
  await tick();
  assert.ok(inBak(houdBakken(Date.now())[0], k), 'bewaard in de huidige bak');
  assert.equal(await posterUrl(k), a); assert.equal(posterSrc(k), a);
  assert.equal(net.length, 1, 'tweede keer geen aanvraag');
});

test('postercache: uit de vorige bak zonder internet', async () => {
  net = []; gedrag = () => 'offline';
  const k = 'w342/oud.jpg';
  (await caches.open(bakVan(Date.now() - BAK))).put(IMG + k, new Response(new Blob(['x'])));
  assert.match(await posterUrl(k), /^blob:/);
  assert.equal(net.length, 0);
});

test('postercache: CORS-fout door een oude kopie, dan een tweede poging vers', async () => {
  net = []; gedrag = () => 'cors';
  const k = 'w154/cors.jpg';
  assert.match(await posterUrl(k), /^blob:/);
  assert.deepEqual(net.map(n => n[1]), ['default', 'reload']);
});

test('postercache: offline en niet bewaard, of niet bij TMDB: null (dan het gewone adres)', async () => {
  net = []; gedrag = () => 'offline';
  assert.equal(await posterUrl('w154/nergens.jpg'), null);
  gedrag = () => 404;
  assert.equal(await posterUrl('w154/bestaat-niet.jpg'), null);
  await tick();
  assert.ok(!inBak(houdBakken(Date.now())[0], 'w154/bestaat-niet.jpg'), 'een fout wordt niet bewaard');
});

test('postercache: opruimen houdt alleen de huidige en de vorige bak', async () => {
  const nu = Date.now(), oud = bakVan(nu - 2 * BAK), heel = bakVan(nu - 5 * BAK);
  await caches.open(oud); await caches.open(heel); await caches.open('kijkboek-v1-iets-anders');
  await ruimOp(nu);
  const over = await caches.keys();
  assert.ok(!over.includes(oud) && !over.includes(heel));
  assert.ok(over.includes('kijkboek-v1-iets-anders'), 'andere caches blijven staan');
  for (const b of houdBakken(nu)) if (bakken.has(b)) assert.ok(over.includes(b));
});

test('postercache: hooguit 300 blob-URLs in het geheugen; de oudste gaan eruit, behalve die een poster nog gebruikt', async () => {
  gedrag = () => 'ok';
  const eerste = 'w92/veel-0.jpg', tweede = 'w92/veel-1.jpg';
  const u0 = await posterUrl(eerste), u1 = await posterUrl(tweede);
  for (let i = 2; i <= 301; i++) await posterUrl(`w92/veel-${i}.jpg`);
  // de pagina: een poster gebruikt het tweede adres nog (bijv. verderop in een lijst, nog niet geladen)
  const pagina = { querySelectorAll: () => [{ getAttribute: () => u1 }] };
  const vrij = [], echt = URL.revokeObjectURL;
  URL.revokeObjectURL = u => { vrij.push(u); echt(u) };
  try { geefVrij(pagina) } finally { URL.revokeObjectURL = echt }
  assert.equal(posterSrc(eerste), '', 'oudste vergeten');
  assert.ok(vrij.includes(u0), 'en vrijgegeven');
  assert.equal(posterSrc(tweede), u1, 'in gebruik: blijft bewaard');
  assert.ok(!vrij.includes(u1), 'en wordt niet vrijgegeven');
  for (let i = 3; i <= 301; i++) assert.match(posterSrc(`w92/veel-${i}.jpg`), /^blob:/, 'de nieuwste 299 blijven (plus die in gebruik)');
});

test('postercache: poster laadt toch niet: nog eens via de cache, daarna het gewone adres van TMDB', async () => {
  gedrag = () => 'ok';
  const k = 'w154/laadt-niet.jpg', u = await posterUrl(k);
  const attr = { src: u };
  const img = { dataset: { pc: k }, getAttribute: n => attr[n] ?? null, removeAttribute: n => { delete attr[n] }, set src(v) { attr.src = v } };
  bijLaadfout(img);
  for (let i = 0; i < 50 && !attr.src; i++) await tick();
  assert.match(attr.src, /^blob:/); assert.notEqual(attr.src, u, 'een nieuw adres uit de cache');
  assert.notEqual(posterSrc(k), u, 'het kapotte adres wordt niet meer gebruikt');
  bijLaadfout(img);
  assert.equal(attr.src, IMG + k, 'tweede keer: gewoon van TMDB');
  bijLaadfout(img);
  assert.equal(attr.src, IMG + k, 'ook dat lukt niet: niets meer te doen (geen kringetje)');
});

/** Een <img class="fi"> zoals in de pagina. toestand: 'stuk' | 'goed' | 'bezig'. */
function plaatje(src, toestand, pc) {
  const attr = { src }, gezet = [];
  return { dataset: pc ? { pc, pcOpnieuw: '1' } : {}, complete: toestand !== 'bezig', naturalWidth: toestand === 'goed' ? 154 : 0, gezet,
    getAttribute: n => attr[n] ?? null, removeAttribute: n => { delete attr[n] }, set src(v) { attr.src = v; gezet.push(v) } };
}
test('posters die niet laadden: nog eens proberen, op het web en in de app; wat goed is of nog bezig is niet', async () => {
  gedrag = () => 'ok';
  const web = plaatje(IMG + 'w154/web.jpg', 'stuk'), app = plaatje(IMG + 'w154/app.jpg', 'stuk', 'w154/app.jpg'), goed = plaatje(IMG + 'w154/g.jpg', 'goed'), bezig = plaatje(IMG + 'w154/b.jpg', 'bezig');
  laadOpnieuw({ querySelectorAll: () => [web, app, goed, bezig] });
  for (let i = 0; i < 50 && !app.gezet.length; i++) await tick();
  assert.deepEqual(web.gezet, [IMG + 'w154/web.jpg']); assert.match(app.gezet[0], /^blob:/); assert.equal(app.dataset.pcOpnieuw, undefined);
  assert.deepEqual([goed.gezet, bezig.gezet], [[], []]);
});
test('een poster laadt niet terwijl er internet is: na een poos vanzelf nog eens, maar niet eindeloos', async () => {
  const ms = WEER.ms, stuk = plaatje(IMG + 'w154/hik.jpg', 'stuk'); WEER.ms = 1; WEER.n = 0;
  globalThis.document = { querySelectorAll: () => [stuk] };
  try {
    for (let i = 0; i < WEER.keer + 3; i++) { posterMislukt(stuk); posterMislukt(stuk); await new Promise(r => setTimeout(r, 4)) }
    assert.equal(stuk.gezet.length, WEER.keer); markeerGeladen('x'); posterMislukt(stuk); await new Promise(r => setTimeout(r, 4));
    assert.equal(stuk.gezet.length, WEER.keer + 1, 'lukt er weer een poster, dan mag het weer');
    posterMislukt(plaatje('blob:x', 'stuk', 'k')); await new Promise(r => setTimeout(r, 4)); assert.equal(stuk.gezet.length, WEER.keer + 1, 'een blob-adres heeft zijn eigen tweede kans');
  } finally { WEER.ms = ms; delete globalThis.document }
});

/** Een bak zoals de echte: put leest de hele poster, en bewaart hem alleen als hij helemaal binnen is. vol = de opslag van het toestel is vol. */
async function echteBak(doe) {
  const naam = houdBakken(Date.now())[0], was = caches.open, bak = new Map(Array.from({ length: 64 }, (_, i) => [IMG + `w154/al-${i}.jpg`, new Response('al')])), stand = { vol: false }; bakken.set(naam, bak);
  caches.open = async n => ({ ...await was(n), put: async (u, r) => { const b = await r.arrayBuffer(); if (stand.vol) throw new DOMException('Quota exceeded', 'QuotaExceededError'); bak.set(u, new Response(b)) } });
  try { await doe(() => bak.size, stand) } finally { caches.open = was; bak.clear() }
}
const afgebroken = () => new Response(new ReadableStream({ start(c) { c.enqueue(new Uint8Array(10)); setTimeout(() => c.error(new TypeError('network error')), 2) } }));
test('postercache: valt de verbinding weg terwijl er een poster binnenkomt, dan blijft staan wat al bewaard was', () => echteBak(async aantal => {
  const was = globalThis.fetch; globalThis.fetch = async () => afgebroken();
  try { for (let i = 0; i < 5; i++) assert.equal(await posterUrl(`w154/half-${i}.jpg`), null); await new Promise(r => setTimeout(r, 20)) } finally { globalThis.fetch = was }
  assert.equal(aantal(), 64);
}));
test('postercache: is de opslag echt vol, dan gaat de oudste helft weg, en zie je de nieuwe poster gewoon', () => echteBak(async (aantal, stand) => {
  gedrag = () => 'ok'; stand.vol = true; assert.match(await posterUrl('w154/past-niet.jpg'), /^blob:/); await new Promise(r => setTimeout(r, 20)); assert.equal(aantal(), 32);
  stand.vol = false; await posterUrl('w154/past-weer.jpg'); await new Promise(r => setTimeout(r, 20)); assert.equal(aantal(), 33);
}));

test('postercache: een poster waar je al voorbij rolde wordt niet meer opgehaald, en komt hij terug dan alsnog', async () => {
  net = []; gedrag = () => 'ok';
  const plaatje = (k, opPagina) => ({ dataset: { pc: k }, isConnected: opPagina, src: '', closest: () => null, getBoundingClientRect: () => ({ top: 0, bottom: 1, left: 0, right: 1 }),
    getAttribute() { return this.src || null }, removeAttribute() { this.src = '' } });
  const kijker = []; globalThis.MutationObserver = class { constructor(f) { kijker.push(f) } observe() {} };
  globalThis.document = { body: {}, addEventListener() {}, querySelectorAll: () => [], querySelector: () => null };
  globalThis.innerHeight = 800; globalThis.innerWidth = 400;
  startPosterCache();
  const erbij = i => kijker[0]([{ addedNodes: [{ nodeType: 1, matches: () => false, querySelectorAll: () => [i] }] }]);
  const weg = plaatje('w154/voorbij.jpg', false), hier = plaatje('w154/hier.jpg', true);
  erbij(weg); erbij(hier); await new Promise(r => setTimeout(r, 60));
  assert.deepEqual(net.map(n => n[0]), [IMG + 'w154/hier.jpg']); assert.match(hier.src, /^blob:/);
  assert.equal(weg.src, '', 'geen adres: anders laadt hij alsnog');
  weg.isConnected = true; erbij(weg); await new Promise(r => setTimeout(r, 60));
  assert.match(weg.src, /^blob:/); delete globalThis.document;
});
