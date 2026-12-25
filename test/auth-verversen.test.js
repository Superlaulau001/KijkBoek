// De sessie verversen (core/auth/supabase.js), met de echte supabase-js en een nep-server: je wordt nooit uitgelogd door een storing, een drukke server, de
// inlogpagina van een wifi of een klok die verkeerd staat. Alleen als de server echt zegt dat je sessie niet meer bestaat.
import { mem, nepAuth, nee, json, jwt } from './hulp/nepauth.js';
import { test, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';

console.error = console.warn = () => {};   // supabase-js schrijft elke mislukte poging op
const { SUPABASE } = await import('../src/core/auth/project.js');
const sb = await import('../src/core/auth/supabase.js');
const S = `sb-${new URL(SUPABASE.url).hostname.split('.')[0]}-auth-token`, UUR = 3600e3;
let n, seinen, clients = [];
/** Een toestel met een sessie. verlopen: hij is niet meer geldig, dus het eerste verzoek ververst hem. */
function begin({ verlopen = false, voorloop = 0, id } = {}) {
  n = nepAuth({ voorloop, id }); const s = n.sessie(); if (verlopen) s.expires_at = Math.round(Date.now() / 1000) - 60;
  mem.set(S, JSON.stringify(s)); sb.zetClientVoorTest(null); seinen = [];
  const c = sb.geefClient(); clients.push(c); c.auth.onAuthStateChange(e => { seinen.push(e) }); return { c, s };
}
const rust = (ms = 0) => new Promise(r => setTimeout(r, ms));
const bewaard = () => JSON.parse(mem.get(S) || 'null');
const ververst = () => n.wat().filter(w => w.endsWith('verversen')).length;
afterEach(async () => { mock.timers.reset(); for (const c of clients) c.auth.stopAutoRefresh(); clients = []; sb.zetClientVoorTest(null); mem.delete(S) });
/** Een belofte afwachten terwijl de tijd snel doorloopt (supabase-js probeert een halve minuut opnieuw). */
async function snel(p) { let klaar = false; p = p.finally(() => { klaar = true }); mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: Date.now() }); for (let i = 0; i < 200 && !klaar; i++) { mock.timers.tick(500); await new Promise(r => setImmediate(r)) } mock.timers.reset(); return p }

for (const [naam, antwoord] of [
  ['te druk (429)', () => nee('over_request_rate_limit', 429)],
  ['de inlogpagina van een wifi (200, geen JSON)', () => new Response('<html>Welkom bij het hotel</html>', { status: 200, headers: { 'Content-Type': 'text/html' } })],
  ['een wifi die alles weigert (403, geen JSON)', () => new Response('<html>Eerst inloggen</html>', { status: 403 })],
  ['een storing (503)', () => new Response('', { status: 503 })]
]) test('verversen lukt niet, ' + naam + ': je blijft ingelogd, en daarna lukt het gewoon', async () => {
  const { s } = begin({ verlopen: true }); n.antwoord = v => (v.wat.endsWith('verversen') ? antwoord() : null);
  assert.equal(await snel(sb.toegangsToken()), null); assert.ok(ververst() >= 1);
  assert.equal(bewaard().refresh_token, s.refresh_token, 'de sessie staat er nog'); assert.ok(!seinen.includes('SIGNED_OUT'));
  assert.equal(await snel(sb.sessieVan()), null, 'onbekend, dus geen inlogscherm');
  n.antwoord = null; sb.magWeerVerversen();   // het internet is terug
  assert.ok(await sb.toegangsToken()); assert.notEqual(bewaard().refresh_token, s.refresh_token);
});

test('de server zegt dat de sessie niet meer bestaat: dan wel uitgelogd', async () => {
  begin({ verlopen: true }); n.antwoord = v => (v.wat.endsWith('verversen') ? nee('refresh_token_not_found') : null);
  assert.equal(await sb.toegangsToken(), null); await rust(5); assert.equal(bewaard(), null); assert.ok(seinen.includes('SIGNED_OUT')); assert.equal(await sb.sessieVan(), false);
});

test('na een mislukte keer wacht supabase-js een minuut; is het internet terug, dan meteen opnieuw', async () => {
  const { c } = begin({ verlopen: true }); n.antwoord = v => { if (v.wat.endsWith('verversen')) throw new TypeError('Load failed') };
  await snel(sb.toegangsToken()); assert.ok(c.auth.lastRefreshFailure, 'supabase-js onthoudt de fout (verandert dit, dan is magWeerVerversen niet meer nodig of heet het anders)');
  n.antwoord = null; const voor = ververst(); await sb.toegangsToken(); assert.equal(ververst(), voor, 'zonder seintje: meteen de oude fout');
  sb.magWeerVerversen(); assert.ok(await sb.toegangsToken()); assert.equal(ververst(), voor + 1);
});

for (const [naam, voorloop] of [['drie uur voor', -3 * UUR], ['drie uur achter', 3 * UUR]]) test('de klok van het toestel loopt ' + naam + ': één keer verversen, niet bij elk verzoek en niet te laat', async () => {
  begin({ verlopen: true, voorloop }); for (let i = 0; i < 3; i++) assert.ok(await sb.toegangsToken()); assert.equal(ververst(), 1);
  const over = bewaard().expires_at * 1000 - Date.now(); assert.ok(over > 59 * 60e3 && over <= UUR + 1000, 'een uur geldig op de klok van het toestel: ' + over);
});

test('de server keurt een toegangscode af die volgens het toestel nog goed is: één keer verversen en hetzelfde verzoek nog eens', async () => {
  const { c, s } = begin(); const goed = new Set(); n.antwoord = v => { if (v.wat === 'sync_films' && !goed.has(v.auth) && v.auth === s.access_token) return json(401, { code: 'PGRST303', message: 'JWT expired' }) };
  const r = await c.rpc('sync_films', { rijen: [{ id: 1 }] }); assert.equal(r.error, null);
  assert.deepEqual(n.wat(), ['sync_films', 'token verversen', 'sync_films']); const [een, , twee] = n.verzoeken;
  assert.deepEqual(twee.body, een.body); assert.notEqual(twee.auth, een.auth); assert.equal(twee.auth, bewaard().access_token);
});

test('blijft de server weigeren, dan niet blijven verversen: de fout komt gewoon terug', async () => {
  const { c } = begin(); n.antwoord = v => (v.wat === 'sync_films' ? json(401, { code: 'PGRST301', message: 'nee' }) : null);
  for (let i = 0; i < 4; i++) assert.equal((await c.rpc('sync_films', { rijen: [] })).error.code, 'PGRST301'); assert.equal(ververst(), 1, 'hooguit eens per minuut');
});

test('een nieuwe toegangscode is nooit die van een ander account, en er is er geen als er niemand was ingelogd', async () => {
  begin({ id: 'acc-bob' }); assert.equal(await sb.nieuweCode(jwt('acc-anna')), null, 'anders kwam wat Anna verstuurde bij Bob terecht');
  assert.equal(await sb.nieuweCode(SUPABASE.key), null); assert.equal(await sb.nieuweCode(''), null); assert.equal(ververst(), 0);
  assert.ok(await sb.nieuweCode(jwt('acc-bob')), 'een ander verzoek ververste al: die code meteen'); assert.equal(ververst(), 0);
});

test('wat pas weggaat als je de app verlaat (tot waar je las, en dat je wegging bij een quizvraag) komt ook aan als je het tabblad sluit', async () => {
  const { c } = begin(); for (const f of ['gelezen', 'quiz_antwoord', 'berichten', 'quiz_vraag']) await c.rpc(f, {});
  assert.deepEqual(n.verzoeken.map(v => [v.wat, v.blijf]), [['gelezen', true], ['quiz_antwoord', true], ['berichten', false], ['quiz_vraag', false]]);
  // de app haalt deze functies op met een import(). Bij het verversen komt een nieuwe niet meer terug, dus die van de eerste keer telt (core/auth/index.js)
  const { supabase } = await import('../src/core/auth/index.js'); assert.equal(supabase(), supabase()); assert.equal((await supabase()).geefClient, sb.geefClient);
});
