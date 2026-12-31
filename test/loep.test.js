// De loep die uitklapt tot een zoekveld (ui/loep.js, vlag zoekInEigen): wat het veld onthoudt, wanneer het dichtgaat en hoe vaak de lijst opnieuw getekend
// wordt. En wat je ermee vindt: je films op Profiel en je gesprekken op Vrienden. De pagina is hier nagemaakt, en er beweegt niets.
import './hulp/browser.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const luister = {}, beelden = new Map(); let nr = 0;
document.addEventListener = (soort, fn) => { (luister[soort] ??= []).push(fn) };
globalThis.requestAnimationFrame = fn => { beelden.set(++nr, fn); return nr }; globalThis.cancelAnimationFrame = n => beelden.delete(n);
/** Eén beeld verder. */
const beeld = () => { const nu = [...beelden.values()]; beelden.clear(); nu.forEach(f => f()) };
const meld = (soort, target, meer = {}) => { const e = { target, preventDefault() { e.tegen = true }, stopPropagation() {}, ...meer }; luister[soort].forEach(f => f(e)); return e };

const paginas = {}, zoek = document.querySelector; document.querySelector = s => { const m = /^\[data-loep="(\w+)"\]$/.exec(s); return m ? paginas[m[1]]?.vak ?? null : zoek(s) };
/** Een verse loep in de pagina, zoals loepHtml() hem neerzet. */
function pagina(naam) {
  const klassen = new Set(), el = (soort, meer) => ({ closest: s => (s === '.loep' ? vak : s === soort ? delen[soort] : null), matches: s => s === soort, focus() { document.activeElement = this }, blur() { if (document.activeElement === this) document.activeElement = null }, ...meer });
  const delen = { input: el('input', { value: '', isConnected: true }), '.loep-knop': el('.loep-knop', { inert: false }), '.loep-kruis': el('.loep-kruis'), '.loep-veld': { inert: true } };
  const vak = {
    dataset: { loep: naam }, querySelector: s => delen[s] || null, querySelectorAll: () => [], contains: x => Object.values(delen).includes(x), getBoundingClientRect: () => ({ top: 0 }),
    classList: { add: k => klassen.add(k), remove: k => klassen.delete(k), contains: k => klassen.has(k), toggle: (k, aan) => (aan ? klassen.add(k) : klassen.delete(k)) }
  };
  return paginas[naam] = { vak, klassen, veld: delen.input, knop: delen['.loep-knop'], kruis: delen['.loep-kruis'], dicht: () => delen['.loep-veld'].inert && !delen['.loep-knop'].inert && !klassen.has('open') };
}

const { handle } = await import('../src/core/actions.js'), { loepVraag, maakLoep, sluitLoep, zetLoep } = await import('../src/ui/loep.js');
let getekend = 0, omhoog = 0; maakLoep('films', { lijst: '#lijst', teken: () => { getekend++; zetLoep('films') }, voor: () => omhoog++ });
const tik = (soort, naam = 'films') => handle({ dataset: { [soort]: naam } }, {}), typ = (p, tekst) => { p.veld.value = tekst; meld('input', p.veld) };
/** Een open loep waar q in staat, met alles op nul. */
function open(q = '') {
  sluitLoep('films', { stil: true }); const p = pagina('films'); zetLoep('films'); tik('loepOp'); if (q) typ(p, q); beeld(); beelden.clear(); getekend = 0; return p;
}

test('de loep wordt een veld waar je meteen in kunt typen, en de lijst wordt per beeld hooguit één keer getekend', () => {
  const p = pagina('films'); zetLoep('films'); assert.ok(p.dicht()); assert.equal(loepVraag('films'), '');
  tik('loepOp'); assert.ok(!p.dicht()); assert.equal(document.activeElement, p.veld); assert.equal(omhoog, 1); assert.equal(getekend, 0, 'een leeg veld verandert niets aan de lijst');
  typ(p, 'm'); typ(p, ' mi '); assert.equal(getekend, 0); beeld(); assert.equal(getekend, 1); assert.equal(loepVraag('films'), 'mi'); assert.equal(p.veld.value, ' mi ', 'wat je typt blijft zoals je het typte');
  tik('loepOp'); assert.equal(omhoog, 1, 'nog een tik op een open loep doet niets'); assert.equal(loepVraag('bestaat niet'), '');
});

test('tekent de pagina een nieuw veld, dan staat het zoals je het achterliet', () => {
  open('mi'); const nieuw = pagina('films'); zetLoep('films'); assert.ok(!nieuw.dicht()); assert.equal(nieuw.veld.value, 'mi');
});

test('verlaat je een leeg veld, dan wordt het weer een loep; staat er iets in, dan blijft het', () => {
  let p = open(); document.activeElement = null; meld('focusout', p.veld); beeld(); assert.ok(p.dicht());
  p = open('mi'); document.activeElement = null; meld('focusout', p.veld); beeld(); assert.ok(!p.dicht()); assert.equal(loepVraag('films'), 'mi');
  p = open(); meld('focusout', p.veld); beeld(); assert.ok(!p.dicht(), 'een ander venster van je computer: je staat hier nog in het veld');
  p = open(); document.activeElement = p.kruis; meld('focusout', p.veld); beeld(); assert.ok(!p.dicht(), 'met Tab naar het kruisje: je bent er nog');
  p = open(); document.activeElement = null; meld('focusout', p.knop); beeld(); assert.ok(!p.dicht(), 'de loep zelf raakt de aandacht kwijt zodra het veld opengaat');
});

test('het kruisje en Escape: dicht en leeg, en daarna staat de hele lijst er weer', async () => {
  let p = open('mi'); assert.ok(meld('mousedown', p.kruis).tegen, 'anders ben je het veld al uit voor de klik er is');
  tik('loepDicht'); assert.ok(p.dicht()); assert.equal(loepVraag('films'), ''); assert.equal(document.activeElement, null); assert.equal(getekend, 0, 'eerst de beweging');
  beeld(); beeld(); assert.equal(getekend, 1); await null; await null; assert.equal(p.veld.value, ''); assert.ok(!p.klassen.has('gaat'));
  p = open('mi'); assert.ok(meld('keydown', p.veld, { key: 'Escape' }).tegen); assert.ok(p.dicht()); assert.equal(document.activeElement, p.knop, 'je bent weer bij de loep');
  p = open(); tik('loepDicht'); beeld(); beeld(); assert.equal(getekend, 0, 'er stond niets in: de lijst was al goed');
});

test('Enter doet alleen het toetsenbord weg, en niet terwijl je nog een letter samenstelt', () => {
  const p = open('mi'); meld('keydown', p.veld, { key: 'Enter', isComposing: true }); assert.equal(document.activeElement, p.veld);
  meld('keydown', p.veld, { key: 'Enter' }); assert.equal(document.activeElement, null); assert.equal(loepVraag('films'), 'mi');
});

test('naar een ander onderdeel: stil dicht, en niemand tekent hier nog', () => {
  const p = open('mi'); sluitLoep('films', { stil: true }); assert.ok(p.dicht()); assert.equal(p.veld.value, ''); beeld(); beeld(); assert.equal(getekend, 0);
  open('mi'); delete paginas.films; sluitLoep('films', { stil: true }); assert.equal(loepVraag('films'), '', 'ook als de pagina al weg is');
});

test('je films: de beste eerst, bij gelijke stand in de sortering die je koos, en zoals ze op je scherm heten', async () => {
  const { zoekMijnFilms } = await import('../src/features/profiel/logic.js'), films = [[4, 'Zaterdagclub'], [1, 'Club Zero'], [3, 'Fight Club'], [2, 'Club Amore']].map(([id, t]) => ({ id, t }));
  assert.deepEqual(zoekMijnFilms('club', films).map(f => f.id), [1, 2, 3, 4]); assert.deepEqual(zoekMijnFilms('niets', films), []); assert.equal(zoekMijnFilms('', films), films);
});

test('je gesprekken: eerst wie zo heet, dan de groepen waar zo iemand in zit; jijzelf telt niet', async () => {
  const { zoekGesprekken } = await import('../src/features/chat/gesprek-logic.js');
  const groep = (naam, ...leden) => ({ naam, groep: { leden: [...leden.map(l => ({ naam: l })), { naam: 'Mies', jij: true }] } }), lijst = [groep('Zondagfilm', 'Milan', 'Zoë'), { naam: 'Zoë' }, groep('Filmclub', 'Jip'), { naam: 'Milan' }];
  const vind = q => zoekGesprekken(lijst, q, g => g.naam).map(g => g.naam);
  assert.deepEqual(vind('mi'), ['Milan', 'Zondagfilm']); assert.deepEqual(vind('zoe'), ['Zoë', 'Zondagfilm']); assert.deepEqual(vind('film'), ['Zondagfilm', 'Filmclub']);
  assert.deepEqual(vind('mies'), []); assert.equal(zoekGesprekken(lijst, ' ', g => g.naam), lijst);
});
