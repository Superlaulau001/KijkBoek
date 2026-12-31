// Rondkijken zonder account op de website (core/bezoek.js, features/bezoek): wanneer het mag, wat de browser onthoudt, en bij welke knoppen en
// schermen de app om een account vraagt. Geen netwerk.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { alleKnoppen } from './hulp/knoppen.js';

const nepOpslag = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), clear: () => m.clear(), key: i => [...m.keys()][i] ?? null, get length() { return m.size } } };
globalThis.localStorage = nepOpslag(); globalThis.sessionStorage = nepOpslag();
globalThis.addEventListener ??= () => {}; globalThis.removeEventListener ??= () => {};
globalThis.document ??= { addEventListener() {}, removeEventListener() {}, visibilityState: 'visible' };

const { flags } = await import('../src/flags.js');
flags.accounts = true; flags.overzetten = false; const standaard = flags.zonderAccount;
const { onthoud, vergeet, onthoudenAccount } = await import('../src/core/auth/index.js');
const { tmdbZonderAccount } = await import('../src/core/tmdb/client.js');
const router = await import('../src/core/router.js');
const actions = await import('../src/core/actions.js');
const { vraagtAccount } = await import('../src/core/adressen.js');
const sessie = await import('../src/core/sessie.js');
const { store } = await import('../src/core/store/index.js');
const bezoek = await import('../src/core/bezoek.js');

/** De pagina opnieuw geladen: een verse module, dezelfde opslag. tabblad = een nieuw tabblad, dus zonder wat dat vorige onthield. */
let keer = 0;
async function verse({ films = true, tabblad = false } = {}) {
  if (tabblad) sessionStorage.clear();
  const b = await import('../src/core/bezoek.js?' + ++keer); b.KAN.films = () => films; return b;
}
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); vergeet(); flags.zonderAccount = true });

test('de vlag staat aan, maar zonder TMDB-sleutel in de app is er geen rondkijken: zo is het in elke build', async () => {
  assert.equal(standaard, true);
  assert.equal(tmdbZonderAccount(), false);   // hier is net als in een build geen sleutel
  const b = await import('../src/core/bezoek.js?build');
  assert.equal(b.magRondkijken(), false);
  assert.equal(b.hervatBezoek(true), false);
  b.beginBezoek(); assert.equal(b.isBezoeker(), false); assert.equal(localStorage.length, 0);
});

test('rondkijken gekozen: de browser onthoudt het, ook in een nieuw tabblad; na inloggen niet meer', async () => {
  let b = await verse(); assert.equal(b.hervatBezoek(), false);   // eerst de welkomstpagina
  b.beginBezoek(); assert.equal(b.isBezoeker(), true);
  b = await verse({ tabblad: true }); assert.equal(b.isBezoeker(), false); assert.equal(b.hervatBezoek(), true);
  onthoud({ id: 'acc-1', email: 'a@b.nl' }); assert.equal(b.isBezoeker(), false);
  b.stopBezoek(); vergeet();
  assert.equal((await verse()).hervatBezoek(), false);
});

test('een link naar iets dat mag: meteen naar binnen, en alleen dit tabblad onthoudt dat', async () => {
  let b = await verse(); assert.equal(b.hervatBezoek(true), true);
  b = await verse(); assert.equal(b.hervatBezoek(), true);                    // ververst, of naar Start gegaan
  b = await verse({ tabblad: true }); assert.equal(b.hervatBezoek(), false);   // zelf het adres getypt: de welkomstpagina
});

test('al ingelogd, de vlag uit, of een browser die alle opslag weigert', async () => {
  localStorage.setItem('kb-rondkijken', '1'); onthoud({ id: 'acc-1', email: 'a@b.nl' });
  let b = await verse(); assert.equal(b.hervatBezoek(true), false); assert.equal(localStorage.getItem('kb-rondkijken'), null);
  vergeet(); flags.zonderAccount = false; b = await verse(); b.beginBezoek(); assert.equal(b.isBezoeker(), false); assert.equal(b.hervatBezoek(true), false);
  flags.zonderAccount = true; const goed = globalThis.localStorage;
  b = await verse(); Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('SecurityError') } });
  try { b.beginBezoek(); assert.equal(b.magRondkijken(), true) } finally { Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: goed }) }
  assert.equal(b.isBezoeker(), true);
});

test('een knop waar een account voor nodig is doet niets, behalve vragen', () => {
  const gedaan = [], gevraagd = []; let mag = false;
  actions.bewaakAccount(wat => { if (mag) return false; gevraagd.push(wat); return true });
  actions.registerActions({ lijstje: () => gedaan.push('lijstje'), kijk: () => gedaan.push('kijk') }, { account: { lijstje: 'lijst' } });
  actions.registerAttrs({ alles1: () => gedaan.push('alles1') }, { account: 'vrienden' });
  assert.equal(actions.dispatch('lijstje'), true); assert.equal(actions.dispatch('kijk'), true);
  assert.deepEqual([gedaan, gevraagd], [['kijk'], ['lijst']]);
  assert.equal(actions.accountNodig('cijfer'), true);
  mag = true; actions.dispatch('lijstje'); assert.equal(actions.accountNodig('cijfer'), false);
  assert.deepEqual([gedaan, gevraagd], [['kijk', 'lijstje'], ['lijst', 'cijfer']]);
  assert.throws(() => actions.registerActions({ a1: () => {} }, { account: { tikfout: 'lijst' } }), /onbekende knop/);
});

test('een tab of venster met account: de uitleg in plaats van het scherm, en een link erheen gaat eerst langs de poort', () => {
  const scherm = () => 'scherm'; let gast = true;
  router.registerTab({ id: 'zoek', view: scherm, adres: { pad: '' } }); router.registerTab({ id: 'mijn', view: scherm, account: 'profiel', adres: { pad: 'mijn' } });
  router.registerSheet('lijst9', scherm, { account: 'lijst', pad: 'lijst9', id: d => d.id, van: id => ({ k: 'lijst9', id }), onder: ['mijn', ''] });
  router.registerSheet('film9', scherm, { pad: 'film9', id: d => d.id, van: id => ({ k: 'film9', id }) });
  router.opAccountNodig((wat, soort) => (gast ? () => `uitleg ${wat} ${soort}` : null));
  assert.equal(router.getSheet('lijst9')(), 'uitleg lijst venster'); assert.equal(router.getSheet('film9')(), 'scherm');
  assert.equal(router.accountUitleg('profiel', 'tab')(), 'uitleg profiel tab'); assert.equal(router.accountUitleg(undefined, 'tab'), null);
  gast = false; assert.equal(router.getSheet('lijst9')(), 'scherm');
  assert.equal(vraagtAccount({ tab: 'mijn', lagen: [] }), true); assert.equal(vraagtAccount({ tab: 'zoek' }), false);
  assert.equal(vraagtAccount({ tab: 'zoek', lagen: ['filter', { k: 'lijst9', id: 'x' }] }), true);
  assert.equal(vraagtAccount({ tab: 'mijn', lagen: [{ k: 'film9', id: '603' }] }), false);   // een film boven je lijst: die mag
});

test('opstarten en inloggen: een bezoeker krijgt geen poort, en is na het inloggen geen bezoeker meer', async () => {
  const poort = []; sessie.opPoort(w => poort.push(w));
  const nep = { geefClient: () => ({}), bijAfgemeld: () => {}, ruimSessie: () => {} };
  const server = () => ({ haal: async () => [], stuur: async () => ({}) });
  bezoek.KAN.films = () => true; bezoek.beginBezoek();
  await store.init(); await sessie.startSessie({ laad: async () => nep, server });
  assert.deepEqual([poort, sessie.poortOpen()], [[], false]);
  sessie.naarPoort('registreren'); assert.deepEqual([poort, sessie.poortOpen()], [[{ scherm: 'registreren' }], true]);
  sessie.poortDicht(); assert.equal(sessie.poortOpen(), false);
  await sessie.naInloggen({ id: 'acc-1', email: 'a@b.nl' });
  assert.deepEqual([bezoek.isBezoeker(), onthoudenAccount().id, localStorage.getItem('kb-rondkijken')], [false, 'acc-1', null]);
});

/** Wat iemand zonder account mag: kijken, zoeken, delen, en alles rond inloggen en de taal. Staat een nieuwe knop hier niet bij, zeg dan bij het
 *  registreren waar een account voor nodig is ({ account: … }, zie core/actions.js). Bewaart hij iets van jou, dan hoort hij hier niet. */
const VRIJ = `tab close back naarStart open filmWeer filmMenu share verhaal reviews posterGroot fklap ovmore rvMeerOnder revmore revnog revopen person popnieuw hertekenen opnieuwladen haalfilms fopnieuw
  zegel zegelFilm zegelTerug vorigeVellen makerWeek geenSite tipHuis straat straatStap agendaHuis gezicht baan talent ontdekWeer
  fcat kp qg qt fset fgen frm fpick fpre more zoekopnieuw fcats fclear fhome bretry clearq zoekIn zoekStop loepOp loepDicht studio suggest settings instel taal regio
  poort poortOpnieuw poortPrivacy poortVoorwaarden poortPrivacyDicht rondkijken naarPoort meting metingDelen
  pasTerug pasLater pasOog paskleur wieziet
  rsound rtap rfull rfullx maatje maatjeTik maatjeKlaar
  bioStart bioOpnieuw bioNogEens bioPauze bioGeluid bioVol bioTv bioBeeld zaalNeem zaalSta zaalOpnieuw proef`.split(/\s+/);

test('elke knop: vrij, of er is een account voor nodig. Nooit allebei, en nooit vergeten', () => {
  const alle = alleKnoppen(), namen = alle.map(k => k.naam);
  assert.ok(alle.length > 150, `maar ${alle.length} knoppen gevonden: leest test/hulp/knoppen.js de code nog goed?`);
  assert.deepEqual(alle.filter(k => !k.account && !VRIJ.includes(k.naam)), []);
  assert.deepEqual(alle.filter(k => k.account && VRIJ.includes(k.naam)), []);
  assert.deepEqual(VRIJ.filter(n => !namen.includes(n)), []);
});

test('bij alles waar een account voor nodig is staat een kop, in het Nederlands en het Engels', () => {
  const lees = taal => JSON.parse(readFileSync(new URL(`../src/features/bezoek/${taal}.json`, import.meta.url), 'utf8'));
  const soorten = [...new Set(alleKnoppen().map(k => k.account).filter(Boolean))].sort();
  for (const taal of ['nl', 'en']) assert.deepEqual(Object.keys(lees(taal).kop).sort(), soorten);
});
