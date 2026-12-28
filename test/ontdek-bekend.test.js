// Ontdek met bekende regisseurs (features/ontdek/bekend): ophalen bij een nagebootste TMDB, bewaren, en wat er op de schermen komt. Geen netwerk.
import './hulp/zonder-toeval.js';
import { test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { mem } from './hulp/browser.js';
import { nepOntdek } from '../tools/rooktest/webkit/nepontdek.mjs';

const DAG = 864e5, UUR = 36e5, DINSDAG = '2026-12-22'; let klok = Date.parse(DINSDAG + 'T12:00:00Z');
mock.timers.enable({ apis: ['Date'], now: klok });
const later = ms => { klok += ms; mock.timers.setTime(klok) };
const { flags } = await import('../src/flags.js'); flags.accounts = flags.tmdbServer = true; const begin = { ...flags };
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
const client = { auth: { getSession: async () => ({ data: { session: { access_token: 'tok' } } }) } }; zetClientVoorTest(client);
const { addTexts } = await import('../src/core/i18n/index.js'), { setSetting } = await import('../src/core/settings.js');
for (const taal of ['nl', 'en']) addTexts(taal, JSON.parse(readFileSync(new URL(`../src/features/ontdek/${taal}.json`, import.meta.url), 'utf8')), 'ontdek');
const { T } = await import('../src/core/tmdb/client.js'), { META } = await import('../src/core/tmdb/meta.js');
const { BEKEND } = await import('../src/features/ontdek/bekend/lijst.js'), B = await import('../src/features/ontdek/bekend/bron.js');
const { bron, onderweg, laad, opnieuwOver, probeerWeer } = await import('../src/features/ontdek/bron.js'), demo = await import('../src/features/ontdek/demo/bron.js');
const { meerMakers } = await import('../src/features/ontdek/makers.js'), { fotoHtml } = await import('../src/features/ontdek/foto.js');
const { viewWacht } = await import('../src/features/ontdek/wacht.js'), { drawMaker } = await import('../src/features/ontdek/maker-screen.js');
const { registerSheet } = await import('../src/core/router.js'), { show } = await import('../src/core/sheets.js'); registerSheet('makerWeek', drawMaker);

const film = (id, extra) => ({ id, title: 'Film ' + id, original_title: 'Film ' + id, release_date: '2001-05-05', poster_path: `/p${id}.jpg`, backdrop_path: `/b${id}.jpg`, vote_count: 1000 - id % 100, vote_average: 7.3, job: 'Director', ...extra });
const NRS = BEKEND.map(([nr]) => nr), ALLES = NRS.length * 2, nummer = pad => +pad.split('/')[2];
let vragen, bundels, anders;   // anders(pad) → {status, at, data} als het antwoord niet gewoon goed is
globalThis.fetch = async (url, opt) => {
  bundels++;
  return new Response(JSON.stringify({ antwoorden: JSON.parse(opt.body).verzoeken.map(({ pad }) => {
    vragen.push(pad); const nr = nummer(pad), a = anders(pad) || {}; if (a.status) return { status: a.status, fout: 'tmdb' };
    const data = pad.endsWith('/movie_credits') ? { id: nr, cast: [], crew: Array.from({ length: 8 }, (_, i) => film(nr * 10 + i)) } : { id: nr, name: 'x', profile_path: `/wie${nr}.jpg` };
    return { status: 200, at: a.at || Date.now(), data: { ...data, ...a.data?.(data) } };
  }) }), { status: 200 });
};
beforeEach(() => {
  Object.assign(flags, begin, { ontdekBekend: true, ontdekDemo: true, ontdekNieuw: false, filmhuizen: false }); T.key = 'server'; T.bad = false; setSetting('taal', 'nl');
  later(UUR); mem.delete(B.SLEUTEL); mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: '' })); vragen = []; bundels = 0; anders = () => null; B.begin();   // een uur later: het korte geheugen van client.js is leeg
});
const niets = () => {};

test('de lijst: genoeg makers, elk nummer één keer, met een voor- en achternaam', () => {
  assert.ok(NRS.length >= B.MIN_BEKEND + 2); assert.equal(new Set(NRS).size, NRS.length); assert.ok(ALLES <= 20, 'zo past alles in één aanroep van de server');
  for (const [nr, voor, achter] of BEKEND) assert.ok(Number.isInteger(nr) && nr > 0 && voor && achter, `${nr} ${voor} ${achter}`);
});
test('de bekendste films: zelf geregisseerd, al uit, genoeg stemmen en een breed beeld. De bekendste eerst, hooguit zes', () => {
  const crew = [film(1, { vote_count: 60 }), film(2, { vote_count: 900 }), film(2, { vote_count: 900 }), film(3, { job: 'Producer' }), film(4, { adult: true }), film(5, { release_date: '' }), film(6, { backdrop_path: null }),
    film(7, { vote_count: B.STEMMEN - 1 }), film(8, { vote_count: 500 })];
  assert.deepEqual(B.besteFilms({ crew }).map(f => f.id), [2, 8, 1]);
  assert.deepEqual(Object.keys(B.besteFilms({ crew })[0]).sort(), ['b', 'id', 'p', 't', 'y'], 'geen cijfers van TMDB');
  assert.equal(B.besteFilms({ crew: Array.from({ length: 30 }, (_, i) => film(100 + i)) }).length, B.FILMS);
  for (const leeg of [null, {}, { crew: null }]) assert.deepEqual(B.besteFilms(leeg), []);
});
test('ophalen: iedereen in één keer, en daarna een maand niets', async () => {
  assert.equal(bron(), null, 'nog niets: dan ook geen verzonnen makers'); assert.equal(onderweg(), true);
  let n = 0; await laad(() => n++);
  assert.deepEqual([vragen.length, bundels, n], [ALLES, 1, 1]); assert.equal(bron(), B); assert.equal(onderweg(), false);
  B.begin(); assert.equal(bron(), B, 'opnieuw geopend: hij staat er meteen'); await laad(() => n++); later(29 * DAG); await laad(() => n++); assert.deepEqual([vragen.length, n], [ALLES, 1]);
  later(2 * DAG); await laad(() => n++); assert.equal(vragen.length, 2 * ALLES, 'na een maand opnieuw');
});
test('twee keer tegelijk: één keer ophalen, en allebei wachten tot het er is', async () => {
  const eerste = laad(niets); await laad(niets); assert.equal(bron(), B); await eerste; assert.equal(vragen.length, ALLES);
});
test('loopt de klok van het toestel ver voor, dan hooguit eens per uur opnieuw', async () => {
  anders = () => ({ at: Date.now() - 40 * DAG }); await laad(niets); later(UUR / 2); await laad(niets); assert.equal(vragen.length, ALLES);
  later(UUR); await laad(niets); assert.equal(vragen.length, 2 * ALLES);
});
test('storing: er komt een melding, en de app probeert het zelf weer, maar niet meteen', async () => {
  let n = 0; anders = () => ({ status: 503 }); await laad(() => n++);
  assert.deepEqual([bron(), onderweg(), B.lukteNiet(), n], [null, true, true, 1]); const ms = opnieuwOver(); assert.ok(ms >= 1000 && ms <= B.FOUT_MS + 100, ms);
  const v = vragen.length; await laad(() => n++); assert.equal(vragen.length, v); anders = () => null;
  later(ms); await laad(() => n++); assert.deepEqual([bron() === B, B.lukteNiet(), opnieuwOver(), n], [true, false, 0, 2]);
});
test('weer internet of de knop Opnieuw proberen: niet wachten', async () => {
  anders = () => ({ status: 503 }); await laad(niets); anders = () => null; probeerWeer(); await laad(niets); assert.equal(bron(), B);
});
test('mislukt er één, dan staat de rest er gewoon, en die ene komt later', async () => {
  anders = pad => nummer(pad) === NRS[2] && { status: 503 }; await laad(niets); assert.equal(B.haal(DINSDAG).makers.length, NRS.length - 1);
  anders = () => null; const v = vragen.length; later(opnieuwOver()); await laad(niets); assert.deepEqual(vragen.slice(v).map(nummer), [NRS[2], NRS[2]], 'alleen wie er nog niet was'); assert.equal(B.haal(DINSDAG).makers.length, NRS.length);
});
test('bestaat iemand niet meer bij TMDB, of is er geen foto: overslaan, en niet blijven vragen', async () => {
  anders = pad => (nummer(pad) === NRS[0] ? { status: 404 } : nummer(pad) === NRS[1] ? { data: () => ({ profile_path: null }) } : null); await laad(niets);
  assert.deepEqual(B.haal(DINSDAG).makers.map(m => m.persoon).sort(), NRS.slice(2).sort()); assert.equal(opnieuwOver(), 0);
  later(DAG); await laad(niets); assert.equal(vragen.length, ALLES);
});
test('te weinig over: dan geen halve pagina', async () => {
  anders = pad => NRS.indexOf(nummer(pad)) >= B.MIN_BEKEND - 1 && { status: 404 }; await laad(niets); assert.equal(bron(), null);
  assert.equal(onderweg(), false, 'er komt niets meer: dan de uitleg, en geen lege vakken die blijven staan');
});
test('vlag uit, uitgelogd of TMDB uit: niets vragen', async () => {
  flags.ontdekBekend = false; await laad(assert.fail); assert.equal(bron(), demo, 'dan de verzonnen makers'); flags.ontdekDemo = false; assert.equal(bron(), null); assert.equal(onderweg(), false);
  flags.ontdekBekend = true; mem.delete('kb-account'); await laad(assert.fail); assert.deepEqual([bron(), onderweg(), B.lukteNiet(), opnieuwOver()], [null, true, true, 0]);
  T.key = ''; await laad(assert.fail); assert.equal(onderweg(), false, 'dan gewoon de uitleg'); assert.equal(vragen.length, 0);
});
test('gaat TMDB uit terwijl er iets onderweg is, dan bewaart de app niets', async () => {
  anders = () => { T.key = ''; return null }; let n = 0; await laad(() => n++); assert.ok(!mem.has(B.SLEUTEL)); assert.deepEqual([bron(), n], [null, 1]);
});
test('klopt het bewaarde niet, dan haalt de app het opnieuw op', async () => {
  for (const makers of ['kapot', [1, 2], null, { [NRS[0]]: null, [NRS[1]]: { at: 'x', films: [] }, [NRS[2]]: { at: klok, films: 'nee' } }]) {
    later(UUR); mem.set(B.SLEUTEL, JSON.stringify({ at: klok, makers })); B.begin(); assert.equal(bron(), null); vragen = []; await laad(niets); assert.equal(vragen.length, ALLES); assert.equal(bron(), B);
  }
});
test('de 6-maandenregel: de oudste ophaaldatum telt, en daarna is alles weg', async () => {
  const oud = klok - 20 * DAG; anders = pad => nummer(pad) === NRS[3] && { at: oud }; await laad(niets); assert.equal(JSON.parse(mem.get(B.SLEUTEL)).at, oud);
  later(159 * DAG); B.begin(); assert.equal(bron(), B); later(2 * DAG); B.begin(); assert.equal(bron(), null);
});
test('een andere naam in lijst.js: alleen de nieuwe ophalen, en van de oude blijft niets staan', async () => {
  await laad(niets); const was = BEKEND[0];
  try {
    BEKEND[0] = [777, 'Nieuwe', 'Naam']; B.begin(); vragen = []; await laad(niets); assert.deepEqual(vragen, ['/person/777', '/person/777/movie_credits']);
    assert.deepEqual(Object.keys(JSON.parse(mem.get(B.SLEUTEL)).makers).sort(), BEKEND.map(([nr]) => String(nr)).sort());
  } finally { BEKEND[0] = was }
});
test('elke maandag staat de volgende bovenaan, ook over de jaarwisseling, en iedereen staat er één keer', async () => {
  await laad(niets); const op = n => new Date(Date.parse('2026-12-21T12:00Z') + n * DAG).toISOString().slice(0, 10), top = n => NRS.indexOf(B.haal(op(n)).week.maker.persoon), i = top(0);
  assert.equal(top(6), i, 'zondag nog dezelfde'); for (let w = 1; w < 10; w++) assert.equal(top(7 * w), (i + w) % NRS.length, op(7 * w));
  for (const n of [0, 7, 49]) assert.deepEqual(B.haal(op(n)).makers.map(m => m.persoon).sort(), [...NRS].sort());
});
test('de banen: iedereen behalve wie bovenaan staat, met films die openen, en zonder verzonnen uitspraken', async () => {
  anders = pad => nummer(pad) === NRS[0] && pad.endsWith('credits') && { data: j => ({ crew: j.crew.map(f => ({ ...f, title: '<b>Slecht & "zo"' })) }) }; await laad(niets);
  const d = B.haal('2027-01-04'), html = meerMakers(d), n = NRS.length - 1, tel = re => (html.match(re) || []).length; assert.notEqual(d.week.maker.persoon, NRS[0]);
  assert.deepEqual([tel(/<li class=/g), tel(/data-open="\d+"/g), tel(/data-person="\d+"/g)], [n, n * B.FILMS, n]); assert.ok(!html.includes(d.week.maker.achternaam + '<'), 'staat al op de foto');
  assert.ok(!/undefined|null|NaN|citaat|mkmee|mk-kijk|geenSite/.test(html), html.match(/.{60}(undefined|null|NaN|citaat|mkmee|mk-kijk|geenSite).{20}/)?.[0]); assert.ok(!html.includes('<b>Slecht') && html.includes('&lt;b&gt;Slecht &amp; &quot;zo&quot;'));
  assert.equal(tel(/doen niet mee met Fillem/g), 1); assert.ok(!/7[.,]3/.test(html), 'geen cijfer van TMDB'); assert.ok(!/<li[^>]*>(?:(?!<\/li>).)*<div class="hscroll">(?!<template>)/s.test(html), 'dichte baan: de beelden wachten in een template');
  assert.match(html, new RegExp(`aria-label="Meer over ${d.makers[1].naam}"`));
});
test('de makerpagina: de film opent het filmscherm, en wat we niet weten staat er niet', async () => {
  await laad(niets); const m = B.haal().week.maker; show({ k: 'makerWeek' }); const html = document.querySelector('#panel').innerHTML;
  assert.match(html, new RegExp(`<button class="btn pri" data-open="${m.film.open}">Meer over de film<`)); assert.match(html, new RegExp(`data-person="${m.persoon}" data-pname="${m.naam}">Alle films van ${m.naam}<`));
  assert.equal(html.match(/<div class="hscroll">.*?<\/div>/s)[0].match(/data-open=/g).length, B.FILMS - 1, 'de eerste film staat er al groot'); assert.ok(html.includes('Ook van ' + m.naam));
  assert.ok(!/undefined|null|NaN|citaat|minuten|mkvragen/.test(html)); assert.match(html, /doen niet mee met Fillem/); assert.equal(META.get(m.film.open).t, m.film.titel, 'het filmscherm laat meteen de titel zien');
  for (const pagina of [false, true]) assert.match(fotoHtml(B.haal().week, { pagina }), new RegExp(`src="https://image\\.tmdb\\.org/t/p/original/wie${m.persoon}\\.jpg"`), 'de scherpste foto');
});
test('nog onderweg: lege vakken. Lukt het niet: een melding met een knop', async () => {
  const sec = () => ({ innerHTML: '', childNodes: [], firstChild: null }), teken = () => { const s = sec(); viewWacht(s); return s.innerHTML };
  assert.match(teken(), /role="status" aria-label="Laden/); assert.ok(!/<button|undefined/.test(teken())); anders = () => ({ status: 503 }); await laad(niets);
  assert.match(teken(), /data-act="ontdekWeer"/); assert.ok(!/undefined|ontdek\.|ui\./.test(teken().replace(/data-act="[^"]*"/g, '')));
});
test('in de App Store staan ze er niet: zolang een voorbeeld aanstaat, stopt de bouw', () => {
  const r = spawnSync(process.execPath, ['tools/check-regels.mjs'], { cwd: new URL('..', import.meta.url), env: { ...process.env, RELEASE: '1' }, encoding: 'utf8' }), uit = r.stdout + r.stderr;
  assert.notEqual(r.status, 0); for (const vlag of ['ontdekBekend', 'ontdekDemo', 'vriendenDemo']) assert.equal(uit.includes(`release: ${vlag} moet uit`), begin[vlag], vlag);
});
test('met de vlaggen zoals de app ze heeft: de regisseurs blijven staan tot er vier eigen makers zijn, en komen terug als er een af gaat', async () => {
  const E = await import('../src/features/ontdek/echt-bron.js'), d = nepOntdek(DINSDAG), los = d.films.filter(f => f.maker_id !== d.week.maker_id).filter((f, i, l) => l.findIndex(g => g.maker_id === f.maker_id) === i);
  let n = 0; const met = hoeveel => ({ ...d, huizen: [], vertoningen: [], ...(hoeveel ? {} : { makers: [], week: null }), films: hoeveel ? [d.films.find(f => f.maker_id === d.week.maker_id), ...los.slice(0, hoeveel - 1)] : [] });
  flags.ontdekNieuw = begin.ontdekNieuw; E.vergeetEcht();
  zetClientVoorTest({ ...client, rpc: async naam => { assert.equal(naam, 'ontdek'); return { data: met(n), error: null } } });
  try {
    for (const [aantal, wie] of [[0, B], [3, B], [4, E], [3, B]]) { n = aantal; later(UUR); await laad(niets); assert.equal(bron(), wie, `${aantal} makers`) }
    zetClientVoorTest({ ...client, rpc: async () => { throw new TypeError('Failed to fetch') } }); later(UUR); await laad(niets); assert.equal(bron(), B, 'storing bij de makers: de regisseurs blijven');
  } finally { zetClientVoorTest(client); E.vergeetEcht() }
});
