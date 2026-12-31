// De bewegingen (src/ui/beweeg): de punten waar iets langs gaat, welke letters blijven staan en welke cijfers doordraaien. Alleen rekenen, geen scherm.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { boogStappen, DUUR, metWacht, pilStappen, rekStappen, toetsRest, toetsStappen, VAART, VEER, veerStappen } from '../src/ui/beweeg/stappen.js';
import { getalIn, rolCijfers, waarde, zelfdeLetters } from '../src/ui/beweeg/verschil.js';
import { mag } from '../src/ui/beweeg/basis.js';
import { flags } from '../src/flags.js';

const getallen = s => [...s.matchAll(/-?[\d.]+(?:e-?\d+)?/g)].map(m => +m[0]);
/** 'translateX(3px) scale(1,2)' → [3, 1, 2] */
const punt = k => getallen(k.transform.replace(/translate[XY]/, ''));

test('wachten zit in de stappen zelf: het begint meteen, en staat stil tot het zover is', () => {
  const { stappen, duur } = metWacht([{ opacity: 0 }, { opacity: 1 }], 300, 100);
  assert.equal(duur, 400); assert.deepEqual(stappen.map(s => s.offset), [0, .25, 1]);
  assert.deepEqual(stappen.map(s => s.opacity), [0, 0, 1]); assert.equal(stappen[0].easing, 'linear'); assert.equal(stappen[1].easing, VAART.uit);
  const drie = metWacht([{ opacity: 0 }, { opacity: 1, offset: .2 }, { opacity: 0 }], 200, 0, 'ease-in');
  assert.deepEqual(drie.stappen.map(s => [s.offset, s.easing]), [[0, 'ease-in'], [.2, 'ease-in'], [1, 'ease-in']]);
});

test('elke rij stappen loopt van 0 naar 1, zonder terug te gaan', () => {
  const rijen = [rekStappen({ ver: 90, b: 60 }), rekStappen({ ver: -300, b: 60, was: 1.4 }), ...Object.values(boogStappen({ dx: 80, dy: 300, eind: .14, weg: true, pop: true })), ...Object.values(boogStappen({ dx: 80, dy: -300, omhoog: true })), veerStappen(VEER.los, p => ({ opacity: p }))];
  for (const rij of rijen) {
    const o = metWacht(rij, 100, 40).stappen.map(s => s.offset); assert.equal(o[0], 0); assert.equal(o[o.length - 1], 1);
    o.forEach((x, i) => assert.ok(!i || x >= o[i - 1], o.join(' ')));
  }
});

test('een veer schiet iets door en komt precies uit', () => {
  for (const vorm of Object.values(VEER)) {
    const s = veerStappen(vorm, p => ({ x: p })), top = Math.max(...s.map(k => k.x));
    assert.ok(Math.abs(s[0].x) < 1e-9); assert.equal(s[s.length - 1].x, 1); assert.ok(top > 1 && top < 1.15, `top ${top}`);
    assert.ok(Math.abs(vorm(1) - 1) < .01, 'aan het eind geen sprong');
  }
});

test('gelijk met het toetsenbord: zo gaat dat van iOS ook, het schiet nooit door, en het komt precies uit', () => {
  assert.deepEqual([toetsRest(-20), toetsRest(0), toetsRest(DUUR.toets), toetsRest(9999)], [1, 1, 0, 0]);
  for (const [ms, rest] of [[50, .671], [100, .318], [150, .132], [200, .051]]) assert.ok(Math.abs(toetsRest(ms) - rest) < .002, `na ${ms} ms nog ${toetsRest(ms)}`);   // uitgelezen op iOS 27
  const y = toetsStappen(396).map(s => getallen(s.transform)[0]); assert.deepEqual([y[0], y.at(-1)], [396, 0]); y.forEach((v, i) => assert.ok(!i || v < y[i - 1], y.join(' ')));
  assert.deepEqual([0, -1].map(i => toetsStappen(-40, -396).at(i).transform), ['translateY(-40px)', 'translateY(-396px)']);
});

test('het vak begint waar het stond, wordt onderweg langer en platter, en eindigt precies op zijn plek', () => {
  for (const ver of [120, -240]) {
    const s = rekStappen({ ver, b: 80, was: 1.25 }).map(punt);
    assert.deepEqual(s[0], [ver, 1.25, 1]); assert.deepEqual(s[4], [0, 1, 1]);
    assert.ok(s[1][1] > 1.25 && s[1][2] < 1, 'onderweg uitgerekt en plat'); assert.ok(s[2][1] < 1 && s[2][2] > 1, 'bij aankomst kort en hoog');
    assert.equal(Math.sign(s[2][0]), -Math.sign(ver), 'het drukt tegen de rand waar het heen ging');
    assert.ok(Math.abs(s[1][0]) < Math.abs(ver) && Math.sign(s[1][0]) === Math.sign(ver));
  }
  const staand = rekStappen({ ver: 58, b: 58, staand: true }); assert.match(staand[0].transform, /^translateY\(58px\)/); assert.ok(getallen(staand[1].transform.split('scale')[1])[1] > 1);
});

test('van een smalle naar een brede knop blijven de hoeken rond: alleen het midden rekt uit', () => {
  const vorm = { ver: -200, b: 212, was: 51 / 212 }, rond = 18, s = pilStappen({ ...vorm, rond }), heel = rekStappen(vorm).map(punt);
  for (const [i, [x, lang, dik]] of heel.entries()) {
    const links = punt(s.links[i])[0], rechts = 212 + punt(s.rechts[i])[0], [mx, schaal] = getallen(s.midden[i].transform.replace('translateX', '').replace('scaleX', '')), halve = (212 - 2 * rond) * schaal / 2;
    assert.ok(Math.abs(rechts - links - lang * 212) < 1e-6 && Math.abs((links + rechts) / 2 - 106 - x) < 1e-6, 'even lang en op dezelfde plek als het vak zelf');
    assert.ok(Math.abs(106 + mx - halve - (links + rond)) < 1e-6 && Math.abs(106 + mx + halve - (rechts - rond)) < 1e-6, 'het midden sluit aan op de uiteinden');
    assert.deepEqual(getallen(s.geheel[i].transform.replace('scaleY', '')), [dik]); for (const deel of Object.values(s)) assert.deepEqual([deel[i].offset, deel[i].easing], [rekStappen(vorm)[i].offset, rekStappen(vorm)[i].easing]);
  }
});

test('hoe verder het vak moet, hoe langer het wordt, tot een grens', () => {
  const lang = ver => punt(rekStappen({ ver, b: 60 })[1])[1];
  assert.ok(lang(60) < lang(240)); assert.equal(lang(6000), lang(9000)); assert.ok(lang(9000) <= 1.42);
});

test('een boog: naar beneden springt hij eerst op, naar boven gaat hij in één keer', () => {
  const neer = boogStappen({ dx: 100, dy: 400, hoog: 46, eind: .14, weg: true, pop: true }), y = neer.hoogte.map(s => getallen(s.transform.replace('translateY', ''))[0]);
  assert.deepEqual(y, [0, -46, 400]); assert.equal(neer.maat[0].opacity, 0); assert.equal(neer.maat[neer.maat.length - 1].opacity, 0); assert.match(neer.maat[neer.maat.length - 1].transform, /scale\(\.?0?\.14\)/);
  const op = boogStappen({ dx: 100, dy: -300, omhoog: true, eind: .9 }); assert.equal(op.hoogte.length, 2); assert.equal(op.maat[op.maat.length - 1].opacity, 1);
});

test('letters die in allebei staan blijven, in dezelfde volgorde', () => {
  const samen = (a, b) => [...zelfdeLetters([...a], [...b])].map(([j, i]) => [b[j], a[i]]), blijft = (a, b) => samen(a, b).map(x => x[0]).join('');
  assert.equal(blijft('Inloggen', 'Even inloggen…'), 'nloggen'); assert.equal(blijft('Zet op kijklijst', 'Op je kijklijst'), 'pkijklijst');
  assert.equal(blijft('Chat', 'Groepen'), ''); assert.ok(samen('Activiteiten', 'Ongelezen').every(([a, b]) => a === b));
  const paar = [...zelfdeLetters([...'Ingelogd'], [...'Inloggen'])]; paar.forEach(([j, i], n) => assert.ok(!n || (j > paar[n - 1][0] && i > paar[n - 1][1]), 'geen letters die elkaar kruisen'));
  assert.equal(zelfdeLetters([...'a b'], [...'c d']).size, 0);   // een spatie telt niet
});

test('van een getal draaien alleen de cijfers die veranderen, van rechts af', () => {
  assert.deepEqual(rolCijfers('9', '10'), [{ nu: '1', was: '' }, { nu: '0', was: '9' }]);
  assert.deepEqual(rolCijfers('10', '9'), [{ nu: '', was: '1' }, { nu: '9', was: '0' }]);
  assert.deepEqual(rolCijfers('214', '215'), [{ nu: '2', was: null }, { nu: '1', was: null }, { nu: '5', was: '4' }]);
  assert.deepEqual(getalIn('1.204 films, jij zag er 6'), { voor: '', getal: '1.204', na: ' films, jij zag er 6' }); assert.equal(waarde('1.204'), 1204);
  assert.deepEqual(getalIn('Al 12 beoordeeld'), { voor: 'Al ', getal: '12', na: ' beoordeeld' }); assert.equal(getalIn('Nog geen films'), null);
});

test('zonder echt scherm, of met de vlag uit, beweegt er niets', () => { assert.equal(flags.bewegingen, true); assert.equal(mag(), false) });

test('duur en vaart staan alleen in stappen.js, en geen beweging gebruikt linear(…) of een delay', () => {
  const map = new URL('../src/ui/beweeg/', import.meta.url);
  for (const n of readdirSync(map).filter(n => n.endsWith('.js'))) {
    const code = readFileSync(new URL(n, map), 'utf8').replace(/\/\/.*|\/\*[\s\S]*?\*\//g, ''); assert.doesNotMatch(code, /linear\(/, n); assert.doesNotMatch(code, /\bdelay\b/, n);
    if (n !== 'basis.js') assert.doesNotMatch(code, /\.animate\(/, `${n}: gebruik an() uit basis.js`);
  }
  for (const [n, ms] of Object.entries(DUUR)) assert.ok(ms <= 700 || ['gloed', 'gloedKort', 'ronde'].includes(n), `${n} duurt te lang`);
});
