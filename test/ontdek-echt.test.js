// Ontdek met echte inhoud (plan-nieuw-ontdek, stap 4): ophalen, bewaren en omzetten naar de vorm van de schermen. Met een
// nagebootste server; geen netwerk.
import './hulp/zonder-toeval.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nepOntdek } from '../tools/rooktest/webkit/nepontdek.mjs';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }
};
const { flags } = await import('../src/flags.js');
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
const { setSetting } = await import('../src/core/settings.js');
const G = await import('../src/core/gedeeld/ontdek.js');
const E = await import('../src/features/ontdek/echt-bron.js');
const { bron } = await import('../src/features/ontdek/bron.js');
const demo = await import('../src/features/ontdek/demo/bron.js');
const { programma, naamBreed } = await import('../src/features/ontdek/agenda.js');
const { knoppen, naarBuiten } = await import('../src/features/ontdek/delen.js');
const { addTexts } = await import('../src/core/i18n/index.js');
addTexts('nl', JSON.parse(readFileSync(new URL('../src/features/ontdek/nl.json', import.meta.url), 'utf8')), 'ontdek');
const { meerMakers } = await import('../src/features/ontdek/makers.js');
const { nogTekst } = await import('../src/features/ontdek/foto.js');
const { csp } = await import('../tools/pwa-plugin.js');

const DAG = '2026-12-22';   // dinsdag
let antwoord, vragen;
/** Ophalen met dit antwoord van de server. */
const met = async data => { antwoord = { data, error: null }; return G.haalOntdek() };
beforeEach(() => {
  flags.accounts = true; flags.ontdekNieuw = true; flags.ontdekDemo = true; flags.ontdekBekend = false; flags.filmhuizen = true; setSetting('taal', 'nl');
  mem.set('kb-account', JSON.stringify({ id: 'acc-a' })); vragen = 0; E.vergeetEcht();
  zetClientVoorTest({ rpc: async naam => { assert.equal(naam, 'ontdek'); vragen++; return antwoord } });
});

test('echt gaat vóór het voorbeeld, maar pas als er genoeg is', async () => {
  assert.equal(bron(), demo, 'nog niets opgehaald');
  const d = nepOntdek(DAG);
  await met({ ...d, huizen: d.huizen.slice(0, 2) }); assert.equal(bron(), demo, 'twee filmhuizen is geen straat');
  await met({ ...d, week: null }); assert.equal(bron(), demo, 'geen maker van de week');
  await met(d); assert.equal(bron(), E);
  flags.ontdekNieuw = false; assert.equal(bron(), demo, 'vlag uit'); flags.ontdekDemo = false; assert.equal(bron(), null, 'dan de uitleg');
});
test('zonder filmhuizen: genoeg makers met een film telt, en iedereen met een film staat erop, ook zonder vertoning', async () => {
  flags.filmhuizen = false; const d = nepOntdek(DAG);
  await met({ ...d, huizen: [], vertoningen: [] }); assert.equal(bron(), E, 'huizen zijn niet nodig');
  assert.deepEqual(E.haal(DAG).makers.map(m => m.id).sort(), d.makers.map(m => m.id).sort()); assert.ok(E.haal(DAG).makers.every(m => m.film.titel && m.foto));
  const over = d.films.filter(f => f.maker_id === d.week.maker_id).concat(d.films.filter(f => f.maker_id !== d.week.maker_id).slice(0, 2));
  await met({ ...d, films: over }); assert.equal(bron(), demo, 'twee makers onder de foto is te weinig');
  await met({ ...d, week: null }); assert.equal(bron(), demo, 'geen maker van de week');
});
test('onder de maker van de week: elke andere maker één keer, met naam, film en veilige tekst', async () => {
  flags.filmhuizen = false; const d = nepOntdek(DAG), bo = d.makers.find(m => m.id === 'bo'); Object.assign(bo, { achternaam: '<b>Tan', leeftijd: null, citaat: null }); await met(d);
  const html = meerMakers(E.haal(DAG)); assert.equal(html.match(/<li class=/g).length, d.makers.length - 1); assert.ok(!html.includes('Frituur'), 'Yara staat al op de foto');
  assert.match(html, />Bo <br>&lt;b&gt;Tan</, 'met een spatie: anders leest de voorleeshulp de naam als een woord'); assert.match(html, /Nog dertien makers/); assert.ok(!/undefined|null|mk-kijk|mkmee|mkook|Wie deden/.test(html), 'zonder crew geen vraag naar de crew'); assert.match(html, /Meer over Bo/);
  const v = meerMakers(demo.haal(DAG)); assert.equal(v.match(/data-mk-kijk/g).length, 13); assert.equal(v.match(/class="baanmeer" id="[\w-]+" hidden/g).length, 13, 'alles begint dicht'); assert.equal(v.match(/class="mkgroep"/g).length, 6);
  assert.equal(meerMakers({ makers: [], week: E.haal(DAG).week }), '');
  // hoe breed de naam minstens moet passen: een dubbele naam mag na het streepje breken, een woord nooit
  const maat = (voornaam, achternaam) => +meerMakers({ makers: [{ ...d.makers.map(m => E.haal(DAG).makers.find(x => x.id === m.id)).find(m => m.id !== E.haal(DAG).week.maker.id), voornaam, achternaam }], week: E.haal(DAG).week }).match(/--m:([\d.]+)/)[1];
  assert.equal(maat('Bo', 'Wouwermans-Tan'), naamBreed('Wouwermans-')); assert.equal(maat('Eva-Lena', 'Li'), naamBreed('Eva-Lena')); assert.equal(maat('Bo', 'van Eck'), naamBreed('van Eck')); assert.equal(maat('', ''), 0);
});
test('dezelfde vorm als het voorbeeld, zonder kijklijstknop', async () => {
  await met(nepOntdek(DAG));
  const e = E.haal(DAG), v = demo.haal(DAG);
  assert.deepEqual(e.huizen.map(h => [h.naam, h.plaats, h.stoelen, h.zin, h.datum, h.tijd, h.erbij, h.maker.naam, h.maker.film.titel]), v.huizen.map(h => [h.naam, h.plaats, h.stoelen, h.zin, h.datum, h.tijd, h.erbij, h.maker.naam, h.maker.film.titel]));
  assert.deepEqual(programma(e.agenda, DAG).map(h => [h.plek, h.datum]), programma(v.huizen, DAG).map(h => [h.plek, h.datum]));
  assert.equal(e.week.maker.naam, 'Yara Boumans'); assert.equal(e.week.huis.id, 'was'); assert.equal(e.week.vragen.length, 3); assert.equal(e.week.vragen[2].tmdb, 603);
  assert.match(e.week.omslag, /\/storage\/v1\/object\/public\/ontdek\/makers\/omslag\.webp$/); assert.match(e.week.maker.foto, /makers\/yara\.webp$/);
  assert.ok(e.makers.every(m => !m.crew && !m.ook && !m.portret), 'crew van echte makers is er nog niet');
  assert.ok(!e.huizen[0].maker.film.kijk);
  setSetting('taal', 'en'); assert.match(E.haal(DAG).huizen[0].zin, /washing/);
});
test('gaten: geen vertoning, geen leeftijd, geen kleine foto, één taal', async () => {
  const d = nepOntdek(DAG); d.vertoningen = d.vertoningen.filter(v => v.huis_id !== 'boot');
  Object.assign(d.makers.find(m => m.id === 'yara'), { leeftijd: null, foto_klein: null, over: null, vragen: [] });
  await met(d); const e = E.haal(DAG), boot = e.huizen.find(h => h.id === 'boot');
  assert.ok(!boot.maker && boot.link, 'het huis blijft staan, zonder film'); assert.equal(e.agenda.length, e.huizen.length - 1);
  assert.match(e.week.maker.foto, /omslag/, 'dan de grote foto'); assert.equal(e.week.over, '');
  d.vertoningen = []; await met(d); assert.deepEqual(E.haal(DAG).agenda, []); assert.equal(E.haal(DAG).week.huis, undefined);
});
test('een huis met meer films toont de eerstvolgende; het programma toont ze allemaal', async () => {
  const d = nepOntdek(DAG), was = d.vertoningen.find(v => v.huis_id === 'was');
  d.vertoningen.push({ ...was, id: 'extra', film_id: 'film-zee', datum: '2027-02-01', erbij: null, link: null }); await met(d);
  const e = E.haal(DAG); assert.equal(e.agenda.filter(h => h.id === 'was').length, 2); assert.equal(e.huizen[0].maker.film.titel, 'Frituur');
  const extra = e.agenda.find(h => h.datum === '2027-02-01'); assert.equal(extra.erbij, ''); assert.equal(extra.kaartjes, 'https://was.example', 'geen eigen link: de site van het huis');
  assert.equal(E.haal('2026-12-24').huizen[0].maker.film.titel, 'Opa belt de zee', 'dag later: de volgende');
});
test('bewaarde stand van vorige week: voorbij is weg, en geen aftellen meer', async () => {
  await met(nepOntdek(DAG));
  assert.equal(E.haal(DAG).week.loopt, true); assert.ok(nogTekst(E.haal(DAG).week));
  const later = E.haal('2026-12-29'); assert.equal(later.week.loopt, false); assert.equal(nogTekst(later.week), '');
  assert.ok(later.agenda.every(h => h.datum >= '2026-12-29'));
});
test('op reis: de Nederlandse dag telt, niet die van het toestel', async () => {
  const tz = process.env.TZ, echt = Date.now; await met(nepOntdek(DAG));
  try {
    for (const zone of ['Asia/Tokyo', 'America/New_York', 'Europe/Amsterdam']) {
      process.env.TZ = zone; const nu = Date.parse('2026-12-22T17:00:00Z');   // dinsdag 18:00 in Nederland, woensdag 02:00 in Tokio
      globalThis.Date = class extends Date { constructor(...a) { super(...(a.length ? a : [nu])) } static now() { return nu } };
      assert.equal(E.haal().agenda[0].datum, E.haal(DAG).agenda[0].datum, zone); assert.equal(nogTekst(E.haal().week), nogTekst(E.haal(DAG).week)); globalThis.Date = Object.getPrototypeOf(Date);
    }
  } finally { if (tz === undefined) delete process.env.TZ; else process.env.TZ = tz; assert.equal(Date.now, echt) }
});
test('blijft op het toestel, hooguit 30 dagen, en weg bij uitloggen', async () => {
  await met(nepOntdek(DAG)); assert.ok(mem.has(G.SLEUTEL));
  assert.ok(G.bekendOntdek()); assert.equal(G.bekendOntdek(Date.now() + 31 * 864e5), null); assert.ok(!mem.has(G.SLEUTEL));
  await met(nepOntdek(DAG));
  const vers = await import('../src/core/gedeeld/ontdek.js?volgende-start'); assert.equal(vers.bekendOntdek().data.huizen.length, 6, 'na opnieuw openen is hij er meteen, ook zonder internet');
  mem.set(G.SLEUTEL, '{"at":1,"data":{"makers":3}}'); const kapot = await import('../src/core/gedeeld/ontdek.js?kapot'); assert.equal(kapot.bekendOntdek(), null, 'kapotte stand telt niet');
  E.vergeetEcht(); assert.ok(!mem.has(G.SLEUTEL)); assert.equal(E.klaar(), false);
});
test('ophalen: alleen als het nodig is, en tekenen alleen als er iets veranderde', async () => {
  antwoord = { data: nepOntdek(DAG), error: null }; let n = 0; const teken = () => n++;
  const nu = Date.now(); await E.laadAlsNodig(teken, nu); await E.laadAlsNodig(teken, nu + 1000); assert.deepEqual([vragen, n], [1, 1]);
  await E.laadAlsNodig(teken, nu + E.VERS_MS + 5000); assert.deepEqual([vragen, n], [2, 1], 'hetzelfde antwoord: niet opnieuw tekenen');
  flags.ontdekNieuw = false; await E.laadAlsNodig(teken, nu + 9e7); assert.equal(vragen, 2, 'vlag uit: niets vragen');
});
test('fout of raar antwoord: de oude stand blijft, en niet meteen opnieuw vragen', async () => {
  await met(nepOntdek(DAG)); antwoord = { data: null, error: { code: 'PGRST202', message: 'bestaat niet' } };
  assert.deepEqual(await G.haalOntdek(), { fout: 'niet-beschikbaar' }); assert.equal((await met({ makers: 'x' })).fout, 'onbekend'); assert.ok(E.klaar());
  E.vergeetEcht(); vragen = 0; antwoord = { data: null, error: { code: '500', message: 'stuk' } }; const nu = Date.now();
  await E.laadAlsNodig(() => {}, nu); await E.laadAlsNodig(() => {}, nu + 5000); assert.equal(vragen, 1); assert.equal(E.misGing(), true, 'actions.js probeert het straks nog eens');
  E.probeerWeer(); await E.laadAlsNodig(() => {}, nu + 6000); assert.equal(vragen, 2, 'weer internet: meteen');
  const weer = nu + 6000 + E.FOUT_MS; await E.laadAlsNodig(() => {}, weer); assert.equal(vragen, 3, 'na een minuut nog eens'); await E.laadAlsNodig(() => {}, weer + E.FOUT_MS); assert.equal(vragen, 3, 'en dan duurt het twee keer zo lang');
  antwoord = { data: nepOntdek(DAG), error: null }; await E.laadAlsNodig(() => {}, weer + 2 * E.FOUT_MS); assert.equal(E.misGing(), false);
});
test('uitgelogd tijdens het ophalen: niets bewaren', async () => {
  zetClientVoorTest({ rpc: async () => { mem.delete('kb-account'); return { data: nepOntdek(DAG), error: null } } });
  await E.laadAlsNodig(() => assert.fail('niet tekenen')); assert.ok(!mem.has(G.SLEUTEL));
});
test('adressen: alleen paden in de bak, en de CSP staat precies die toe', () => {
  assert.equal(G.beeldAdres('../geheim.webp'), ''); assert.equal(G.beeldAdres('a"onerror=x.webp'), ''); assert.equal(G.beeldAdres(null), '');
  const img = csp().split('; ').find(r => r.startsWith('img-src')), adres = G.beeldAdres('makers/yara.webp');
  assert.ok(img.split(' ').some(b => b.endsWith('/ontdek/') && adres.startsWith(b))); assert.ok(!/supabase\.co( |$)/.test(img));
});
test('knoppen: echte link opent de site, zonder link geen knop, en in het voorbeeld een melding', () => {
  assert.equal(knoppen({}, 'Kaartjes', ''), ''); assert.match(knoppen({}, 'Kaartjes', 'https://was.example'), /<a class="btn pri" href="https:\/\/was\.example" target="_blank" rel="noopener">/);
  assert.match(naarBuiten('Kaartjes', 'https://x.example/"><b>', 'btn'), /&quot;&gt;&lt;b&gt;/);
  assert.match(knoppen({ id: 'zee', kijk: true }, 'Kaartjes', 'voorbeeld'), /data-mk-kijk="zee".*<button class="btn" data-act="geenSite">/s);
});
