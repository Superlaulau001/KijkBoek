// Fase 2, blok S6b/S6c: woordfilter (maskeren bij het tonen), zelf verborgen TMDB-reviews (6-maandenregel), melden
// (controle, seintje aan de beheerder alleen bij een nieuwe melding), verborgen TMDB-reviews van de beheerder,
// geschorst, beheer (één keer vragen, besluit en daarna opnieuw ophalen), verborgen chatberichten.
// Geen netwerk: een nep-Supabase die de serverfuncties van migratie 15 en 16 nadoet.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }
};
mem.set('kb-account', JSON.stringify({ id: 'acc-a' }));

const { flags } = await import('../src/flags.js');
flags.accounts = true; flags.vrienden = true; flags.melden = true;
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
const { maskeer, heeftScheldwoord, LIJSTEN } = await import('../src/core/moderatie/woordfilter.js');
const V = await import('../src/core/moderatie/verborgen.js');
const { DAG } = await import('../src/core/tmdb/bewaar.js');
const C = await import('../src/core/gedeeld/chat.js');
const { leesSein } = await import('../src/core/gedeeld/live.js');
const M = await import('../src/features/melden/logic.js');
const B = await import('../src/features/beheer/logic.js');

function nepServer({ beheerder = false, geschorst = false, offline = false, verborgenTmdb = [], meldAntwoord = true, meldFout = null } = {}) {
  const db = { aanroepen: [], mails: 0, offline, open: [
    { soort: 'review', doel: 'k1', film_id: null, gebruikersnaam: 'bob_kijkt', aantal: 3, redenen: ['haat'], toelichtingen: ['gemeen'], eerste: '2026-12-20T10:00:00Z', verborgen: true, geschorst: false, inhoud: 'gemene tekst' },
    { soort: 'profiel', doel: 'u2', film_id: null, gebruikersnaam: 'carla_c', aantal: 1, redenen: ['spam'], toelichtingen: [], eerste: '2026-12-21T10:00:00Z', verborgen: false, geschorst: true, inhoud: 'Carla' }
  ], overzicht: [
    { soort: 'schorsing', doel: 'u9', gebruikersnaam: 'dirk_d', sinds: '2026-12-21T09:00:00Z', reden: null, inhoud: 'Dirk', film_id: null },
    { soort: 'review', doel: 'k7', gebruikersnaam: 'els_e', sinds: '2026-12-20T09:00:00Z', reden: 'beheer', inhoud: 'weg ermee', film_id: null }
  ] };
  const rpc = async (naam, a) => {
    db.aanroepen.push([naam, a]);
    const ok = data => ({ data, error: null });
    if (naam === 'meld') return meldFout ? { data: null, error: { code: 'P0001', message: meldFout } } : ok(meldAntwoord);
    if (db.offline && naam.startsWith('ben_ik_')) throw new TypeError('Failed to fetch');
    if (naam === 'ben_ik_geschorst') return ok(geschorst);
    if (naam === 'ben_ik_beheerder') return ok(beheerder);
    if (naam === 'open_meldingen') return beheerder ? ok(db.open) : { data: null, error: { code: 'P0001', message: 'geen-toegang' } };
    if (naam === 'handel_af') { db.open = db.open.filter(m => !(m.soort === a.soort && m.doel === a.doel)); return ok(1) }
    if (naam === 'hef_schorsing_op') { db.overzicht = db.overzicht.filter(o => o.gebruikersnaam !== a.naam || o.soort !== 'schorsing'); return ok(!db.nietGelukt) }
    if (naam === 'moderatie_overzicht') return beheerder ? ok(db.overzicht) : { data: null, error: { code: 'P0001', message: 'geen-toegang' } };
    if (naam === 'maak_zichtbaar') { db.overzicht = db.overzicht.filter(o => !(o.soort === a.soort && o.doel === a.doel)); return ok(true) }
    return { data: null, error: { code: 'PGRST202' } };
  };
  const functions = { invoke: async naam => { db.aanroepen.push(['functie:' + naam]); db.mails += 1; return { data: { ok: true }, error: null } } };
  const from = tabel => ({ select: () => ({ in: async (kol, ids) => { db.aanroepen.push([tabel, ids]); return { data: ids.filter(id => verborgenTmdb.includes(id)).map(review => ({ review })), error: null } } }) });
  return { db, client: { rpc, functions, from } };
}
const wacht = (ms = 5) => new Promise(r => setTimeout(r, ms));
const aanroepen = (s, naam) => s.db.aanroepen.filter(x => x[0] === naam);
function opnieuw(opts) { const s = nepServer(opts); zetClientVoorTest(s.client); M.vergeetMelden(); B.vergeetBeheer(); return s }

test('woordfilter: scheldwoorden gemaskeerd, gewone filmtekst heel', () => {
  assert.equal(maskeer('Wat een kankerlijer'), 'Wat een k••••••••••');
  assert.equal(maskeer('Fucking goed!'), 'F•••••• goed!');
  assert.equal(maskeer('Die hoeren en die SHIT'), 'Die h••••• en die S•••');
  assert.equal(maskeer('Kutfilm.'), 'K••••••.');
  assert.equal(maskeer('die klootzakken'), 'die k••••••••••');
  for (const heel of ['Een film over kanker en kankeronderzoek', "Hitler en de nazi's in Downfall", 'Mooie kleren', 'Mongol (2007)', 'Shitake en Scunthorpe', 'De kutsu… nee, het kostuum'])
    assert.equal(maskeer(heel), heel, heel);
  assert.equal(maskeer(''), ''); assert.equal(maskeer(null), null);
  assert.ok(heeftScheldwoord('shit')); assert.ok(!heeftScheldwoord('kanker'));
});

test('woordfilter: per woord vergelijken geeft precies hetzelfde als zoeken met een lookbehind (dat kan niet op iOS 16.0)', () => {
  const { OVERAL, HEEL, VOOR, ACHTER, UITGANG, UITZONDERING } = LIJSTEN, w = '\\p{L}\\p{N}', lijst = a => [...a].sort((x, y) => y.length - x.length).join('|');
  const kaal = x => x.normalize('NFD').replace(/\p{M}/gu, '');   // é = e: even lang, dus een plek in de kale tekst is dezelfde plek in de echte
  const oud = new RegExp(`[${w}]*(?:${lijst(OVERAL)})[${w}]*|(?<![${w}])(?:${lijst(VOOR)})(?:${lijst(ACHTER)})(?![${w}])|(?<![${w}])(?:${lijst(HEEL)})(?:${UITGANG.join('|')})?(?![${w}])`, 'giu');
  const zo = tekst => { let uit = tekst; for (const m of kaal(tekst).matchAll(oud)) if (!UITZONDERING.includes(m[0].toLowerCase())) uit = uit.slice(0, m.index + 1) + '•'.repeat(m[0].length - 1) + uit.slice(m.index + m[0].length); return uit };
  const stukken = [...OVERAL, ...HEEL, ...VOOR, ...ACHTER, ...UITGANG, ...UITZONDERING, 'film', 'é', 'ß', '7', '-', '_', ' ', ' ', '.', '👍', "'", 'De', 'KUT'];
  let toeval = 7; const kies = () => stukken[(toeval = (toeval * 1103515245 + 12345) % 2147483648) % stukken.length];
  for (let i = 0; i < 20000; i++) {
    const tekst = Array.from({ length: 1 + (i % 7) }, kies).join('');
    if (/knikker|snigger/i.test(tekst)) continue;   // een gewoon woord dat hier per ongeluk ontstaat
    assert.equal(maskeer(tekst), zo(tekst), tekst);
  }
});

test('zelf verborgen TMDB-reviews: onder kb-t-, en na 180 dagen weer zichtbaar', () => {
  const nu = Date.UTC(2026, 11, 21);
  V.verberg('5f1a2b3c4d5e6f7a8b9c0d1e', nu);
  assert.ok(V.isVerborgen('5f1a2b3c4d5e6f7a8b9c0d1e', nu));
  assert.ok(!V.isVerborgen('000000000000000000000000', nu));
  assert.equal(JSON.parse(mem.get('kb-t-verborgen')).at, nu, 'met ophaaldatum: valt onder core/tmdb/bewaar.js');
  assert.ok(!V.isVerborgen('5f1a2b3c4d5e6f7a8b9c0d1e', nu + 181 * DAG), 'na 6 maanden vergeten');
  assert.equal(V.aantalVerborgen(nu), 1);
});

test('melden: eerst een reden, toelichting hooguit 500 tekens; gelukt = seintje aan de beheerder', async () => {
  const s = opnieuw();
  assert.deepEqual(await M.verstuurMelding({ soort: 'review', doel: 'k1', reden: null }), { fout: 'kies-reden' });
  assert.deepEqual(await M.verstuurMelding({ soort: 'review', doel: 'k1', reden: 'haat', toelichting: 'x'.repeat(501) }), { fout: 'te-lang' });
  assert.equal(aanroepen(s, 'meld').length, 0, 'niets naar de server');
  assert.deepEqual(await M.verstuurMelding({ soort: 'review', doel: 'k1', reden: 'haat', toelichting: '  gemeen  ' }), { ok: true, nieuw: true });
  assert.deepEqual(aanroepen(s, 'meld')[0][1], { soort: 'review', doel: 'k1', reden: 'haat', toelichting: 'gemeen', film_id: null });
  await wacht();
  assert.equal(s.db.mails, 1, 'de mailfunctie is aangeroepen');
});

test('melden: een lijst van een ander (migratie 23), met het id van de lijst', async () => {
  const s = opnieuw();
  assert.deepEqual(await M.verstuurMelding({ soort: 'lijst', doel: 'a1000000-0000-4000-8000-000000000001', reden: 'haat' }), { ok: true, nieuw: true });
  assert.deepEqual(aanroepen(s, 'meld')[0][1], { soort: 'lijst', doel: 'a1000000-0000-4000-8000-000000000001', reden: 'haat', toelichting: null, film_id: null });
  const { SOORTEN } = await import('../src/core/gedeeld/moderatie.js');
  assert.ok(SOORTEN.includes('lijst'));
});

test('melden: al gemeld = geen nieuw seintje; fout van de server komt terug; uit zonder vlag', async () => {
  let s = opnieuw({ meldAntwoord: false });
  assert.deepEqual(await M.verstuurMelding({ soort: 'profiel', doel: 'bob_kijkt', reden: 'spam' }), { ok: true, nieuw: false });
  await wacht(); assert.equal(s.db.mails, 0);
  s = opnieuw({ meldFout: 'jezelf' });
  assert.deepEqual(await M.verstuurMelding({ soort: 'profiel', doel: 'anna', reden: 'spam' }), { fout: 'jezelf' });
  flags.melden = false;
  assert.equal(M.meldenAan(), false);
  assert.deepEqual(await M.verstuurMelding({ soort: 'profiel', doel: 'bob', reden: 'spam' }), { fout: 'niet-beschikbaar' });
  flags.melden = true;
});

test('TMDB-reviews: zelf verborgen meteen weg, die van de beheerder na één vraag aan de server', async () => {
  const s = opnieuw({ verborgenTmdb: ['bbbbbbbbbbbbbbbbbbbbbbbb'] });
  V.verberg('5f1a2b3c4d5e6f7a8b9c0d1e');   // hier zelf verbergen: anders hangt deze test af van de vorige
  const ids = ['5f1a2b3c4d5e6f7a8b9c0d1e', 'bbbbbbbbbbbbbbbbbbbbbbbb', 'cccccccccccccccccccccccc'];
  let herteken = 0;
  let weg = M.tmdbVerborgen(ids, () => { herteken += 1 });
  assert.deepEqual([...weg], ['5f1a2b3c4d5e6f7a8b9c0d1e'], 'je eigen verborgen review meteen');
  await wacht();
  assert.equal(herteken, 1);
  weg = M.tmdbVerborgen(ids, () => { herteken += 1 });
  assert.deepEqual([...weg].sort(), ['5f1a2b3c4d5e6f7a8b9c0d1e', 'bbbbbbbbbbbbbbbbbbbbbbbb']);
  assert.equal(aanroepen(s, 'tmdb_verborgen').length, 1, 'niet nog eens gevraagd');
});

test('geschorst: één keer gevraagd, hertekenen als het zo is', async () => {
  const s = opnieuw({ geschorst: true });
  let herteken = 0;
  assert.equal(M.isGeschorst(() => { herteken += 1 }), false, 'nog niet bekend');
  await wacht();
  assert.equal(herteken, 1);
  assert.equal(M.isGeschorst(() => {}), true);
  assert.equal(aanroepen(s, 'ben_ik_geschorst').length, 1);
});

test('geschorst en daarna opgeheven, terwijl de app open bleef: de melding verdwijnt, en intussen knippert er niets (keuring van 29 december 2026, 100)', async () => {
  let is = true, keer = 0, n = 0; const h = () => { n++ };
  opnieuw(); zetClientVoorTest({ rpc: async naam => { if (naam === 'ben_ik_geschorst') keer++; return { data: is, error: null } } });
  M.isGeschorst(h); await wacht(); assert.deepEqual([M.isGeschorst(h), n, keer], [true, 1, 1]);
  is = false; M.isGeschorst(h); await wacht(); assert.deepEqual([M.isGeschorst(h), keer], [true, 1], 'niet bij elke keer tekenen vragen');
  const was = M.NOG_EENS.ms; M.NOG_EENS.ms = 0; assert.equal(M.isGeschorst(h), true, 'tot het antwoord er is, blijft de melding staan'); await wacht(); M.NOG_EENS.ms = was;
  assert.deepEqual([M.isGeschorst(h), n, keer], [false, 2, 2], 'en dan is hij weg, met één keer opnieuw tekenen');
});

test('een TMDB-review die beheer verborg, is ook weg voor wie rondkijkt zonder account (keuring van 29 december 2026, 103)', async () => {
  opnieuw(); mem.delete('kb-account'); const gevraagd = [];
  zetClientVoorTest({
    rpc: async () => ({ data: null, error: { code: '42501', message: 'permission denied' } }),
    from: tabel => ({ select: kol => ({ in: async (k, ids) => { gevraagd.push([tabel, kol, k]); return { data: ids.filter(i => i[0] === 'b').map(review => ({ review })), error: null } } }) })
  });
  const ids = ['b'.repeat(24), 'c'.repeat(24)]; let n = 0;
  assert.deepEqual([...M.tmdbVerborgen(ids, () => { n++ })], []); await wacht();
  assert.deepEqual([n, [...M.tmdbVerborgen(ids, () => {})]], [1, ['b'.repeat(24)]]); assert.deepEqual(gevraagd, [['tmdb_verborgen', 'review', 'review']]);
  mem.set('kb-account', JSON.stringify({ id: 'acc-a' }));
});

test('geschorst en beheerder: na een fout (offline) later opnieuw gevraagd, niet bij elke keer tekenen', async () => {
  const s = opnieuw({ geschorst: true, beheerder: true, offline: true });
  let herteken = 0;
  const h = () => { herteken += 1 };
  M.isGeschorst(h); B.isBeheerder(h); await wacht();
  assert.equal(M.isGeschorst(h), false); assert.equal(B.isBeheerder(h), false);
  assert.equal(aanroepen(s, 'ben_ik_geschorst').length, 1, 'na de fout niet meteen nog eens');
  assert.equal(aanroepen(s, 'ben_ik_beheerder').length, 1);
  s.db.offline = false;
  M.NA_FOUT.ms = 0;   // de wachttijd is voorbij
  M.isGeschorst(h); B.isBeheerder(h); await wacht();
  assert.equal(M.isGeschorst(h), true); assert.equal(B.isBeheerder(h), true);
  assert.equal(herteken, 2, 'allebei hertekend toen het antwoord ja was');
  assert.equal(aanroepen(s, 'ben_ik_geschorst').length, 2); assert.equal(aanroepen(s, 'ben_ik_beheerder').length, 2);
  M.isGeschorst(h); B.isBeheerder(h);
  assert.equal(aanroepen(s, 'ben_ik_geschorst').length, 2, 'gelukt: daarna niet meer gevraagd');
  M.NA_FOUT.ms = 60_000;
});

test('beheer: niets voor wie geen beheerder is', async () => {
  const s = opnieuw({ beheerder: false });
  assert.equal(B.isBeheerder(() => {}), false);
  await wacht();
  assert.equal(B.isBeheerder(() => {}), false);
  assert.equal(aanroepen(s, 'ben_ik_beheerder').length, 1, 'één keer gevraagd');
});

test('beheer: meldingen ophalen, besluit, daarna opnieuw ophalen; schorsing opheffen op gebruikersnaam', async () => {
  const s = opnieuw({ beheerder: true });
  let herteken = 0;
  B.isBeheerder(() => { herteken += 1 }); await wacht();
  assert.equal(B.isBeheerder(() => {}), true); assert.equal(herteken, 1);
  assert.equal(B.meldingenStand().stand, 'laden');
  await B.laadMeldingen(() => {});
  const st = B.meldingenStand();
  assert.equal(st.stand, 'ok'); assert.equal(st.lijst.length, 2);
  assert.deepEqual({ ...st.lijst[0], eerste: 0 }, { soort: 'review', doel: 'k1', filmId: null, gebruikersnaam: 'bob_kijkt', aantal: 3, redenen: ['haat'],
    toelichtingen: ['gemeen'], eerste: 0, verborgen: true, geschorst: false, inhoud: 'gemene tekst', gemeld: null });
  assert.deepEqual(await B.besluit('review:k1', 'laten', () => {}), { ok: true });
  assert.deepEqual(aanroepen(s, 'handel_af')[0][1], { soort: 'review', doel: 'k1', besluit: 'laten' });
  assert.equal(B.meldingenStand().lijst.length, 1, 'opnieuw opgehaald');
  assert.deepEqual(await B.besluit('profiel:u2', 'opheffen', () => {}), { ok: true });
  assert.deepEqual(aanroepen(s, 'hef_schorsing_op')[0][1], { naam: 'carla_c' });
  assert.deepEqual(await B.besluit('bestaat:niet', 'laten', () => {}), { fout: 'ongeldig' });
});

test('beheer: overzicht van geschorst en verborgen; opheffen en terugzetten', async () => {
  const s = opnieuw({ beheerder: true });
  assert.equal(B.overzichtStand().stand, 'laden');
  await B.laadOverzicht(() => {});
  const st = B.overzichtStand();
  assert.equal(st.stand, 'ok'); assert.equal(st.lijst.length, 2);
  assert.deepEqual({ ...st.lijst[1], sinds: 0 }, { soort: 'review', doel: 'k7', gebruikersnaam: 'els_e', sinds: 0, reden: 'beheer', inhoud: 'weg ermee', filmId: null });
  assert.deepEqual(await B.besluitOverzicht('schorsing:u9', 'opheffen', () => {}), { ok: true });
  assert.deepEqual(aanroepen(s, 'hef_schorsing_op')[0][1], { naam: 'dirk_d' });
  assert.deepEqual(await B.besluitOverzicht('review:k7', 'terugzetten', () => {}), { ok: true });
  assert.deepEqual(aanroepen(s, 'maak_zichtbaar')[0][1], { soort: 'review', doel: 'k7' });
  assert.equal(B.overzichtStand().lijst.length, 0, 'opnieuw opgehaald');
  assert.equal(aanroepen(s, 'open_meldingen').length, 2, 'en de open meldingen ook');
  assert.deepEqual(await B.besluitOverzicht('bestaat:niet', 'opheffen', () => {}), { fout: 'ongeldig' });
});

// Keuring 29 december 2026, nummer 47: schorsen verbergt ook het profiel, maar opheffen zet het niet terug (twee keuzes, zie beheer_overzicht.test.sql)
test("beheer: is na het opheffen van een schorsing het profiel nog verborgen, dan zegt de app dat, en niet alleen 'Afgehandeld'", async () => {
  const s = opnieuw({ beheerder: true }), profiel = (doel, gebruikersnaam) => ({ soort: 'profiel', doel, gebruikersnaam, sinds: '2026-12-21T09:00:00Z', reden: 'beheer', inhoud: 'Dirk', film_id: null });
  s.db.overzicht.push(profiel('u9', 'dirk_d')); await B.ververs(() => {});
  assert.deepEqual(await B.besluitOverzicht('schorsing:u9', 'opheffen', () => {}), { ok: true, nogVerborgen: true });
  assert.deepEqual(await B.besluitOverzicht('profiel:u9', 'terugzetten', () => {}), { ok: true });
  s.db.open[1].verborgen = true; await B.ververs(() => {}); assert.deepEqual(await B.besluit('profiel:u2', 'opheffen', () => {}), { ok: true, nogVerborgen: true }, 'ook bij een open melding');
  s.db.open[1].verborgen = false; s.db.overzicht.push(profiel('u5', 'iemand_anders')); await B.ververs(() => {}); assert.deepEqual(await B.besluit('profiel:u2', 'opheffen', () => {}), { ok: true }, 'het profiel van een ander telt niet');
});

test('beheer: een besluit terwijl de lijst nog laadt: daarna toch opnieuw; een schorsing die er niet meer is, is niet Afgehandeld', async () => {
  const s = opnieuw({ beheerder: true });
  await B.ververs(() => {}); assert.deepEqual([aanroepen(s, 'open_meldingen').length, aanroepen(s, 'moderatie_overzicht').length], [1, 1]);
  const a = B.laadMeldingen(() => {}), b = B.laadMeldingen(() => {}); await Promise.all([a, b]); assert.equal(aanroepen(s, 'open_meldingen').length, 2, 'tekenen vraagt niet dubbel');
  const c = B.laadMeldingen(() => {}), d = B.ververs(() => {}); await Promise.all([c, d]); assert.equal(aanroepen(s, 'open_meldingen').length, 4, 'na een besluit wel');
  s.db.nietGelukt = true;
  assert.deepEqual(await B.besluit('profiel:u2', 'opheffen', () => {}), { fout: 'niet-gevonden' }); assert.equal(aanroepen(s, 'open_meldingen').length, 5);
  assert.equal(B.meldingenStand().bezig, null);
});

test('toelichting: een geplakte tab wordt een spatie, een nieuwe regel blijft', () => {
  assert.deepEqual(M.controleerToelichting(' een\ttwee\r\ndrie\u0000 '), { tekst: 'een twee\ndrie' });
  assert.deepEqual(M.controleerToelichting('\t'), { tekst: null }); assert.deepEqual(M.controleerToelichting('x'.repeat(501)), { fout: 'te-lang' });
});

test('beheer: een gemelde TMDB-review opzoeken in de reviews van de film (zonder HTML, ingekort)', async () => {
  const id = 'a'.repeat(24), paginas = [];
  const haal = async (pad, { page }) => {
    paginas.push(page);
    return page === 1 ? { total_pages: 2, results: [{ id: 'b'.repeat(24), content: 'x' }] }
      : { total_pages: 2, results: [{ id, author: 'kijker', author_details: { name: 'Kim' }, content: '<b>Goed</b>\n\n' + 'z'.repeat(700) }] };
  };
  const r = await B.zoekTmdbReview(550, id, haal);
  assert.deepEqual(paginas, [1, 2]);
  assert.equal(r.stand, 'ok'); assert.equal(r.a, 'Kim');
  assert.ok(r.c.startsWith('Goed zzz')); assert.ok(r.c.endsWith('…')); assert.equal(r.c.length, 601);
  assert.deepEqual(await B.zoekTmdbReview(550, 'c'.repeat(24), async () => ({ total_pages: 1, results: [] })), { stand: 'weg' });
  assert.deepEqual(B.tmdbReviewStand({ doel: id, filmId: null }, () => {}), { stand: 'weg' }, 'zonder film: niets op te zoeken');
});

test('chat: verborgen berichten en het seintje daarvoor', () => {
  assert.equal(C.naarBericht({ id: 'x', volgnr: 1, tekst: '', verborgen: true }).verborgen, true);
  assert.equal(C.naarGesprek({ id: 'g', laatste_volgnr: 4, laatste_verborgen: true }).laatste.verborgen, true);
  assert.deepEqual(leesSein({ event: 'verborgen', payload: { g: 'g1', v: 4 } }), { soort: 'verborgen', gesprek: 'g1', volgnr: 4 });
});
