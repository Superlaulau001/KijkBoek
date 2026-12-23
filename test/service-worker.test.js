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
async function net(r) {
  if (offline) throw new TypeError('Failed to fetch');
  const u = new URL(adres(r)), pad = u.pathname.slice(1);
  if (u.hostname === 'image.tmdb.org' || pad === 'manifest.webmanifest') return new Response('x');
  if (!pad || pad === 'index.html') return new Response('<title>De app</title>');
  return existsSync('public/' + pad) ? new Response(readFileSync('public/' + pad)) : new Response('404', { status: 404 });
}
let bron = ''; pwaPlugin().generateBundle.call({ emitFile: f => { if (f.fileName === 'sw.js') bron = f.source } }, {}, {});
const op = {}, self = { addEventListener: (n, f) => { op[n] = f }, skipWaiting() {}, clients: { claim: async () => {} } };
vm.runInContext(bron, vm.createContext({ self, caches, fetch: net, location: new URL(O), URL, Response, Promise, Date, Math, Request: class { constructor(u) { this.url = adres(u); this.method = 'GET' } } }));
const doe = async (n, e = {}) => { let p; op[n]({ waitUntil: x => { p = x }, respondWith: x => { p = x }, ...e }); return p };
const vraag = (pad, mode = 'no-cors') => doe('fetch', { request: { method: 'GET', url: adres(pad), mode } });
const titel = async pad => /<title>([^<]*)</.exec(await (await vraag(pad, 'navigate')).text())[1];
const rust = () => new Promise(r => setTimeout(r, 5));

test('zonder internet openen: de app, en het privacybeleid is het privacybeleid', async () => {
  await doe('install'); await doe('activate'); offline = true;
  assert.equal(await titel(''), 'De app'); assert.equal(await titel('iets/anders?x=1'), 'De app');
  assert.match(await titel('privacy.html?lang=en'), /privacy/i);
  offline = false;
});
test('de opslag is vol bij een nieuwe poster: de oudste helft weg, niet alles', async () => {
  const poster = i => vraag(`https://image.tmdb.org/t/p/w154/${i}.jpg`);
  for (let i = 0; i < 30; i++) await poster(i);
  await rust(); const bak = [...bakken].find(([n]) => n.startsWith('kijkboek-posters'))[1]; assert.equal(bak.m.size, 30);
  bak.vol = true; assert.ok((await poster('nieuw')).ok, 'de poster zelf zie je gewoon'); await rust();
  assert.equal(bak.m.size, 15); assert.ok(await bak.match('https://image.tmdb.org/t/p/w154/29.jpg'), 'de nieuwste blijven');
});
