// Over jou, bovenaan je profiel (features/profiel): je foto op zijn plek schuiven, wat er van je foto, je naam en je zin bewaard wordt, en dat het op dit toestel
// blijft wachten zolang de server het nog niet kent (flags.profielSync, migratie 44). Nep-toestel en nep-server, geen netwerk.
import './hulp/browser.js';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { nepServer } from './hulp/nepserver.js';

document.createElement = () => ({ addEventListener() {}, click() {} }); document.body.append = () => {};   // het bestandsveld van mij-acties.js
Object.assign(globalThis, { window: globalThis, screen: { width: 402, height: 874 }, innerWidth: 402, innerHeight: 874, addEventListener() {} });
const scherm = document.querySelector('#v-profiel'); scherm.querySelector = s => document.querySelector(s);   // de drie delen van het profiel staan echt in beeld
const { flags } = await import('../src/flags.js'), { store } = await import('../src/core/store/index.js');
const U = await import('../src/features/profiel/uitsnede.js'), M = await import('../src/features/profiel/mij-logic.js'), { mijBlok } = await import('../src/features/profiel/mij.js');
const { nietVerstuurd, waaromWacht } = await import('../src/core/wachten.js'), { importBackup, backupBlob } = await import('../src/features/dev/logic.js');
await import('../src/features/profiel/index.js'); const { viewProfiel } = await import('../src/features/profiel/screen.js');

const FOTO = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==', STAAND = { b: 1200, h: 1600 }, LIGGEND = { b: 4000, h: 3000 }, bijna = (a, b, wat) => assert.ok(Math.abs(a - b) < 1e-6, `${wat}: ${a} en ${b}`);

// ---------- de foto op zijn plek schuiven ----------
test('je begint met het hele korte stuk van de foto, bij een staande foto iets boven het midden', () => {
  assert.deepEqual(U.stuk(U.begin(LIGGEND), LIGGEND), { x: 500, y: 0, b: 3000, h: 3000 });
  assert.deepEqual(U.stuk(U.begin(STAAND), STAAND), { x: 0, y: 40, b: 1200, h: 1200 });
  assert.deepEqual(U.stuk(U.begin({ b: 500, h: 500 }), { b: 500, h: 500 }), { x: 0, y: 0, b: 500, h: 500 });
});

test('hoe je ook schuift en knijpt: het rondje blijft binnen de foto, en het stuk wordt nooit te klein om scherp te zijn', () => {
  let r = 7; const kans = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (const f of [STAAND, LIGGEND, { b: 300, h: 2000 }, { b: 200, h: 180 }, { b: 90, h: 120 }]) {
    let s = U.begin(f);
    for (let i = 0; i < 400; i++) {
      s = i % 2 ? U.schuif(s, kans() * 4 - 2, kans() * 4 - 2, f) : U.zoom(s, kans() * 9, f, kans() - .5, kans() - .5);
      const v = U.stuk(s, f); assert.ok(v.x >= 0 && v.y >= 0 && v.x + v.b <= f.b && v.y + v.h <= f.h, JSON.stringify([f, s, v])); assert.equal(v.b, v.h);
      assert.ok(v.b >= Math.min(f.b, f.h, U.MAAT / 2), 'niet verder ingezoomd dan scherp blijft: ' + v.b);
    }
  }
});

test('wat je vasthoudt, blijft onder je vingers', () => {
  const s = { x: .5, y: .5, z: 2 }, breed = z => 3000 / z / 4000, hoog = z => 1 / z;   // zoveel van de foto past er in het rondje
  const na = U.zoom(s, 3, LIGGEND, .2, -.3);
  bijna(s.x + .2 * breed(2), na.x + .2 * breed(3), 'opzij'); bijna(s.y - .3 * hoog(2), na.y - .3 * hoog(3), 'omhoog'); assert.equal(na.z, 3);
  const weg = U.schuif(s, .1, -.2, LIGGEND); bijna(weg.x, .5 - .1 * breed(2), 'naar rechts slepen laat zien wat links zit'); bijna(weg.y, .5 + .2 * hoog(2), 'omlaag');
});

test('de schuif loopt van niets tot helemaal, en terug', () => {
  assert.deepEqual([U.vanSchuif(0, STAAND), U.vanSchuif(1, STAAND), U.verst(STAAND)], [1, 6, 6]); assert.equal(U.vanSchuif(5, STAAND), 6);
  for (const v of [0, .25, .5, 1]) bijna(U.naarSchuif(U.vanSchuif(v, STAAND), STAAND), v, 'schuif');
  assert.deepEqual([U.verst({ b: 100, h: 400 }), U.naarSchuif(1, { b: 100, h: 400 })], [1, 0], 'een heel kleine foto kan niet groter');
});

test('wat je in het rondje ziet, is precies wat er uitgeknipt wordt', () => {
  for (const [f, s] of [[STAAND, { x: .5, y: .45, z: 1 }], [LIGGEND, { x: .3, y: .6, z: 2.5 }]]) {
    const { width, height, transform } = U.ligging(s, f), [tx, ty, z] = transform.match(/-?[\d.]+/g).map(Number), v = U.stuk(s, f);
    // de foto ligt met zijn hoek op tx% en ty% van zijn eigen maat, en is z keer zo groot. Links in het rondje (0) zie je dan dit deel van de foto:
    assert.ok(Math.abs(-tx / 100 / z * f.b - v.x) < 1 && Math.abs(-ty / 100 / z * f.h - v.y) < 1, JSON.stringify([s, v, transform]));
    assert.ok(Math.abs(100 / (parseFloat(width) * z) * f.b - v.b) < 1 && Math.abs(100 / (parseFloat(height) * z) * f.h - v.h) < 1, 'even groot');
  }
});

// ---------- bewaren ----------
const server = nepServer({ user_id: 'acc-1' }); let stop;
const opServer = () => Object.fromEntries([...server.tabellen.voorkeuren.values()].map(r => [r.name, r.value]));
before(async () => {
  await store.init(); await store.wisselNaar('acc-1');
  server.weiger((tabel, r) => (tabel === 'voorkeuren' && r.name.startsWith('profiel') && !flags.profielSync ? '23514' : null));   // de server van nu kent ze nog niet
  stop = store.koppelSync(server);
});
after(() => stop());

test('naam en zin: één regel, hooguit 40 tekens, en nooit een halve emoji', async () => {
  assert.equal(M.netjes('  Altijd\n op   rij 7 '), 'Altijd op rij 7'); assert.equal(M.netjes('a'.repeat(50)).length, 40); assert.equal(M.netjes(undefined), '');
  assert.equal(M.netjes('a'.repeat(39) + '🎬'), 'a'.repeat(39)); assert.equal(M.netjes('a'.repeat(38) + '🎬'), 'a'.repeat(38) + '🎬');
  await M.zetWoorden({ naam: ' Laura ', zin: 'Altijd op rij 7' }); assert.deepEqual([M.mijnNaam(), M.mijnZin()], ['Laura', 'Altijd op rij 7']);
  await M.zetWoorden({ zin: 'Kijkt met de ondertiteling aan' }); assert.deepEqual([M.mijnNaam(), M.mijnZin()], ['Laura', 'Kijkt met de ondertiteling aan'], 'alleen de zin: de naam blijft');
  let n = 0; const los = store.subscribe(() => n++); await M.zetWoorden({ naam: 'Laura', zin: ' Kijkt met de ondertiteling aan' }); los(); assert.equal(n, 0, 'niets veranderd: niets bewaren');
});

test('bovenaan: Instellingen, je naam en drie puntjes, en daaronder de vier onderdelen. Zonder naam vraagt de app erom', async () => {
  const kop = () => { viewProfiel(scherm); return document.querySelector('.pbalk').innerHTML };
  assert.match(kop(), /^<div class="pnaam"><button id="tset" data-act="settings" aria-label="Instellingen">.*?<\/button>\s*<b>Laura<\/b>\s*<button data-act="mij" aria-label="Profiel aanpassen">/s);
  assert.deepEqual([...kop().matchAll(/data-cv="(\w+)"[^>]*><span class="ktekst">([^<]+)</g)].map(m => m[2]), ['Profiel', 'Dagboek', 'Films', 'Lijsten']);
  await M.zetWoorden({ naam: '<b>x' }); assert.match(kop(), /<b>&lt;b&gt;x<\/b>/);
  await M.zetWoorden({ naam: '' }); assert.match(kop(), /<button class="leeg" data-act="mijNaam">Vul je naam in<\/button>/); await M.zetWoorden({ naam: 'Laura' });
});

test('alleen een echt plaatje komt in beeld, en je zin kan geen code zijn', async () => {
  assert.match(mijBlok(), /data-act="mijFoto" aria-label="Profielfoto kiezen"><span class="rondfoto"><svg/, 'zonder foto: het poppetje, en een tik kiest een foto');
  for (const fout of ['https://example.com/ik.jpg', 'data:image/svg+xml;base64,PHN2Zz4=', 'data:image/jpeg;base64,x" onerror="alert(1)', 'data:image/jpeg;base64,' + 'A'.repeat(200000), 7, { a: 1 }]) {
    await store.prefs.set('profielfoto', fout); assert.equal(M.mijnFoto(), '', String(fout).slice(0, 40));
  }
  await store.prefs.set('profielfoto', FOTO); await M.zetWoorden({ zin: '<img src=x> & "zo"' });
  assert.match(mijBlok(), /data-act="mij" aria-label="Profielfoto veranderen"><span class="rondfoto"><img src="data:image\/jpeg;base64,\/9j\/4AAQSkZJRg=="/); assert.match(mijBlok(), /&lt;img src=x&gt; &amp; &quot;zo&quot;/);
  await M.zetWoorden({ zin: 'Altijd op rij 7' });
});

test('zolang de server ze niet kent, blijven ze op dit toestel wachten zonder de rest tegen te houden', async () => {
  await store.prefs.set('diensten', [8]); await store.syncNu();
  assert.deepEqual(opServer(), { diensten: [8] }); const s = store.status(); assert.deepEqual([s.nietVerstuurd, s.geweigerd, s.alleenHier], [0, 0, 3], 'niet geprobeerd, dus ook niet geweigerd');
  assert.equal(nietVerstuurd(), 3, 'uitloggen waarschuwt ervoor'); assert.match(waaromWacht(), /alleen op dit toestel/);
  await store.wisselNaar('acc-1'); assert.deepEqual([M.mijnFoto(), M.mijnNaam(), M.mijnZin()], [FOTO, 'Laura', 'Altijd op rij 7'], 'na een herstart staat alles er nog');
  stop = store.koppelSync(server); await store.syncNu(); assert.equal(store.status().alleenHier, 3);
});

test('kent de server ze wel, dan gaan ze vanzelf mee, en veranderen kan daarna gewoon', async () => {
  flags.profielSync = true;
  try {
    await store.syncNu(); assert.deepEqual(opServer(), { diensten: [8], profielfoto: FOTO, profielnaam: 'Laura', profielzin: 'Altijd op rij 7' });
    assert.deepEqual([store.status().alleenHier, nietVerstuurd(), waaromWacht()], [0, 0, '']);
    await M.haalFotoWeg(); await store.syncNu(); assert.equal(opServer().profielfoto, ''); assert.equal(M.mijnFoto(), '');
  } finally { flags.profielSync = false }
});

test('ze gaan mee in de download van je gegevens, en komen terug uit een backup als je ze hier nog niet hebt', async () => {
  await store.prefs.set('profielfoto', FOTO); assert.deepEqual(store.exportAll().overMij, { foto: FOTO, naam: 'Laura', zin: 'Altijd op rij 7', paskleur: null });
  await store.films.put({ key: 'm1', id: 1, t: 'Film', custom: false, rating: 70, watch: false, logs: [], upd: 1 }); const kopie = await backupBlob().text();
  await M.zetWoorden({ naam: 'Laurens', zin: '' }); await M.haalFotoWeg();
  assert.equal((await importBackup(kopie)).ok, true); await new Promise(r => setTimeout(r, 50));
  assert.deepEqual(store.exportAll().overMij, { foto: FOTO, naam: 'Laurens', zin: 'Altijd op rij 7', paskleur: null }, 'wat er al stond, blijft staan');
  await M.haalFotoWeg(); await M.zetWoorden({ zin: '' }); for (const raar of [7, 'x', [], { foto: 'javascript:alert(1)', naam: null, zin: { a: 1 } }]) { await M.uitBackup(raar); assert.deepEqual(store.exportAll().overMij, { foto: '', naam: 'Laurens', zin: '', paskleur: null }) }
});

test('met een profiel voor vrienden: zolang we het niet kennen vragen we niet om je naam, en we zeggen eerlijk wie wat ziet', async () => {
  const kop = () => { viewProfiel(scherm); return document.querySelector('.pbalk').innerHTML }, { zetClientVoorTest } = await import('../src/core/auth/supabase.js'), P = await import('../src/core/gedeeld/profiel.js');
  const { show } = await import('../src/core/sheets.js'), venster = () => { show({ k: 'mij' }, { fresh: true }); return document.querySelector('#panel').innerHTML };
  await M.zetWoorden({ naam: '' }); assert.match(kop(), /Vul je naam in/, 'zonder profiel vul je hem hier in'); assert.match(venster(), /alleen jij je foto, je naam en je zin/);
  flags.accounts = flags.vrienden = true; localStorage.setItem('kb-account', JSON.stringify({ id: 'acc-1' }));
  try {
    zetClientVoorTest({ from: () => { throw new TypeError('Load failed') }, rpc: async () => ({ data: [], error: null }) }); assert.doesNotMatch(kop(), /Vul je naam in/);
    await new Promise(r => setTimeout(r, 20)); assert.doesNotMatch(kop(), /Vul je naam in/, 'ook niet na een storing: misschien heb je er al een');
    zetClientVoorTest({ from: () => ({ select: () => ({ maybeSingle: async () => ({ data: { gebruikersnaam: 'laura', weergavenaam: 'Laura de Vries', openbaar: true, code: 'abcdefgh' }, error: null }) }) }), rpc: async () => ({ data: [], error: null }) });
    await P.laadProfiel(); P.vergeetProfiel(); zetClientVoorTest({ from: () => { throw new TypeError('Load failed') }, rpc: async () => ({ data: [], error: null }) }); assert.match(kop(), /<b>Laura de Vries<\/b>/, 'de app opnieuw geopend zonder internet: je heet nog steeds zo');
    zetClientVoorTest({ from: () => ({ select: () => ({ maybeSingle: async () => ({ data: { gebruikersnaam: 'laura', weergavenaam: 'Laura de Vries', openbaar: true, code: 'abcdefgh' }, error: null }) }) }), rpc: async () => ({ data: [], error: null }) });
    await P.laadProfiel(); assert.match(kop(), /<b>Laura de Vries<\/b>/); assert.match(venster(), /alleen jij je foto en je zin\. Je naam zien anderen ook/);
  } finally { flags.accounts = flags.vrienden = false; localStorage.removeItem('kb-account'); P.vergeetProfiel() }
});
