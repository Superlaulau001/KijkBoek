// Importeren vanaf de quizpagina (data-act="lbStart"): eerst de uitleg, dan de voortgang in hetzelfde kleine venster, en na 'Klaar' of een fout sta je weer
// op de pagina waar je vandaan kwam. Vanuit Instellingen begint een nieuw venster, en sluit 'Klaar' alles. Nep-fetch, geen netwerk; verzonnen films.
import './hulp/browser.js';
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { nepServer } from './hulp/nepserver.js';
import { mem } from './hulp/browser.js';

Object.assign(globalThis, { screen: { width: 390, height: 844 }, window: globalThis, addEventListener() {}, innerWidth: 390, innerHeight: 844 });
const el = s => document.querySelector(s); let kies = null; el('#lbfile').addEventListener = (soort, fn) => { kies = fn }; el('#lbfile').click = () => {}; el('#sheet').hidden = true;
globalThis.matchMedia = vraag => ({ matches: /reduced-motion/.test(vraag) });   // een venster is dan meteen weg
// een klein venster legt de pagina eronder opzij in een tweede vak en haalt haar daarna terug (core/sheets.js, wissel): wat verhuist, is weg waar het stond
const bak = e => {
  let kinderen = []; const zet = (...n) => { for (const k of n) { k.uit?.(); kinderen.push(k); k.uit = () => { kinderen = kinderen.filter(x => x !== k) } } }, leeg = () => { for (const k of [...kinderen]) k.uit() };
  Object.defineProperties(e, { innerHTML: { get: () => kinderen.map(k => k.html).join(''), set: html => { leeg(); if (html) zet({ html }) } }, childNodes: { get: () => [...kinderen] }, firstChild: { get: () => kinderen[0] || null } });
  return Object.assign(e, { append: zet, replaceChildren: (...n) => { leeg(); zet(...n) }, remove() {}, prepend() {} });
};
bak(el('#panel')); el('#sheet').prepend = () => {}; document.createElement = () => bak({});
const { flags } = await import('../src/flags.js'); Object.assign(flags, { accounts: true, tmdbServer: true, goud: true });
mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: '' }));
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
zetClientVoorTest({ auth: { getSession: async () => ({ data: { session: { access_token: 'tok-1' } } }) } });
let houd = null, los = () => {};   // na wachtServer() antwoordt TMDB pas na los()
const wachtServer = () => { houd = new Promise(r => { los = r }) };
globalThis.fetch = async (url, opt = {}) => {
  await houd; const { verzoeken = [] } = JSON.parse(opt.body || '{}');
  return new Response(JSON.stringify({ antwoorden: verzoeken.map(v => (v.params.query ? { status: 200, at: Date.now(), data: { page: 1, results: [{ id: +v.params.query.slice(5), title: v.params.query, release_date: '1999-05-05', poster_path: '/p.jpg' }] } } : { status: 404, at: Date.now(), data: {} })) }), { status: 200 });
};
const { store } = await import('../src/core/store/index.js'); await store.init(); await store.wisselNaar('acc-1');
await (async () => { const stop = store.koppelSync(nepServer({ user_id: 'acc-1' })); await store.syncNu(); await stop() })();   // één keer opgehaald, zoals na het inloggen: daarop wacht een import
const V = await import('../src/core/sheets.js'), { registerSheet } = await import('../src/core/router.js'), { dispatch } = await import('../src/core/actions.js'), { t } = await import('../src/core/i18n/index.js');
await import('../src/features/import/index.js');
for (const k of ['quizpagina', 'instellingen']) registerSheet(k, () => V.openSheet(`<h1>${k}</h1>`, { kaal: true, tabs: true }));
let paginas = 0; V.registerSheetRefresh('quizpagina', () => { paginas++ });

const rij = () => V.stapel().map(d => d.k), kop = () => el('#panel').innerHTML.match(/<h[13][^>]*>([^<]*)/)?.[1], staat = (...a) => el('#panel').innerHTML.includes(t(...a)), stoel = () => /class="zst goud"/.test(el('#panel').innerHTML), wacht = ms => new Promise(r => setTimeout(r, ms));
const tot = async f => { for (let i = 0; i < 400 && !f(); i++) await wacht(5); assert.ok(f(), String(f)) };
const bestand = tekst => kies({ target: { files: [{ name: 'diary.csv', type: 'text/csv', text: async () => tekst }] } });
const dagboek = n => 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n' + Array.from({ length: n }, (_, i) => `2024-01-01,Film ${i + 1},1999,,4,,,2024-02-01`).join('\n');
afterEach(() => los());   // ook na een fout: anders blijft de import wachten
beforeEach(async () => { houd = null; V.closeSheet(); await wacht(5); await store.wisAlles(); el('#toast').textContent = ''; V.show({ k: 'quizpagina' }) });

test('twee keer snel tikken geeft één venster, en sluiten laat de quizpagina staan', () => {
  dispatch('lbStart'); dispatch('lbStart'); assert.deepEqual(rij(), ['quizpagina', 'lbStart']); assert.ok(stoel() && staat('import.goud', { n: 50 }));
  V.sluit(); assert.deepEqual(rij(), ['quizpagina']);
});

test('een bestand waar niets in staat: een melding, en je bent weer op de quizpagina (eerst ging alles dicht)', async () => {
  dispatch('lbStart'); bestand('a,b\n1,2'); await tot(() => rij().length === 1);
  assert.deepEqual(rij(), ['quizpagina']); assert.equal(kop(), 'quizpagina'); assert.ok(el('#toast').textContent);
});

test('importeren gaat verder in hetzelfde venster; na Klaar sta je weer op de quizpagina', async () => {
  dispatch('lbStart'); bestand(dagboek(50)); await tot(() => rij().at(-1) === 'lb'); assert.deepEqual(rij(), ['quizpagina', 'lb'], 'in de plaats van de uitleg, niet erbovenop');
  await tot(() => staat('import.klaarTitel')); assert.ok(stoel() && staat('import.goudGelukt'));
  V.sluit(); assert.deepEqual(rij(), ['quizpagina']);
});

test('dicht terwijl hij nog loopt: lbStart laat dan de voortgang zien, en aan het eind zegt een melding dat je een gouden stoel hebt', async () => {
  wachtServer(); dispatch('lbStart'); bestand(dagboek(51).replace(/Film (\d+)/g, 'Film 9$1')); await tot(() => rij().at(-1) === 'lb'); await wacht(20);
  V.sluit(); assert.deepEqual(rij(), ['quizpagina']); dispatch('lbStart'); assert.deepEqual(rij(), ['quizpagina', 'lb'], 'geen tweede import'); V.sluit();
  const eerst = paginas; los(); await tot(() => el('#toast').textContent === t('import.geimporteerdGoud', { n: 51 })); assert.deepEqual(rij(), ['quizpagina']); assert.ok(paginas > eerst, 'de quizpagina laat je nieuwe films zien');
});

test('vanuit Instellingen: een nieuw venster, en daarna is alles dicht', async () => {
  V.show({ k: 'instellingen' }, { fresh: true }); bestand(dagboek(3)); await tot(() => rij().at(-1) === 'lb'); assert.deepEqual(rij(), ['lb']);
  await tot(() => staat('import.goudTeWeinig', { n: 3, min: 50 })); assert.ok(!stoel()); V.sluit(); assert.deepEqual(rij(), []);
});

test('alles gewist terwijl er een import loopt: dan gaat ook de pagina eronder dicht', async () => {
  wachtServer(); dispatch('lbStart'); bestand(dagboek(4).replace(/Film (\d+)/g, 'Film 8$1')); await tot(() => rij().at(-1) === 'lb'); await wacht(20);
  await store.wisAlles(); assert.deepEqual(rij(), []); los(); await wacht(50); assert.equal(store.films.all().length, 0);
});
