// Het quizbeheer: wat een ander typt blijft tekst en netjes, uitloggen waarschuwt voor wat nog niet op de server staat, en daarna blijft er niets achter. Tegen
// een nagebootste server.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  F, L, V, beeld, begin, druk, drukZeker, el, foto, inGeheugen, inlog, internet, kiesFotos, klokOp, loop, nepTmdb, open, openWeek, rust, schoon, setSetting,
  staat, tekst, tikOp, typ, vijftien
} from './hulp/quizbeheerscherm.js';
import { antwoord } from './hulp/quizkaartjes.js';
import { mem } from './hulp/browser.js';
import { nepServer } from './hulp/nepserver.js';

const { META } = await import('../src/core/tmdb/meta.js'), { store } = await import('../src/core/store/index.js');
const { zetStil } = await import('../src/features/quizbeheer/stil.js'), sessie = await import('../src/core/sessie.js');
const { accountBlok } = await import('../src/features/account/screen.js'); await import('../src/features/quizbeheer/index.js');
let s, w; beforeEach(schoon);

// ---------- wat een ander typt ----------
/** Opmaak die uit een aanhalingsteken probeert te komen, en een scheldwoord. */
const KWAAD = '"><kwaad>', LELIJK = KWAAD + ' klootzak';
/** Op dit scherm staat de tekst wel, maar niet als opmaak, en zonder het scheldwoord. */
function veilig(scherm, html = beeld()) {
  assert.doesNotMatch(html, /<kwaad/, scherm); assert.doesNotMatch(html, /klootzak/, scherm); assert.match(html, /&quot;&gt;&lt;kwaad&gt;/, scherm);
}

test('namen, berichten, bioscopen en titels van anderen komen nooit als opmaak in beeld, en zonder scheldwoorden', async () => {
  ({ s, w } = await begin('2027-01-20', '21:00', { speel: true })); const [sanne, bo] = w.deelnemers; sanne.weergavenaam = bo.weergavenaam = LELIJK;
  META.set(101, { t: KWAAD, ot: KWAAD }); await openWeek(w); veilig('de voorlopige stand'); staat('k•••••••');
  await tikOp('qbSpelers', w.id); veilig('iedereen'); await tikOp('qbSpeler', w.id + '/sanne'); veilig('een speler');
  await druk('qbUitsluiten'); veilig('uitsluiten'); await typ('input', { id: 'qb-reden', value: KWAAD });
  s.stuk = () => 'voor'; await druk('qbUitsluiten'); veilig('uitsluiten lukt niet'); s.stuk = null; await druk('qbUitsluiten'); veilig('uitgesloten');
  await druk('qbTerugzetten'); klokOp('2027-01-21', '12:01'); await L.laadWeek(w.id);
  s.vulIn(w, { bioscoop: LELIJK, film_id: 101, film2_id: 101 }); s.schrijf(w, LELIJK, undefined, 101);
  await L.laad(); await openWeek(w); veilig('de prijs'); staat('k••••••• schreef je');
  await open('quizBeheer'); veilig('het overzicht'); staat('schreef je');
});
test('de vragen en de films: wat er staat is tekst, ook als Claude er opmaak in zette', async () => {
  ({ s, w } = await begin('2027-01-17', '14:00')); const kern = w.vragen[0]; META.set(101, { t: KWAAD, ot: KWAAD });
  Object.assign(kern, { vraag: `Wat is ${KWAAD}?`, antwoorden: [1, 2, 3, 4].map(n => KWAAD + n), bron: 'https://voorbeeld.example/' + KWAAD, film_id: 101 });
  await openWeek(w);
  await tikOp('qbVragen', w.id); veilig('de vragen'); await tikOp('qbVraag', w.id + '/0'); veilig('een vraag');
  nepTmdb(s, { 101: KWAAD, 301: KWAAD }); await tikOp('qbFilms', w.id); for (let i = 0; i < 4; i++) await loop(300);
  for (const html of [el('#qb-vakken').children[0].innerHTML, el('#qb-keuze').innerHTML]) veilig('films', html);
  // intussen veranderde er op een ander toestel iets: ook wat daar staat, komt in beeld
  V.zetVeld(w.id, 1, 'vraag', 'Hier iets anders?'); w.vragen[1] = { ...w.vragen[1], vraag: KWAAD + 'daar', antwoorden: [1, 2, 3, 4].map(n => KWAAD + 'a' + n) };
  w.vragen[0] = { ...kern, antwoorden: [1, 2, 3, 4].map(n => KWAAD + 'b' + n), bron: KWAAD + 'c' }; await loop(5000); await open('qbVragen', { id: w.id });
  for (const x of ['daar', 'a1', 'b1', 'c']) assert.ok(beeld().includes('&lt;kwaad&gt;' + x), x); veilig('wat er daar staat'); await druk('qbNieuwste');
  // en wat je plakt: de vraag, de antwoorden, een niveau dat niet bestaat, en de tekst zelf als je die wilt aanpassen
  const geplakt = `Vraag 1: ${KWAAD}v\n${['A', 'B', 'C', 'D'].map(l => `${l}: ${KWAAD}${l}`).join('\n')}\nNiveau: ${KWAAD}n\n${KWAAD}over`;
  await open('qbPlak', { id: w.id, tekst: '' }); await typ('input', { id: 'qb-tekst', value: geplakt }); await loop(600);
  const gelezen = el('#qb-gelezen').innerHTML; veilig('plakken', gelezen); for (const x of ['v', 'A', 'D', 'n']) assert.ok(gelezen.includes('&lt;kwaad&gt;' + x), x);
  await open('qbPlak', { id: w.id, tekst: geplakt }); veilig('de geplakte tekst');
  klokOp('2027-01-20', '21:00'); await openWeek(w); veilig('nakijken'); await tikOp('qbNakijk', w.id + '/1'); veilig('een vraag nakijken');
});

// ---------- uitloggen ----------
let kwijt, nu = 'acc-a'; const servers = { 'acc-a': nepServer({ user_id: 'acc-a' }), 'acc-b': nepServer({ user_id: 'acc-b' }) };
const nepSb = {
  geefClient: () => s.client, bijAfgemeld: fn => { kwijt = fn; return () => {} }, ruimSessie() {}, bestaatNog: async () => null, sessieVan: async () => null,
  logUit: async () => ({ ok: true })
};
const logIn = id => { nu = id; return af(sessie.naInloggen({ id, email: id + '@voorbeeld.example' })) };
/** Wachten op iets dat ook langs de opslag gaat, terwijl de nagebootste klok loopt. */
async function af(belofte) {
  let klaar = false; const uit = belofte.finally(() => { klaar = true }); while (!klaar) { await loop(20); await new Promise(r => setImmediate(r)) } return uit;
}
const TYPT = ['kb-quizvragen', 'kb-quizfilms', 'kb-quizstil'];
/** Ook als hetzelfde account weer inlogt, begint het beheer opnieuw. */
function leeg(later) {
  inlog('acc-a'); assert.deepEqual([L.stand().beheer, L.heleWeek(w.id), F.filmsVan(later.id), V.werkStand(later.id).fout, inGeheugen.size], [null, null, [], null, 0]);
}
const VRAAG = { vraag: 'Wie is de dader?', a0: 'De butler', a1: 'De kok', a2: 'De baron', a3: 'De hond', goed: 1, filmId: 101, bron: 'De aftiteling', niveau: 'moeilijk' };
/** Laurens is overal mee bezig: een vraag en een film die niet bewaard konden worden, kaartjes, en een berichtje dat hij wegklikte. */
async function bezig() {
  ({ s, w } = await begin('2027-01-21', '12:01', { speel: true })); await af(store.init());
  await af(sessie.startSessie({ laad: async () => nepSb, server: () => servers[nu] })); await logIn('acc-a'); await L.laad();
  const later = s.weken[1]; s.stuk = naam => (naam === 'quiz_zet' ? 'voor' : null);
  await L.laadWeek(later.id); for (const [veld, x] of Object.entries(VRAAG)) V.zetVeld(later.id, 0, veld, x);
  await open('qbFilms', { id: later.id }); await tikOp('qbFilm', 101); await loop(5000); zetStil('b1'); assert.ok(V.werkStand(later.id).fout);
  s.stuk = null; await L.laadWeek(w.id); s.vulIn(w); await openWeek(w); await kiesFotos(foto(1)); await drukZeker('qbStuurBeelden'); await rust(200);
  await druk('qbAndere'); await kiesFotos(foto(2));   // één die al verstuurd is, en één die nog moet
  assert.deepEqual([F.filmsVan(later.id), inGeheugen.size, ...TYPT.map(k => mem.has(k))], [[101], 2, true, true, true]); return later;
}
test('uitgelogd: niets van het beheer in het geheugen of op het toestel', async () => {
  const later = await bezig(); await af(sessie.uitloggen({ toch: true }));
  assert.deepEqual(TYPT.map(k => mem.has(k)), [false, false, false]); leeg(later);
});
test('een berichtje dat niet aankwam is na het uitloggen ook vergeten: hetzelfde bericht is later gewoon een nieuw bericht', async () => {
  await bezig(); const p = s.huidige(w), eerst = async () => { s.log.length = 0; await antwoord(p, 'Welke dag?'); return s.log[0] };
  s.stuk = naam => (naam === 'quiz_stuur' ? 'voor' : null); await eerst(); s.stuk = null; assert.equal(await eerst(), 'quiz_beheer_week', 'zonder uitloggen kijkt hij eerst');
  s.stuk = naam => (naam === 'quiz_stuur' ? 'voor' : null); await antwoord(p, 'Hoe laat?'); s.stuk = null; await af(sessie.uitloggen({ toch: true }));
  await logIn('acc-a'); await L.laad(); await openWeek(w); s.log.length = 0; await antwoord(p, 'Hoe laat?'); assert.equal(s.log[0], 'quiz_stuur');
  await af(sessie.uitloggen({ toch: true }));
});
test('de sessie kwijt: wat Laurens typte wacht op dit toestel op hem, maar logt er een ander in, dan gaat het weg', async () => {
  let later = await bezig(); const vraag = () => V.vraagLijst(later.id)[0]?.vraag; kwijt(); await loop(5000); leeg(later); assert.ok(mem.has('kb-quizvragen'));
  await logIn('acc-a'); await L.laad(); await L.laadWeek(later.id); assert.deepEqual([vraag(), F.filmsVan(later.id)], [VRAAG.vraag, [101]], 'het is er nog');
  await store.films.put({ key: 'm13', id: 13, t: 'Film 13', custom: false, rating: 70, watch: false, logs: [] }); await af(store.syncNu()); kwijt();
  await logIn('acc-b'); assert.deepEqual(TYPT.map(k => mem.has(k)), [false, false, false]); await af(sessie.uitloggen({ toch: true }));
});
/** Ingelogd, met een week waar nog geen vragen en films voor zijn (tenzij o iets anders zegt), en alles van de films zelf al verstuurd. */
async function ingelogd(o) {
  ({ s, w } = await begin('2027-01-17', '18:00', { films: [], vragen: [], ...o })); await af(store.init());
  await af(sessie.startSessie({ laad: async () => nepSb, server: () => servers[nu] })); await logIn('acc-a'); await af(store.syncNu());
  await L.laad(); await L.laadWeek(w.id);
}
/** Een hele vraag en een film die niet bewaard konden worden. */
async function wachtend() {
  await ingelogd(); s.stuk = () => 'voor'; for (const [veld, x] of Object.entries(VRAAG)) V.zetVeld(w.id, 0, veld, x);
  F.wissel(w.id, 101, () => {}); await loop(5000);
}
test('uitloggen probeert vragen en films eerst nog te versturen, en waarschuwt als dat niet lukt', async () => {
  await wachtend(); assert.deepEqual(await af(sessie.uitloggen()), { nietVerstuurd: 2 }); assert.equal(sessie.ingelogd().id, 'acc-a');
  const blok = tekst(accountBlok({ uitWaarschuwing: 2 })); assert.match(blok, /2 wijzigingen staan nog niet op je account/); assert.match(blok, /Toch uitloggen/);
  s.stuk = null; assert.deepEqual(await af(sessie.uitloggen()), { ok: true }); assert.deepEqual([w.vragen[0]?.vraag, w.films], [VRAAG.vraag, [101]]);
});
test('uitloggen met vragen die wachten: zonder internet, of met een server die niets zegt, sta je niet eindeloos te wachten', async () => {
  await wachtend(); s.log.length = 0; await internet(false); assert.deepEqual(await af(sessie.uitloggen()), { nietVerstuurd: 2 }); assert.deepEqual(s.log, []);
  await internet(true); s.stuk = null; s.wacht = () => new Promise(() => {}); const t = Date.now();
  assert.deepEqual(await af(sessie.uitloggen({ wacht: 1000 })), { nietVerstuurd: 2 }); assert.ok(Date.now() - t < 1500);
  assert.deepEqual(await af(sessie.uitloggen({ toch: true, wacht: 1000 })), { ok: true }); assert.deepEqual(TYPT.map(k => mem.has(k)), [false, false, false]);
});
test('alles gewist: wat nog wachtte is hier weg, en komt niet vanzelf terug', async () => {
  await wachtend(); assert.deepEqual(await af(sessie.wisAllesAccount()), { ok: true }); await loop(5 * 60_000);
  assert.deepEqual(TYPT.map(k => mem.has(k)), [false, false, false]); s.stuk = null; await loop(5 * 60_000); assert.deepEqual([w.films, w.vragen], [[], []]);
});
test('uitloggen: een halve vraag telt ook mee, en wacht er niets dan vraagt het de quiz niets', async () => {
  await ingelogd(); s.log.length = 0; V.zetVeld(w.id, 0, 'vraag', 'Wie is de'); await loop(1000);
  assert.deepEqual(await af(sessie.uitloggen()), { nietVerstuurd: 1 }); V.haalWeg(w.id, 0); await rust(); assert.deepEqual(s.log, []);
  assert.deepEqual(await af(sessie.uitloggen()), { ok: true }); assert.deepEqual(s.log, []);
});
test('uitloggen maakt een hele lijst op de server niet kleiner: je hoort dat er nog iets wacht', async () => {
  await ingelogd({ films: [101, 102, 103, 104, 105], vragen: vijftien() }); const daar = () => [w.vragen.length, w.films.length];
  s.stuk = () => 'voor'; await V.haalWeg(w.id, 2); F.wissel(w.id, 101, () => {}); await rust(200); s.stuk = null;
  assert.deepEqual(await af(sessie.uitloggen()), { nietVerstuurd: 2 }); assert.deepEqual(daar(), [15, 5]);
  assert.deepEqual(await af(sessie.uitloggen({ toch: true })), { ok: true }); assert.deepEqual(daar(), [15, 5]);
});
test('klopt er een vraag niet, dan zegt de waarschuwing welke. Kan het aan het internet liggen, dan is hij zoals bij je films', async () => {
  const zegt = zin => { const blok = tekst(accountBlok({ uitWaarschuwing: 1 })); assert.ok(blok.includes(zin), blok) };
  const gewoon = '1 wijziging staat nog niet op je account (geen internet?). Log je nu uit, dan ben je die kwijt.';
  await ingelogd(); const mis = { ...VRAAG, a0: 'Een antwoord dat veel te lang is om er bij te passen' };
  for (const [veld, x] of Object.entries(mis)) V.zetVeld(w.id, 0, veld, x); await loop(5000);
  assert.deepEqual(await af(sessie.uitloggen()), { nietVerstuurd: 1 });
  zegt('1 wijziging staat nog niet op je account. Vraag 1 voor de filmquiz klopt nog niet. Log je nu uit, dan ben je die wijziging kwijt.');
  setSetting('taal', 'en');
  zegt("1 change isn't on your account yet. Question 1 for the film quiz is not right yet. If you log out now, you'll lose that change."); setSetting('taal', 'nl');
  await internet(false); zegt(gewoon); await internet(true); zegt('Vraag 1 voor de filmquiz');
  s.stuk = () => 'voor'; V.zetVeld(w.id, 0, 'a0', 'De butler'); await loop(5000); zegt(gewoon);   // nu ligt het niet meer aan de vraag
});
/** Wat vanzelf gaat, is er zo. Ook de rest van het beheer moet daarvoor eerst geladen zijn. */
const stuurt = async () => { for (let i = 0; i < 50 && !(w.vragen.length && w.films.length); i++) { await loop(0); await new Promise(r => setImmediate(r)) } };
test('was je je sessie kwijt, dan gaat wat nog wachtte vanzelf mee zodra je weer inlogt', async () => {
  await wachtend(); kwijt(); await loop(5000); s.stuk = null; await logIn('acc-a'); await stuurt();
  assert.deepEqual([w.vragen[0]?.vraag, w.films, TYPT.map(k => mem.has(k))], [VRAAG.vraag, [101], [false, false, false]]);
});
test('logt een ander op dit toestel uit, dan blijft staan wat er van jou nog wacht', async () => {
  await wachtend(); kwijt(); await loop(5000); s.stuk = null; await logIn('acc-b'); assert.deepEqual(await af(sessie.uitloggen()), { ok: true });
  assert.deepEqual([w.vragen, w.films], [[], []], 'een ander stuurt het niet'); await logIn('acc-a'); await stuurt();
  assert.deepEqual([w.vragen[0]?.vraag, w.films], [VRAAG.vraag, [101]]);
});
test('log je zelf uit, dan blijft er ook niets staan als een ander tabblad daar net iets eerder mee klaar was', async () => {
  await wachtend(); const gewoon = nepSb.logUit; nepSb.logUit = async () => { mem.delete('kb-account'); return { ok: true } };
  const uit = await af(sessie.uitloggen({ toch: true })); nepSb.logUit = gewoon;
  assert.deepEqual([uit, ...TYPT.map(k => mem.has(k))], [{ ok: true }, false, false, false]);
});
