// Fase 2, blok S5: activiteit van vrienden (core/gedeeld/activiteit.js + features/vrienden/activiteit-logic.js):
// eerste pagina, 'Meer' verder na het laatste item zonder dubbele, opnieuw na VERS_MS, fouten, wie weg is na
// ontvrienden, per account. Geen netwerk: een nep-Supabase.
import { leegToestel } from './hulp/toestel.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }
};
mem.set('kb-account', JSON.stringify({ id: 'acc-a' }));

const { flags } = await import('../src/flags.js');
flags.accounts = true; flags.vrienden = true;
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
const ACT = await import('../src/features/vrienden/activiteit-logic.js');

const rij = (i, extra = {}) => ({
  soort: 'kijkbeurt', id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`, gebruikersnaam: i % 2 ? 'bob_kijkt' : 'els_prive',
  weergavenaam: i % 2 ? 'Bob' : 'Els', moment: new Date(Date.UTC(2026, 11, 12) - i * 60e3).toISOString(),
  film_key: 'm' + (100 + i), film_id: 100 + i, custom: false, t: null, r: 80, d: '2026-12-12', rev: null,
  lijst_naam: null, lijst_aantal: null, lijst_items: null, ...extra
});

// nep-Supabase met 70 items; overlap: de server geeft er een paar opnieuw (zoals bij gelijke momenten zou kunnen)
function nepClient({ fout = null, overlap = 0, aantal = 70 } = {}) {
  const alle = Array.from({ length: aantal }, (_, i) => rij(i));
  const db = { aanroepen: [], alle };
  return {
    db,
    rpc: async (naam, a) => {
      db.aanroepen.push(a);
      if (naam !== 'activiteit') return { data: null, error: { code: 'PGRST202' } };
      if (fout) return { data: null, error: fout };
      const na = a.voor_id ? Math.max(0, alle.findIndex(x => x.id === a.voor_id) + 1 - overlap) : 0;
      return { data: alle.slice(na, na + a.aantal), error: null };
    }
  };
}
const wacht = () => new Promise(r => setTimeout(r, 5));
const opnieuw = opts => { const c = nepClient(opts); zetClientVoorTest(c); ACT.vergeetActiviteit(); leegToestel(); return c };

test('naarItem: moment in ms, titel alleen bij eigen films, lijst met naam en aantal', () => {
  const a = ACT.naarItem(rij(1, { custom: true, t: 'Bobs film', rev: 'Mooi' }));
  assert.equal(a.moment, Date.UTC(2026, 11, 12) - 60e3);
  assert.equal(a.t, 'Bobs film'); assert.equal(a.rev, 'Mooi');
  assert.equal(ACT.naarItem(rij(2, { t: 'TMDB-titel hoort hier niet' })).t, '', 'TMDB-film: nooit een titel van de server');
  const l = ACT.naarItem(rij(3, { soort: 'lijst', film_key: null, film_id: null, lijst_naam: 'Zondag', lijst_aantal: 5, lijst_items: [{ id: 7 }, { id: 200000000001, t: 'Eigen' }, { id: 9 }] }));
  assert.equal(l.filmId, null); assert.equal(l.lijstNaam, 'Zondag'); assert.equal(l.lijstAantal, 5);
  assert.deepEqual(l.lijstItems.map(f => [f.id, f.custom, f.titel]), [[7, false, ''], [200000000001, true, 'Eigen'], [9, false, '']]);
});

test('eerste pagina, dan Meer: verder na het laatste item, tot de server niets meer heeft', async () => {
  const c = opnieuw();
  let n = 0; const klaar = () => n++;
  assert.equal(ACT.activiteitStand().stand, 'laden');
  ACT.laadActiviteit(klaar); ACT.laadActiviteit(klaar);   // tweede keer: loopt al
  await wacht();
  let s = ACT.activiteitStand();
  assert.equal(s.stand, 'ok'); assert.equal(s.items.length, 30); assert.equal(s.meer, true);
  assert.equal(c.db.aanroepen.length, 1);
  ACT.meerActiviteit(klaar); assert.equal(ACT.activiteitStand().laadtMeer, true);
  await wacht();
  assert.equal(c.db.aanroepen[1].voor_id, rij(29).id); assert.equal(c.db.aanroepen[1].voor_moment, rij(29).moment, 'cursor: precies de tijd van de server');
  ACT.meerActiviteit(klaar); await wacht();
  s = ACT.activiteitStand();
  assert.equal(s.items.length, 70); assert.equal(s.meer, false, 'een halve pagina: klaar');
  ACT.meerActiviteit(klaar); await wacht();
  assert.equal(c.db.aanroepen.length, 3, 'niet meer vragen als er niets meer is');
  ACT.laadActiviteit(klaar); await wacht();
  assert.equal(c.db.aanroepen.length, 3, 'binnen VERS_MS niet opnieuw');
  ACT.laadActiviteit(klaar, { opnieuw: true }); await wacht();
  assert.equal(c.db.aanroepen.length, 5); assert.equal(ACT.activiteitStand().items.length, 70, 'verversen: de lijst valt niet terug tot de eerste pagina');
});

test('een vriend haalt verderop iets weg of verbetert zijn cijfer: na het verversen zie je dat ook daar', async () => {
  const c = opnieuw(), alle = c.db.alle, ids = () => ACT.activiteitStand().items.map(a => a.id), stand = () => ACT.activiteitStand();
  ACT.laadActiviteit(() => {}); await wacht(); ACT.meerActiviteit(() => {}); await wacht(); assert.equal(stand().items.length, 60);
  const weg = alle.splice(45, 1)[0]; alle[50] = { ...alle[50], r: 20 }; ACT.laadActiviteit(() => {}, { opnieuw: true }); await wacht();
  assert.ok(!ids().includes(weg.id)); assert.equal(stand().items[50].r, 20); assert.ok(stand().items.length >= 60, 'de lijst valt niet terug'); assert.equal(new Set(ids()).size, ids().length);
  assert.equal(c.db.aanroepen.length, 4, 'met vijftig tegelijk: twee aanroepen voor zestig items');
  assert.equal(stand().meer, false); const n = stand().items.length, eind = alle.splice(-2); ACT.laadActiviteit(() => {}, { opnieuw: true }); await wacht();
  assert.equal(stand().items.length, n - 2, 'ook de allerlaatste twee'); assert.ok(eind.every(x => !ids().includes(x.id))); assert.equal(stand().meer, false);
});
test('lukt het verversen maar half, dan blijft de rest staan zoals hij was; en wat je intussen met Meer ophaalt ook', async () => {
  const c = opnieuw(), alle = c.db.alle, echt = c.rpc, stand = () => ACT.activiteitStand(); let keer = 0;
  ACT.laadActiviteit(() => {}); await wacht(); ACT.meerActiviteit(() => {}); await wacht(); alle.unshift(rij(-1));
  c.rpc = (n, a) => (++keer === 2 ? { data: null, error: { code: '500', message: 'stuk' } } : echt(n, a)); ACT.laadActiviteit(() => {}, { opnieuw: true }); await wacht();
  assert.equal(stand().items.length, 61); assert.equal(stand().items[0].id, rij(-1).id, 'het nieuwe staat er wel'); assert.equal(stand().fout, null); assert.equal(stand().meer, true);
});
test('dubbele items van de server: één keer', async () => {
  opnieuw({ overlap: 3 });
  ACT.laadActiviteit(() => {}); await wacht();
  ACT.meerActiviteit(() => {}); await wacht();
  const ids = ACT.activiteitStand().items.map(a => a.id);
  assert.equal(ids.length, 57); assert.equal(new Set(ids).size, 57);
  ACT.laadActiviteit(() => {}, { opnieuw: true }); await wacht(); const na = ACT.activiteitStand().items.map(a => a.id); assert.equal(na.length, 70); assert.equal(new Set(na).size, 70, 'ook na het verversen');
});

test('fouten: offline = fout; functie nog niet op de server = gewoon leeg', async () => {
  opnieuw({ fout: { code: '500', message: 'stuk' } });
  ACT.laadActiviteit(() => {}); await wacht();
  assert.equal(ACT.activiteitStand().stand, 'fout');
  opnieuw({ fout: { code: 'PGRST202' } });
  ACT.laadActiviteit(() => {}); await wacht();
  assert.deepEqual([ACT.activiteitStand().stand, ACT.activiteitStand().items.length], ['ok', 0]);
});

test('ontvrienden of blokkeren: zijn activiteit meteen weg; ander account begint leeg', async () => {
  const c = opnieuw();
  ACT.laadActiviteit(() => {}); await wacht();
  ACT.vergeetActiviteitVan('bob_kijkt');
  assert.ok(ACT.activiteitStand().items.every(a => a.gebruikersnaam !== 'bob_kijkt'));
  ACT.laadActiviteit(() => {}); await wacht();
  assert.equal(c.db.aanroepen.length, 2, 'daarna opnieuw ophalen');
  mem.set('kb-account', JSON.stringify({ id: 'acc-b' }));
  assert.equal(ACT.activiteitStand().stand, 'laden', 'ander account: niets van de vorige');
  mem.set('kb-account', JSON.stringify({ id: 'acc-a' }));
});

test('verversen: de verse pagina vooraan, en wat je met Meer had opgehaald erachter; alleen als die op elkaar aansluiten', () => {
  const maak = nrs => nrs.map(i => ACT.naarItem(rij(i))), ids = x => x.items.map(a => +a.id.slice(-3));
  const oud = { items: maak([1, 2, 3, 4, 5]), meer: true };
  assert.deepEqual(ids(ACT.metRest(maak([0, 1, 2]), true, oud)), [0, 1, 2, 3, 4, 5], 'één erbij');
  assert.deepEqual(ids(ACT.metRest(maak([1, 3, 4]), true, oud)), [1, 3, 4, 5], 'nummer 2 is weg');
  assert.deepEqual([ids(ACT.metRest(maak([0, 1, 2]), false, oud)), ACT.metRest(maak([0, 1, 2]), false, oud).meer], [[0, 1, 2], false], 'de server zegt dat er niets meer is: dan ook de staart weg');
  assert.deepEqual(ids(ACT.metRest(maak([-1, 0, 1, 2, 3].map(i => i + 100)), true, { items: maak([101, 102, 103, 104, 105]), meer: true })), [99, 100, 101, 102, 103], 'net zo ver als je was: alleen het verse, geen oude staart');
  const veel = ACT.metRest(maak([-3, -2, -1].map(i => i + 100)), true, oud); assert.deepEqual([veel.items.length, veel.meer], [3, true], 'sluit niet aan: alleen de verse');
  assert.deepEqual(ACT.metRest([], false, oud).items, [], 'niets meer te zien: ook de staart weg');
});

test('kijk je niet naar Vrienden, dan alleen ophalen wat er nog helemaal niet is; na een fout niet blijven vragen', async t => {
  const c = opnieuw(), echt = Date.now; let extra = 0; t.mock.method(Date, 'now', () => echt() + extra);
  ACT.laadActiviteit(() => {}, { eerste: true }); await wacht(); assert.equal(c.db.aanroepen.length, 1);
  extra = 10 * ACT.VERS_MS; ACT.laadActiviteit(() => {}, { eerste: true }); await wacht(); assert.equal(c.db.aanroepen.length, 1, 'oud, maar je kijkt niet');
  ACT.laadActiviteit(() => {}); await wacht(); assert.equal(c.db.aanroepen.length, 2);
  const f = opnieuw({ fout: { code: '500', message: 'stuk' } });
  for (let i = 0; i < 5; i++) { ACT.laadActiviteit(() => ACT.laadActiviteit(() => {})); await wacht() }
  assert.equal(f.db.aanroepen.length, 1, 'elke keer tekenen vroeg opnieuw: een lus zonder internet');
});
