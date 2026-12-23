// Opstarten met een onthouden account (core/sessie.js). Klopt de sessie van Supabase niet meer (geen sessie, bijv. omdat
// de app gesloten werd midden in het uitloggen, of de sessie van een ander account), dan de inlogpoort in plaats van een
// sync die eeuwig mislukt of onder het verkeerde account verstuurt. Er wordt niets gewist. Onbekend (offline met een
// verlopen sessie) of te traag: gewoon verder zoals altijd. Met een nep-Supabase en de nep-server; geen netwerk.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { nepServer } from './hulp/nepserver.js';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }
};
globalThis.addEventListener ??= () => {}; globalThis.removeEventListener ??= () => {};
globalThis.document ??= { addEventListener() {}, removeEventListener() {}, visibilityState: 'visible' };

const { flags } = await import('../src/flags.js');
flags.accounts = true; flags.overzetten = false;
const { store } = await import('../src/core/store/index.js');
const sessie = await import('../src/core/sessie.js');

const server = nepServer({ user_id: 'acc-1' });
let poorten = 0, wat = null; sessie.opPoort(w => { poorten++; wat = w });
const onthoud = () => mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: 'a@voorbeeld.nl' }));
let volgorde = [];
const nepSb = sessieVan => ({ geefClient: () => ({}), bijAfgemeld: () => { volgorde.push('luister'); return () => {} }, ruimSessie() { volgorde.push('sessie weg') }, bestaatNog: async () => null, sessieVan, logUit: async () => ({ ok: true }) });
const start = sessieVan => sessie.startSessie({ laad: async () => nepSb(sessieVan), server: () => server });

before(async () => {
  onthoud();
  await store.init();   // onthouden account: de store laadt meteen diens gegevens
  await store.films.put({ key: 'm550', id: 550, t: 'Fight Club', custom: false, rating: 80, watch: false, logs: [] });
});

test('geen sessie meer (app gesloten midden in het uitloggen): de poort, niets gewist en niets verstuurd', async () => {
  const p = poorten;
  await start(async () => false);
  assert.equal(poorten, p + 1); assert.equal(wat.kwijt, true, 'meteen het inlogscherm, geen welkomstpagina');
  assert.equal(mem.get('kb-account'), undefined, 'opnieuw inloggen');
  assert.ok(store.films.get('m550'), 'de film staat er nog');
  assert.equal(store.status().nietVerstuurd, 1, 'en gaat mee als hetzelfde account weer inlogt');
  assert.equal(server.tabellen.films.size, 0, 'de sync is niet gestart');
});

test('er is een sessie, maar geen account (uitloggen kwam niet af): niet stil weer ingelogd, de sessie gaat weg', async () => {
  mem.delete('kb-account'); const p = poorten; volgorde = [];
  await start(async () => ({ id: 'acc-1' })); assert.equal(poorten, p + 1); assert.equal(mem.get('kb-account'), undefined);
  assert.deepEqual(volgorde, ['sessie weg', 'luister'], 'vóór Supabase hem leest'); assert.equal(store.status().laatsteSync, null);
});

test('na verwijderen begint de app opnieuw: de poort zegt één keer dat het gelukt is', async () => {
  const tab = new Map([['kb-poortbericht', 'verwijderd']]); globalThis.sessionStorage = { getItem: k => tab.get(k) ?? null, setItem: (k, v) => tab.set(k, v), removeItem: k => tab.delete(k) };
  await start(async () => false); assert.equal(wat.bericht, 'verwijderd'); await start(async () => false); assert.equal(wat.bericht, ''); delete globalThis.sessionStorage;
});

test('de sessie is van een ander account: ook de poort (nooit onder het verkeerde account versturen)', async () => {
  onthoud(); const p = poorten;
  await start(async () => ({ id: 'acc-2' }));
  assert.equal(poorten, p + 1);
  assert.equal(server.tabellen.films.size, 0);
});

test('onbekend (offline met een verlopen sessie): gewoon verder, geen poort', async () => {
  onthoud(); const p = poorten;
  await start(async () => null);
  assert.equal(poorten, p);
  assert.ok(mem.get('kb-account'));
});

test('Supabase te traag: na SESSIE_WACHT gewoon verder; met de juiste sessie gaat de sync door', async () => {
  onthoud(); const p = poorten, wacht = sessie.SESSIE_WACHT.ms;
  sessie.SESSIE_WACHT.ms = 30;
  try {
    await start(() => new Promise(r => setTimeout(r, 300, false)));   // het antwoord komt pas na de wachttijd
    assert.equal(poorten, p, 'geen poort: te laat telt als onbekend');
  } finally { sessie.SESSIE_WACHT.ms = wacht }
  await start(async () => ({ id: 'acc-1' }));
  assert.equal(poorten, p);
  await store.syncNu();
  assert.equal(server.tabellen.films.size, 1, 'de film is verstuurd');
  assert.equal(store.status().nietVerstuurd, 0);
});
