// De nieuwe Ontdek (voorbeeldversie): de week van de maker, het programma, lopen door de straat, en dat het voorbeeld niets bewaart.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }
};
const { setSetting } = await import('../src/core/settings.js');
const { fmtTijd, fmtWeekdag } = await import('../src/core/format.js');
const A = await import('../src/features/ontdek/agenda.js');
const D = await import('../src/features/ontdek/demo/bron.js');
beforeEach(() => { setSetting('taal', 'nl'); D.vergeet() });

test('de maker wisselt op maandag', () => {
  assert.equal(A.dagenOver('2026-12-21'), 6, 'maandag');
  assert.equal(A.dagenOver('2026-12-22'), 5, 'dinsdag');
  assert.equal(A.dagenOver('2026-12-27'), 0, 'zondag: laatste dag');
});
test('programma: vroegste eerst, ook over de jaarwisseling, zonder wat voorbij is, met de plek in de straat', () => {
  const p = A.programma(D.haal('2026-12-22').huizen, '2026-12-22');
  assert.deepEqual(p.map(h => h.datum.slice(5)), ['12-22', '12-23', '12-27', '12-29', '12-30', '01-02']);
  assert.deepEqual(p.map(h => h.plek), [2, 0, 1, 3, 4, 5]);
  assert.equal(A.programma(D.haal('2026-12-22').huizen, '2026-12-28').length, 3);
});
test('straat: op elk scherm sta je recht voor het huis waar je heen loopt', () => {
  for (const breed of [375, 390, 430]) for (let i = 0; i < 7; i++) {
    const max = A.straatBreed(7) - breed, rol = Math.max(0, Math.min(max, A.rolVoor(i, breed)));
    assert.equal(A.plekBij(rol, breed, 7), i, `huis ${i} op ${breed}`);
  }
  assert.equal(A.plekBij(-80, 390, 7), 0); assert.equal(A.plekBij(9999, 390, 7), 6);
});
test('voorbeeld: elk huis en elke maker is compleet, en elk beeld bestaat', () => {
  for (const taal of ['nl', 'en']) {
    setSetting('taal', taal); const d = D.haal('2026-12-22');
    const beelden = [d.straat.donker, d.straat.leeg, d.week.omslag, d.klas.foto, ...d.huizen.flatMap(h => [h.licht, h.maker.foto, h.maker.film.beeld]), ...d.makers.map(m => m.foto), ...d.week.vragen.map(q => q.beeld).filter(Boolean)];
    for (const b of beelden) assert.ok(existsSync(new URL(b)), b);
    for (const h of d.huizen) for (const k of ['naam', 'plaats', 'stoelen', 'zin', 'erbij', 'tijd']) assert.ok(h[k], `${taal} ${h.id} ${k}`);
    for (const m of d.makers) assert.ok(m.zegt && m.plaats && m.film.titel, m.id);
    assert.equal(d.week.huis.id, 'was'); assert.ok(d.week.huis.kort && d.week.over && d.week.maker.film.zin);
    assert.equal(d.klas.mensen.length, 14); assert.ok(d.klas.mensen.every(p => p.zin && p.film));
  }
  assert.match(D.haal().huizen[0].zin, /washing/);
});
test('kijklijst van het voorbeeld: aan en uit, en er wordt niets bewaard', () => {
  const voor = [...mem.keys()].sort().join();
  assert.equal(D.wissel('zee'), true); assert.equal(D.opLijst('zee'), true); assert.equal(D.wissel('zee'), false); assert.equal(D.opLijst('zee'), false);
  D.wissel('gras'); D.vergeet(); assert.equal(D.opLijst('gras'), false);
  assert.equal([...mem.keys()].sort().join(), voor);
});
test('teksten: tijd, weekdag en van wie iets is', () => {
  assert.equal(fmtTijd('20:30'), '20.30'); assert.equal(fmtWeekdag('2026-12-23'), 'woensdag');
  assert.deepEqual(['Yara', 'Teun', 'Joris', 'Bo', 'Roy', 'Romy'].map(A.bezit), ['Yara’s', 'Teuns', 'Joris’', 'Bo’s', 'Roys', 'Romy’s']);
  setSetting('taal', 'en');
  assert.match(fmtTijd('20:30'), /^8:30\sPM$/); assert.equal(fmtWeekdag('2026-12-23'), 'Wednesday'); assert.equal(A.bezit('Teun'), 'Teun’s');
});
