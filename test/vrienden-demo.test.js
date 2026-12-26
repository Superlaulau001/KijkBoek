// De voorbeeldversie van Vrienden: volgorde, tellers, verzoeken, groepen, en dat er niets wordt bewaard. En de tijden in woorden.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }
};
const { setSetting } = await import('../src/core/settings.js');
const { fmtMoment, fmtKort, addTexts } = await import('../src/core/i18n/index.js');
const nl = (await import('../src/features/vrienden/nl.json', { with: { type: 'json' } })).default;
addTexts('nl', nl, 'vrienden');
const B = await import('../src/features/vrienden/demo/bron.js');
const { zaalVan } = await import('../src/features/groepen/logic.js');

beforeEach(() => { setSetting('taal', 'nl'); B.vergeet() });

test('activiteiten: alleen van vrienden, nieuwste eerst, met Meer', () => {
  const a = B.activiteiten();
  assert.equal(a.items[0].wie.naam, 'Milan'); assert.equal(a.items[0].r, 88); assert.match(a.items[0].citaat, /koffers/);
  assert.ok(a.items.every((x, i) => x.wie.vriend && (!i || a.items[i - 1].moment >= x.moment)));
  assert.equal(a.items.length, 10); assert.equal(a.meer, true);
  B.meer(); const b = B.activiteiten(); assert.ok(b.items.length > 10); assert.equal(b.meer, false);
  const l = a.items.find(x => x.soort === 'lijst'); assert.deepEqual([l.wie.naam, l.lijst.aantal], ['Fenna', 4]);
});
test('gesprekken: nieuwste eerst, met teller, laatste bericht en de film waar het over ging', () => {
  const l = B.gesprekken().lijst;
  assert.deepEqual(l.map(x => x.groep?.naam || x.met.naam), ['Zondagfilm', 'Filmclub', 'Milan', 'Jip', 'Fenna', 'Sara', 'Huis 14', 'Daan']);
  assert.deepEqual(l.map(x => x.ongelezen), [3, 5, 2, 0, 0, 0, 0, 0]);
  assert.equal(l[0].laatste.van.naam, 'Sara'); assert.equal(l[0].laatste.tekst, 'Ik neem popcorn mee');
  assert.equal(l[0].film.id, 545611, 'bij een stemming: de film met de meeste stemmen'); assert.equal(l[6].film, null);
  assert.equal(l[3].laatste.van.jij, true);
});
test('gelezen zet de teller op nul en seint; sturen zet je bericht erbij en het gesprek bovenaan', () => {
  let n = 0; B.opWijziging(() => n++);
  B.gelezen('milan'); assert.equal(B.gesprek('milan').info.ongelezen, 0); assert.equal(n, 1);
  B.gelezen('milan'); assert.equal(n, 1, 'niets veranderd = geen seintje');
  assert.deepEqual(B.stuur('daan', { tekst: '  ' }), { fout: 'leeg' });
  B.stuur('daan', { tekst: 'Ik kom eraan' });
  assert.equal(B.gesprekken().lijst[0].met.naam, 'Daan'); assert.equal(B.gesprekken().lijst[0].laatste.tekst, 'Ik kom eraan');
});
test('een verzoek accepteren of weigeren', () => {
  const [isa] = B.verzoeken(); assert.equal(isa.naam, 'Isa'); assert.equal(isa.vriend, false);
  assert.deepEqual(B.openMet(isa.id), { fout: 'geen-vriend' });
  B.accepteer(isa.id); assert.deepEqual(B.verzoeken(), []); assert.ok(B.vrienden().lijst.some(p => p.naam === 'Isa' && p.vriend));
  const { id } = B.openMet(isa.id); assert.equal(B.gesprek(id).berichten.length, 0);
  assert.ok(!B.gesprekken().lijst.some(x => x.id === id), 'een leeg gesprek staat nog niet in de lijst');
  B.vergeet(); B.weiger(isa.id); assert.deepEqual(B.verzoeken(), []); assert.ok(!B.vrienden().lijst.some(p => p.naam === 'Isa'));
});
test('groepen: laatste film, wie er het laatst keek vooraan, privé achteraan', () => {
  const g = B.groepen().lijst.find(x => x.naam === 'Filmclub');
  assert.equal(g.leden.length, 23); assert.equal(g.laatste.wie.naam, 'Puck'); assert.equal(g.leden[0].naam, 'Puck'); assert.equal(g.leden.at(-1).naam, 'Wout');
  const z = B.groep(g.id); assert.equal(z.zaal.at(-1).prive, true); assert.ok(z.items.every(a => a.wie.naam !== 'Wout'));
  assert.deepEqual(zaalVan([{ id: 'b', naam: 'B' }, { id: 'a', naam: 'A' }], () => null).map(s => s.wie.naam), ['A', 'B']);
});
test('stemmen: tik, verplaatsen, weg', () => {
  const s = () => B.gesprek('zondag').berichten.find(b => b.stem), wie = () => s().stem.opties.map(o => o.stemmen.filter(p => p.jij).length), [een, twee] = s().stem.opties;
  B.stem('zondag', s().id, een.filmId); assert.deepEqual(wie(), [1, 0, 0]);
  B.stem('zondag', s().id, twee.filmId); assert.deepEqual(wie(), [0, 1, 0]);
  B.stem('zondag', s().id, twee.filmId); assert.deepEqual(wie(), [0, 0, 0]);
});
test('een nieuwe groep, dempen en verlaten', () => {
  const [p] = B.vrienden().lijst, { id } = B.maakGroep({ naam: ' Test ', leden: [p.id] });
  let g = B.groep(id).groep; assert.equal(g.naam, 'Test'); assert.equal(g.leden.length, 2); assert.equal(g.beheerder, true);
  B.demp(id, true); assert.equal(B.groep(id).groep.gedempt, true);
  B.verlaat(id); assert.equal(B.groep(id).stand, 'weg'); assert.equal(B.groepen().lijst.length, 3);
});
test('iemand uit de groep halen of beheerder maken: alleen als je zelf beheerder bent, en alles klopt meteen', () => {
  const club = () => B.groep('groep-club').groep, wie = id => club().leden.find(p => p.id === id); let n = 0; B.opWijziging(() => n++);
  assert.equal(club().leden.filter(p => p.beheerder).map(p => p.id).join(), ':jij'); assert.equal(B.groep('groep-zondag').groep.leden.find(p => p.beheerder).naam, 'Milan');
  assert.deepEqual(B.maakBeheerder('groep-club', 'demo-milan'), { ok: true }); assert.equal(wie('demo-milan').beheerder, true); assert.equal(n, 1);
  B.maakBeheerder('groep-club', 'demo-milan'); assert.equal(club().leden.filter(p => p.beheerder).length, 2, 'nog een keer verandert niets');
  assert.deepEqual(B.haalWeg('groep-club', 'demo-milan'), { ok: true }); assert.equal(wie('demo-milan'), undefined); assert.equal(club().aantal, 22); assert.equal(B.gesprekken().lijst.find(x => x.groep?.id === 'groep-club').groep.aantal, 22);
  assert.deepEqual(B.haalWeg('groep-club', 'demo-milan'), { ok: true }, 'al weg is ook goed'); B.voegToe('groep-club', ['demo-milan']); assert.equal(wie('demo-milan').beheerder, false, 'terug in de groep, maar geen beheerder meer');
  assert.deepEqual(B.haalWeg('groep-club', ':jij'), { fout: 'jezelf' }); assert.deepEqual(B.maakBeheerder('groep-club', 'demo-nee'), { fout: 'niet-gevonden' });
  for (const doe of [B.haalWeg, B.maakBeheerder, B.hernoem]) { assert.deepEqual(doe('groep-zondag', 'demo-sara'), { fout: 'geen-beheerder' }); assert.deepEqual(doe('nergens', 'demo-sara'), { fout: 'niet-gevonden' }) }
  assert.equal(B.groep('groep-zondag').groep.leden.length, 4);
});
test('wat je vrienden van een film vonden: alleen vrienden', () => {
  assert.deepEqual(B.overFilm(346648).map(a => a.wie.naam), ['Milan'], 'Puck is geen vriend');
});
test('er wordt niets bewaard: na opnieuw openen is alles zoals het was', () => {
  const voor = [...mem.keys()].sort().join();
  B.stuur('milan', { tekst: 'Hoi' }); B.accepteer('demo-isa'); B.maakGroep({ naam: 'X', leden: [] });
  assert.equal([...mem.keys()].sort().join(), voor);
  B.vergeet();
  assert.equal(B.gesprek('milan').info.ongelezen, 2); assert.equal(B.verzoeken().length, 1); assert.equal(B.groepen().lijst.length, 3);
});
test('tekst van mensen volgt de taal', () => {
  setSetting('taal', 'en');
  assert.equal(B.gesprekken().lijst[0].groep.naam, 'Sunday film'); assert.match(B.activiteiten().items[0].citaat, /luggage/);
});

test('tijden in woorden', () => {
  const nu = new Date(2026, 11, 22, 21, 30).getTime(), op = (d, u, m = 0) => new Date(2026, 11, d, u, m).getTime();
  const gevallen = [[op(22, 3), 'vannacht', 'last night'], [op(22, 9), 'vanochtend', 'this morning'], [op(22, 15), 'vanmiddag', 'this afternoon'], [op(22, 21), 'vanavond', 'this evening'],
    [op(21, 23), 'gisteren', 'yesterday'], [op(20, 10), 'zondag', 'on Sunday'], [op(16, 10), 'woensdag', 'on Wednesday'], [op(12, 10), '12 december', 'on December 12'], [new Date(2025, 11, 12).getTime(), '12 december 2025', 'on December 12, 2025']];
  for (const [ms, n, e] of gevallen) { setSetting('taal', 'nl'); assert.equal(fmtMoment(ms, nu), n); setSetting('taal', 'en'); assert.equal(fmtMoment(ms, nu), e) }
  setSetting('taal', 'nl');
  assert.deepEqual([op(22, 21, 14), op(21, 1), op(20, 10), op(12, 10)].map(x => fmtKort(x, nu)), ['21.14', 'Gisteren', 'Zondag', '12 dec']);
  setSetting('taal', 'en');
  assert.deepEqual([op(22, 21, 14), op(21, 1), op(20, 10), op(12, 10)].map(x => fmtKort(x, nu).replace('\u202f', ' ')), ['9:14 PM', 'Yesterday', 'Sunday', 'Dec 12']);
});
