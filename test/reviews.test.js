// Fase 2, blok S4: openbare reviews. Sync-vorm van 'openbaar', de keuze bij het schrijven (features/reviews/logic.js),
// reviews van anderen onder een film (pagina's, vrienden apart) en de eenmalige vraag over je oude reviews.
// Geen netwerk: een nep-Supabase. core/store draait op de reserve-opslag (localStorage in het geheugen).
import { test, before } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }
};
mem.set('kb-account', JSON.stringify({ id: 'acc-a' }));
mem.set('kb-docs', JSON.stringify([
  { key: 'm1', id: 1, t: 'Oud', rating: 80, logs: [{ d: '2026-01-01', r: 80, rev: 'Oude review', at: 1 }] },
  { key: 'm2', id: 2, t: 'Zonder tekst', rating: 60, logs: [{ d: '2026-01-02', r: 60, rev: '', at: 2 }] },
  { key: 'm3', id: 3, t: 'Al gekozen', rating: 40, logs: [{ d: '2026-01-03', r: 40, rev: 'Bewust privé', at: 3, openbaar: false, openbaarGekozen: true }] }
]));
mem.set('kb-fix-rw1', '1'); mem.set('kb-instellingen', '{}'); mem.set('kb-provlist', '[]');

const { flags } = await import('../src/flags.js');
flags.accounts = true; flags.vrienden = true; flags.reviews = true;
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
const { store } = await import('../src/core/store/index.js');
const { naarServer, vanServer, controleer } = await import('../src/core/store/servervorm.js');
const { vergeetProfiel, laadProfiel } = await import('../src/core/gedeeld/profiel.js');
const R = await import('../src/features/reviews/logic.js');

before(async () => { const r = await store.init(); assert.equal(r.filmsOk, true) });

const review = (i, extra = {}) => ({ id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`, gebruikersnaam: 'kijker_' + i,
  weergavenaam: 'Kijker ' + i, r: 70, rev: 'Tekst ' + i, d: '2026-12-01', created_at: new Date(Date.UTC(2026, 11, 1) - i * 1000).toISOString(), ...extra });

// nep-Supabase: een profiel (of niet), en reviews_van_film met 3 van vrienden en 45 van anderen onder m550
function nepClient({ profiel = { gebruikersnaam: 'film_fan', weergavenaam: 'Anna', openbaar: true, reviews_gevraagd: false }, reviewsFout = null, overlap = 0 } = {}) {
  const db = { profiel, reviewsFout, aanroepen: [] };
  const vrienden = [1, 2, 3].map(i => review(i)), anderen = Array.from({ length: 45 }, (_, i) => review(100 + i));
  return {
    db,
    from: () => ({
      select: () => ({ maybeSingle: async () => ({ data: db.profiel ? { ...db.profiel } : null, error: null }) }),
      update: w => ({ eq: () => ({ select: () => ({ maybeSingle: async () => {
        db.aanroepen.push('update:' + Object.keys(w).sort().join(','));
        Object.assign(db.profiel, w); return { data: { ...db.profiel }, error: null };
      } }) }) })
    }),
    rpc: async (naam, a) => {
      db.aanroepen.push(naam + ':' + JSON.stringify(a));
      if (naam !== 'reviews_van_film') return { data: null, error: { code: 'PGRST202' } };
      if (db.reviewsFout) return { data: null, error: db.reviewsFout };
      const bron = a.film_key === 'm550' ? (a.vrienden ? vrienden : anderen) : [];
      const na = a.voor_id ? Math.max(0, bron.findIndex(x => x.id === a.voor_id) + 1 - overlap) : 0;   // overlap: server geeft er een paar opnieuw
      return { data: bron.slice(na, na + a.aantal), error: null };
    }
  };
}
const wacht = () => new Promise(r => setTimeout(r, 5));
const opnieuw = opts => { const c = nepClient(opts); zetClientVoorTest(c); vergeetProfiel(); R.vergeetAlles(); return c };

test('sync: openbaar is een kolom; zonder openbaar (oudere app) gaat hij niet mee', () => {
  const rec = { id: '11111111-1111-4111-8111-111111111111', film_key: 'm1', d: '2026-12-01', r: 80, rev: 'x', at: 1, openbaar: true, openbaarGekozen: true };
  const rij = naarServer('logs', rec);
  assert.equal(rij.openbaar, true); assert.deepEqual(rij.extra, { openbaarGekozen: true });
  assert.equal(vanServer('logs', rij).openbaar, true);
  assert.equal(vanServer('logs', { ...rij, openbaar: false }).openbaar, false, 'false blijft false');
  assert.ok(!('openbaar' in naarServer('logs', { ...rec, openbaar: undefined })), 'niet meegestuurd: de server houdt zijn waarde');
  assert.deepEqual(controleer('logs', { ...rij, openbaar: 'ja' }), ['openbaar']);
  assert.deepEqual(controleer('logs', rij), []);
});

test('keuze: bestaande review volgt openbaar; zonder tekst de standaard; zonder profiel nooit openbaar', async () => {
  opnieuw();
  assert.equal(R.keuzeVan({ rev: 'x', openbaar: true }), true);
  assert.equal(R.keuzeVan({ rev: 'x' }), false, 'oude review: privé');
  assert.equal(R.keuzeVan({ rev: '  ' }), undefined);
  assert.equal(R.keuzeVan(null), undefined);
  assert.equal(R.toonOpenbaar({}), false, 'profiel nog onbekend: privé tonen');
  await laadProfiel();
  assert.equal(R.toonOpenbaar({}), true, 'met profiel: standaard openbaar');
  assert.equal(R.toonOpenbaar({ openbaar: false }), false);
  assert.deepEqual(R.keuzeVelden({ rev: 'Mooi' }), { openbaar: true, openbaarGekozen: true });
  assert.deepEqual(R.keuzeVelden({ rev: 'Mooi', openbaar: false }), { openbaar: false, openbaarGekozen: true });
  assert.deepEqual(R.keuzeVelden({ rev: '' }), {}, 'geen tekst: niets veranderen');
  flags.reviews = false;
  assert.deepEqual(R.keuzeVelden({ rev: 'Mooi' }), {}, 'vlag uit: niets meesturen');
  flags.reviews = true;

  opnieuw({ profiel: null });
  assert.equal(await R.kanOpenbaar(), 'geen-profiel');
  assert.equal(R.toonOpenbaar({ openbaar: true }), false, 'zonder profiel nooit openbaar');
  assert.deepEqual(R.keuzeVelden({ rev: 'Mooi', openbaar: true }), { openbaar: false, openbaarGekozen: true });
  opnieuw();
  assert.equal(await R.kanOpenbaar(), 'ja');
});

test('onder een film: vrienden en anderen apart, per pagina, zonder dubbele', async () => {
  const c = opnieuw();
  let n = 0; const klaar = () => n++;
  assert.equal(R.onderFilm('m550', klaar).laadt, true);
  await wacht();
  let s = R.onderFilm('m550', klaar);
  assert.equal(s.vrienden.length, 3); assert.equal(s.anderen.length, 20); assert.equal(s.meer, true); assert.equal(s.fout, null);
  assert.ok(n >= 2, 'klaar() na elk deel');
  R.meerOnderFilm('m550', klaar); assert.equal(R.onderFilm('m550').laadtMeer, true);
  await wacht();
  R.meerOnderFilm('m550', klaar); await wacht();
  s = R.onderFilm('m550');
  assert.equal(s.anderen.length, 45); assert.equal(new Set(s.anderen.map(x => x.id)).size, 45);
  R.meerOnderFilm('m550', klaar); await wacht();
  s = R.onderFilm('m550');
  assert.equal(s.meer, false, 'een halve pagina: klaar');
  const laatste = JSON.parse(c.db.aanroepen.filter(a => a.startsWith('reviews_van_film')).at(-1).split(/:(.*)/s)[1]);
  assert.equal(laatste.voor_id, review(139).id, 'verder na de laatste review die er al was');
  assert.equal(c.db.aanroepen.filter(a => a.includes('"vrienden":true')).length, 1, 'vrienden maar één keer');
});

test('het filmscherm en Alle reviews vragen tegelijk, en twee schermen je profiel: allebei horen ze het', async () => {
  const c = opnieuw(), gehoord = []; const film = () => gehoord.push('film'), alle = () => gehoord.push('alle');
  R.vriendenOnder('m550', film); R.onderFilm('m550', alle); await wacht();
  assert.deepEqual([...new Set(gehoord)].sort(), ['alle', 'film']); assert.equal(c.db.aanroepen.length, 2, 'vrienden en anderen, elk één keer');
  gehoord.length = 0; R.zorgVoorProfiel(film); R.zorgVoorProfiel(alle); await wacht(); assert.deepEqual(gehoord, ['film', 'alle']);
});

test('onder een film: komt een review twee keer binnen, dan staat hij er één keer', async () => {
  opnieuw({ overlap: 2 });
  R.onderFilm('m550'); await wacht();
  R.meerOnderFilm('m550'); await wacht();
  const s = R.onderFilm('m550');
  assert.equal(s.anderen.length, 38); assert.equal(new Set(s.anderen.map(x => x.id)).size, 38);
});

test('onder een film: niet bij eigen films of als het uit staat; functie nog niet op de server = geen fout', async () => {
  opnieuw();
  assert.equal(R.onderFilm('m200000000001'), null, 'eigen film (id per persoon)');
  flags.reviews = false; assert.equal(R.onderFilm('m550'), null); flags.reviews = true;
  opnieuw({ reviewsFout: { code: 'PGRST202' } });
  R.onderFilm('m550'); await wacht();
  assert.equal(R.onderFilm('m550').fout, null);
  opnieuw({ reviewsFout: { code: '500', message: 'stuk' } });
  R.onderFilm('m550'); await wacht();
  assert.ok(R.onderFilm('m550').fout, 'echte fout wel melden');
});

test('eenmalige vraag: alleen oude reviews met tekst, niet wat je zelf koos; daarna niet meer', async () => {
  const c = opnieuw();
  await laadProfiel();
  assert.equal(R.aantalOudeReviews(), 1);
  assert.equal(R.vraagNodig(), true);
  const r = await R.beantwoordVraag(true);
  assert.deepEqual(r, { ok: true, n: 1 });
  const l1 = store.films.get('m1').logs[0], l3 = store.films.get('m3').logs[0];
  assert.equal(l1.openbaar, true); assert.equal(l1.openbaarGekozen, true);
  assert.equal(l3.openbaar, false, 'bewust privé blijft privé');
  assert.equal(store.films.get('m2').logs[0].openbaar, undefined, 'zonder tekst niets');
  assert.ok(c.db.aanroepen.includes('update:reviews_gevraagd'));
  assert.equal(R.vraagNodig(), false);
});

test('eenmalige vraag: nee verandert geen reviews', async () => {
  const c = opnieuw();
  await store.films.put({ key: 'm4', id: 4, t: 'Nog een', rating: 50, logs: [{ d: '2026-01-04', r: 50, rev: 'Ook oud', at: 4 }] });
  await laadProfiel();
  assert.equal(R.vraagNodig(), true);
  assert.deepEqual(await R.beantwoordVraag(false), { ok: true, n: 0 });
  assert.equal(store.films.get('m4').logs[0].openbaar, undefined);
  assert.equal(c.db.profiel.reviews_gevraagd, true);
  assert.equal(R.vraagNodig(), false);
});

test('eenmalige vraag: ja terwijl de server hapert: je reviews zijn dan al openbaar, dus niet zeggen dat het niet lukte', async () => {
  const c = opnieuw(), van = c.from;
  const oud = (key, at) => store.films.put({ key, id: +key.slice(1), t: 'Film ' + key, rating: 50, logs: [{ d: '2026-01-05', r: 50, rev: 'Nog een oude', at }] });
  await oud('m5', 5); await laadProfiel(); const n = R.aantalOudeReviews();
  c.from = () => ({ ...van(), update: () => ({ eq: () => ({ select: () => ({ maybeSingle: async () => ({ data: null, error: { message: 'Failed to fetch' } }) }) }) }) });
  assert.deepEqual(await R.beantwoordVraag(true), { ok: true, n }); assert.equal(store.films.get('m5').logs[0].openbaar, true);
  await oud('m6', 6); assert.ok((await R.beantwoordVraag(false)).fout, 'bij nee is er nog niets gebeurd: dan wel');
});

test('gestart zonder internet: een openbare review blijft openbaar als je alleen je cijfer aanpast, en een nieuwe is voorlopig privé', async () => {
  opnieuw(); assert.equal(R.profielBekend(), false);
  assert.equal(R.toonOpenbaar({ openbaar: true }), true);
  assert.deepEqual(R.keuzeVelden({ rev: 'Mooi', openbaar: true }), { openbaar: true, openbaarGekozen: true });
  assert.deepEqual(R.keuzeVelden({ rev: 'Mooi' }), { openbaar: false }, 'niet gekozen: de eenmalige vraag komt nog');
  assert.deepEqual(R.keuzeVelden({ rev: 'Mooi', openbaar: false }), { openbaar: false, openbaarGekozen: true });
});

test('onder een film na een fout: opnieuw openen vraagt het opnieuw, en na een mislukte Meer blijft de knop', async () => {
  const c = opnieuw({ reviewsFout: { code: '500', message: 'stuk' } }), aantal = () => c.db.aanroepen.length;
  R.onderFilm('m550'); await wacht(); assert.ok(R.onderFilm('m550').fout);
  const n = aantal(); R.verversOnder('m550'); R.vriendenOnder('m550'); await wacht(); assert.equal(aantal(), n, 'het filmscherm blijft niet vragen');
  c.db.reviewsFout = null; R.verversOnder('m550', { naFout: true }); R.onderFilm('m550'); await wacht();
  let s = R.onderFilm('m550'); assert.deepEqual([s.fout, s.anderen.length, s.meer], [null, 20, true]);
  c.db.reviewsFout = { code: '500', message: 'stuk' }; R.meerOnderFilm('m550'); await wacht();
  s = R.onderFilm('m550'); assert.ok(s.fout); assert.deepEqual([s.anderen.length, s.meer], [20, true]);
  c.db.reviewsFout = null; R.meerOnderFilm('m550'); await wacht();
  s = R.onderFilm('m550'); assert.deepEqual([s.fout, s.anderen.length], [null, 40]);
});
