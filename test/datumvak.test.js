// Een datum in drie vakjes (ui/datumvak.js): je typt gewoon door, en geen cijfer gaat verloren of komt in het verkeerde vakje.
import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
import './hulp/browser.js';

const luister = {}; document.addEventListener = (soort, fn) => { luister[soort] = fn }; Object.assign(globalThis, { screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 844, addEventListener() {}, window: globalThis });
const { datumVak, naarVak, typDatum, verdeel, wisTerug } = await import('../src/ui/datumvak.js');

/** Drie nagemaakte vakjes. toets('5') typt in het vakje waar het toetsenbord bij hoort, toets('wis') haalt weg, tik(1) is een tik op de maand. */
function vakjes(vinger, begin = {}) {
  let staat = { dag: '', maand: '', jaar: '', ...begin }; const vakken = ['dag', 'maand', 'jaar'].map(name => {
    const klassen = new Set(), ivak = { classList: { toggle: (k, aan) => (aan ? klassen.add(k) : klassen.delete(k)) } };
    return { name, value: staat[name], klassen, alles: false, closest: s => (s === '.ivak' ? ivak : { querySelectorAll: () => vakken }), select() { this.alles = true }, setSelectionRange() { this.alles = false },
      focus() { const was = document.activeElement; if (was === this) return; document.activeElement = this; if (was) luister.focusout({ target: was }) } };
  });
  document.querySelectorAll = () => vakken; document.activeElement = null; vakken[0].focus();
  return {
    vakken, tik(i) { luister.pointerdown({ target: vakken[i] }); vakken[i].focus(); vakken[i].setSelectionRange() },
    toets(wat) {
      const veld = document.activeElement, wis = wat === 'wis'; if (wis && !veld.value) return wisTerug(veld) && staat;
      veld.value = wis ? (veld.alles ? '' : veld.value.slice(0, -1)) : (veld.alles ? '' : veld.value) + wat; veld.alles = false; staat = typDatum(veld, staat, { wis, vinger }); return staat;
    },
    typ(cijfers) { return [...cijfers].map(c => this.toets(c)).at(-1) },
    staat: () => vakken.map(v => v.value).join('-'), echt: () => document.activeElement?.name, ring: () => vakken.find(v => v.klassen.has('nu'))?.name || document.activeElement?.name
  };
}

/** Een test met een eigen klok. Aan het eind gaat het toetsenbord weg: dan loopt er niets door naar de volgende test. */
const metKlok = (naam, fn) => test(naam, () => { mock.timers.enable({ apis: ['setTimeout'] }); try { fn() } finally { luister.focusout({ target: document.activeElement }); mock.timers.reset() } });

metKlok('acht cijfers achter elkaar: elk komt waar het hoort, met een toetsenbord en op een telefoon', () => {
  for (const vinger of [false, true]) for (const [cijfers, datum] of [['05121998', '05-12-1998'], ['31011990', '31-01-1990'], ['421998', '4-2-1998'], ['5121998', '5-12-1998'], ['1431998', '14-3-1998'], ['051219987', '05-12-1998']]) {
    const v = vakjes(vinger); for (const c of cijfers.slice(0, datum.replaceAll('-', '').length - 1)) assert.equal(v.toets(c).klaar, false, 'nog niet klaar'); const r = v.toets(datum.at(-1)); assert.equal(r.klaar, true);
    assert.equal(v.staat(), datum); assert.deepEqual([r.dag, r.maand, r.jaar].join('-'), datum); if (cijfers.length > 8) { assert.equal(v.toets('7').klaar, false, 'een cijfer te veel verandert niets'); assert.equal(v.staat(), datum) }
  }
});

metKlok('op een telefoon blijft het toetsenbord waar je begon tot je even wacht: de ring wijst wel meteen waar je bent', () => {
  const v = vakjes(true), wijst = () => [v.echt(), v.ring()]; v.typ('0'); assert.deepEqual(wijst(), ['dag', 'dag']); v.typ('5'); assert.deepEqual(wijst(), ['dag', 'maand']); assert.ok(v.vakken[0].klassen.has('elders'), 'de dag toont dan geen ring en geen cursor');
  mock.timers.tick(600); v.typ('12'); assert.deepEqual(wijst(), ['dag', 'jaar']); mock.timers.tick(600); assert.deepEqual(wijst(), ['dag', 'jaar'], 'elke toets begint opnieuw te tellen'); mock.timers.tick(200); assert.deepEqual(wijst(), ['jaar', 'jaar']);
  assert.deepEqual(v.vakken.map(x => x.klassen.size), [0, 0, 0]); v.typ('1998'); assert.equal(v.staat(), '05-12-1998');
  const w = vakjes(true); w.typ('05'); document.activeElement = null; luister.focusout({ target: w.vakken[0] }); mock.timers.tick(2000); assert.deepEqual([w.echt(), w.ring()], [undefined, undefined], 'je deed het toetsenbord weg: dan komt het niet vanzelf terug');
});
test('met een toetsenbord sta je meteen in het volgende vakje', () => { const v = vakjes(false); v.typ('05'); assert.deepEqual([v.echt(), v.vakken[1].klassen.size], ['maand', 0]) });

metKlok('wissen gaat terug langs de vakjes', () => {
  const v = vakjes(true); v.typ('05121'); const rij = []; for (let i = 0; i < 5; i++) { v.toets('wis'); rij.push(`${v.staat()} ${v.ring()}`) }
  assert.deepEqual(rij, ['05-12- jaar', '05-1- maand', '05-- maand', '0-- dag', '-- dag']); v.typ('7'); assert.equal(v.staat(), '7--');
  const l = vakjes(false); l.typ('051'); l.toets('wis'); assert.equal(l.staat(), '05--'); l.toets('wis'); assert.deepEqual([l.echt(), l.staat()], ['dag', '05--'], 'eerst terug naar het vakje'); l.toets('wis'); assert.equal(l.staat(), '0--');
});

metKlok('achteraf verbeteren: alleen het vakje dat je aantikt, en wat je dan typt vervangt het volgende niet zomaar', () => {
  const v = vakjes(true, { dag: '05', maand: '12', jaar: '1998' }); v.tik(1); v.toets('wis'); assert.equal(v.staat(), '05-1-1998'); v.typ('1'); assert.deepEqual([v.staat(), v.ring()], ['05-11-1998', 'jaar']); mock.timers.tick(800);
  assert.equal(v.vakken[2].alles, true, 'het jaar is gekozen: typ je door, dan komt dat ervoor in de plaats'); assert.equal(v.staat(), '05-11-1998'); v.typ('1999'); assert.equal(v.staat(), '05-11-1999');
  const w = vakjes(true); w.typ('31'); assert.equal(w.ring(), 'maand'); w.tik(0); assert.equal(w.ring(), 'dag', 'je tikt zelf weer op de dag'); w.toets('wis'); w.typ('0'); assert.equal(w.staat(), '30--');
  const f = vakjes(true); f.typ('31021998'); naarVak(f.vakken[0], true); assert.deepEqual([f.ring(), f.vakken[0].alles], ['dag', true], 'die dag bestaat niet: de app zet je terug op de dag'); mock.timers.tick(2000); assert.equal(f.ring(), 'dag'); f.typ('2'); f.typ('8'); assert.equal(f.staat(), '28-02-1998');
});

test('een hele datum plakken kan ook, en iets anders dan cijfers komt er niet in', () => {
  const was = ['', '', '']; assert.deepEqual(verdeel(was, { hier: 0 }, '5-12-1998').w, ['5', '12', '1998']); assert.deepEqual(verdeel(was, { hier: 0 }, '05121998123').w, ['05', '12', '1998']); assert.deepEqual(verdeel(was, { hier: 2 }, 'abc').w, was);
  assert.deepEqual(verdeel(['05', '12', '1998'], { hier: 0 }, '3'), { w: ['3', '12', '1998'], i: 0, vers: false }, 'je koos alles en typte een 3'); assert.deepEqual(was, ['', '', ''], 'wat er was blijft zoals het was');
});
test('de browser mag je geboortedatum niet onthouden', () => {
  const html = datumVak({ id: 'p-', naam: { dag: 'Dag', maand: 'Maand', jaar: 'Jaar' }, leeg: { dag: '14', maand: '3', jaar: '2005' }, waarde: { dag: '5', maand: '', jaar: '' } });
  assert.equal(html.match(/autocomplete="off"/g).length, 3); assert.deepEqual([...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]), ['p-dag', 'p-maand', 'p-jaar']); assert.match(html, /id="p-dag"[^>]*value="5"/);
});
