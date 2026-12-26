// Groepen: volle rijen in de zaal, de hoogte, de regel met namen, de volgorde van de leden, en wanneer je een groep kunt maken.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size } };
const { zaalVan, zaalRijen, zaalHoogte, magMaken, LEDEN_MAX } = await import('../src/features/groepen/logic.js');
const { setSetting } = await import('../src/core/settings.js');
const { addTexts } = await import('../src/core/i18n/index.js');
for (const l of ['nl', 'en']) addTexts(l, (await import(`../src/features/groepen/${l}.json`, { with: { type: 'json' } })).default, 'groepen');
const { ledenTekst, opRij } = await import('../src/features/groepen/leden.js');

const mens = (n, extra = {}) => ({ id: 'p' + n, naam: 'P' + String(n).padStart(2, '0'), ...extra }), mensen = n => Array.from({ length: n }, (_, i) => mens(i));

test('de zaal: altijd volle rijen van vijf, met precies één plus na de laatste persoon (1 tot en met 26 mensen)', () => {
  for (let n = 1; n <= 26; n++) {
    const zaal = zaalVan(mensen(n), () => null), rijen = zaalRijen(zaal), plat = rijen.flat();
    assert.ok(rijen.every(r => r.length === 5), n + ' mensen'); assert.equal(plat[n], 'plus');
    assert.equal(plat.filter(x => x === 'plus').length, 1); assert.ok(plat.slice(n + 1).every(x => x === null)); assert.ok(plat.slice(n + 1).length < 5);
    assert.equal(rijen.length, Math.floor(n / 5) + 1);
  }
});
test('hoogte: tot en met drie rijen vast, daarboven rolt de zaal', () => {
  assert.deepEqual([1, 2, 3, 4].map(zaalHoogte), [120, 192, 264, null]);
  assert.deepEqual([4, 5, 14, 15].map(n => zaalRijen(mensen(n)).length), [1, 2, 3, 4]);
});
test('volgorde: laatst gekeken, zelfde moment op naam, dan niets gelogd, dan privé; jij bent nooit privé', () => {
  const film = { p1: 5, p2: 9, p3: 5 }, leden = [mens(4), mens(3), mens(5, { prive: true }), mens(1), mens(2), mens(6, { prive: true, jij: true })];
  const zaal = zaalVan(leden, p => (film[p.id] ? { moment: film[p.id] } : null));
  assert.deepEqual(zaal.map(s => s.wie.id), ['p2', 'p1', 'p3', 'p4', 'p6', 'p5']); assert.deepEqual(zaal.map(s => s.prive), [false, false, false, false, false, true]);
});
test('namen onder een groep: tot en met vijf mensen, jij als laatste, daarna een aantal', () => {
  const jij = { id: 'jij', jij: true, naam: 'Noor' }, m = ['Milan', 'Jip', 'Sara', 'Bo', 'Tess'].map(naam => ({ id: naam, naam }));
  setSetting('taal', 'nl');
  assert.equal(ledenTekst([jij, ...m.slice(0, 3)]), 'Milan, Jip, Sara en jij'); assert.equal(ledenTekst([jij]), 'Alleen jij'); assert.equal(ledenTekst([...m, jij]), '6 mensen');
  setSetting('taal', 'en'); assert.equal(ledenTekst([m[0], jij]), 'Milan and you');
});
test('de leden op volgorde: jij, dan wie er nog meer beheerder is, dan de rest, elk op naam', () => {
  const p = (naam, extra = {}) => ({ id: naam.toLowerCase(), naam, ...extra }), jij = p('Noor', { jij: true }), wie = leden => { const r = opRij(leden); return [r.boven, r.rest].map(l => l.map(x => x.id).join()) };
  const leden = [p('Sara'), p('Milan', { beheerder: true }), p('Élise'), jij, p('Bo', { beheerder: true }), p('Eva'), p('Finn')];
  assert.deepEqual(wie(leden), ['noor,bo,milan', 'élise,eva,finn,sara']); assert.deepEqual(wie(leden.map(x => ({ ...x, beheerder: !!x.jij }))), ['noor', 'bo,élise,eva,finn,milan,sara'], 'jij bent beheerder');
  assert.deepEqual(leden.map(x => x.naam)[0], 'Sara', 'de lijst van de groep zelf blijft zoals hij was');
  const zelfde = ['emma_2', 'emma_1', 'emma_3'].map(id => ({ id, naam: 'Emma' })); assert.deepEqual(wie(zelfde), wie([...zelfde].reverse()), 'drie keer Emma staat altijd in dezelfde volgorde');
  assert.deepEqual(wie([]), ['', '']); const veel = mensen(250); assert.equal(opRij([jij, ...veel]).rest.length, 250);
});
test('een groep maken kan met een naam en minstens één ander, en met jou erbij hooguit 250 mensen', () => {
  assert.deepEqual([magMaken('', ['a']), magMaken('  ', ['a']), magMaken('Film', []), magMaken('Film', ['a']), magMaken('x'.repeat(61), ['a']), magMaken('Film', mensen(250)), magMaken('Film', mensen(249))], [false, false, false, true, false, false, true]);
});
test('de app en de database kennen dezelfde grens (intern.groep_max in de nieuwste migratie die hem zet)', () => {
  const map = new URL('../supabase/migrations/', import.meta.url);
  const gezet = readdirSync(map).sort().map(f => readFileSync(new URL(f, map), 'utf8').match(/function intern\.groep_max\(\)[^$]*\$\$ select (\d+) \$\$/)?.[1]).filter(Boolean);
  assert.equal(LEDEN_MAX, Number(gezet.at(-1)));
});
