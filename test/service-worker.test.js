// De service worker van de webversie (src/pwa/sw.template.js, ingevuld door tools/pwa-plugin.js), nagebootst: een eigen Cache API, en
// bestanden uit public/ in plaats van een server.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { existsSync, readFileSync } from 'node:fs';
import pwaPlugin from '../tools/pwa-plugin.js';

const O = 'https://fillem.test/', adres = r => new URL(typeof r === 'string' ? r : r.url, O).href;
class Bak {
  m = new Map(); vol = false;
  async match(r, o = {}) { const u = adres(r); for (const [k, v] of this.m) if (o.ignoreSearch ? k.split('?')[0] === u.split('?')[0] : k === u) return v.clone() }
  async put(r, res) { if (this.vol) throw new DOMException('vol', 'QuotaExceededError'); this.m.set(adres(r), res) }
  async addAll(l) { for (const r of l) { const res = await net(r); if (!res.ok) throw new TypeError('ontbreekt: ' + adres(r)); await this.put(r, res) } }
  async keys() { return [...this.m.keys()].map(url => ({ url })) }
  async delete(r) { return this.m.delete(adres(r)) }
}
const bakken = new Map(), caches = {
  open: async n => bakken.get(n) || bakken.set(n, new Bak()).get(n), keys: async () => [...bakken.keys()], delete: async n => bakken.delete(n),
  match: async (r, o) => { for (const c of bakken.values()) { const h = await c.match(r, o); if (h) return h } }
};
let offline = false;
/** Wat er nu online staat: de pagina hoort bij deze versie, en deze scripts zijn er. */
const online = { pagina: 'een', scripts: ['een', 'los'] }, PAGINA = { headers: { 'Content-Type': 'text/html; charset=utf-8' } };
async function net(r) {
  if (offline) throw new TypeError('Failed to fetch');
  const u = new URL(adres(r)), pad = u.pathname.slice(1), script = /^assets\/index-(\w+)\.js$/.exec(pad)?.[1];
  if (u.hostname === 'image.tmdb.org' || pad === 'manifest.webmanifest') return new Response('x');
  if (online.scripts.includes(script)) return new Response(script);
  if (pad && existsSync('public/' + pad)) return new Response(readFileSync('public/' + pad), pad.endsWith('.html') ? PAGINA : {});
  // zoals Cloudflare: is een bestand er niet (meer), dan krijg je de app zelf, met status 200
  return new Response(`<title>De app</title><script type="module" src="/assets/index-${online.pagina}.js"></script>`, PAGINA);
}
/** De service worker van een versie met dit script. Alle versies delen de bakken, zoals in een browser. */
function maakSw(versie) {
  let bron = ''; pwaPlugin().generateBundle.call({ emitFile: f => { if (f.fileName === 'sw.js') bron = f.source } }, {}, { [`assets/index-${versie}.js`]: { type: 'chunk', code: versie } });
  const op = {}, self = { addEventListener: (n, f) => { op[n] = f }, skipWaiting() {}, clients: { claim: async () => {} } };
  vm.runInContext(bron, vm.createContext({ self, caches, fetch: net, location: new URL(O), URL, Response, Promise, Date, Math, Request: class { constructor(u) { this.url = adres(u); this.method = 'GET' } } }));
  return async (n, e = {}) => { let p; op[n]({ waitUntil: x => { p = x }, respondWith: x => { p = x }, ...e }); return p };
}
const doe = maakSw('een');
const vraag = (pad, mode = 'no-cors') => doe('fetch', { request: { method: 'GET', url: adres(pad), mode } });
const titel = async pad => /<title>([^<]*)</.exec(await (await vraag(pad, 'navigate')).text())[1];
const rust = () => new Promise(r => setTimeout(r, 5));

test('zonder internet openen: de app, en het privacybeleid is het privacybeleid', async () => {
  await doe('install'); await doe('activate'); offline = true;
  assert.equal(await titel(''), 'De app'); assert.equal(await titel('iets/anders?x=1'), 'De app');
  assert.match(await titel('privacy.html?lang=en'), /privacy/i);
  offline = false;
});
test('komt er een andere versie online terwijl de browser nog aan het bewaren is, dan blijft de vorige werken', async () => {
  const werktNog = async () => { offline = true; assert.equal(await titel(''), 'De app'); assert.equal(await (await vraag('assets/index-een.js')).text(), 'een'); offline = false };
  const twee = maakSw('twee');   // de browser vond versie twee, maar toen hij de bestanden ging halen stond drie er al
  Object.assign(online, { pagina: 'drie', scripts: ['drie'] }); await assert.rejects(twee('install'), /assets\/index-twee\.js/); await werktNog();
  // midden in een uitrol: de scripts zijn er nog, maar de pagina is al die van drie
  Object.assign(online, { pagina: 'drie', scripts: ['twee', 'drie'] }); await assert.rejects(twee('install'), /\.\/|index\.html/); await werktNog();
  Object.assign(online, { pagina: 'twee', scripts: ['twee'] }); await twee('install');   // de volgende keer is alles er: dan lukt het gewoon
  Object.assign(online, { pagina: 'een', scripts: ['een', 'los'] });
});
test('een los bestand dat er niet meer is, wordt niet bewaard: anders blijft het kapot, ook als het er weer is', async () => {
  const bewaard = async pad => !!await caches.match(adres(pad));
  await vraag('assets/index-los.js'); await vraag('assets/index-weg.js'); await rust();
  assert.deepEqual([await bewaard('assets/index-los.js'), await bewaard('assets/index-weg.js')], [true, false]);
});
test('de opslag is vol bij een nieuwe poster: de oudste helft weg, niet alles', async () => {
  const poster = i => vraag(`https://image.tmdb.org/t/p/w154/${i}.jpg`);
  for (let i = 0; i < 30; i++) await poster(i);
  await rust(); const bak = [...bakken].find(([n]) => n.startsWith('kijkboek-posters'))[1]; assert.equal(bak.m.size, 30);
  bak.vol = true; assert.ok((await poster('nieuw')).ok, 'de poster zelf zie je gewoon'); await rust();
  assert.equal(bak.m.size, 15); assert.ok(await bak.match('https://image.tmdb.org/t/p/w154/29.jpg'), 'de nieuwste blijven');
});
