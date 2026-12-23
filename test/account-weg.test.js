// 'Account verwijderen' als het niet meteen lukt: weigerde de server, of kwam er geen antwoord en is daarna ook je sessie weg? Dan mag er niets verdwijnen
// waarvan dit toestel de enige kopie heeft, en moet het inlogscherm zeggen wat er aan de hand is. Met de échte supabase-js, sessie, opslag en knop; alleen
// het netwerk is nagedaan.
import { mem, nepAuth, nee, json } from './hulp/nepauth.js';
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { nepServer } from './hulp/nepserver.js';

const { flags } = await import('../src/flags.js'); Object.assign(flags, { accounts: true, tabbladen: false });
const { store } = await import('../src/core/store/index.js');
const { recordsVan } = await import('../src/core/store/local.js');
const sessie = await import('../src/core/sessie.js');
const sb = await import('../src/core/auth/supabase.js');
const { verwijderSpoor, zetSpoor } = await import('../src/core/auth/poortstand.js');
Object.assign(globalThis, { screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 844 });
await import('../src/features/account/index.js');
const { dispatch, BEDENKTIJD } = await import('../src/core/actions.js');
const { show, closeSheet, openSheet } = await import('../src/core/sheets.js'), { registerSheet } = await import('../src/core/router.js');
registerSheet('proef', () => openSheet('<p>Instellingen</p>'));
sessie.HERLAAD.ms = 1; sessie.SESSIE_WACHT.ms = 500; console.warn = () => {};

const DAG = 864e5, rust = (ms = 20) => new Promise(r => setTimeout(r, ms)), melding = () => document.querySelector('#p-melding').textContent, briefje = document.querySelector('#toast');
const film = (n, rev) => store.films.put({ key: 'm' + n, id: n, t: 'Film ' + n, custom: false, rating: 80, watch: false, logs: [{ d: '2026-12-01', r: 80, rev, at: n }] });
const hier = async () => (await recordsVan('films_v3', 'acc-1')).map(r => r.key).sort(), opServer = () => [...server.tabellen.films.values()].map(r => r.key).sort();
let auth, server, poorten = [];
sessie.opPoort(w => poorten.push(w));
const start = () => sessie.startSessie({ server: () => server });
const login = async () => { await sessie.naInloggen((await sb.logIn('anna@x.nl', 'geheim123')).account); await store.syncNu(); await rust() };
/** Op je laptop koos je een nieuw wachtwoord: deze sessie bestaat niet meer. En wat de functie account-verwijderen dan zegt. */
const sessieWeg = functie => v => (v.wat.includes('account-verwijderen') ? functie() : v.wat === 'user' ? nee('session_not_found', 403) : v.wat.endsWith('verversen') ? nee('refresh_token_not_found') : null);
const terug = () => { auth.antwoord = null; server.zetOffline(false) };
/** Zoals de app een paar uur later weer openen: de toegangscode is verlopen. */
const uurLater = () => { for (const [k, v] of mem) if (k.endsWith('-auth-token')) mem.set(k, JSON.stringify({ ...JSON.parse(v), expires_at: Math.round(Date.now() / 1000) - 60 })) };

before(() => store.init());
beforeEach(async () => {
  closeSheet(); auth = nepAuth({ id: 'acc-1' }); server = nepServer({ user_id: 'acc-1', start: Date.now(), loopt: true }); await start();
  await login(); await film(1, 'staat op de server'); await store.syncNu(); poorten = []; briefje.textContent = ''; document.querySelector('#p-melding').textContent = '';
});

test('je sessie blijkt al weg: de server weigert, er is niets verwijderd, en hier blijft alles staan', async () => {
  auth.antwoord = sessieWeg(() => json(401, { fout: 'niet-ingelogd' })); await film(2, 'nog niet verstuurd');
  server.zetOffline(true); show({ k: 'proef' });   // de knop in Instellingen, twee keer
  dispatch('accountVerwijderen'); await rust(BEDENKTIJD + 10); dispatch('accountVerwijderen'); await rust(60);
  assert.deepEqual(poorten, [{ kwijt: true, bericht: 'verwijderFout.niet-ingelogd' }]); assert.match(melding(), /Log opnieuw in/); assert.equal(briefje.textContent, '', 'niet ook nog eens onderin');
  assert.deepEqual([await hier(), verwijderSpoor()], [['m1', 'm2'], null]);
  terug(); await login(); assert.deepEqual([opServer(), store.films.get('m2').logs[0].rev, store.status().nietVerstuurd], [['m1', 'm2'], 'nog niet verstuurd', 0]);
});

test('kwam er de vorige keer geen antwoord, dan zegt een weigering niets: misschien is je account toen al verwijderd', async () => {
  auth.antwoord = v => { if (v.wat.includes('account-verwijderen') || v.wat === 'user') throw new TypeError('Failed to fetch') };
  assert.deepEqual(await sessie.verwijderAccount(), { fout: 'onzeker' }); assert.equal(verwijderSpoor(), 'acc-1');
  auth.antwoord = sessieWeg(() => json(401, { fout: 'niet-ingelogd' })); assert.deepEqual(await sessie.verwijderAccount(), { ok: true }); await rust(60);
  assert.deepEqual([poorten.at(-1).bericht, await hier(), verwijderSpoor()], ['misschienVerwijderd', [], null], 'alles stond op de server, dus hier mag het weg');
});

/** 'Account verwijderen' kreeg geen antwoord, je logde daarna zonder internet nog een film, en uren later is je sessie weg. */
async function onzekerEnWeg() {
  auth.antwoord = () => { throw new TypeError('Failed to fetch') }; server.zetOffline(true);
  assert.deepEqual(await sessie.verwijderAccount(), { fout: 'onzeker' }); await film(2, 'lange review van gisteravond');
  uurLater(); auth.antwoord = sessieWeg(() => json(401, {})); poorten = []; await start(); await rust(60);   // zonder sessie wil de database ook niets meer (server blijft dicht)
}
test('geen antwoord op verwijderen, en later is je sessie weg: wat alleen hier staat blijft, en het inlogscherm zegt dat het niet zeker is', async () => {
  await onzekerEnWeg(); assert.deepEqual(poorten.at(-1), { kwijt: true, bericht: 'onzekerVerwijderd' }); assert.match(melding(), /niet zeker/);
  assert.deepEqual([await hier(), verwijderSpoor(), mem.has('kb-account')], [['m1', 'm2'], 'acc-1', false]);
  terug(); await login(); assert.deepEqual([opServer(), store.films.get('m2').logs[0].rev], [['m1', 'm2'], 'lange review van gisteravond']);
  assert.equal(verwijderSpoor(), null, 'je kon inloggen, dus het account bestaat nog'); await start(); assert.equal(mem.has('kb-account'), true);
});

test('... en was het account echt weg, dan ruimt de app het na 30 dagen op, ook wat niet verstuurd was', async () => {
  const oud = dagen => { const c = JSON.parse(mem.get('kb-sync-acc-1')); for (const x of Object.values(c)) if (x?.gesynct) x.gesynct = Date.now() - dagen * DAG; mem.set('kb-sync-acc-1', JSON.stringify(c)) };
  const open = async () => { await store.init(); await start(); await rust() };
  await onzekerEnWeg(); terug(); oud(29); await open(); assert.deepEqual(await hier(), ['m1', 'm2'], 'na 29 dagen nog niet');
  const eerste = server; server = nepServer({ user_id: 'acc-2' }); await sessie.naInloggen({ id: 'acc-2', email: 'bob@x.nl' }); await rust(); assert.deepEqual(await hier(), ['m1', 'm2'], 'ook niet als er een ander inlogt');
  await sessie.uitloggen({ toch: true }); server = eerste;
  zetSpoor('iemand-anders'); oud(31); await open(); assert.deepEqual(await hier(), ['m1', 'm2'], 'zonder verwijderen blijft het altijd staan: dan is het de enige kopie');
  zetSpoor('acc-1'); await open(); assert.deepEqual([await hier(), verwijderSpoor(), mem.has('kb-sync-acc-1')], [[], null, false]);
});
