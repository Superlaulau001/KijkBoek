// Overzetten naar een account (core/store/adopt.js): leeg account, account met gegevens, kopie vooraf, opruimen kopie.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adopteer, samenVoorAccount, kopieBesluit } from '../src/core/store/adopt.js';
import { syncEenKeer } from '../src/core/store/sync.js';
import { nepServer, nepToestel } from './hulp/nepserver.js';

let n = 0;
const uuid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
const T0 = '2026-11-01T10:00:00.000Z', NU = Date.parse('2026-12-10T12:30:00Z');
const meta = (o = {}) => ({ user_id: 'lokaal', created_at: T0, updated_at: T0, deleted_at: null, dirty: 1, ...o });
const film = (key, o = {}) => ({ id: uuid(), key, film_id: Number(key.slice(1)), t: 'Titel ' + key, custom: false, rating: 70, watch: false, upd: 1, ...meta(), ...o });
const log = (film_key, o = {}) => ({ id: uuid(), film_key, d: '2026-11-01', r: 70, rev: '', at: 1, ...meta(), ...o });
const waarden = m => [...m.values()];
const kopieer = () => { const k = { inhoud: null }; return { k, bewaar: o => { k.inhoud = JSON.parse(JSON.stringify(o)) } } };

test('leeg account: alles krijgt het account en gaat daarna omhoog; uuid\'s en aanmaakdatum blijven', async () => {
  const f = film('m550'), l = log('m550'), lijst = { id: uuid(), name: 'Top', items: [{ id: 550, t: 'Fight Club', at: 1 }], at: 1, upd: 1, ...meta() };
  const a = nepToestel({ films_v3: [f], logs: [l], lists: [lijst], prefs: [{ id: uuid(), name: 'diensten', value: [8], ...meta() }] });
  const s = nepServer({ user_id: 'acc-1' }), { k, bewaar } = kopieer();
  const uit = await adopteer({ lokaal: a.lokaal, server: s, kopie: { bewaar } }, 'acc-1', NU);
  assert.deepEqual(uit, { overgezet: 4, samengevoegd: false });
  assert.equal(k.inhoud.records.films_v3[0].id, f.id); assert.deepEqual(k.inhoud.aantal, { films_v3: 1, logs: 1, lists: 1, prefs: 1 });
  const nf = a.st.films_v3.get(f.id);
  assert.equal(nf.user_id, 'acc-1'); assert.equal(nf.created_at, T0); assert.equal(nf.dirty, 1); assert.equal(nf.t, 'Titel m550');
  await syncEenKeer({ lokaal: a.lokaal, server: s, cursors: a.cursors }, NU);
  assert.equal(s.tabellen.films.size, 1); assert.equal(s.tabellen.kijkbeurten.size, 1); assert.equal(s.tabellen.lijsten.size, 1); assert.equal(s.tabellen.voorkeuren.size, 1);
});

test('server geeft minder rijen per keer dan gevraagd (max_rows): overzetten ziet toch alles en overschrijft niets nieuwers', async () => {
  const s = nepServer({ user_id: 'acc-1', maxRijen: 300 }), aantal = 650, laatste = 'm' + aantal;
  // op de server 650 films; de laatste heeft daar een nieuwer cijfer dan het toestel kent
  const telefoon = nepToestel({ films_v3: Array.from({ length: aantal }, (_, i) => film('m' + (i + 1), { user_id: 'acc-1', rating: i === aantal - 1 ? 90 : 70, upd: 5 })) });
  await syncEenKeer({ lokaal: telefoon.lokaal, server: s, cursors: telefoon.cursors }, NU);
  assert.equal(s.tabellen.films.size, aantal);
  const pwa = nepToestel({ films_v3: [film(laatste, { rating: 40, upd: 1 })] });
  await adopteer({ lokaal: pwa.lokaal, server: s, kopie: kopieer() }, 'acc-1', NU);
  assert.equal(pwa.st.films_v3.size, aantal, 'alle films van de server, niet alleen de eerste 300');
  assert.equal(waarden(pwa.st.films_v3).find(f => f.key === laatste).rating, 90, 'de nieuwere versie van de server blijft');
});

test('account met gegevens: samenvoegen zonder verlies, server-gegevens blijven', async () => {
  const s = nepServer({ user_id: 'acc-1' });
  // eerst iets op de server zetten, zoals de iOS-app dat deed
  const telefoon = nepToestel({ films_v3: [film('m550', { user_id: 'acc-1', rating: 60, upd: 5 }), film('m13', { user_id: 'acc-1' })], logs: [log('m550', { user_id: 'acc-1', d: '2026-11-01' })], prefs: [{ id: uuid(), name: 'diensten', value: [8, 119], ...meta({ user_id: 'acc-1' }) }] });
  await syncEenKeer({ lokaal: telefoon.lokaal, server: s, cursors: telefoon.cursors }, NU);
  // dan de PWA met eigen lokale gegevens (deels dezelfde)
  const pwa = nepToestel({ films_v3: [film('m550', { rating: 90, upd: 9 }), film('m603')], logs: [log('m550', { d: '2026-11-01' }), log('m550', { d: '2026-12-01' })], prefs: [{ id: uuid(), name: 'diensten', value: [337], ...meta() }] });
  const uit = await adopteer({ lokaal: pwa.lokaal, server: s, kopie: kopieer() }, 'acc-1', NU);
  assert.equal(uit.samengevoegd, true);
  const films = waarden(pwa.st.films_v3);
  assert.deepEqual(films.map(f => f.key).sort(), ['m13', 'm550', 'm603']);
  const f550 = films.find(f => f.key === 'm550');
  assert.equal(f550.rating, 90, 'nieuwste upd wint'); assert.equal(f550.id, waarden(s.tabellen.films).find(r => r.key === 'm550').id, 'id van de server');
  assert.equal(pwa.st.logs.size, 2, 'dubbele kijkbeurt (zelfde datum, cijfer, moment) één keer');
  assert.deepEqual(waarden(pwa.st.prefs)[0].value.sort((a, b) => a - b), [8, 119, 337]);
  assert.ok(films.every(f => f.user_id === 'acc-1'));
  await syncEenKeer({ lokaal: pwa.lokaal, server: s, cursors: pwa.cursors }, NU);
  assert.equal(s.tabellen.films.size, 3); assert.equal(s.tabellen.kijkbeurten.size, 2);
  assert.equal(waarden(s.tabellen.films).find(r => r.key === 'm550').rating, 90);
});

test('kopie lukt niet (opslag vol): er verandert niets', async () => {
  const f = film('m1'), a = nepToestel({ films_v3: [f] });
  const uit = await adopteer({ lokaal: a.lokaal, server: nepServer(), kopie: { bewaar: async () => { throw new Error('QuotaExceededError') } } }, 'acc-1', NU);   // zoals in het echt: pas na het wachten
  assert.deepEqual(uit, { overgezet: 0, samengevoegd: false, fout: 'kopie' });
  assert.equal(a.st.films_v3.get(f.id).user_id, 'lokaal');
});

test('server offline: niets veranderd (de kopie is er wel)', async () => {
  const f = film('m1'), a = nepToestel({ films_v3: [f] }), s = nepServer(); s.zetOffline(true);
  await assert.rejects(adopteer({ lokaal: a.lokaal, server: s, kopie: kopieer() }, 'acc-1', NU));
  assert.equal(a.st.films_v3.get(f.id).user_id, 'lokaal');
});

test('de films hier zijn van iemand anders (zijn kopie ligt er nog): ze gaan niet mee met wie nu inlogt', async () => {
  const f = film('m1'), a = nepToestel({ films_v3: [f] }), { k, bewaar } = kopieer(); k.inhoud = { account: 'acc-anna', records: {} };
  const kopie = { bewaar, lees: async () => k.inhoud }, s = nepServer();
  assert.deepEqual(await adopteer({ lokaal: a.lokaal, server: s, kopie }, 'acc-bob', NU), { overgezet: 0, samengevoegd: false, fout: 'van-ander' });
  assert.deepEqual([k.inhoud.account, a.st.films_v3.get(f.id).user_id], ['acc-anna', 'lokaal'], 'alles blijft klaarstaan voor Anna');
  assert.equal((await adopteer({ lokaal: a.lokaal, server: s, kopie }, 'acc-anna', NU)).overgezet, 1);
});

test('een trage server houdt bewaren niet tegen, en wat je intussen bewaart gaat gewoon mee', async () => {
  const f = film('m1'), a = nepToestel({ films_v3: [f] }), s = nepServer(), haal = s.haal; let los; const wacht = new Promise(r => { los = r });
  s.haal = async (...x) => { await wacht; return haal(...x) };
  const over = adopteer({ lokaal: a.lokaal, server: s, kopie: kopieer() }, 'acc-1', NU); await new Promise(r => setTimeout(r, 5));
  await Promise.race([a.lokaal.rij(() => a.lokaal.schrijf({ films_v3: [{ ...f, rating: 90 }, film('m2')] })), new Promise((_, mis) => setTimeout(mis, 200, new Error('bewaren wacht op het internet')))]);
  los(); assert.equal((await over).overgezet, 2); assert.deepEqual(waarden(a.st.films_v3).map(r => [r.key, r.rating, r.user_id]), [['m1', 90, 'acc-1'], ['m2', 70, 'acc-1']]);
});

test('overzetten lukte eerst niet: een film die je intussen in je account logde, komt niet terug op je kijklijst', async () => {
  const s = nepServer({ user_id: 'acc-1' });   // op je andere toestel stond hij op de kijklijst
  s.zet('films', { id: uuid(), user_id: 'acc-1', key: 'm550', film_id: 550, custom: false, rating: null, watch: true, watch_at: 3, upd: 1, extra: {}, created_at: T0, updated_at: T0, deleted_at: null });
  const a = nepToestel({ films_v3: [film('m1', { watch: true, rating: null }), film('m550', { user_id: 'acc-1', rating: 90, upd: 9 })], logs: [log('m550', { user_id: 'acc-1', d: '2026-12-09', r: 90, at: 8 })] });
  const van = u => async st => (await a.lokaal.alle(st)).filter(r => r.user_id === u);
  await adopteer({ lokaal: { ...a.lokaal, alle: van('lokaal'), mijn: van('acc-1') }, server: s, kopie: kopieer() }, 'acc-1', NU);
  await syncEenKeer({ lokaal: a.lokaal, server: s, cursors: a.cursors }, NU);
  const daar = waarden(s.tabellen.films).find(r => r.key === 'm550'); assert.deepEqual([daar.watch, daar.rating, s.tabellen.kijkbeurten.size], [false, 90, 1]);
});

test('niets lokaal: niets te doen', async () => {
  assert.deepEqual(await adopteer({ lokaal: nepToestel().lokaal, server: nepServer(), kopie: kopieer() }, 'acc-1', NU), { overgezet: 0, samengevoegd: false });
});

test('samenVoorAccount: verwijderd lokaal gaat niet mee; tombstone op de server tegenover levend lokaal = lokaal wint', () => {
  const lok = { films_v3: [film('m1', { deleted_at: T0 }), film('m2')], logs: [], lists: [], prefs: [] };
  const srv = { films_v3: [{ ...film('m2', { user_id: 'acc-1', deleted_at: T0, dirty: 0 }) }], logs: [], lists: [], prefs: [] };
  const uit = samenVoorAccount(lok, srv, 'acc-1');
  assert.deepEqual(uit.films_v3.map(f => [f.key, !!f.deleted_at, f.dirty]), [['m2', false, 1]]);
});

test('kopieBesluit: 30 dagen wachten, dan alleen weg als het account minstens zoveel heeft', () => {
  const k = { at: NU, aantal: { films_v3: 10, logs: 20, lists: 2, prefs: 3 } };
  assert.equal(kopieBesluit(null, {}), 'geen');
  assert.equal(kopieBesluit(k, { films_v3: 10, logs: 20, lists: 2 }, NU + 29 * 864e5), 'wachten');
  assert.equal(kopieBesluit(k, { films_v3: 10, logs: 20, lists: 2 }, NU + 31 * 864e5), 'opruimen');
  assert.equal(kopieBesluit(k, { films_v3: 9, logs: 20, lists: 2 }, NU + 31 * 864e5), 'te-weinig');
});
