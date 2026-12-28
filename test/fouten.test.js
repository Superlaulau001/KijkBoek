// Foutmeldingen uit de app (core/fouten.js): wat er weggaat, en vooral wat niet.
import { mem } from './hulp/browser.js';
import './hulp/zonder-toeval.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { flags } from '../src/flags.js';
import { VERSION } from '../src/app.config.js';
import { zetClientVoorTest } from '../src/core/auth/supabase.js';
import * as F from '../src/core/fouten.js';

flags.accounts = flags.fouten = true;
let gestuurd, stuk, hoort = {}, con, geschreven;
zetClientVoorTest({ rpc: async (naam, a) => { if (stuk) return { data: null, error: stuk }; gestuurd.push([naam, a]); return { data: null, error: null } } });
const account = aan => (aan ? mem.set('kb-account', JSON.stringify({ id: 'acc-a' })) : mem.delete('kb-account')), wacht = () => JSON.parse(mem.get('kb-fouten') || '{"wacht":[]}').wacht;
const fout = (m, { name = 'TypeError', stack = 'at x (https://fillem.nl/assets/index-Ab_1.js:1:2345)' } = {}) => Object.assign(new Error(m), { name, stack });
beforeEach(() => { mem.clear(); account(true); gestuurd = []; stuk = null; geschreven = []; hoort = {}; con = { error: (...a) => geschreven.push(a) }; F.bewaakFouten(() => 'film', { win: { addEventListener: (s, f) => { hoort[s] = f } }, con }) });

test('een fout die niemand opving, en wat de app zelf opschrijft: weg gaat alleen melding, plek, scherm, versie en toestel', async () => {
  hoort.error({ error: fout("Cannot read properties of undefined (reading 'logs')") }); hoort.unhandledrejection({ reason: fout('x is not a function') }); con.error('Tekenen mislukt:', fout('y is not defined', { name: 'ReferenceError' })); assert.equal(geschreven.length, 1, 'de console blijft gewoon werken');
  await F.verstuur(); assert.deepEqual(gestuurd.map(g => g[1].melding), ['TypeError Cannot read properties of undefined (reading logs)', 'TypeError x is not a function', 'ReferenceError y is not defined']);
  assert.deepEqual(gestuurd[0], ['meld_fout', { melding: gestuurd[0][1].melding, plek: 'index-Ab_1.js:1:2345', scherm: 'film', versie: VERSION, toestel: 'web anders' }]); assert.deepEqual(wacht(), []);
});

test('niets van jou gaat mee: titels, berichten, mailadressen, adressen, nummers', () => {
  for (const [uit, naar] of [
    ['Unexpected token \'H\', "Hoi Bob, zin in Dune?" is not valid JSON', 'Unexpected token …'], ['invalid input syntax for type uuid: "Dune: Part Two"', 'invalid input syntax for type uuid: …'],
    ["Film 'Ocean's Eleven' bestaat niet", 'Film … bestaat niet'], ['Bericht “Kom je?” mislukt', 'Bericht … mislukt'], ['mail naar jan@voorbeeld.nl mislukt', 'mail naar … mislukt'],
    ['GET https://x.supabase.co/rest?naam=anna gaf 500', 'GET … gaf 500'], ['Rij 11111111-0000-4000-8000-000000000001 en film 693134', 'Rij … en film …'],
    ["undefined is not an object (evaluating 'd.logs.length')", 'undefined is not an object (evaluating d.logs.length)'], ["Can't find variable: foo", "Can't find variable: foo"]
  ]) { const s = F.schoon(uit); assert.ok(s === naar || (naar === 'Unexpected token …' && !/Hoi|Bob|Dune/.test(s)), `${uit} → ${s}`) }
  assert.equal(F.schoon('a '.repeat(500)).length, 200);
});

test('wat erbij hoort telt niet: geen verbinding, zelf afgebroken, een extensie', () => {
  for (const e of [fout('Load failed'), fout('Failed to fetch'), fout('The operation was aborted', { name: 'AbortError' }), fout('stuk', { stack: 'at chrome-extension://abc/x.js:1:1' }), 'Script error.', null, undefined, {}]) hoort.unhandledrejection({ reason: e });
  con.error('zonder fout erbij'); assert.deepEqual(wacht(), []);
});

test('dezelfde fout één keer per dag, en hooguit tien verschillende', t => {
  for (let i = 0; i < 5; i++) F.meldFout(fout('steeds dezelfde')); assert.equal(wacht().length, 1);
  for (let i = 0; i < 30; i++) F.meldFout(fout('fout ' + i)); assert.equal(wacht().length, F.HOOGUIT);
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() + 864e5 }); F.meldFout(fout('steeds dezelfde')); assert.equal(wacht().at(-1).melding, 'TypeError steeds dezelfde'); assert.equal(wacht().length, F.HOOGUIT);
});

test('nog niet ingelogd, of de server is even weg: hij blijft staan en gaat later mee', async () => {
  account(false); F.meldFout(fout('bij het inloggen')); await F.verstuur(); assert.deepEqual([gestuurd.length, wacht().length], [0, 1]);
  account(true); stuk = { code: '503', message: 'weg' }; await F.verstuur(); assert.equal(wacht().length, 1); stuk = null; await F.verstuur(); assert.deepEqual([gestuurd.length, wacht().length], [1, 0]);
});

test('soort toestel', () => {
  const ios = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
  assert.equal(F.toestel(ios + ' Mobile/15E148', true), 'app iOS 18'); assert.equal(F.toestel(ios + ' Version/18.1 Mobile/15E148 Safari/604.1', false), 'web Safari 18');
  assert.equal(F.toestel('Mozilla/5.0 (Macintosh) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36', false), 'web Chrome 131'); assert.equal(F.toestel('Mozilla/5.0 Chrome/131.0 Safari/537.36 Edg/131.0', false), 'web Edge 131');
});

test('de vlag uit: er wordt nergens naar geluisterd', () => { flags.fouten = false; const h = {}, c = { error() {} }, was = c.error; F.bewaakFouten(() => '', { win: { addEventListener: s => { h[s] = 1 } }, con: c }); flags.fouten = true; assert.deepEqual([h, c.error === was], [{}, true]) });

test('de server kent het nog niet: niet blijven proberen', async () => {
  F.meldFout(fout('een')); stuk = { code: 'PGRST202', message: 'geen functie' }; await F.verstuur(); stuk = null; await F.verstuur(); assert.equal(gestuurd.length, 0);
});
