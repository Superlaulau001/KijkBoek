// De database van de server is teruggezet naar een backup (docs/terugzetten.md). Wat er na de backup bij kwam, is de server dan kwijt, maar op de
// toestellen staat het nog, als 'verstuurd'. Het moet vanzelf terugkomen, en wat je toen weghaalde moet weg blijven. Nep-server, geen netwerk.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { syncEenKeer } from '../src/core/store/sync.js';
import { stuk, inGat } from '../src/core/store/teruggezet.js';
import { nepServer, nepToestel } from './hulp/nepserver.js';

const MIN = 60e3, DAG = 864e5;
/** Een server en toestellen met dezelfde klok. */
function begin(aantal = 1) {
  const srv = nepServer(); let klok = Date.parse('2026-12-10T12:00:00Z');
  const toestel = Array.from({ length: aantal }, () => nepToestel());
  const w = {
    srv, toestel, verder: ms => { klok += ms; srv.zetKlok(klok) },
    async ronde(t, opties) { w.verder(6 * MIN); return syncEenKeer({ lokaal: t.lokaal, server: srv, cursors: t.cursors }, klok, opties) },
    basis: () => ({ user_id: 'acc-1', created_at: new Date(klok).toISOString(), updated_at: new Date(klok).toISOString(), deleted_at: null, dirty: 1 }),
    film(t, n, rating) { const oud = [...t.st.films_v3.values()].find(r => r.key === 'm' + n); const f = { ...(oud || { id: crypto.randomUUID(), key: 'm' + n, film_id: n, t: 'Film ' + n, custom: false, watch: false }), ...w.basis(), rating, upd: klok }; t.st.films_v3.set(f.id, f); return f },
    log(t, n, rev) { const l = { id: crypto.randomUUID(), film_key: 'm' + n, d: '2026-12-10', r: 70, rev, at: klok, openbaar: false, ...w.basis() }; t.st.logs.set(l.id, l); return l },
    weg(t, s, r) { const nu = new Date(klok).toISOString(); t.st[s].set(r.id, { ...t.st[s].get(r.id), deleted_at: nu, updated_at: nu, dirty: 1 }) }
  };
  return w;
}
const films = m => [...m.values()].filter(r => !r.deleted_at).map(r => r.key + '=' + r.rating).sort().join(' ');
const reviews = m => [...m.values()].filter(r => !r.deleted_at).map(r => r.rev).sort().join(', ');

test('na het terugzetten komt alles van na de backup terug, en wat je weghaalde blijft weg', async () => {
  const w = begin(), [t] = w.toestel;
  w.film(t, 1, 70); const oud = w.film(t, 2, 80), eerste = w.log(t, 1, 'van voor de backup'); await w.ronde(t); await w.ronde(t);
  const b = w.srv.backup(), van = w.srv.nu(); w.verder(MIN);
  w.film(t, 1, 90); w.film(t, 3, 60); w.log(t, 3, 'van na de backup'); w.weg(t, 'films_v3', oud); await w.ronde(t); w.weg(t, 'logs', eerste); await w.ronde(t); await w.ronde(t);
  w.verder(60 * MIN); w.srv.zetTerug(b);
  assert.equal(films(w.srv.tabellen.films), 'm1=70 m2=80', 'de server is weer van vannacht');
  await w.ronde(t);   // het merk staat er nog niet: hier mag niets ouder worden
  assert.equal(films(t.st.films_v3), 'm1=90 m3=60'); assert.equal(reviews(t.st.logs), 'van na de backup');
  w.srv.zetMerk(van); await w.ronde(t);
  for (const m of [t.st.films_v3, w.srv.tabellen.films]) assert.equal(films(m), 'm1=90 m3=60');
  for (const m of [t.st.logs, w.srv.tabellen.kijkbeurten]) assert.equal(reviews(m), 'van na de backup');
  assert.ok([...Object.values(t.st)].every(m => [...m.values()].every(r => !r.dirty)), 'alles is verstuurd');
  const keer = w.srv.keerGestuurd; await w.ronde(t); await w.ronde(t);
  assert.equal(w.srv.keerGestuurd, keer, 'één keer opnieuw versturen is genoeg');
});

test('ook als het toestel daarna 85 dagen niet synct', async () => {
  const w = begin(), [t] = w.toestel;
  w.film(t, 1, 70); await w.ronde(t); await w.ronde(t); const b = w.srv.backup(), van = w.srv.nu();
  w.verder(MIN); w.film(t, 2, 80); await w.ronde(t); await w.ronde(t);
  w.srv.zetTerug(b); w.srv.zetMerk(van); w.verder(85 * DAG); await w.ronde(t);
  for (const m of [t.st.films_v3, w.srv.tabellen.films]) assert.equal(films(m), 'm1=70 m2=80');
});

test('twee toestellen: de laatste wijziging telt, welk toestel ook het eerst opengaat', async () => {
  for (const volgorde of [[0, 1], [1, 0]]) {
    const w = begin(2), [a, b] = w.toestel;
    for (const n of [1, 2, 3]) w.film(a, n, 50); await w.ronde(a); await w.ronde(b); await w.ronde(a);
    const kopie = w.srv.backup(), van = w.srv.nu(); w.verder(MIN);
    w.film(a, 1, 60); w.film(a, 2, 60); w.film(a, 3, 60); await w.ronde(a); await w.ronde(b);   // b kent de versies van a
    w.film(b, 1, 90); w.weg(b, 'films_v3', [...b.st.films_v3.values()].find(r => r.key === 'm2')); await w.ronde(b, { heel: false });   // a heeft dit nog niet gezien
    w.srv.zetTerug(kopie); w.srv.zetMerk(van);
    for (let k = 0; k < 3; k++) for (const i of volgorde) await w.ronde(w.toestel[i]);
    for (const m of [a.st.films_v3, b.st.films_v3, w.srv.tabellen.films]) assert.equal(films(m), 'm1=90 m3=60', 'volgorde ' + volgorde);
  }
});

/** Een ramp over de hele tabel films: stuk(rij, tijd) → de rij zoals hij wordt, of null als hij weg is. → het stukje tijd waarin het gebeurde */
function ramp(w, stuk) {
  const T = w.srv.tabellen.films, van = w.srv.nu(); w.verder(1);
  for (const [id, r] of [...T]) { const updated_at = w.srv.nu(), s = stuk(r, updated_at); if (s) T.set(id, { ...s, updated_at }); else T.delete(id); w.verder(1) }
  return { van, tot: w.srv.nu() };
}
/** De opdrachten 'herstellen' en 'terughalen' uit docs/terugzetten.md, op de nep-server. (De SQL zelf loopt tools/backup-proef.mjs na.) */
const uitKopie = (w, b, wel) => { for (const [id, h] of b.rijen.films) if (wel(w.srv.tabellen.films.get(id))) { w.verder(1); w.srv.zet('films', { ...h, updated_at: w.srv.nu() }) } };

for (const [soort, stuk] of [['verkeerde cijfers', r => ({ ...r, rating: 10 })], ['als verwijderd gemarkeerd', (r, nu) => ({ ...r, deleted_at: nu })]])
  test(`${soort}, en een telefoon haalde dat al op: uit de kopie ernaast komt het goed, met alles terugzetten niet`, async () => {
    for (const hoe of ['ernaast', 'alles']) {
      const w = begin(), [t] = w.toestel;
      w.film(t, 1, 70); w.film(t, 2, 80); await w.ronde(t); await w.ronde(t); const b = w.srv.backup(), van = w.srv.nu(); w.verder(60 * MIN);
      const mis = ramp(w, stuk); await w.ronde(t); assert.notEqual(films(t.st.films_v3), 'm1=70 m2=80', 'de telefoon heeft de schade');
      w.verder(60 * MIN); w.film(t, 3, 40); await w.ronde(t);   // en er wordt gewoon doorgewerkt
      if (hoe === 'ernaast') uitKopie(w, b, r => r && r.updated_at >= mis.van && r.updated_at <= mis.tot); else { w.srv.zetTerug(b); w.srv.zetMerk(van) }
      for (let k = 0; k < 3; k++) await w.ronde(t);
      for (const m of [t.st.films_v3, w.srv.tabellen.films]) {
        if (hoe === 'ernaast') assert.equal(films(m), 'm1=70 m2=80 m3=40');
        else assert.doesNotMatch(films(m), /m1=70|m2=80/, 'de telefoon stuurt de schade weer op: daarom staat in het draaiboek dat dit niet mag');
      }
    }
  });

test('rijen echt weg uit één tabel: terughalen uit de kopie, en wat er na de kopie bij kwam of veranderde sturen de telefoons', async () => {
  const w = begin(2), [a, c] = w.toestel;
  w.film(a, 1, 70); w.film(a, 2, 80); await w.ronde(a); await w.ronde(c); await w.ronde(a); const b = w.srv.backup(), van = w.srv.nu(); w.verder(60 * MIN);
  w.film(a, 2, 90); w.film(a, 3, 40); await w.ronde(a); w.verder(60 * MIN); ramp(w, () => null); await w.ronde(a); await w.ronde(c);
  w.srv.zetMerk(van); uitKopie(w, b, r => !r);
  for (let k = 0; k < 3; k++) for (const t of [c, a]) await w.ronde(t);
  for (const m of [a.st.films_v3, c.st.films_v3, w.srv.tabellen.films]) assert.equal(films(m), 'm1=70 m2=90 m3=40');
});

test('het merk telt alleen als het aan staat; is de tijd van de backup niet te lezen, dan gaat alles van ervoor mee', () => {
  assert.equal(stuk(null), null); assert.equal(stuk({ aan: false, waarde: '2026-12-10T03:00:00Z', at: '2026-12-10T20:00:00+00:00' }), null);
  const g = stuk({ aan: true, waarde: '2026-12-10 03:00+01', at: '2026-12-10T20:00:00.5+00:00' });
  assert.deepEqual(g, { van: '2026-12-10T02:00:00.000Z', tot: '2026-12-10T20:00:00.5+00:00' });
  const r = updated_at => ({ dirty: 0, updated_at });
  assert.equal(inGat(r('2026-12-10T01:59:59.9+00:00'), g), false); assert.equal(inGat(r('2026-12-10T02:00:01+00:00'), g), true);
  assert.equal(inGat(r('2026-12-10T20:00:00.6+00:00'), g), false); assert.equal(inGat({ ...r('2026-12-10T12:00:00+00:00'), dirty: 1 }, g), false, 'die gaat al mee');
  assert.equal(inGat(r('2020-01-01T00:00:00+00:00'), stuk({ aan: true, waarde: 'vannacht', at: g.tot })), true);
});

test('cursors kwijt en op een ander toestel is alles gewist: de oude films gaan hier ook weg, wat nog niet verstuurd was blijft', async () => {
  const w = begin(), [t] = w.toestel;
  w.film(t, 1, 70); w.log(t, 1, 'oud'); await w.ronde(t); await w.ronde(t);
  w.verder(MIN); await w.srv.wisAlles(); w.verder(MIN); w.film(t, 5, 80); t.cursorMap.clear();
  const uit = await w.ronde(t);
  assert.equal(films(t.st.films_v3), 'm5=80'); assert.equal(reviews(t.st.logs), ''); assert.equal(films(w.srv.tabellen.films), 'm5=80');
  assert.equal(uit.gewist, true, 'het scherm hoort dat er iets weg is');
  assert.equal((await w.ronde(t)).gewist, false);
});
