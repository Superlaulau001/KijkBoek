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
const { fotoHtml } = await import('../src/features/ontdek/foto.js');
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
test('straat op een breed scherm: vanaf het huis dat je koos loop je langs elk huis tot het eind, nooit de verkeerde kant op', () => {
  for (const n of [4, 7, 12]) for (const breed of [700, 744, 948, 1220, 1660, 2300]) for (let plek = 0; plek < n; plek++) {
    const max = Math.max(0, A.straatBreed(n) - breed), rol = Math.max(0, Math.min(max, A.rolVoor(plek, breed))), anker = { rol, plek }, wat = `huis ${plek} van ${n} op ${breed}`;
    const loop = stap => { const rij = [plek]; for (let r = rol; r >= 0 && r <= max; r += stap) { const i = A.plekBij(r, breed, n, anker); if (i !== rij.at(-1)) rij.push(i) } return rij };
    assert.equal(A.plekBij(rol, breed, n, anker), plek, wat);
    assert.deepEqual(loop(1), rol < max ? Array.from({ length: n - plek }, (_, i) => plek + i) : [plek], wat + ' naar rechts');
    assert.deepEqual(loop(-1), rol > 0 ? Array.from({ length: plek + 1 }, (_, i) => plek - i) : [plek], wat + ' naar links');
  }
});
test('titelbeeld: hoe breed een naam wordt, klopt met wat er in de browser gemeten is', () => {
  const gemeten = { 'Yara Boumans': 6.49, 'Bo Tan': 3.02, 'Emma Wammes': 7.29, 'Jip Gijsberts': 5.72, 'Sebastiaan van der Meulen': 12.22, 'Mohammed El Khatib': 9.63, 'Willem Wouwermans': 9.56, 'Lili Fili': 2.74,
    'Çağla Şimşek': 6.18, 'Zoë d’Hondt': 5.61, 'Łukasz Nowak': 6.57, 'GÜLSÜM ÖZTÜRK': 8.36, 'Quinten Vrij': 5.32, 'Fatma Yıldırım': 6.47, 'Ngô Thị Ánh': 5.55, 'Kofi Annan-Mensah': 9.03 };
  for (const [naam, em] of Object.entries(gemeten)) { const scheelt = A.naamBreed(naam) / em - 1; assert.ok(scheelt > -.03 && scheelt < .12, `${naam}: ${A.naamBreed(naam)} in plaats van ${em}`) }
  assert.deepEqual(['Yara Boumans', 'Bo Tan', 'Jan Bakker', 'Ayla Demirci', 'Teun Akkerhuis', 'Çelik', 'Zoë', 'Ngô Thị'].map(A.heeftStaart), [false, false, true, true, false, true, false, true]);
});
test('titelbeeld: een lang citaat stopt bij het eind van een zin, of bij een heel woord', () => {
  setSetting('taal', 'nl'); for (const m of D.haal('2026-12-22').makers) assert.equal(A.kortCitaat(m.zegt), m.zegt, m.id);
  assert.equal(A.kortCitaat('Ik mocht de snackbar lenen tot vijf uur. Om half zes stond de eerste klant er alweer, en die wilde een kroket met mosterd. Dus.'), 'Ik mocht de snackbar lenen tot vijf uur.');
  assert.equal(A.kortCitaat('Echt? Ik mocht de snackbar lenen tot vijf uur ’s ochtends en om half zes stond de eerste klant er alweer, die wilde een kroket.'), 'Echt? Ik mocht de snackbar lenen tot vijf uur ’s ochtends en om half zes stond de eerste klant er…', 'een heel korte eerste zin zegt te weinig');
  for (const n of [101, 150, 240]) { const lang = 'woorden, met komma’s '.repeat(20).slice(0, n), kort = A.kortCitaat(lang); assert.ok(kort.length <= 101 && kort.endsWith('…') && !/[\s,]…$/.test(kort) && lang.startsWith(kort.slice(0, -1)), kort) }
});
test('’s hoort bij het woord erna, dus nooit los aan het eind van een regel', () => {
  assert.equal(A.bijElkaar('tot vijf uur ’s ochtends in ’t huis'), 'tot vijf uur ’s\u00a0ochtends in ’t\u00a0huis'); assert.equal(A.bijElkaar('Yara’s film, ik zag ’m niet'), 'Yara’s film, ik zag ’m niet');
});
test('de foto op een telefoon: alleen de foto, de kop en de naam op twee regels', () => {
  for (const pagina of [false, true]) {
    const html = fotoHtml(D.haal('2026-12-22').week, { pagina });
    assert.match(html, /style="--n:7">Yara <br>Boumans</); assert.match(html, /m-omslag\.webp/); assert.ok(!/fotozegt|fotowaas|--m:|omslag-groot/.test(html), html);
  }
});
test('voorbeeld: elk huis en elke maker is compleet, en elk beeld bestaat', () => {
  for (const taal of ['nl', 'en']) {
    setSetting('taal', taal); const d = D.haal('2026-12-22');
    const beelden = [d.straat.donker, d.straat.leeg, d.week.omslag, d.week.omslagGroot, ...[d.week.maker, ...d.makers].flatMap(m => [m.crew.foto, ...m.crew.mensen.map(p => p.foto), ...m.ook.map(o => o.beeld)]).filter(Boolean), ...d.huizen.flatMap(h => [h.licht, h.maker.foto, h.maker.film.beeld]), ...d.makers.flatMap(m => [m.foto, m.portret, m.film.beeld]).filter(Boolean), ...d.week.vragen.map(q => q.beeld).filter(Boolean)];
    for (const b of beelden) assert.ok(existsSync(new URL(b)), b);
    for (const h of d.huizen) for (const k of ['naam', 'plaats', 'stoelen', 'zin', 'erbij', 'tijd']) assert.ok(h[k], `${taal} ${h.id} ${k}`);
    for (const m of d.makers) { assert.ok(m.zegt && m.plaats && m.film.titel && m.film.zin && m.crew.mensen.length > 1 && m.ook.length, m.id); assert.ok(!m.crew.foto || m.crew.mensen.some(p => p.id === m.id), 'de maker staat zelf ook op de foto'); for (const p of m.crew.mensen) assert.ok(p.naam && p.wat && (m.crew.foto ? p.zin && p.x && p.y && p.m : p.foto), `${taal} ${m.id} ${p.id}`) }
    assert.equal(d.week.huis.id, 'was'); assert.ok(d.week.huis.kort && d.week.over && d.week.maker.film.zin);
    assert.equal(d.makers.length, 14); assert.equal(d.makers.filter(m => m.crew.foto).length, 7);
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
