// Sync tegen een nep-server (core/store/sync.js): omhoog, omlaag, twee toestellen, verwijderen, pagina's, planner.
import './hulp/zonder-toeval.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { syncEenKeer, startSync, naWijziging, BROK, VERS_MS } from '../src/core/store/sync.js';
import { PAGINA } from '../src/core/store/ophalen.js';
import { maakPlanner, OPNIEUW, HOOGUIT_MS } from '../src/core/store/planner.js';
import { nepServer, nepToestel } from './hulp/nepserver.js';

let n = 0;
const uuid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
const T0 = '2026-12-01T10:00:00.000Z', NU = Date.parse('2026-12-10T12:30:00Z');
const meta = (o = {}) => ({ user_id: 'acc-1', created_at: T0, updated_at: T0, deleted_at: null, dirty: 1, ...o });
const film = (key, o = {}) => ({ id: uuid(), key, film_id: Number(key.slice(1)), t: 'Titel ' + key, custom: false, rating: 70, watch: false, upd: 1, ...meta(), ...o });
const log = (film_key, o = {}) => ({ id: uuid(), film_key, d: '2026-12-01', r: 70, rev: '', at: 1, ...meta(), ...o });
const ctx = (toestel, server) => ({ lokaal: toestel.lokaal, server, cursors: toestel.cursors });
const waarden = m => [...m.values()];

test('omhoog: dirty records gaan naar de server en zijn daarna schoon, met servertijd', async () => {
  const s = nepServer(), a = nepToestel({ films_v3: [film('m550')], logs: [log('m550')], prefs: [{ id: uuid(), name: 'diensten', value: [8], ...meta() }] });
  const uit = await syncEenKeer(ctx(a, s), NU);
  assert.equal(uit.omhoog, 3); assert.deepEqual(uit.fouten, []);
  assert.equal(s.tabellen.films.size, 1); assert.equal(s.tabellen.kijkbeurten.size, 1); assert.equal(s.tabellen.voorkeuren.size, 1);
  assert.equal(waarden(s.tabellen.films)[0].t, undefined, 'TMDB-titel niet op de server');
  for (const r of [...waarden(a.st.films_v3), ...waarden(a.st.logs)]) { assert.equal(r.dirty, 0); assert.notEqual(r.updated_at, T0) }
  assert.equal(waarden(a.st.films_v3)[0].t, 'Titel m550', 'titel blijft lokaal');
  assert.equal(uit.omlaag, 0, 'eigen wijzigingen komen niet opnieuw binnen');
});

test('omhoog: wat tijdens het versturen opnieuw verandert, blijft dirty', async () => {
  const s = nepServer(), f = film('m1'), a = nepToestel({ films_v3: [f] });
  s.voorStuur(async () => { await a.lokaal.schrijf({ films_v3: [{ ...f, rating: 90, updated_at: '2026-12-10T12:00:05.000Z', dirty: 1 }] }) });
  await syncEenKeer(ctx(a, s), NU);
  const lok = a.st.films_v3.get(f.id);
  assert.equal(lok.dirty, 1); assert.equal(lok.rating, 90);
  s.voorStuur(null); await syncEenKeer(ctx(a, s), NU);
  assert.equal(a.st.films_v3.get(f.id).dirty, 0); assert.equal(waarden(s.tabellen.films)[0].rating, 90);
});

test('ongeldige records gaan niet mee en blijven dirty; de rest wel', async () => {
  const s = nepServer(), slecht = film('m2', { rating: 77 }), a = nepToestel({ films_v3: [film('m1'), slecht] });
  const uit = await syncEenKeer(ctx(a, s), NU);
  assert.deepEqual(uit.fouten, [{ store: 'films_v3', id: slecht.id, updated_at: slecht.updated_at, velden: ['rating'] }]);
  assert.equal(s.tabellen.films.size, 1); assert.equal(a.st.films_v3.get(slecht.id).dirty, 1);
});

test('de database weigert één rij: de rest gaat mee, omlaag loopt door, en die rij wordt niet elke ronde opnieuw geprobeerd', async () => {
  const s = nepServer(), slecht = film('m66'), goed1 = film('m61'), goed2 = film('m62');
  s.weiger((tabel, r) => (r.key === 'm66' ? '23514' : null));
  s.zet('lijsten', { id: uuid(), name: 'Van elders', items: [], extra: {}, user_id: 'acc-1', created_at: T0, updated_at: '2026-12-10T11:00:00.000Z', deleted_at: null });
  const a = nepToestel({ films_v3: [goed1, slecht, goed2] });
  const uit = await syncEenKeer(ctx(a, s), NU);
  assert.deepEqual(uit.fouten, [{ store: 'films_v3', id: slecht.id, updated_at: slecht.updated_at, velden: ['server:23514'] }]);
  assert.equal(s.tabellen.films.size, 2);
  assert.equal(a.st.films_v3.get(slecht.id).dirty, 1); assert.equal(a.st.films_v3.get(goed1.id).dirty, 0);
  assert.equal(a.st.lists.size, 1, 'omlaag liep gewoon door');
  const voor = s.keerGestuurd, uit2 = await syncEenKeer(ctx(a, s), NU);
  assert.equal(s.keerGestuurd, voor, 'de geweigerde rij gaat niet elke ronde opnieuw');
  assert.deepEqual(uit2.fouten, [{ store: 'films_v3', id: slecht.id, updated_at: slecht.updated_at, velden: ['server'] }]);
  // verandert het record, dan opnieuw proberen (en nu mag het)
  s.weiger(null);
  await a.lokaal.schrijf({ films_v3: [{ ...a.st.films_v3.get(slecht.id), rating: 80, updated_at: '2026-12-10T12:10:00.000Z', dirty: 1 }] });
  const uit3 = await syncEenKeer(ctx(a, s), NU);
  assert.deepEqual(uit3.fouten, []); assert.equal(s.tabellen.films.size, 3);
});

test('geen rechten (bijv. zonder sessie) is geen foute rij: de ronde stopt, niets in stukjes opnieuw, alles blijft dirty', async () => {
  const s = nepServer(), a = nepToestel({ films_v3: [film('m71'), film('m72')] });
  s.weiger(() => '42501');
  await assert.rejects(syncEenKeer(ctx(a, s), NU), /geweigerd/);
  assert.equal(s.keerGestuurd, 1);
  assert.ok(waarden(a.st.films_v3).every(f => f.dirty === 1));
});

test('na een volledige ronde met oude gegevens wordt de volgende ronde niet weer volledig', async () => {
  const s = nepServer(), a = nepToestel({ films_v3: [film('m81')] });
  await syncEenKeer(ctx(a, s), NU);
  const haal = s.haal, vanafs = [];
  s.haal = (tabel, o) => { if (tabel === 'films') vanafs.push(o.vanaf); return haal(tabel, o) };
  await syncEenKeer(ctx(a, s), NU + 100 * 864e5);          // 100 dagen niets veranderd: één keer volledig
  await syncEenKeer(ctx(a, s), NU + 100 * 864e5 + 60e3);   // een minuut later: gewoon vanaf de cursor
  assert.equal(vanafs[0], null);
  assert.ok(vanafs[1], 'de tweede ronde haalt alleen op wat na de cursor kwam');
});

test('twee toestellen: dezelfde film offline toegevoegd → één film op de server, kijkbeurten van allebei', async () => {
  const s = nepServer();
  const a = nepToestel({ films_v3: [film('m550', { rating: 60, upd: 1 })], logs: [log('m550', { d: '2026-12-01' })] });
  const bFilm = film('m550', { rating: 80, upd: 2 });
  const b = nepToestel({ films_v3: [bFilm], logs: [log('m550', { d: '2026-12-05' })] });
  await syncEenKeer(ctx(a, s), NU); await syncEenKeer(ctx(b, s), NU); await syncEenKeer(ctx(a, s), NU);
  assert.equal(s.tabellen.films.size, 1); assert.equal(s.tabellen.kijkbeurten.size, 2);
  const serverId = waarden(s.tabellen.films)[0].id;
  assert.equal(b.st.films_v3.has(bFilm.id), false, 'B gebruikt nu het id van de server');
  assert.equal(b.st.films_v3.get(serverId).rating, 80);
  assert.equal(a.st.films_v3.get(serverId).rating, 80, 'laatste aankomst wint, ook bij A');
  assert.equal(a.st.films_v3.get(serverId).t, 'Titel m550', 'titel uit de lokale versie');
  assert.equal(a.st.logs.size, 2); assert.equal(b.st.logs.size, 2);
});

test('omlaag: een wijziging die hier nog niet verstuurd is, wordt niet overschreven', async () => {
  const s = nepServer(), f = film('m550');
  const a = nepToestel({ films_v3: [f] }); await syncEenKeer(ctx(a, s), NU);
  const b = nepToestel(); await syncEenKeer(ctx(b, s), NU);
  const bf = b.st.films_v3.get(f.id); assert.equal(bf.dirty, 0); assert.equal(bf.t, '', 'nieuw toestel: titel komt later uit de TMDB-cache');
  await b.lokaal.schrijf({ films_v3: [{ ...bf, rating: 30, dirty: 1, updated_at: '2026-12-10T13:00:00.000Z' }] });
  await a.lokaal.schrijf({ films_v3: [{ ...a.st.films_v3.get(f.id), rating: 100, dirty: 1 }] }); await syncEenKeer(ctx(a, s), NU);
  const r = await syncEenKeer(ctx(b, s), NU);
  assert.equal(r.omhoog, 1);
  assert.equal(waarden(s.tabellen.films)[0].rating, 30, 'B kwam als laatste aan');
});

test('verwijderen: zacht verwijderd komt bij het andere toestel aan, en verdwijnt na 30 dagen lokaal', async () => {
  const s = nepServer(), f = film('m550'), a = nepToestel({ films_v3: [f] });
  await syncEenKeer(ctx(a, s), NU);
  const b = nepToestel(); await syncEenKeer(ctx(b, s), NU);
  const weg = '2026-12-10T12:10:00.000Z';
  await a.lokaal.schrijf({ films_v3: [{ ...a.st.films_v3.get(f.id), deleted_at: weg, updated_at: weg, dirty: 1 }] });
  await syncEenKeer(ctx(a, s), NU); await syncEenKeer(ctx(b, s), NU);
  assert.ok(b.st.films_v3.get(f.id).deleted_at);
  const later = Date.parse(weg) + 31 * 864e5;
  const r = await syncEenKeer(ctx(b, s), later);
  assert.equal(r.opgeruimd, 1); assert.equal(b.st.films_v3.has(f.id), false);
  const nieuw = nepToestel(); await syncEenKeer(ctx(nieuw, s), NU);
  assert.equal(nieuw.st.films_v3.size, 0, 'een nieuw toestel haalt geen verwijderde records binnen');
});

test('opruimen haalt geen film weg die je net opnieuw toevoegde (terwijl de ronde liep)', async () => {
  const oud = '2026-10-01T10:00:00.000Z', f = film('m1', { deleted_at: oud, updated_at: oud, dirty: 0 });
  const s = nepServer(), a = nepToestel({ films_v3: [f] }), alle = a.lokaal.alle;
  let n = 0;
  // de derde keer dat de films gelezen worden, is bij het opruimen (eerst eigen films en dirty bij het versturen):
  // precies dan voeg je de film opnieuw toe (zelfde record, weer levend)
  a.lokaal.alle = async st => {
    const uit = await alle(st);
    if (st === 'films_v3' && ++n === 3) a.lokaal.rij(() => a.lokaal.schrijf({ films_v3: [{ ...f, deleted_at: null, updated_at: '2026-12-10T12:00:00.000Z', dirty: 1 }] }));
    return uit;
  };
  await syncEenKeer(ctx(a, s), NU);
  await a.lokaal.rij(() => {});   // de toevoeging is ook klaar
  assert.ok(n >= 3, 'het opruimen las de films');
  assert.equal(a.st.films_v3.get(f.id)?.deleted_at, null, 'de film staat er weer, en gaat de volgende ronde mee');
  assert.equal(a.st.films_v3.get(f.id).dirty, 1);
});

test('pagina\'s: meer dan één pagina wordt helemaal opgehaald, cursor op de laatste', async () => {
  const s = nepServer(), aantal = PAGINA * 2 + 17;
  const a = nepToestel({ logs: Array.from({ length: aantal }, (_, i) => log('m' + i)) });
  await syncEenKeer(ctx(a, s), NU);
  const b = nepToestel(); const r = await syncEenKeer(ctx(b, s), NU);
  assert.equal(r.omlaag, aantal); assert.equal(b.st.logs.size, aantal);
  assert.equal(b.cursorMap.get('kijkbeurten').at, waarden(s.tabellen.kijkbeurten).map(x => x.updated_at).sort().at(-1));
});

test('cursor met overlap: een late transactie van net vóór de cursor wordt niet gemist', async () => {
  const s = nepServer(), a = nepToestel({ films_v3: [film('m1')] }); await syncEenKeer(ctx(a, s), NU);
  const b = nepToestel(); await syncEenKeer(ctx(b, s), NU);
  const c = b.cursorMap.get('films').at;
  const laat = new Date(Date.parse(c) - 60e3).toISOString();   // 1 minuut vóór de cursor
  s.zet('films', { id: uuid(), key: 'm2', film_id: 2, custom: false, rating: 50, watch: false, upd: 1, created_at: T0, updated_at: laat, deleted_at: null, user_id: 'acc-1', extra: {} });
  await syncEenKeer(ctx(b, s), NU);
  assert.equal(b.st.films_v3.size, 2);
});

test('na 90 dagen zonder sync: volledig vergelijken; wat op de server weg is gaat lokaal weg (behalve dirty)', async () => {
  const s = nepServer(), f1 = film('m1'), f2 = film('m2'), a = nepToestel({ films_v3: [f1, f2] });
  await syncEenKeer(ctx(a, s), NU);
  s.tabellen.films.delete(f1.id);                       // server-cron ruimde de tombstone op
  const vuil = film('m3'); await a.lokaal.schrijf({ films_v3: [vuil] });
  await syncEenKeer(ctx(a, s), NU + 91 * 864e5);
  assert.equal(a.st.films_v3.has(f1.id), false); assert.equal(a.st.films_v3.has(f2.id), true);
  assert.equal(s.tabellen.films.size, 2, 'm3 is eerst verstuurd');
});

test('lang weg geweest: wat de server weigerde, en een verwijdering die nog niet verstuurd is, blijven staan', async () => {
  const s = nepServer(), a = nepToestel({ films_v3: [film('m1'), film('m3')] }); s.weiger((t, r) => (r.key === 'm3' ? '23514' : null));
  await syncEenKeer(ctx(a, s), NU); assert.equal(waarden(a.st.films_v3).find(f => f.key === 'm3').dirty, 1);
  await syncEenKeer(ctx(a, s), NU + 91 * 864e5);   // alles vergelijken met de server, die m3 niet kent
  assert.deepEqual(waarden(a.st.films_v3).map(f => f.key).sort(), ['m1', 'm3'], 'm3 staat alleen op dit toestel: weghalen is hem kwijt zijn');
  // 70 dagen geleden weggehaald, en sindsdien nooit online: de server moet het eerst nog horen
  const s2 = nepServer(), oud = film('m9', { deleted_at: '2026-10-01T10:00:00.000Z', updated_at: '2026-10-01T10:00:00.000Z' }), b = nepToestel({ films_v3: [oud] });
  s2.zetOffline(true); await assert.rejects(syncEenKeer(ctx(b, s2), NU)); assert.ok(b.st.films_v3.has(oud.id), 'offline: nog niet opruimen');
  s2.zetOffline(false); s2.weiger(() => '23514'); await syncEenKeer(ctx(b, s2), NU);
  assert.equal(b.st.films_v3.get(oud.id)?.dirty, 1, 'niet verstuurd: hij blijft wachten');
  s2.weiger(null); await b.lokaal.schrijf({ films_v3: [{ ...oud, updated_at: '2026-12-10T12:00:00.000Z' }] });   // een nieuwe versie krijgt een nieuwe kans
  await syncEenKeer(ctx(b, s2), NU); assert.ok(waarden(s2.tabellen.films)[0].deleted_at, 'nu weet de server het');
});

test('offline: fout, en alles blijft dirty voor de volgende keer', async () => {
  const s = nepServer(), a = nepToestel({ films_v3: [film('m1')] });
  s.zetOffline(true);
  await assert.rejects(syncEenKeer(ctx(a, s), NU), /offline/);
  assert.equal(waarden(a.st.films_v3)[0].dirty, 1);
  s.zetOffline(false); await syncEenKeer(ctx(a, s), NU);
  assert.equal(waarden(a.st.films_v3)[0].dirty, 0);
});

test('planner: nooit twee tegelijk; seintjes worden samengevoegd', async () => {
  let teller = 0, los;
  const p = maakPlanner(() => { teller++; return new Promise(r => { los = r }) }, { wacht: 10 });
  const een = p.nu(), twee = p.nu();
  assert.equal(teller, 1); assert.equal(een, twee);
  los(); await een;
  await new Promise(r => setTimeout(r, 30));
  assert.equal(teller, 2, 'het tweede verzoek volgt direct daarna');
  los();
  const timers = []; let gedaan = 0;
  const q = maakPlanner(async () => { gedaan++ }, { wacht: 2000, timer: (fn) => { timers.push(fn); return timers.length }, stopTimer: () => { timers.length = 0 } });
  q.seintje(); q.seintje(); q.seintje();
  assert.equal(timers.length, 1); timers[0](); await new Promise(r => setTimeout(r, 0));
  assert.equal(gedaan, 1);
});

test('alles gewist op een ander toestel: hier ook weg (ook niet verstuurd), daarna verder met wat er nu op de server staat', async () => {
  const s = nepServer(), a = nepToestel({ films_v3: [film('m1'), film('m2')] }), b = nepToestel();
  await syncEenKeer(ctx(a, s), NU); await syncEenKeer(ctx(b, s), NU);
  assert.equal(b.st.films_v3.size, 2);
  assert.equal(a.cursorMap.get('gewist').at, '', 'eerste keer: alleen onthouden (nog nooit gewist)');
  // B wijzigt nog iets zonder netwerk; A wist alles en bewaart daarna een nieuwe film
  const f2 = waarden(b.st.films_v3).find(f => f.key === 'm2');
  await b.lokaal.schrijf({ films_v3: [{ ...f2, rating: 100, dirty: 1 }] });
  const g = await s.wisAlles();
  a.cursors.set('gewist', { at: g });   // het toestel dat wist, onthoudt zelf het moment (core/store leegAccount)
  await a.lokaal.verwijder({ films_v3: [...a.st.films_v3.keys()] });
  await a.lokaal.schrijf({ films_v3: [film('m3')] });
  await syncEenKeer(ctx(a, s), NU);
  const uit = await syncEenKeer(ctx(b, s), NU);
  assert.equal(uit.gewist, true);
  assert.deepEqual(waarden(b.st.films_v3).map(f => f.key), ['m3'], 'B heeft alleen wat na het wissen kwam');
  assert.deepEqual(waarden(s.tabellen.films).map(f => f.key), ['m3'], 'de oude wijziging van B kwam niet terug op de server');
  assert.equal((await syncEenKeer(ctx(b, s), NU)).gewist, false, 'daarna niet opnieuw');
});

test('alles gewist op een ander toestel, en daarna log je hier nog iets zonder internet: dat blijft, met de film die erbij hoort', async () => {
  const s = nepServer(), a = nepToestel({ films_v3: [film('m1'), film('m2'), film('m4')], logs: [log('m1')] }); await syncEenKeer(ctx(a, s), NU);
  const oud = waarden(a.st.logs)[0]; await s.wisAlles();
  const straks = new Date(Date.parse(await s.stand()) + 60e3).toISOString(), na = r => ({ ...r, created_at: straks, updated_at: straks, dirty: 1 });
  await a.lokaal.schrijf({ films_v3: [na(film('m3'))], logs: [na(log('m2')), { ...oud, r: 20, dirty: 1 }] });
  const uit = await syncEenKeer(ctx(a, s), NU); assert.equal(uit.gewist, true);
  const sleutels = m => waarden(m).map(r => r.key || r.film_key).sort();
  assert.deepEqual([sleutels(a.st.films_v3), sleutels(a.st.logs)], [['m2', 'm3'], ['m2']], 'op het toestel: alleen wat van na het wissen is');
  assert.deepEqual([sleutels(s.tabellen.films), sleutels(s.tabellen.kijkbeurten)], [['m2', 'm3'], ['m2']], 'en op de server ook');
});

test('alles gewist op een ander toestel, en hier tikte je net op het hartje: zonder kijkbeurten ook geen cijfer meer', async () => {
  const s = nepServer(), a = nepToestel({ films_v3: [film('m1'), film('m2'), film('m3', { rating: null, watch: true })], logs: [log('m1'), log('m2')] }); await syncEenKeer(ctx(a, s), NU);
  await s.wisAlles(); a.cursorMap.delete('gewist');   // dit toestel wist nog van geen enkel wissen
  const [f1, f2] = waarden(a.st.films_v3); await a.lokaal.schrijf({ films_v3: [{ ...f1, fav: 5, dirty: 1 }, { ...f2, upd: 9, dirty: 1 }] }); await syncEenKeer(ctx(a, s), NU);
  const beeld = m => waarden(m).map(r => [r.key, r.rating, r.fav]); assert.deepEqual([beeld(a.st.films_v3), a.st.logs.size], [[['m1', null, 5]], 0], 'm2 had alleen zijn cijfer');
  assert.deepEqual([beeld(s.tabellen.films), s.tabellen.kijkbeurten.size], [[['m1', null, 5]], 0]);
});

test('alles gewist op een ander toestel: wat je hier daarna maakte en alweer weghaalde, hoort de server ook', async () => {
  const s = nepServer(), a = nepToestel({ films_v3: [film('m1')] }); await syncEenKeer(ctx(a, s), NU); await s.wisAlles(); const na = new Date(Date.parse(await s.stand()) + 60e3).toISOString();
  const l = log('m1', { created_at: na, updated_at: na }), oud = log('m2', { deleted_at: na }); await s.stuur('kijkbeurten', [{ ...l, extra: {} }]);   // verstuurd vanuit de reserve-opslag
  await a.lokaal.schrijf({ logs: [{ ...l, deleted_at: na }, oud] }); assert.equal((await syncEenKeer(ctx(a, s), NU)).gewist, true);
  assert.deepEqual(waarden(s.tabellen.kijkbeurten).map(r => [r.id, r.deleted_at]), [[l.id, na]]); assert.deepEqual([a.st.films_v3.size, s.tabellen.films.size], [0, 0], 'de film van vóór het wissen blijft daar niet voor staan');
});

/** Een toestel dat al eens synchroniseerde, met daarna zoveel nieuwe films. */
async function metNieuw(s, hoeveel) {
  const a = nepToestel(); await syncEenKeer(ctx(a, s), NU);
  await a.lokaal.schrijf({ films_v3: Array.from({ length: hoeveel }, (_, i) => film('m' + (1000 + i))) }); return a;
}

test('alles gewist op een ander toestel terwijl hier veel films omhoog gaan: het volgende brok gaat niet meer weg', async () => {
  const s = nepServer(), a = await metNieuw(s, 2 * BROK + 10); let brok = 0;
  const echt = s.stuur; s.stuur = async (...x) => { const uit = await echt(...x); if (++brok === 1) await s.wisAlles(); return uit };
  const uit = await syncEenKeer(ctx(a, s), NU);
  assert.equal(brok, 1); assert.equal(uit.gewist, true); assert.deepEqual([s.tabellen.films.size, a.st.films_v3.size], [0, 0]);
});

test('alles gewist terwijl een brok al onderweg was: de server weigert het, en de volgende ronde wist hier ook', async () => {
  const s = nepServer(), a = await metNieuw(s, 3); let een = true;
  s.voorStuur(async () => { if (een) { een = false; await s.wisAlles() } });
  await assert.rejects(syncEenKeer(ctx(a, s), NU), e => e.code === 'GW001'); assert.equal(s.tabellen.films.size, 0);
  const uit = await syncEenKeer(ctx(a, s), NU); assert.equal(uit.gewist, true); assert.deepEqual([s.tabellen.films.size, a.st.films_v3.size], [0, 0]);
  await a.lokaal.schrijf({ films_v3: [film('m7')] }); await syncEenKeer(ctx(a, s), NU); assert.equal(s.tabellen.films.size, 1, 'daarna gaat alles gewoon weer mee');
});

test('nieuw toestel na een eerder wissen: niets weg, de eigen gegevens gaan gewoon omhoog', async () => {
  const s = nepServer(); await s.wisAlles();
  const c = nepToestel({ films_v3: [film('m7')] });
  const uit = await syncEenKeer(ctx(c, s), NU);
  assert.equal(uit.gewist, false); assert.equal(c.st.films_v3.size, 1); assert.equal(s.tabellen.films.size, 1);
});

test('server geeft minder rijen per keer dan gevraagd (max_rows): toch alles binnen, en bij een volledige ronde niets weg', async () => {
  const s = nepServer({ maxRijen: 300 }), aantal = 1234;
  const a = nepToestel({ films_v3: Array.from({ length: aantal }, (_, i) => film('m' + i)) });
  await syncEenKeer(ctx(a, s), NU);
  assert.equal(s.tabellen.films.size, aantal);
  const b = nepToestel(); await syncEenKeer(ctx(b, s), NU);
  assert.equal(b.st.films_v3.size, aantal, 'nieuw toestel: alle films, niet alleen de eerste 300');
  await syncEenKeer(ctx(a, s), NU + 91 * 864e5);   // volledige ronde
  assert.equal(a.st.films_v3.size, aantal, 'volledig: geen enkele film lokaal weggehaald');
});

test('de opslag op het toestel is leeg maar de cursor niet (die staat ergens anders): alles komt gewoon weer binnen', async () => {
  const s = nepServer(), a = nepToestel({ films_v3: [film('m1'), film('m2')], logs: [log('m1')] });
  await syncEenKeer(ctx(a, s), NU);
  a.st.films_v3.clear(); a.st.logs.clear();   // bijv. een beschadigde IndexedDB die iOS opnieuw aanmaakt
  assert.ok(a.cursorMap.get('films'), 'de cursor staat er nog');
  await syncEenKeer(ctx(a, s), NU + 60 * 60e3);
  assert.deepEqual(waarden(a.st.films_v3).map(f => f.key).sort(), ['m1', 'm2']); assert.equal(a.st.logs.size, 1);
});

test('na een eigen wijziging alleen omhoog; ophalen hoort bij een hele ronde', async () => {
  const s = nepServer(), a = nepToestel({ films_v3: [film('m1')] }), haal = s.haal; let gehaald = 0;
  s.haal = (...x) => { gehaald++; return haal(...x) };
  const uit = await syncEenKeer(ctx(a, s), NU, { heel: false });
  assert.deepEqual([uit.omhoog, uit.omlaag, uit.fouten, gehaald], [1, 0, [], 0]);
  assert.equal(waarden(a.st.films_v3)[0].dirty, 0);
  // elders gewist: dan toch een hele ronde, anders bleef dit toestel leeg tot de volgende
  s.zet('films', { id: uuid(), key: 'm9', film_id: 9, custom: false, rating: 50, watch: false, upd: 1, created_at: T0, updated_at: '2026-12-10T12:20:00.000Z', deleted_at: null, user_id: 'acc-1', extra: {} });
  const g = '2026-12-10T12:10:00.000Z', stand = s.stand; s.stand = async () => g;
  const w = await syncEenKeer(ctx(a, s), NU, { heel: false });
  s.stand = stand;
  assert.equal(w.gewist, true); assert.ok(gehaald > 0); assert.ok(waarden(a.st.films_v3).some(f => f.key === 'm9'));
});

test('na een import: kijkt een ronde na vijf minuten nog één keer terug, dan haalt de volgende niets meer op', async () => {
  const s = nepServer(), M = 60e3; for (let i = 1; i <= 1500; i++) await s.stuur('films', [{ id: uuid(), key: 'm' + i, film_id: i, custom: false, rating: 50, watch: false, upd: 1, created_at: T0, deleted_at: null, extra: {} }]);
  const a = nepToestel(), haal = s.haal; let rijen = 0; s.haal = async (...x) => { const l = await haal(...x); rijen += l.length; return l };
  const ronde = async (min, o) => { rijen = 0; await syncEenKeer(ctx(a, s), NU + min * M, o); return rijen };
  assert.equal(await ronde(0), 1500); assert.equal(a.st.films_v3.size, 1500);
  assert.equal(await ronde(3), 1500, 'te kort geleden: een trage opdracht kan er nog tussen komen');
  // zo'n trage opdracht: begonnen vóór de laatste rij, nu pas klaar
  s.zet('films', { id: uuid(), key: 'm9999', film_id: 9999, custom: false, rating: 50, watch: false, upd: 1, created_at: T0, updated_at: '2026-12-10T12:00:00.700Z', deleted_at: null, user_id: 'acc-1', extra: {} });
  assert.equal(await ronde(6), 1501); assert.ok(waarden(a.st.films_v3).some(f => f.key === 'm9999'), 'die komt nog mee');
  assert.equal(await ronde(7), 0); assert.equal(await ronde(60), 0, 'niets nieuws: niets opgehaald');
  const [nieuw] = await s.stuur('films', [{ id: uuid(), key: 'm2000', film_id: 2000, custom: false, rating: 90, watch: false, upd: 1, created_at: T0, deleted_at: null, extra: {} }]);
  assert.equal(await ronde(61), 1, 'alleen wat er nieuw is'); assert.equal(a.cursorMap.get('films').at, nieuw.updated_at);
  assert.ok(await ronde(62) > 1, 'en dan weer even terugkijken'); await ronde(70); assert.equal(await ronde(71), 0);
  // lang niet geopend: alles, ook als het rustig was
  assert.ok(await ronde(60 * 24 * 100) > 1500);
});

/** Planner met een eigen klok: timers = [[fn, ms]] die nog moeten aflopen. */
const nepKlok = () => { const w = new Map(); let i = 0; return { w, timer: (fn, ms) => { w.set(++i, [fn, ms]); return i }, stopTimer: k => w.delete(k), ms: () => [...w.values()].map(x => x[1]), loop: async () => { const [k, [fn]] = [...w][0]; w.delete(k); fn(); await new Promise(r => setTimeout(r, 0)) } } };

test('planner: mislukt een ronde, dan vanzelf opnieuw, steeds iets later; na een geslaagde weer van voren af aan', async () => {
  const k = nepKlok(), rondes = []; let lukt = false;
  const p = maakPlanner(async heel => { rondes.push(heel); return lukt }, { ...k, wacht: 2000 });
  await p.nu();
  for (const ms of [...OPNIEUW, OPNIEUW.at(-1), OPNIEUW.at(-1)]) { assert.deepEqual(k.ms(), [ms]); await k.loop() }
  assert.ok(rondes.every(Boolean), 'een hele ronde blijft een hele ronde');
  p.seintje(); assert.deepEqual(k.ms(), [2000], 'een nieuwe wijziging: niet wachten op de volgende poging');
  lukt = true; await k.loop();
  assert.deepEqual(k.ms(), [], 'gelukt: klaar');
  lukt = false; p.seintje(); await k.loop();
  assert.deepEqual(k.ms(), [OPNIEUW[0]]); assert.equal(rondes.at(-1), false, 'na een wijziging alleen versturen, ook de tweede keer');
  p.stop(); assert.deepEqual(k.ms(), [], 'gestopt (uitgelogd): niets meer');
});

test('planner: stoppen tijdens een ronde die mislukt, plant niets meer; een seintje tijdens een ronde wacht niet op de lange pauze', async () => {
  const k = nepKlok(); let los;
  const p = maakPlanner(() => new Promise(r => { los = r }), { ...k, wacht: 2000 });
  p.nu(); p.seintje(); los(false); await new Promise(r => setTimeout(r, 0));
  assert.deepEqual(k.ms(), [2000]);
  await k.loop(); p.nu(); los(false); await new Promise(r => setTimeout(r, 0));
  assert.deepEqual(k.ms(), [2000], 'nu() tijdens een ronde (bijv. het internet kwam terug): snel nog een keer');
  await k.loop(); p.stop(); los(false); await new Promise(r => setTimeout(r, 0));
  assert.deepEqual(k.ms(), []);
});

test('planner: ga je steeds door, dan gaat er na tien seconden toch iets omhoog', async () => {
  const k = nepKlok(), echtNu = Date.now; let nu = 1e6, gedaan = 0; Date.now = () => nu;
  try {
    const p = maakPlanner(async () => { gedaan++ }, { ...k, wacht: 2000 });
    p.seintje(); assert.deepEqual(k.ms(), [2000]);
    for (nu += 1500; nu < 1e6 + HOOGUIT_MS - 2000; nu += 1500) { p.seintje(); assert.deepEqual(k.ms(), [2000]) }
    nu = 1e6 + HOOGUIT_MS - 500; p.seintje(); assert.deepEqual(k.ms(), [500], 'niet nog eens twee tellen erbij');
    nu += 900; p.seintje(); assert.deepEqual(k.ms(), [0]); await k.loop(); assert.equal(gedaan, 1);
    p.seintje(); assert.deepEqual(k.ms(), [2000], 'daarna weer gewoon');
  } finally { Date.now = echtNu }
});

test('planner: de app gaat weg: wat nog wachtte meteen versturen, en wat er dan nog bij komt ook', async () => {
  const k = nepKlok(), rondes = []; let los;
  const p = maakPlanner(heel => { rondes.push(heel); return new Promise(r => { los = r }) }, { ...k, wacht: 2000 }), even = () => new Promise(r => setTimeout(r, 0));
  p.weg(); assert.equal(rondes.length, 0, 'er wachtte niets: geen verzoek'); p.nu(); los(true); await even();
  p.seintje(); p.weg(); assert.deepEqual(rondes, [true, false], 'meteen, en alleen versturen'); assert.deepEqual(k.ms(), []);
  p.seintje(); assert.deepEqual(k.ms(), [0], 'bijv. een review die bij het weggaan nog bewaard wordt'); await k.loop(); los(true); await even();
  assert.deepEqual(k.ms(), [0]); await k.loop(); assert.equal(rondes.length, 3); los(false); await even();
  assert.deepEqual(k.ms(), [OPNIEUW[0]], 'mislukt: niet meteen weer');
  p.nu(); los(true); await even(); p.seintje(); assert.deepEqual(k.ms(), [2000], 'terug in de app: weer gewoon wachten');
});

test('de sync: na een wijziging alleen versturen, maar na vijf minuten ook weer ophalen', async () => {
  const s = nepServer(), a = nepToestel({ films_v3: [film('m1')] }), haal = s.haal, echtNu = Date.now; let gehaald = 0, nu = echtNu(), klaar;
  s.haal = (...x) => { gehaald++; return haal(...x) };
  Date.now = () => nu;
  const ronde = () => new Promise(r => { klaar = r });
  const wijzig = async key => { const w = ronde(); await a.lokaal.schrijf({ films_v3: [film(key)] }); naWijziging(); await w };
  let r = ronde(); const stop = startSync(ctx(a, s), { onKlaar: u => klaar(u), wacht: 5 });
  try {
    await r; const eerste = gehaald; assert.ok(eerste >= 1, 'bij het openen: ook ophalen');
    await wijzig('m2'); assert.equal(gehaald, eerste); assert.equal(s.tabellen.films.size, 2);
    nu += VERS_MS + 1; await wijzig('m3'); assert.ok(gehaald > eerste); assert.equal(s.tabellen.films.size, 3);
  } finally { Date.now = echtNu; await stop() }
});

// ---------- in één vraag: is er iets nieuws? (server.overzicht, migratie 47) ----------
const MIN = 60e3;
/** Een toestel waarvan alle vier de tabellen gevuld en rustig zijn. */
async function rustig(opties) {
  const s = nepServer(opties), a = nepToestel({ films_v3: [film('m1')], logs: [log('m1')], lists: [{ id: uuid(), name: 'Top', items: [], ...meta() }], prefs: [{ id: uuid(), name: 'diensten', value: [8], ...meta() }] });
  for (const na of [0, 6, 12]) await syncEenKeer(ctx(a, s), NU + na * MIN);
  return { s, a };
}
const vragen = async (s, fn) => { const was = s.keerGehaald; await fn(); return s.keerGehaald - was };

test('niets nieuws: één vraag in plaats van zes; een server die het nog niet kent, werkt op de oude manier', async () => {
  const { s, a } = await rustig(); assert.equal(await vragen(s, () => syncEenKeer(ctx(a, s), NU + 20 * MIN)), 1);
  const oud = await rustig({ overzicht: false }); assert.equal(await vragen(oud.s, () => syncEenKeer(ctx(oud.a, oud.s), NU + 20 * MIN)), 7, 'de vraag die hij niet kent, en de zes van altijd');
});

test('een tabel die hier en op de server leeg is, kost niets; komt er later iets, dan komt dat gewoon binnen', async () => {
  const s = nepServer(), a = nepToestel(); assert.equal(await vragen(s, () => syncEenKeer(ctx(a, s), NU)), 1);
  const b = nepToestel({ lists: [{ id: uuid(), name: 'Top', items: [], ...meta() }] }); await syncEenKeer(ctx(b, s), NU + MIN); await syncEenKeer(ctx(a, s), NU + 2 * MIN); assert.equal(a.st.lists.size, 1);
});

test('iets nieuws op één plek: alleen dat wordt opgehaald, ook als er iets is weggehaald', async () => {
  const { s, a } = await rustig(), b = nepToestel(); await syncEenKeer(ctx(b, s), NU + 13 * MIN);
  const f = waarden(b.st.films_v3)[0]; b.st.films_v3.set(f.id, { ...f, rating: 90, dirty: 1 }); await syncEenKeer(ctx(b, s), NU + 14 * MIN);
  assert.equal(await vragen(s, () => syncEenKeer(ctx(a, s), NU + 20 * MIN)), 3, 'de vraag vooraf, de film, en of er nog meer was'); assert.equal(waarden(a.st.films_v3)[0].rating, 90);
  const l = waarden(b.st.lists)[0]; b.st.lists.set(l.id, { ...l, deleted_at: '2026-12-10T12:50:00.000Z', dirty: 1 }); await syncEenKeer(ctx(b, s), NU + 21 * MIN);
  await syncEenKeer(ctx(a, s), NU + 22 * MIN); assert.ok(waarden(a.st.lists)[0].deleted_at);
});

test('een trage transactie zet later iets met een eerder tijdstip neer: dat zie je niet aan de nieuwste rij, dus zolang het kan wordt er wel gekeken', async () => {
  const s = nepServer(), a = nepToestel({ films_v3: [film('m1')] }); await syncEenKeer(ctx(a, s), NU); await syncEenKeer(ctx(a, s), NU + MIN);
  const eerste = waarden(s.tabellen.films)[0]; s.zet('films', { ...eerste, id: uuid(), key: 'm2', film_id: 2, updated_at: new Date(Date.parse(eerste.updated_at) - 2000).toISOString() });
  await syncEenKeer(ctx(a, s), NU + 2 * MIN); assert.equal(a.st.films_v3.size, 2);
});

test('elders gewist, of lang weg geweest: ook met één vraag komt alles goed', async () => {
  const { s, a } = await rustig(); await s.wisAlles(); const uit = await syncEenKeer(ctx(a, s), NU + 20 * MIN); assert.equal(uit.gewist, true); assert.equal(a.st.films_v3.size, 0);
  const t = await rustig(); t.s.tabellen.films.clear(); await syncEenKeer(ctx(t.a, t.s), NU + 79 * 864e5); assert.equal(t.a.st.films_v3.size, 1, 'nog geen 80 dagen');
  await syncEenKeer(ctx(t.a, t.s), NU + (79 + 81) * 864e5); assert.equal(t.a.st.films_v3.size, 0, 'na 80 dagen wordt alles vergeleken');
});

test('de films zijn van het toestel verdwenen, maar de cursor niet: dan komt alles terug', async () => {
  const { s, a } = await rustig(); a.st.films_v3.clear(); await syncEenKeer(ctx(a, s), NU + 20 * MIN); assert.equal(a.st.films_v3.size, 1);
});

test('even weg en weer terug: binnen een minuut geen nieuwe ronde, wel als er nog iets weg moet', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: NU }); const klaar = () => new Promise(r => setImmediate(() => setImmediate(() => setImmediate(r))));
  const s = nepServer(), a = nepToestel({ films_v3: [film('m1')] }); let terug, weg;
  const stop = startSync(ctx(a, s), { luister: (nu, w, tr) => { terug = tr; weg = w; return () => {} } }); await klaar();
  assert.equal(await vragen(s, async () => { weg(); t.mock.timers.tick(30e3); await terug(); t.mock.timers.tick(5000); await klaar() }), 0);
  const f = film('m2'); a.st.films_v3.set(f.id, f); await terug(); t.mock.timers.tick(5000); await klaar(); assert.equal(s.tabellen.films.size, 2, 'dit moest nog weg');
  t.mock.timers.tick(61e3); assert.ok(await vragen(s, async () => { await terug(); await klaar() }) > 0); await stop();
});
