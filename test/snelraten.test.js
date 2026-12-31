// Snel raten ligt als eigen laag over de pagina waar je was (sinds de filmquiz: de quizpagina). Escape en het kruisje sluiten alleen die laag, wat eronder
// ligt doet intussen niets, en daarna telt die pagina je nieuwe films mee. Nep-fetch, geen netwerk; de films zijn verzonnen.
import './hulp/browser.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { mem } from './hulp/browser.js';

Object.assign(globalThis, { screen: { width: 390, height: 844 }, window: globalThis, addEventListener() {}, innerWidth: 390, innerHeight: 844, Image: class {} });
const el = s => document.querySelector(s), luister = []; document.addEventListener = (soort, fn, opt) => { luister.push({ soort, fn, vang: opt === true || !!opt?.capture }) };
globalThis.matchMedia = vraag => ({ matches: /reduced-motion/.test(vraag) }); el('#sheet').hidden = true; el('#swipe').hidden = true;
/** Een toets of een vinger, zoals de browser hem doorgeeft: eerst wie hem wil opvangen, dan de rest, tot iemand hem tegenhoudt. */
const stuur = (type, wat) => {
  let klaar = false; const e = { type, target: document.body, preventDefault() {}, stopPropagation() { klaar = true }, ...wat };
  for (const vang of [true, false]) if (!klaar) for (const l of luister) if (l.soort === type && l.vang === vang) l.fn(e);
};
const toets = key => stuur('keydown', { key });
/** De bovenste kaart, en je vinger erop (of ernaast) op x. */
const kaart = { style: {}, querySelector: () => null, setPointerCapture() {} }, naast = { closest: () => null }, erop = { closest: s => (s === '.swc.swf' ? kaart : null) };
const vinger = (type, x, target = erop) => stuur('pointer' + type, { target, clientX: x, clientY: 300, pointerId: 1 });
/** Wat er in #swipe staat. Elke keer tekenen geeft nieuwe knoppen, net als in het echt. */
const knop = id => ({ id, tagName: 'BUTTON', isConnected: true, matches: s => s.startsWith('button'), focus() { document.activeElement = this } }), laag = el('#swipe'); let getekend = 0, knoppen = [], html = '';
Object.defineProperty(laag, 'innerHTML', { get: () => '', set(nieuw) { getekend++; html = nieuw; knoppen.forEach(k => { k.isConnected = false }); knoppen = nieuw ? ['kruis', 'gezien'].map(knop) : [] } });
Object.assign(laag, { contains: k => knoppen.includes(k), querySelectorAll: () => knoppen }); el('#swipe button').focus = () => knoppen[0].focus();

const { flags } = await import('../src/flags.js'); Object.assign(flags, { accounts: true, tmdbServer: true });
mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: '' }));
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
zetClientVoorTest({ auth: { getSession: async () => ({ data: { session: { access_token: 'tok-1' } } }) } });
let traag = null; globalThis.fetch = async (url, opt = {}) => (await traag, new Response(JSON.stringify({ antwoorden: JSON.parse(opt.body || '{"verzoeken":[]}').verzoeken.map(v => (v.pad === '/discover/movie'
  ? { status: 200, at: Date.now(), data: { page: v.params.page, total_pages: 9, results: Array.from({ length: 20 }, (_, i) => ({ id: v.params.page * 100 + i, title: `Film ${v.params.page * 100 + i}`, release_date: '1999-05-05', poster_path: '/p.jpg' })) } }
  : { status: 404, at: Date.now(), data: {} })) }), { status: 200 }));
const { store } = await import('../src/core/store/index.js'); await store.init(); await store.wisselNaar('acc-1');
const V = await import('../src/core/sheets.js'), { registerSheet } = await import('../src/core/router.js'), { dispatch } = await import('../src/core/actions.js'), { SW } = await import('../src/features/snelraten/logic.js');
const { bewaakVinger, VINGER } = await import('../src/core/vinger.js'); VINGER.na = 20; bewaakVinger();
await import('../src/features/snelraten/index.js');
let films = 0; const gezien = () => store.films.all().filter(d => d.logs.length).length;
registerSheet('quizpagina', () => V.openSheet('<h1>Quiz</h1>', { kaal: true, tabs: true })); V.registerSheetRefresh('quizpagina', () => { films = gezien() });

const rij = () => V.stapel().map(d => d.k), dicht = () => el('#swipe').hidden, uit = () => ['#sheet', '#scroller', '#tabs'].map(s => el(s).inert), wacht = ms => new Promise(r => setTimeout(r, ms));
const tot = async f => { for (let i = 0; i < 400 && !f(); i++) await wacht(5); assert.ok(f(), String(f)) };
/** Nog vier films op de stapel, en de volgende zijn onderweg (een pagina die nog niet eerder is opgehaald). → die komen binnen */
let blad = 3;
const bijna = async () => {
  let binnen; traag = new Promise(r => { binnen = r }); SW.items.length = 5; SW.page = blad++; dispatch('swseen'); await tot(() => SW.busy && !SW.anim);
  return async () => { binnen(); traag = null; await tot(() => !SW.busy) };
};
beforeEach(async () => { document.activeElement = null; V.sluitLagen(); V.closeSheet(); await wacht(5); await store.wisAlles(); films = 0; V.show({ k: 'quizpagina' }); dispatch('swipe'); await tot(() => SW.items.length > 5) });

test('Escape sluit alleen Snel raten; nog een keer Escape sluit pas de pagina (eerst ging alles in één keer dicht)', () => {
  assert.equal(dicht(), false); assert.deepEqual(uit(), [true, true, true], 'wat eronder ligt doet nu niets');
  toets('Escape'); assert.equal(dicht(), true); assert.deepEqual(rij(), ['quizpagina']); assert.deepEqual(uit(), [false, true, false], 'de pagina en de tabbalk werken weer');
  toets('Escape'); assert.deepEqual(rij(), []);
});

test('de pagina eronder telt na het sluiten je nieuwe films mee, ook de film die je vlak daarvoor aantikte', async () => {
  dispatch('swseen'); await tot(() => gezien() === 1); await tot(() => !SW.anim); dispatch('swseen'); dispatch('swclose');
  assert.equal(films, 1, 'meteen bij het sluiten'); await tot(() => films === 2); assert.deepEqual(rij(), ['quizpagina']);
});

test('twee keer snel op de knop: je begint niet opnieuw', () => {
  const was = SW.items; dispatch('swipe'); assert.equal(SW.items, was);
});

test('uitgelogd: de laag gaat dicht, en de pagina eronder staat daarna niet meer uit', () => {
  V.sluitLagen(); assert.equal(dicht(), true); V.closeSheet(); assert.deepEqual(uit(), [false, false, false]);
});

test('Escape terwijl je een kaart sleept: na het heropenen telt een klik naast de kaart niet als een film die je koos', async () => {
  vinger('down', 200); vinger('move', 220); toets('Escape'); vinger('up', 220);
  dispatch('swipe'); await tot(() => SW.items.length > 5);
  vinger('down', 380, naast); vinger('move', 380, naast); vinger('up', 380, naast); await wacht(300); assert.equal(gezien(), 0);
  vinger('down', 200); vinger('move', 320); vinger('up', 320); await tot(() => gezien() === 1);   // gewoon vegen werkt nog
});

test('er komen films bij terwijl je een kaart sleept: die blijft onder je vinger tot je loslaat', async () => {
  const komenBinnen = await bijna(); vinger('down', 200); vinger('move', 240); const was = getekend;
  await komenBinnen(); assert.ok(SW.items.length > 5); assert.equal(getekend, was, 'je kaart staat er nog');
  vinger('up', 240); await tot(() => getekend === was + 1); assert.equal(gezien(), 1, 'te weinig geveegd: geen keuze');
});

test('er komen films bij terwijl een kaart wegvliegt: hij springt niet eerst terug', async () => {
  const komenBinnen = await bijna(), was = getekend; dispatch('swno'); await komenBinnen(); assert.equal(getekend, was);
  await tot(() => !SW.anim); assert.equal(getekend, was + 1, 'pas als hij weg is, komt de volgende film');
});

test('met het toetsenbord of VoiceOver: je begint op de eerste knop, blijft op je knop, en staat na het sluiten weer waar je was', async () => {
  dispatch('swclose'); const begin = knop('begin'); document.body.contains = k => k === begin; begin.focus();
  dispatch('swipe'); await tot(() => SW.items.length > 5); assert.equal(document.activeElement, knoppen[0]);
  const eerste = SW.items[0].t, volgende = SW.items[1].t, hoor = el('#zeg'); await tot(() => hoor.textContent === eerste);   // waar je begint
  knoppen[1].focus(); const was = knoppen[1]; dispatch('swseen'); await tot(() => knoppen[1] !== was); assert.equal(document.activeElement, knoppen[1], 'dezelfde knop, bij de volgende film');
  await tot(() => hoor.textContent === volgende);   // je staat nog op 'Gezien', dus zegt hij welke film dat nu is
  dispatch('swundo'); await tot(() => hoor.textContent === eerste);   // die ligt dan weer bovenop
  dispatch('swseen'); await tot(() => !SW.anim); dispatch('swundo'); await wacht(150); assert.equal(hoor.textContent, eerste, 'heel snel terug: niet de film die er even lag');
  hoor.textContent = ''; dispatch('swseen'); dispatch('swclose'); await tot(() => !SW.anim); await wacht(150); assert.equal(hoor.textContent, '', 'al dicht: dan ook geen titel meer');
  assert.equal(document.activeElement, begin);
  document.activeElement = null; dispatch('swipe'); assert.equal(document.activeElement, null, 'met je vinger krijgt geen knop de focus');
  await tot(() => SW.items.length > 5); hoor.textContent = ''; dispatch('swseen'); await tot(() => !SW.anim); await wacht(150); assert.equal(hoor.textContent, '', 'en dan zie je de film: niets hardop');
});
test('films die pas later binnenkomen: ook dan hoor je welke er bovenop ligt', async () => {
  dispatch('swclose'); const begin = knop('begin'), hoor = el('#zeg'); document.body.contains = k => k === begin; begin.focus(); let binnen; traag = new Promise(r => { binnen = r });
  mem.set('kb-swipe-p', '8'); dispatch('swipe'); await wacht(150); assert.equal(hoor.textContent, ''); binnen(); traag = null; await tot(() => SW.items.length && hoor.textContent === SW.items[0].t);
  const komenBinnen = await bijna(); await tot(() => hoor.textContent === SW.items[0].t); hoor.textContent = '';
  await komenBinnen(); assert.ok(SW.items.length > 5); await wacht(150); assert.equal(hoor.textContent, '', 'er kwamen films onderop bij: je film blijft dezelfde');
});
test('een toets ingedrukt houden telt één keer', async () => {
  let tegen = 0; const houd = key => stuur('keydown', { key, repeat: true, preventDefault() { tegen++ } }), was = SW.items[0];
  for (const key of ['ArrowRight', 'ArrowLeft', 'ArrowUp', '4', 'Enter']) houd(key); await wacht(20); assert.equal(tegen, 5); assert.equal(SW.anim, false); assert.equal(SW.items[0], was);
  houd('Tab'); assert.equal(tegen, 5, 'door de knoppen lopen mag wel'); toets('ArrowRight'); await tot(() => gezien() === 1);
});
// Keuring 29 december 2026, nummers 107 tot en met 110
test('een sneltoets van je browser (Cmd+1, Alt+pijl) is geen cijfer', async () => {
  let tegen = 0; const was = SW.items[0];
  for (const e of [{ key: '1', metaKey: true }, { key: '3', ctrlKey: true }, { key: 'ArrowLeft', altKey: true }, { key: 'ArrowRight', metaKey: true, repeat: true }]) stuur('keydown', { ...e, preventDefault() { tegen++ } });
  await wacht(300); assert.deepEqual([gezien(), SW.items[0], SW.nee.size, tegen], [0, was, 0, 0]); toets('4'); await tot(() => gezien() === 1);
});
test('breekt de telefoon je veeg af (je wordt gebeld), dan telt hij niet', async () => {
  const was = SW.items[0]; vinger('down', 200); vinger('move', 330); vinger('cancel', 330); await wacht(300); assert.deepEqual([gezien(), SW.items[0], SW.nee.size, SW.anim], [0, was, 0, false]);
  assert.equal(kaart.style.transform, '', 'de kaart ligt weer recht'); vinger('down', 200); vinger('move', 330); vinger('up', 330); await tot(() => gezien() === 1);
});
test('Ongedaan maken lukt niet omdat bewaren mislukt: er verandert niets, en nog eens tikken doet het alsnog', async () => {
  const eerste = SW.items[0]; dispatch('swwant'); await tot(() => !SW.anim); dispatch('swseen'); await tot(() => gezien() === 1 && !SW.anim); const boven = SW.items[0], gezienFilm = store.films.all().find(d => d.logs.length).key;
  const echt = IDBDatabase.prototype.transaction; IDBDatabase.prototype.transaction = function (s, m) { if (m === 'readwrite') throw new DOMException('dicht', 'InvalidStateError'); return echt.call(this, s, m) };
  try { dispatch('swundo'); await wacht(150) } finally { IDBDatabase.prototype.transaction = echt }
  assert.deepEqual([SW.items[0], SW.n, gezien()], [boven, 1, 1]);
  dispatch('swundo'); await tot(() => SW.items[0] !== boven); assert.equal(store.films.get(gezienFilm)?.logs.length || 0, 0); assert.equal('m' + SW.items[0].id, gezienFilm); assert.equal(SW.n, 0);
  dispatch('swundo'); await tot(() => SW.items[0] === eerste);
});
test('gaf je de film intussen op een ander toestel een cijfer, dan geldt wat je nu kiest; Ongedaan maken geeft het vorige terug', async () => {
  const { act, undo } = await import('../src/features/snelraten/logic.js'), x = SW.items[0], log = { id: 'daar', d: '2026-12-01', r: 40, rev: 'van je telefoon', at: 5 }, nu = () => store.films.get('m' + x.id);
  await store.films.put({ key: 'm' + x.id, id: x.id, t: x.t, custom: false, rating: 40, watch: false, logs: [log] });
  assert.equal(await act('seen', 80), true); assert.deepEqual([nu().rating, nu().logs.map(l => [l.d, l.r, l.rev])], [80, [['2026-12-01', 80, 'van je telefoon']]]);
  await undo(); assert.deepEqual([nu().rating, nu().logs.map(l => [l.d, l.r, l.rev])], [40, [['2026-12-01', 40, 'van je telefoon']]]);
  assert.equal(await act('seen', null), true); assert.equal(nu().rating, 40, "'Gezien' zonder sterren haalt je cijfer niet weg");
});
test('wat VoiceOver tegenkomt: alleen de bovenste film, geen stempels, geen sterren waar pijltjestoetsen de film wegvegen, en de knop voor terug blijft bestaan', async () => {
  for (const vak of ['swc nx', 'swtag yes', 'swtag no', 'swtag want', 'swrate']) assert.ok(html.includes(`class="${vak}" aria-hidden="true"`), vak); assert.ok(html.includes('class="swc swf">'), 'de film die aan de beurt is wel');
  assert.match(html, /data-act="swundo"[^>]*aria-disabled="true"/); assert.doesNotMatch(html, / disabled/); dispatch('swno'); await tot(() => !SW.anim); assert.doesNotMatch(html, /aria-disabled/);
});
