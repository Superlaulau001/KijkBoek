// Twee tabbladen met hetzelfde account, en een telefoon ernaast: de sync van het ene tabblad draait nooit terug wat het andere deed, en
// er gaat nooit een oud cijfer naar de server. Zie test/tabbladen.test.js (zelfde opzet, zonder sync).
import { tabblad, tot, rust } from './hulp/tabblad.js';
import { nepServer } from './hulp/nepserver.js';
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';

const ik = { id: '', email: 'x' };
let server, tabs, n = 0;
const uuid = () => crypto.randomUUID();
const film = (id, o = {}) => ({ key: 'm' + id, id, t: 'Film ' + id, custom: false, rating: 40, watch: false, logs: [{ d: '2026-12-01', r: 40, rev: '', at: id }], ...o });
const opServer = (tabel, pred) => [...server.tabellen[tabel].values()].find(pred);
const cijferOp = id => opServer('kijkbeurten', r => r.film_key === 'm' + id && !r.deleted_at)?.r;

/** Een tabblad met het account en een lopende sync. */
async function open(o = {}) {
  const t = await tabblad({ account: ik.id, ...o }); t.stop = t.store.koppelSync(server); tabs.push(t);
  await t.store.syncNu(); return t;
}
/** De telefoon verandert het cijfer van een film: alleen op de server te zien. later = zoveel minuten na de vorige sync. */
async function telefoon(id, r, later = 60) {
  server.zetKlok(Date.parse('2026-12-10T12:00:00Z') + (n += later) * 60e3);
  const l = opServer('kijkbeurten', x => x.film_key === 'm' + id), f = opServer('films', x => x.key === 'm' + id);
  await server.stuur('kijkbeurten', [{ ...l, r }]); await server.stuur('films', [{ ...f, rating: r }]);
}
/** Eerst de telefoon, daarna nog een andere film: zo schuift 'tot hier opgehaald' verder dan de vijf minuten overlap. */
async function telefoonEnVerder(id, r) { await telefoon(id, r); await telefoon(999, 60); }

beforeEach(() => {
  localStorage.clear?.(); for (const k of ['kb-tabbladen']) localStorage.removeItem(k);
  ik.id = 'acc-' + uuid().slice(0, 8); n = 0; server = nepServer({ user_id: ik.id }); tabs = [];
  localStorage.setItem('kb-account', JSON.stringify(ik));
});
afterEach(async () => { for (const t of tabs) await t.stop() });

test('de telefoon verandert een cijfer, A haalt het op, B weet van niets en zet de film op de kijklijst', async () => {
  const a = await open(); await a.store.films.putMany([film(1), film(999)]); await a.store.syncNu();
  const b = await open({ doof: true });
  assert.equal(b.store.films.get('m1').rating, 40);
  await telefoonEnVerder(1, 90); await a.store.syncNu();
  assert.equal(a.store.films.get('m1').rating, 90, 'A kent het nieuwe cijfer');
  const d = b.store.films.get('m1'); assert.equal(d.rating, 40, 'B nog niet');
  d.watch = true; await b.store.films.put(d); await b.store.syncNu();
  assert.equal(cijferOp(1), 90, 'het cijfer van de telefoon staat nog op de server');
  assert.deepEqual([opServer('films', r => r.key === 'm1').rating, opServer('films', r => r.key === 'm1').watch], [90, true]);
  assert.equal(b.store.films.get('m1').rating, 90);
});

test('B weet van niets en doet een sync: B haalt in wat A al ophaalde, en stuurt niets ouds terug', async () => {
  const a = await open(); await a.store.films.putMany([film(1), film(999)]); await a.store.syncNu();
  const b = await open({ doof: true });
  await telefoonEnVerder(1, 90); await a.store.syncNu();
  const voor = server.keerGestuurd; await b.store.syncNu();
  assert.equal(b.store.films.get('m1').rating, 90);
  assert.equal(server.keerGestuurd, voor, 'niets te versturen');
});

test('A bewaart iets terwijl B dezelfde film aan het versturen is: niet als verstuurd aanmerken, en niet terugdraaien', async () => {
  const a = await open(), b = await open({ doof: true });
  await b.store.films.put(film(1));
  let keer = 0;
  server.voorStuur(async tabel => {
    if (tabel !== 'films' || keer++) return;
    await tot(() => a.store.films.has('m1'), 'A kent de film'); const d = a.store.films.get('m1'); d.fav = 5; await a.store.films.put(d);
  });
  await b.store.syncNu(); server.voorStuur(null);
  assert.equal(b.store.films.get('m1').fav, 5, 'B ziet wat A deed');
  await b.store.syncNu(); await a.store.syncNu();
  assert.equal(opServer('films', r => r.key === 'm1').fav, 5, 'en het staat op de server');
  assert.deepEqual([a.store.status().nietVerstuurd, b.store.status().nietVerstuurd], [0, 0]);
  assert.equal([...server.tabellen.films.values()].length, 1);
});

test('A bewaart iets terwijl B ophaalt: allebei blijven', async () => {
  const a = await open(); await a.store.films.putMany([film(1), film(999)]); await a.store.syncNu();
  const b = await open({ doof: true }), haal = server.haal.bind(server); let keer = 0;
  await telefoonEnVerder(1, 90);
  server.haal = async (tabel, o) => {
    const rijen = await haal(tabel, o);
    if (tabel === 'films' && !keer++) { const d = a.store.films.get('m1'); d.watch = true; await a.store.films.put(d) }
    return rijen;
  };
  b.stop(); b.stop = b.store.koppelSync(server); await b.store.syncNu(); await b.store.syncNu(); await a.store.syncNu();
  for (const t of [a, b]) { await t.store.bijwerken(); assert.deepEqual([t.store.films.get('m1').rating, t.store.films.get('m1').watch], [90, true]) }
  assert.deepEqual([cijferOp(1), opServer('films', r => r.key === 'm1').watch], [90, true]);
});

test('telefoon en website veranderen dezelfde film voordat ze van elkaar weten: het cijfer blijft, ook op de server', async () => {
  const a = await open(); await a.store.films.putMany([film(1), film(999)]); await a.store.syncNu();
  await telefoonEnVerder(1, 90);
  const d = a.store.films.get('m1'); d.watch = true; await a.store.films.put(d);   // A heeft nog niets opgehaald
  await a.store.syncNu(); assert.deepEqual([a.store.films.get('m1').rating, a.store.films.get('m1').watch], [90, true], 'meteen goed op het scherm');
  await a.store.syncNu(); await a.store.syncNu();   // de tweede ronde ziet dat het zo blijft, de derde verstuurt
  const f = opServer('films', r => r.key === 'm1'); assert.deepEqual([cijferOp(1), f.rating, f.watch], [90, 90, true]);
  const voor = server.keerGestuurd; await a.store.syncNu(); await a.store.syncNu(); assert.equal(server.keerGestuurd, voor, 'en daarna is het rustig');
});

test('de kijkbeurt van de telefoon is nog onderweg: niet het nieuwe cijfer terugdraaien', async () => {
  const a = await open(); await a.store.films.putMany([film(1), film(999)]); await a.store.syncNu();
  server.zetKlok(Date.parse('2026-12-10T13:00:00Z')); await server.stuur('films', [{ ...opServer('films', x => x.key === 'm1'), rating: 90 }]);
  await a.store.syncNu(); const voor = server.keerGestuurd;
  await server.stuur('kijkbeurten', [{ ...opServer('kijkbeurten', x => x.film_key === 'm1'), r: 90 }]);
  await a.store.syncNu(); await a.store.syncNu();
  assert.equal(server.keerGestuurd, voor + 1, 'A stuurde zelf niets'); assert.equal(a.store.films.get('m1').rating, 90);
});

test('een film die dit toestel niet zelf verstuurde: nooit rechtzetten, ook niet als hij twee ronden lang niet klopt', async () => {
  const a = await open(); await a.store.films.putMany([film(1), film(999)]); await a.store.syncNu(); a.stop();
  // een los toestel (andere opslag zou hier niets toevoegen): een vers tabblad dat zelf nog niets verstuurde
  const b = await open(); server.zetKlok(Date.parse('2026-12-11T12:00:00Z'));
  await server.stuur('films', [{ ...opServer('films', r => r.key === 'm1'), rating: 90 }]);   // de kijkbeurt met 90 laat op zich wachten
  await b.store.syncNu(); await b.store.syncNu(); const voor = server.keerGestuurd;
  // intussen zet iemand anders de film op de kijklijst: dat mag niet overschreven worden
  await server.stuur('films', [{ ...opServer('films', r => r.key === 'm1'), watch: true }]);
  await b.store.syncNu(); await b.store.syncNu(); await b.store.syncNu();
  assert.equal(server.keerGestuurd, voor + 1, 'dit tabblad stuurde niets'); assert.deepEqual([opServer('films', r => r.key === 'm1').rating, opServer('films', r => r.key === 'm1').watch], [90, true]);
});

test('de film bestond al op de server, met een ander id: allebei de tabbladen nemen dat over', async () => {
  const a = await open(), b = await open(), doof = await open({ doof: true });
  const rij = { id: uuid(), key: 'm7', film_id: 7, watch: false, fav: 9, rating: null, extra: {}, created_at: '2026-12-01T00:00:00Z', deleted_at: null };
  await server.stuur('films', [rij]);
  await Promise.all([a, b, doof].map((t, i) => t.store.films.put({ ...film(7), logs: [{ d: '2026-12-0' + (i + 1), r: 60, rev: '', at: i + 1 }] })));
  for (const t of [a, b, doof, a, b, doof]) await t.store.syncNu();
  for (const t of [a, b, doof]) { await t.store.bijwerken(); assert.deepEqual([t.store.films.get('m7').logs.length, t.store.status().nietVerstuurd], [3, 0]) }
  assert.equal([...server.tabellen.films.values()].filter(r => r.key === 'm7').length, 1);
  assert.equal([...server.tabellen.kijkbeurten.values()].filter(r => r.film_key === 'm7').length, 3);
});

test('één tabblad tegelijk synchroniseert', { skip: !globalThis.navigator?.locks && 'deze Node kent geen Web Locks' }, async () => {
  const a = await open(), b = await open(); let bezig = 0, meest = 0;
  const haal = server.haal.bind(server);
  const kijk = server.overzicht.bind(server), tel = fn => async (...x) => { meest = Math.max(meest, ++bezig); await rust(3); try { return await fn(...x) } finally { bezig-- } };
  server.haal = tel(haal); server.overzicht = tel(kijk);
  for (const t of [a, b]) { t.stop(); t.stop = t.store.koppelSync(server) }
  await Promise.all([a.store.syncNu(), b.store.syncNu()]);
  assert.equal(meest, 1);
});

test('duurt het in het andere tabblad te lang, dan niet eeuwig wachten', async () => {
  const a = await open(), b = await open(), { BEURT } = await b.module('core/store/tabbladen.js'), haal = server.haal.bind(server);
  let los; const hangt = new Promise(r => { los = r }); BEURT.ms = 20;
  a.stop(); a.stop = a.store.koppelSync({ ...server, haal: async (...x) => { await hangt; return haal(...x) } }); const pa = a.store.syncNu();
  await b.store.films.put(film(3)); await b.store.syncNu();
  assert.ok(opServer('films', r => r.key === 'm3'), 'B verstuurde, terwijl A nog hing');
  los(); await pa; assert.equal(a.store.status().nietVerstuurd, 0);
});

for (const eerst of ['A', 'B']) test(`traag internet: ${eerst} verstuurt nog als het andere tabblad dezelfde film verandert`, async t => {
  const a = await open(), b = await open(), [x, y] = eerst === 'A' ? [a, b] : [b, a]; await a.store.films.put(film(1)); await a.store.syncNu(); await tot(() => b.store.films.has('m1'));
  let los, onderweg = 0; const hangt = new Promise(r => { los = r }), log = []; t.after(() => los());
  // het verzoek van X komt pas aan als wij het loslaten. Y wacht niet op zijn hele ronde, wel op dat ene verzoek
  x.stop(); x.stop = x.store.koppelSync({ ...server, stuur: async (tabel, ...r) => { if (tabel === 'films' && !onderweg++) await hangt; if (tabel === 'films') log.push('X'); return server.stuur(tabel, ...r) } });
  y.stop(); y.stop = y.store.koppelSync({ ...server, stuur: async (tabel, ...r) => { if (tabel === 'films') log.push('Y'); return server.stuur(tabel, ...r) } });
  await y.store.syncNu(); (await y.module('core/store/tabbladen.js')).BEURT.ms = 20;
  const d = x.store.films.get('m1'); d.fav = 1; await x.store.films.put(d); const px = x.store.syncNu(); await tot(() => onderweg, 'X is aan het versturen');
  await tot(() => y.store.films.get('m1').fav, 'Y ziet het hartje');
  const e = y.store.films.get('m1'); e.watch = true; e.watchAt = 5; await y.store.films.put(e); const py = y.store.syncNu();
  await tot(() => x.store.films.get('m1').watch, 'X ziet de kijklijst'); await rust(80); assert.deepEqual(log, [], 'Y verstuurt nog niets');
  los(); await Promise.all([px, py]); for (const k of [x, y, x]) await k.store.syncNu();
  assert.equal(log[0], 'X'); const s = opServer('films', r => r.key === 'm1'); assert.deepEqual([s.watch, !!s.fav], [true, true], 'allebei op de server');
  for (const k of [a, b]) { await k.store.bijwerken(); const f = k.store.films.get('m1'); assert.deepEqual([f.watch, !!f.fav, k.store.status().nietVerstuurd], [true, true, 0]) }
});

test('hangt het versturen in het andere tabblad te lang, dan gaat het toch verder', async t => {
  const a = await open(), b = await open(), T = await b.module('core/store/tabbladen.js'); let los, onderweg = 0; const hangt = new Promise(r => { los = r }); T.BEURT.ms = T.VERSTUUR.ms = 20; t.after(() => los());
  a.stop(); a.stop = a.store.koppelSync({ ...server, stuur: async (...x) => { if (!onderweg++) await hangt; return server.stuur(...x) } });
  await a.store.films.put(film(2)); const pa = a.store.syncNu(); await tot(() => onderweg);
  await b.store.films.put(film(3)); await b.store.syncNu(); assert.ok(opServer('films', r => r.key === 'm3'), 'B verstuurde, terwijl A nog hing');
  los(); await pa; for (const k of [a, b]) await k.store.syncNu(); assert.ok(opServer('films', r => r.key === 'm2')); assert.equal(a.store.status().nietVerstuurd, 0);
});

test('het antwoord aan A valt weg: B kijkt eerst of het aankwam, en de telefoon wint', async t => {
  const a = await open(), b = await open(); await a.store.films.put(film(1)); await a.store.syncNu(); await tot(() => b.store.films.has('m1')); await b.store.syncNu();
  let los, onderweg = 0; const hangt = new Promise(r => { los = r }); (await b.module('core/store/tabbladen.js')).BEURT.ms = 20; t.after(() => los());
  a.stop(); a.stop = a.store.koppelSync({ ...server, stuur: async (tabel, ...x) => { const uit = await server.stuur(tabel, ...x); if (tabel === 'films' && !onderweg++) { await hangt; throw new Error('weg') } return uit } });
  const d = a.store.films.get('m1'); d.fav = 1; await a.store.films.put(d); const stil = console.warn; console.warn = () => {}; const pa = a.store.syncNu(); await tot(() => onderweg);
  await b.store.films.put(film(3)); const pb = b.store.syncNu(); await rust(40);
  const f = opServer('films', r => r.key === 'm1'); await server.stuur('films', [{ ...f, watch: true }]);   // de telefoon, na A
  los(); await Promise.all([pa, pb]); console.warn = stil; for (const k of [a, b]) await k.store.syncNu();
  const s = opServer('films', r => r.key === 'm1'); assert.deepEqual([s.watch, !!s.fav], [true, true], 'A stuurde zijn oude versie niet nog eens');
});

test('het vangnet kijkt pas of er iets te versturen is als het overnemen klaar is', async () => {
  const { maakOvernemen, VANGNET } = await import('../src/core/store/overnemen.js'), was = VANGNET.ms, gebeurd = []; let rij = Promise.resolve(), klaar;
  const { bijNieuws } = maakOvernemen({
    wie: () => 'ik', inRij: fn => (rij = rij.then(fn)), elders() { }, versturen: () => gebeurd.push('gekeken'),
    laden: () => new Promise(r => { klaar = () => { gebeurd.push('overgenomen'); r() } })   // een druk toestel: lezen duurt langer dan het vangnet
  });
  VANGNET.ms = 0; bijNieuws({ ids: null, stand: 1 }); await rust(); VANGNET.ms = was;
  assert.deepEqual(gebeurd, [], 'nog niet gekeken: dan was er niets te zien, en bleef de wijziging liggen');
  klaar(); await tot(() => gebeurd.length === 2); assert.deepEqual(gebeurd, ['overgenomen', 'gekeken']);
});

test('A gaat dicht vlak na het bewaren: B verstuurt het', async () => {
  const b = await open(), a = await open(); (await b.module('core/store/overnemen.js')).VANGNET.ms = 0;
  a.stop(); await a.store.films.put(film(4));
  await tot(() => b.store.films.has('m4')); assert.equal(b.store.status().nietVerstuurd, 2, 'film en kijkbeurt staan nog klaar');
  await tot(() => opServer('films', r => r.key === 'm4'), 'B verstuurt het', 4000);
});

test('ander account ingelogd in een ander tabblad: deze sync verstuurt en schrijft niets meer', async () => {
  const a = await open(); await a.store.films.put(film(5)); await a.store.syncNu();
  const b = await open(), gestuurd = server.keerGestuurd;
  await b.store.films.put(film(6));
  localStorage.setItem('kb-account', JSON.stringify({ id: 'iemand-anders', email: 'y' }));
  const stil = console.warn; console.warn = () => {}; await b.store.syncNu(); console.warn = stil;
  assert.equal(server.keerGestuurd, gestuurd, 'niets naar het andere account');
  assert.equal(b.store.status().nietVerstuurd, 2, 'het blijft hier staan');
  // midden in een ronde: wat binnenkomt van de server wordt niet meer bewaard
  localStorage.setItem('kb-account', JSON.stringify(ik)); await telefoon(5, 90);
  const haal = server.haal.bind(server);
  b.stop(); b.stop = b.store.koppelSync({ ...server, haal: async (...x) => { const r = await haal(...x); localStorage.removeItem('kb-account'); return r } });
  console.warn = () => {}; await b.store.syncNu(); console.warn = stil;
  assert.equal(b.store.films.get('m5').rating, 40);
  localStorage.setItem('kb-account', JSON.stringify(ik));
});

test('uitloggen in A: B is ook leeg, en met hetzelfde account weer inloggen haalt alles op', async () => {
  const a = await open(); await a.store.films.putMany([film(1), film(2)]); await a.store.syncNu();
  const b = await open(), doof = await open({ doof: true }); assert.equal(b.store.films.all().length, 2);
  await a.store.wisAccount();
  await tot(() => b.store.films.all().length === 0, 'B laat niets meer zien');
  await b.stop(); await doof.stop();
  // opnieuw inloggen in een tabblad dat niets gemerkt had: niet denken dat alles er al staat
  await doof.store.zetOverNaar(ik.id, server); doof.stop = doof.store.koppelSync(server); await doof.store.syncNu();
  assert.equal(doof.store.films.all().length, 2);
  assert.equal((await tabblad({ account: ik.id })).store.films.all().length, 2, 'en het staat ook echt op het toestel');
});

test('alles gewist op de telefoon: allebei de tabbladen leeg', async () => {
  const a = await open(); await a.store.films.putMany([film(1), film(2)]); await a.store.syncNu(); const b = await open();
  await server.wisAlles(); await a.store.syncNu();
  assert.equal(a.store.films.all().length, 0); await tot(() => b.store.films.all().length === 0);
  await b.store.syncNu(); assert.equal([...server.tabellen.films.values()].length, 0, 'B stuurt niets terug');
});
