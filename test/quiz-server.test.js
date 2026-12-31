// core/gedeeld/quiz.js en quizbeheer.js: van het antwoord van de server naar de vormen van de app, met een nagebootste server.
import { mem } from './hulp/browser.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
mem.set('kb-account', JSON.stringify({ id: 'acc-a' }));
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
const Q = await import('../src/core/gedeeld/quiz.js'), B = await import('../src/core/gedeeld/quizbeheer.js');

const roep = []; let antwoord = {}, stuk = {}, bak = {};
zetClientVoorTest({
  rpc: async (naam, args) => { roep.push([naam, args]); return stuk[naam] ? { data: null, error: { code: 'P0001', message: stuk[naam] } } : { data: antwoord[naam] ?? null, error: null } },
  storage: { from: naam => ({ download: async pad => ({ data: bak[naam + '/' + pad] ?? null, error: bak[naam + '/' + pad] ? null : { statusCode: '404', message: 'weg' } }),
    upload: async (pad, blob, opt) => { roep.push(['upload', naam, pad, opt]); return { error: stuk.upload ? { statusCode: stuk.upload } : null } } }) }
});
const tijden = { open_op: '2027-01-10T12:00:00+00:00', dicht_op: '2027-01-10T22:59:00+00:00', films_op: '2027-01-11T11:00:00+00:00', start_op: '2027-01-13T19:00:00+00:00', uitslag_op: '2027-01-14T11:00:00+00:00', sluit_op: '2027-01-14T22:59:00+00:00' };
const T = s => Date.parse(s);

test('de stand: alles in milliseconden, en wat er niet is blijft null', async () => {
  antwoord.quiz_stand = { nu: '2027-01-10T12:05:00.123456+00:00', aan: true, max: 250, minimum: 5, films_nodig: 50,
    mij: { profiel: true, geschorst: false, beheerder: false, gezien: 31, akkoord: false, weer_vanaf: null },
    quiz: { id: 'q1', maandag: '2027-01-11', genre: 'sciencefiction', ...tijden, bezet: 143, spelers: null, afgezegd: null, meedoen: true, uitgesloten: null, gesprek: 'g1', films: ['603', 157336], punten: { punten: 1486, goed: 12, van: 15 },
      uitslag: { top: [{ plek: 1, gebruikersnaam: null, weergavenaam: null, punten: 1932, goed: 14, jij: false }], plek: 23, gewonnen: false, van: 131 } },
    volgende: [{ id: 'q2', maandag: '2027-01-18', genre: 'horror', ...tijden, kaartjes: false }], prijs: { id: 'p1', gesprek: 'g2', stand: 'invullen', plek: 2, tot: '2027-01-21T22:59:00+00:00' } };
  const { ok, stand } = await Q.haalStand(); assert.equal(ok, true);
  assert.equal(stand.nu, T('2027-01-10T12:05:00.123Z')); assert.equal(stand.quiz.startOp, T('2027-01-13T19:00:00Z')); assert.deepEqual(stand.quiz.films, [603, 157336]);
  assert.deepEqual(stand.mij, { profiel: true, geschorst: false, beheerder: false, gezien: 31, akkoord: false, weerVanaf: null });
  assert.deepEqual(stand.quiz.uitslag.top[0], { plek: 1, gebruikersnaam: null, weergavenaam: null, punten: 1932, goed: 14, jij: false });
  assert.deepEqual([stand.quiz.kaartjes, stand.volgende[0].kaartjes], [true, false], 'een week zonder kaartjes');
  assert.deepEqual([stand.quiz.uitslag.gewonnen, stand.prijs.plek], [false, 2], 'of je won zegt de server, en ook met welke plek je de kaartjes kreeg');
  antwoord.quiz_stand.quiz.uitslag.gewonnen = true; assert.equal((await Q.haalStand()).stand.quiz.uitslag.gewonnen, true);
  assert.equal(stand.volgende[0].openOp, T('2027-01-10T12:00:00Z')); assert.equal(stand.prijs.tot, T('2027-01-21T22:59:00Z'));
  antwoord.quiz_stand = { nu: '2027-01-10T12:05:00Z', aan: false, mij: {}, quiz: null, volgende: [], prijs: null };
  const leeg = (await Q.haalStand()).stand; assert.deepEqual([leeg.quiz, leeg.prijs, leeg.volgende, leeg.mij.gezien], [null, null, [], null]);
});
test('meedoen, afmelden en de foutsleutels', async () => {
  roep.length = 0; antwoord.quiz_meedoen = antwoord.quiz_afmelden = { nu: '2027-01-10T12:05:00Z', mij: {}, quiz: null };
  assert.equal((await Q.doeMee('q1', true, 3)).ok, true); assert.equal((await Q.meldAf('q1')).ok, true);
  assert.deepEqual(roep, [['quiz_meedoen', { quiz: 'q1', akkoord: true, versie: 3 }], ['quiz_afmelden', { quiz: 'q1' }]]);
  stuk.quiz_meedoen = 'vol'; assert.deepEqual(await Q.doeMee('q1'), { fout: 'vol' }); stuk.quiz_meedoen = 'iets anders'; assert.equal((await Q.doeMee('q1')).fout, 'onbekend'); stuk = {};
});
test('spelen: een vraag, een antwoord en de uitkomst', async () => {
  antwoord.quiz_vraag = { nr: 7, vraag: 'Welke?', antwoorden: ['a', 'b', 'c', 'd'], over_ms: 9321, antwoord: null };
  assert.deepEqual(await Q.haalVraag('q1', 7), { ok: true, nr: 7, vraag: 'Welke?', antwoorden: ['a', 'b', 'c', 'd'], overMs: 9321, antwoord: null });
  roep.length = 0; antwoord.quiz_antwoord = { keuze: null, weg: true };
  assert.deepEqual(await Q.stuurAntwoord('q1', 7, { weg: true }), { ok: true, keuze: null, weg: true }); assert.deepEqual(roep[0][1], { quiz: 'q1', nr: 7, keuze: null, weg: true });
  antwoord.quiz_uitkomst = { nr: 7, vraag: 'Welke?', antwoorden: ['a', 'b', 'c', 'd'], goed: 2, keuze: 2, weg: false, punten: 128, geschrapt: false, totaal: 843, aantal_goed: 6, film_id: '603' };
  const u = await Q.haalUitkomst('q1', 7); assert.deepEqual([u.goed, u.punten, u.totaal, u.aantalGoed, u.filmId], [2, 128, 843, 6, 603]);
});
test('het kaartje invullen en het plaatje ophalen', async () => {
  roep.length = 0; antwoord.quiz_kaartje = { id: 'p1', stand: 'ingevuld', plek: 1, tot: '2027-01-21T22:59:00Z', eerste_dag: null, laatste_dag: null, film_id: 603, film2_id: null, bioscoop: 'Pathé', dag: '2027-01-23', dagdeel: 'avond', beelden: [], genre: 'horror', maandag: '2027-01-11' };
  const r = await Q.vulIn('p1', { filmId: 603, bioscoop: 'Pathé', dag: '2027-01-23', dagdeel: 'avond' });
  assert.deepEqual(roep[0], ['quiz_kaartje', { prijs: 'p1', film: 603, bioscoop: 'Pathé', dag: '2027-01-23', dagdeel: 'avond', film2: null }]); assert.deepEqual([r.prijs.filmId, r.prijs.stand, r.prijs.ingevuldOp], [603, 'ingevuld', null]);
  bak['kaartjes/p1/x.png'] = new Blob(['x']); assert.equal((await Q.haalKaartje('p1/x.png')).ok, true); assert.ok((await Q.haalKaartje('p1/y.png')).fout);
});
test('beheer: vragen en tijden gaan in de vorm van de server terug', async () => {
  const week = { id: 'q1', maandag: '2027-01-11', genre: 'horror', ...tijden, versie: 7, films: [603], vragen: 15, bezet: 3, spelers: null, afgezegd: null, uitslag: false, prijs: { stand: 'invullen', wacht: true } };
  antwoord.quiz_zet = antwoord.quiz_verzet = { week, vragen: [{ nr: 1, vraag: 'v', antwoorden: ['a', 'b', 'c', 'd'], goed: 2, film_id: 603, bron: null, niveau: null, geschrapt: false, gespeeld: 3, goed_door: 1 }],
    spelers: [{ gebruikersnaam: 'anna', weergavenaam: 'Anna', punten: 100, goed: 1, ms: 10, gespeeld: 1, weg: 0, plek: 1, uitgesloten: null, geschorst: false }],
    prijzen: [{ id: 'p1', stand: 'invullen', plek: 1, tot: '2027-01-21T22:59:00Z', gebruikersnaam: null, gesprek: 'g', berichten: [{ id: 'b', van_fillem: true, tekst: 'hoi', kaart: 'gewonnen', film_id: null, created_at: '2027-01-14T11:00:00Z' }], genre: 'horror', maandag: '2027-01-11' }] };
  roep.length = 0;
  const r = await B.zetWeek('q1', { versie: 6, vragen: [{ nr: 9, vraag: 'v', antwoorden: ['a', 'b', 'c', 'd'], goed: 2, filmId: 603, bron: '', niveau: 'makkelijk' }] });
  assert.equal(r.week.versie, 7); assert.deepEqual(roep[0][1], { quiz: 'q1', genre: null, films: null, kaartjes: null, versie: 6, vragen: [{ nr: 9, vraag: 'v', antwoorden: ['a', 'b', 'c', 'd'], goed: 2, film_id: 603, bron: null, niveau: 'makkelijk' }] });
  assert.deepEqual([r.week.prijs, r.vragen[0].goedDoor, r.spelers[0].plek, r.prijzen[0].berichten[0].vanFillem], [{ stand: 'invullen', wacht: true }, 1, 1, true]);
  await B.verzet('q1', { startOp: T('2027-01-13T19:30:00Z') }); assert.deepEqual(roep[1][1], { quiz: 'q1', tijden: { start_op: '2027-01-13T19:30:00.000Z' } });
  for (const fout of ['botst', 'tussendoor']) { stuk.quiz_zet = fout; assert.equal((await B.zetWeek('q1', {})).fout, fout) } stuk = {};
});
test('beheer: een kaartje in de bak zetten', async () => {
  roep.length = 0; const pad = B.nieuwPad('p1', 'image/png'); assert.match(pad, /^p1\/[0-9a-f-]{36}\.png$/);
  assert.equal((await B.stuurBeeld(pad, new Blob(['x'], { type: 'image/png' }))).ok, true); assert.deepEqual(roep[0].slice(0, 3), ['upload', 'kaartjes', pad]);
  stuk.upload = '409'; assert.equal((await B.stuurBeeld(pad, new Blob(['x']))).ok, true, 'stond er al'); stuk.upload = '413'; assert.equal((await B.stuurBeeld(pad, new Blob(['x']))).fout, 'te-groot'); stuk = {};
});

test('elke foutsleutel van de quizfuncties in de database is hier bekend', () => {
  const map = 'supabase/migrations/', sql = readdirSync(map).filter(f => /quiz_(prijs|spelen|tabellen)/.test(f)).map(f => readFileSync(map + f, 'utf8')).join('\n');
  const sleutels = new Set([...sql.matchAll(/raise exception '([a-z-]+)' using errcode = 'P0001'/g)].map(x => x[1])), bekend = new Set([...Q.VAN_SERVER, ...B.VAN_SERVER]);
  assert.ok(sleutels.size > 20); assert.deepEqual([...sleutels].filter(s => !bekend.has(s)), []);
});
