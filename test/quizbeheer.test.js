// Het beheer van de filmquiz: het geheugen, en hoe vragen en films vanzelf bewaard worden, met een nagebootste server (hulp/nepquizbeheer.js).
// De schermen en de knoppen staan in quizbeheer-schermen.test.js en quizbeheer-prijs.test.js.
import { test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { mem } from './hulp/browser.js';
import { ams, nepQuizBeheer, vijftien, voorbeeldVraag } from './hulp/nepquizbeheer.js';

mock.timers.enable({ apis: ['Date', 'setTimeout', 'setInterval'], now: ams('2027-01-18', '10:00') });
const { flags } = await import('../src/flags.js'); Object.assign(flags, { accounts: true, quizBeheer: true });
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
const L = await import('../src/features/quizbeheer/logic.js'), V = await import('../src/features/quizbeheer/vragen.js');
const F = await import('../src/features/quizbeheer/films.js');
const { leesVragen } = await import('../src/features/quizbeheer/plakken.js'), { zetAan } = await import('../src/core/gedeeld/quizbeheer.js');

const inlog = id => (id ? mem.set('kb-account', JSON.stringify({ id, email: id + '@voorbeeld.example' })) : mem.delete('kb-account'));
const klokOp = ms => mock.timers.setTime(ms), loop = ms => mock.timers.tick(ms);
const offline = ja => Object.defineProperty(navigator, 'onLine', { value: !ja, configurable: true, writable: true });
const rust = async (n = 12) => { for (let i = 0; i < n; i++) await Promise.resolve() };
let s, w;
/** Een nieuwe server met deze week (films en vragen naar keuze) en die erna; Laurens is ingelogd. */
beforeEach(async () => {
  mem.clear(); inlog('acc-a'); V.vergeetVragen(); F.vergeetFilms(); L.vergeetBeheer(); klokOp(ams('2027-01-18', '10:00'));
  s = nepQuizBeheer({ nu: () => Date.now() }); w = s.week('2027-01-18', { films: [101, 102, 103, 104, 105, 106] }); s.week('2027-01-25', { genre: 'komedie' });
  s.erbij(w, ['sanne', 'bo', 'kim', 'tim', 'ali', 'lot'].map(n => [n, n])); zetClientVoorTest(s.client); await L.laad();
});
const zetten = () => s.log.filter(x => x === 'quiz_zet').length, opServer = () => w.vragen.map(v => v.vraag), standen = () => V.plekken(w.id).map(V.standVan);
const vul = (i, o = {}) => {
  const { film_id, antwoorden, ...v } = voorbeeldVraag(i + 1, o); antwoorden.forEach((a, j) => V.zetVeld(w.id, i, 'a' + j, a));
  for (const [k, x] of Object.entries({ ...v, filmId: film_id })) V.zetVeld(w.id, i, k, x);
};
const tekst = (van, tot) => Array.from({ length: tot - van + 1 }, (_, n) => n + van)
  .map(i => `Vraag ${i}: Voorbeeldvraag ${i}?\nA: goed ${i}\nB: fout b\nC: fout c\nD: fout d\nBron: x\nNiveau: makkelijk`).join('\n');
const plak = t => { const g = leesVragen(t); return V.neemOver(w.id, g, F.metTitels(w.films)) };
const vol = (o = () => ({})) => vijftien().map((v, i) => ({ nr: i + 1, geschrapt: false, ...v, ...o(i) }));
/** De nummers waar hier niets staat. */
const gaten = () => standen().flatMap((x, i) => (x === 'leeg' ? [i + 1] : []));
/** De app gaat dicht en weer open. */
const opnieuwOpen = async () => { V.vergeetVragen(); L.vergeetBeheer(); await L.laad(); await L.laadWeek(w.id) };
/** Het antwoord op dit verzoek blijft hangen: de server heeft het al gedaan, en wij weten dat nog niet. → laat het los */
function houdVast(wat) {
  const echt = s.client.rpc, los = []; s.client.rpc = async (naam, a) => { const r = await echt(naam, a); if (naam === wat) await new Promise(k => los.push(k)); return r };
  return () => { s.client.rpc = echt; los.forEach(k => k()) };
}

test('het overzicht: de weken, de klok van de server, en een fout laat staan wat er was', async () => {
  assert.deepEqual(L.weken().map(q => [q.maandag, q.films.length, q.vragen, q.bezet]), [['2027-01-18', 6, 0, 6], ['2027-01-25', 0, 0, 0]]);
  assert.deepEqual(L.taken().map(t => t.wat), ['vragen', 'films', 'vragen']);
  s.stuk = () => 'voor'; await L.laad(); assert.equal(L.stand().fout, 'server'); assert.equal(L.weken().length, 2); s.stuk = null; await L.laad();
  assert.equal(L.stand().fout, null);
});

test('wie geen beheerder is, krijgt van de server niets', async () => {
  s.beheerder = false; L.vergeetBeheer(); await L.laad(); assert.equal(L.stand().beheer, null); assert.equal(L.stand().fout, 'geen-toegang');
});

test('de telefoon loopt voor: de klok van de server telt', async () => {
  const echt = Date.now(); s = nepQuizBeheer({ nu: () => echt - 600_000 }); zetClientVoorTest(s.client); L.vergeetBeheer(); await L.laad();
  assert.equal(L.nu(), echt - 600_000);
});

test('van account wisselen terwijl er iets onderweg is: de ander ziet er niets van', async () => {
  // B kijkt al rond voordat het antwoord van A er is: vanaf dan is het geheugen van B
  L.vergeetBeheer(); let los = houdVast('quiz_beheer'); const p = L.laad(); await rust(); inlog('acc-b'); assert.equal(L.stand().beheer, null); los(); await p;
  assert.equal(L.stand().beheer, null, 'het overzicht');
  inlog('acc-a'); await L.laad(); los = houdVast('quiz_beheer_week'); const p2 = L.laadWeek(w.id); await rust(); inlog('acc-b'); L.stand(); los(); await p2;
  assert.equal(L.heleWeek(w.id), null, 'een hele week');
  inlog('acc-a'); await L.laad(); los = houdVast('quiz_zet_aan'); const p3 = L.verander(() => zetAan(false)); await rust(); inlog('acc-b'); L.stand(); los();
  assert.deepEqual(await p3, { fout: 'weg' }); assert.equal(L.stand().beheer, null, 'het antwoord op een knop'); s.aan = true;
  inlog('acc-a'); await L.laad(); vul(0); inlog('acc-b'); assert.equal(V.vraagOp(w.id, 0).vraag, '', 'ook geen halve vraag'); inlog('acc-a');
  assert.equal(V.vraagOp(w.id, 0).vraag, 'Voorbeeldvraag 1?');
});

test('wat A nog wilde bewaren, gaat niet weg als B intussen is ingelogd', async () => {
  const los = houdVast('quiz_zet_aan'), eerste = L.verander(() => zetAan(true)); let gedaan = 0; const tweede = L.verander(async () => { gedaan++; return { ok: true } });
  await rust(); inlog('acc-b'); los(); assert.deepEqual([(await eerste).fout, (await tweede).fout, gedaan], ['weg', 'weg', 0]);
});

test('een antwoord van vóór een wijziging zet de oude stand niet terug', async () => {
  const vast = []; s.wacht = naam => (naam === 'quiz_beheer' ? new Promise(r => vast.push(r)) : null);
  const p = L.laad(); await rust(); F.wissel(w.id, 107, () => {}); await rust(40); assert.equal(L.weekVan(w.id).films.length, 7);
  w.films = [101];   // zo leek het even
  vast[0](); await rust(); w.films = [101, 102, 103, 104, 105, 106, 107]; vast[1]?.(); await p; assert.equal(L.weekVan(w.id).films.length, 7);
  assert.equal(vast.length, 2, 'nog eens gevraagd');
});

test('ook een hele week die vóór een wijziging werd gelezen, zet niets terug', async () => {
  await L.laadWeek(w.id); let los = houdVast('quiz_beheer_week'), oud = L.laadWeek(w.id); assert.equal(L.laadWeek(w.id), oud, 'twee keer vragen is één verzoek');
  await rust(); s.client.rpc = s.rpc; F.wissel(w.id, 107, () => {}); await rust(20); los(); await oud; assert.equal(L.weekVan(w.id).films.length, 7);
  // en met vragen: hier staat er een op plek 3, en 1 en 2 zijn nog leeg
  vul(2); los = houdVast('quiz_beheer_week'); oud = L.laadWeek(w.id); await rust(); s.client.rpc = s.rpc; await V.bewaar(w.id); los(); await oud;
  assert.deepEqual([opServer(), V.vraagOp(w.id, 2).vraag, standen()[2]], [['Voorbeeldvraag 3?'], 'Voorbeeldvraag 3?', 'klaar']);
});

test('films en vragen tegelijk bewaren gaat na elkaar: het laatste antwoord is de laatste stand', async () => {
  await L.laadWeek(w.id); const los = houdVast('quiz_zet'); F.wissel(w.id, 107, () => {}); await rust(20); vul(0); const p = V.bewaar(w.id); await rust(40);
  assert.deepEqual([w.films.length, w.vragen.length], [7, 0], 'de vragen wachten op het antwoord over de films'); los(); assert.equal((await p).ok, true);
  assert.deepEqual([opServer(), standen()[0], L.weekVan(w.id).films.length], [['Voorbeeldvraag 1?'], 'klaar', 7]);
});

// ---------- vragen ----------
test('een vraag die klopt gaat een paar tellen na de laatste letter vanzelf naar de server', async () => {
  await L.laadWeek(w.id); vul(0); assert.equal(V.standVan(V.plekken(w.id)[0]), 'los'); loop(1900); await rust(); assert.equal(zetten(), 0);
  V.zetVeld(w.id, 0, 'vraag', '  Hoe  heet de hond? '); loop(1900); await rust(); assert.equal(zetten(), 0, 'elke letter begint opnieuw'); loop(200);
  await rust(30);
  assert.deepEqual(opServer(), ['Hoe heet de hond?']); assert.equal(standen()[0], 'klaar'); assert.equal(L.weekVan(w.id).vragen, 1);
  assert.equal(mem.get('kb-quizvragen'), undefined, 'niets meer op het toestel');
});

test('half ingevulde vragen gaan niet verloren: niet als de app dichtgaat, en niet zonder internet', async () => {
  await L.laadWeek(w.id); vul(0); V.zetVeld(w.id, 1, 'vraag', 'Nog niet af'); V.zetVeld(w.id, 1, 'a2', 'alleen C'); loop(600);
  // de app gaat dicht en weer open
  V.vergeetVragen(); L.vergeetBeheer(); await L.laad(); await L.laadWeek(w.id);
  assert.equal(V.vraagOp(w.id, 1).vraag, 'Nog niet af'); assert.equal(V.vraagOp(w.id, 1).antwoorden[2], 'alleen C');
  assert.deepEqual(standen().slice(0, 3), ['los', 'mis', 'leeg']);
  s.stuk = () => 'voor'; offline(true); assert.equal((await V.bewaar(w.id)).fout, 'offline'); offline(false); assert.equal(V.werkStand(w.id).fout, 'offline');
  assert.equal(V.vraagOp(w.id, 0).vraag, 'Voorbeeldvraag 1?');
  s.stuk = null; V.alsnog(w.id); await rust(30); assert.deepEqual(opServer(), ['Voorbeeldvraag 1?']); assert.deepEqual(standen().slice(0, 2), ['klaar', 'mis']);
  assert.equal(V.werkStand(w.id).fout, null);
  assert.ok(mem.get('kb-quizvragen').includes('Nog niet af'));
});

test('een bewaarde vraag half aanpassen: op de server blijft de oude staan tot hij weer klopt', async () => {
  w.vragen = vijftien().map((v, i) => ({ nr: i + 1, geschrapt: false, ...v })); await L.laadWeek(w.id); assert.ok(standen().every(x => x === 'klaar'));
  V.zetVeld(w.id, 6, 'a2', 'x'.repeat(46)); V.zetVeld(w.id, 7, 'vraag', 'Nieuwe tekst?'); loop(2100); await rust(30);
  assert.equal(w.vragen.length, 15); assert.equal(w.vragen[6].antwoorden[2], 'fout c'); assert.equal(w.vragen[7].vraag, 'Nieuwe tekst?');
  assert.equal(standen()[6], 'mis');
  V.zetVeld(w.id, 6, 'a2', 'kort'); loop(2100); await rust(30); assert.equal(w.vragen[6].antwoorden[2], 'kort'); assert.equal(standen()[6], 'klaar');
});

test('plakken: wat klopt staat meteen op de server, de rest wacht op zijn eigen nummer', async () => {
  await L.laadWeek(w.id); await plak(tekst(1, 15).replace('C: fout c', 'C: ' + 'x'.repeat(46)));
  assert.equal(w.vragen.length, 14); assert.equal(standen()[0], 'mis'); assert.equal(standen().filter(x => x === 'klaar').length, 14);
  assert.equal(L.weekVan(w.id).vragen, 14);
  V.vergeetVragen(); await L.laadWeek(w.id); assert.equal(standen()[0], 'mis', 'ook na opnieuw openen is vraag 1 nog vraag 1');
  assert.equal(V.vraagOp(w.id, 1).vraag, 'Voorbeeldvraag 2?');
  V.zetVeld(w.id, 0, 'a2', 'kort'); await V.bewaar(w.id); assert.equal(w.vragen.length, 15);
  assert.equal(w.vragen[0].vraag, 'Voorbeeldvraag 1?', 'en hij komt weer vooraan');
});

test('plakken: één vraag met een nummer vervangt die vraag, zonder nummer komt hij op een lege plek', async () => {
  w.vragen = vijftien().map((v, i) => ({ nr: i + 1, geschrapt: false, ...v })); await L.laadWeek(w.id);
  const nieuw = 'Vraag 7: Beter?\nA: ja\nB: nee\nC: misschien\nD: soms', g = leesVragen(nieuw);
  assert.deepEqual(V.plaatsVoor(w.id, g), { rij: [6], vervangt: [7], alles: false, teVeel: 0, geenPlek: false }); await V.neemOver(w.id, g, []);
  assert.equal(w.vragen[6].vraag, 'Beter?'); assert.equal(w.vragen.length, 15);
  const los = leesVragen(nieuw.replace('Vraag 7: ', '')); assert.equal(V.plaatsVoor(w.id, los).geenPlek, true, 'alles is vol en er staat geen nummer bij');
  await V.haalWeg(w.id, 3); assert.equal(w.vragen.length, 14); assert.deepEqual(V.plaatsVoor(w.id, los).rij, [3]);
  const rij = Array.from({ length: 15 }, (_, i) => i), vervangt = rij.map(i => i + 1).filter(nr => nr !== 4);
  assert.deepEqual(V.plaatsVoor(w.id, leesVragen(tekst(1, 17))), { rij, vervangt, alles: true, teVeel: 2, geenPlek: false });
});

test('op de laptop staan intussen andere vragen: die gaan niet stil verloren', async () => {
  await L.laadWeek(w.id); vul(0); loop(600); w.vragen = vijftien().map((v, i) => ({ nr: i + 1, geschrapt: false, ...v, vraag: 'Laptop ' + (i + 1) }));
  assert.equal((await V.bewaar(w.id)).fout, 'anders'); assert.equal(opServer()[0], 'Laptop 1'); assert.equal(V.werkStand(w.id).anders, true);
  assert.equal((await V.bewaar(w.id)).fout, 'anders', 'ook bij nog een keer');
  V.neemNieuwste(w.id); assert.equal(V.vraagOp(w.id, 0).vraag, 'Laptop 1'); assert.equal(V.werkStand(w.id).anders, false);
  assert.equal(mem.get('kb-quizvragen'), undefined);
  V.zetVeld(w.id, 0, 'vraag', 'Hier?'); w.vragen[1].vraag = 'Laptop B'; await L.laadWeek(w.id);
  assert.equal(V.werkStand(w.id).anders, true, 'ook al bij het openen');
  V.houdDeze(w.id); await V.bewaar(w.id); assert.deepEqual(opServer().slice(0, 3), ['Hier?', 'Laptop 2', 'Laptop 3']);
});

test('welke vragen er op het andere toestel anders zijn, ook als hier een nummer leeg is; en wat je hier houdt gaat eroverheen', async () => {
  w.vragen = vol(); await L.laadWeek(w.id); assert.equal(V.verschil(w.id).size, 0); await V.haalWeg(w.id, 2);
  V.zetVeld(w.id, 4, 'vraag', 'Hier een andere?'); V.zetVeld(w.id, 9, 'a2', 'x'.repeat(46));   // vraag 5 klopt, vraag 10 is nog half
  w.vragen[7].vraag = 'Laptop negen?'; assert.equal((await V.bewaar(w.id)).fout, 'anders');   // de achtste op de server is hier nummer 9
  assert.deepEqual([...V.verschil(w.id)].map(([i, v]) => [i + 1, v?.vraag ?? null]), [[5, 'Voorbeeldvraag 5?'], [9, 'Laptop negen?'], [10, 'Voorbeeldvraag 10?']]);
  V.houdDeze(w.id); await V.bewaar(w.id); assert.equal(w.vragen.length, 14); assert.deepEqual(gaten(), [3]);
  assert.deepEqual([3, 7, 8].map(i => w.vragen[i].vraag), ['Hier een andere?', 'Voorbeeldvraag 9?', 'Voorbeeldvraag 10?'], 'van de halve staat er wat klopte');
  // en als er op het andere toestel vijftien heel andere staan
  w.vragen = vol(i => ({ vraag: 'Laptop ' + (i + 1) })); await L.laadWeek(w.id); assert.equal(V.verschil(w.id).size, 15); V.neemNieuwste(w.id);
  assert.deepEqual([V.verschil(w.id).size, V.vraagOp(w.id, 2).vraag, gaten()], [0, 'Laptop 3', []]);
});

test('het antwoord raakt kwijt, maar de vragen kwamen aan: dan is het gewoon goed', async () => {
  await L.laadWeek(w.id); vul(0); s.stuk = naam => (naam === 'quiz_zet' ? 'na' : null); assert.equal((await V.bewaar(w.id)).fout, 'server');
  assert.equal(standen()[0], 'los');
  s.stuk = null; await V.bewaar(w.id); assert.equal(standen()[0], 'klaar'); assert.equal(zetten(), 1, 'niet nog een keer verstuurd');
});

test('het antwoord raakt kwijt en je typt verder: dat is je eigen vorige versie, en geen ander toestel', async () => {
  await L.laadWeek(w.id); vul(0); s.stuk = naam => (naam === 'quiz_zet' ? 'na' : null); await V.bewaar(w.id); s.stuk = null;
  V.zetVeld(w.id, 0, 'vraag', 'Verder getypt?'); assert.equal((await V.bewaar(w.id)).ok, true); assert.deepEqual(opServer(), ['Verder getypt?']);
  assert.deepEqual([standen()[0], V.werkStand(w.id).anders], ['klaar', false]);
  // ook als de app intussen dichtging, en als de week vanzelf weer werd opgehaald
  s.stuk = naam => (naam === 'quiz_zet' ? 'na' : null); V.zetVeld(w.id, 0, 'vraag', 'Tweede keer?'); await V.bewaar(w.id); s.stuk = null;
  V.zetVeld(w.id, 0, 'a1', 'later'); loop(600); await opnieuwOpen(); assert.deepEqual([V.werkStand(w.id).anders, standen()[0]], [false, 'los']);
  assert.equal((await V.bewaar(w.id)).ok, true); assert.deepEqual([w.vragen[0].vraag, w.vragen[0].antwoorden[1]], ['Tweede keer?', 'later']);
  assert.equal(mem.get('kb-quizvragen'), undefined);
});

test('een vraag weghalen en even weg uit de app: de nummers blijven staan, en daarna gaat bewaren gewoon door', async () => {
  w.vragen = vol(); await L.laadWeek(w.id); const los = houdVast('quiz_zet'), p = V.haalWeg(w.id, 2); await rust(30); assert.equal(w.vragen.length, 14);
  await L.laadWeek(w.id); assert.deepEqual(gaten(), [3], 'terug in de app, het antwoord is er nog niet'); los(); await p; assert.deepEqual(gaten(), [3]);
  V.zetVeld(w.id, 0, 'vraag', 'Hoe heet de kat?'); loop(2100); await rust(40); assert.equal(w.vragen[0].vraag, 'Hoe heet de kat?'); assert.equal(standen()[0], 'klaar');
  s.stuk = naam => (naam === 'quiz_zet' ? 'na' : null); await V.haalWeg(w.id, 6); s.stuk = null; await L.laadWeek(w.id);
  assert.deepEqual(gaten(), [3, 7], 'ook als het antwoord kwijtraakt'); await opnieuwOpen(); assert.deepEqual(gaten(), [3, 7]);
  assert.equal(V.vraagOp(w.id, 7).vraag, 'Voorbeeldvraag 8?');
});

test('een vraag weghalen zonder internet: hij komt niet terug, en gaat pas van de server als er een andere voor staat', async () => {
  w.vragen = vol(); await L.laadWeek(w.id); s.stuk = () => 'voor'; await V.haalWeg(w.id, 14); s.stuk = null;
  assert.equal(w.vragen.length, 15); await L.laadWeek(w.id); assert.deepEqual(gaten(), [15]); await opnieuwOpen(); await opnieuwOpen();
  assert.deepEqual(gaten(), [15]); await V.alsnog(w.id); assert.deepEqual([w.vragen.length, gaten()], [15, [15]]);
  vul(14); V.zetVeld(w.id, 14, 'vraag', 'Nieuw?'); await V.bewaar(w.id); assert.deepEqual([opServer().length, opServer()[14], gaten()], [15, 'Nieuw?', []]);
});

test('dezelfde vijftien nog eens plakken: ze staan er al, dus er valt niets te bewaren', async () => {
  await L.laadWeek(w.id); await plak(tekst(1, 15)); const n = zetten(); assert.equal((await plak(tekst(1, 15))).ok, true);
  assert.deepEqual([zetten(), standen().every(x => x === 'klaar'), mem.get('kb-quizvragen')], [n, true, undefined]);
});

test('typen terwijl het bewaren loopt: ook dat komt aan', async () => {
  await L.laadWeek(w.id); vul(0); let los; s.wacht = naam => (naam === 'quiz_zet' ? new Promise(r => { los = r }) : null); const p = V.bewaar(w.id);
  await rust(20);
  s.wacht = null; V.zetVeld(w.id, 0, 'vraag', 'Later getypt?'); const p2 = V.bewaar(w.id); los(); await Promise.all([p, p2]);
  assert.deepEqual(opServer(), ['Later getypt?']); assert.equal(standen()[0], 'klaar');
});

test('in het laatste uur: een halve lijst gaat niet weg, vijftien wel', async () => {
  klokOp(w.start_op - 1_800_000); w.vragen = vijftien().map((v, i) => ({ nr: i + 1, geschrapt: false, ...v })); L.vergeetBeheer(); await L.laad();
  await L.laadWeek(w.id);
  assert.equal((await V.haalWeg(w.id, 2)).fout, 'te-weinig'); assert.equal(w.vragen.length, 15); vul(2, { vraag: 'Nieuwe derde?' });
  assert.equal((await V.bewaar(w.id)).ok, true); assert.equal(w.vragen[2].vraag, 'Nieuwe derde?');
});

test('de film op titel: ook als de films pas na de vragen worden gekozen', async () => {
  const { META } = await import('../src/core/tmdb/meta.js'); META.set(101, { id: 101, t: 'Alien', ot: 'Alien' });
  META.set(102, { id: 102, t: 'The Lives of Others', ot: 'Das Leben der Anderen' });
  await L.laadWeek(w.id);
  await plak(tekst(1, 3).replace('Bron: x', 'Film: Das Leben der Anderen\nBron: x').replace('Vraag 2: Voorbeeldvraag 2?', 'Vraag 2 (Alien 3): Voorbeeldvraag 2?'));
  assert.deepEqual([0, 1, 2].map(i => [V.vraagOp(w.id, i).filmId, V.vraagOp(w.id, i).film]), [[102, ''], [null, 'Alien 3'], [null, '']]);
  assert.equal(w.vragen[0].film_id, 102);
  META.set(107, { id: 107, t: 'Alien³', ot: 'Alien 3' }); assert.equal(V.koppel(w.id, F.metTitels([101, 107])), true);
  assert.equal(V.vraagOp(w.id, 1).filmId, 107); await V.bewaar(w.id); assert.equal(w.vragen[1].film_id, 107);
});

/** De quiz was bezig (iemand beantwoordde de eerste `tot` vragen en zag de volgende al) en is naar donderdag verzet, op dit toestel. */
async function verzetNaVraag(tot) {
  w.vragen = vijftien().map((v, i) => ({ nr: i + 1, geschrapt: false, ...v })); klokOp(w.start_op + 60_000); await L.laad(); await L.laadWeek(w.id);
  w.deelnemers[0].antwoorden = Array.from({ length: tot }, (_, i) => ({ nr: i + 1, raak: true, ms: 2000, weg: false, keuze: true }));
  w.vragen.forEach(v => { v.gezien = tot > 0 && v.nr <= tot + 1 });
  const { verzet } = await import('../src/core/gedeeld/quizbeheer.js'), { nieuweTijden } = await import('../src/features/quizbeheer/tijd.js');
  assert.equal((await L.verander(() => verzet(w.id, nieuweTijden(ams('2027-01-21', '20:00'))))).ok, true);
}
test('een quiz die al liep is verzet: de vragen die al gezien zijn worden lege plekken, en er gaat pas iets weg als alle vijftien er staan', async () => {
  await verzetNaVraag(3); assert.deepEqual(w.vragen.filter(v => v.geschrapt).map(v => v.nr), [1, 2, 3, 4], 'vraag 4 was ook al in beeld');
  assert.deepEqual(standen(), [...Array(4).fill('leeg'), ...Array(11).fill('klaar')]);
  assert.deepEqual(V.werkStand(w.id), { fout: null, anders: false, gezien: true, mist: 4 }); assert.deepEqual(L.taken()[0].wat, 'nieuw');
  V.zetVeld(w.id, 9, 'vraag', 'Een andere tiende?'); for (const i of [0, 1, 2]) vul(i, { vraag: `Nieuw ${i + 1}?` });
  loop(2100); await rust(30); assert.equal(zetten(), 0, 'met veertien zou de quiz niet doorgaan'); assert.equal(w.vragen.length, 15);
  assert.equal(V.werkStand(w.id).mist, 1);
  // de app gaat dicht en weer open: alles staat er nog, en het overzicht weet dat er nieuwe vragen moeten komen
  V.vergeetVragen(); L.vergeetBeheer(); await L.laad(); assert.equal(L.taken()[0].wat, 'nieuw'); await L.laadWeek(w.id);
  assert.deepEqual(standen().slice(0, 5), ['los', 'los', 'los', 'leeg', 'klaar']); assert.equal(V.vraagOp(w.id, 9).vraag, 'Een andere tiende?');
  // vijftien, maar terwijl het bewaren begint haal je er weer een weg: dan wacht het toch
  vul(3, { vraag: 'Nieuw 4?' }); const los = houdVast('quiz_beheer_week'), p = V.bewaar(w.id); await rust(20); V.haalWeg(w.id, 3); los();
  assert.deepEqual([(await p).fout, zetten()], ['te-weinig', 0]);
  vul(3, { vraag: 'Nieuw 4?' }); assert.equal((await V.bewaar(w.id)).ok, true);
  assert.deepEqual(opServer().slice(0, 5), ['Nieuw 1?', 'Nieuw 2?', 'Nieuw 3?', 'Nieuw 4?', 'Voorbeeldvraag 5?']); assert.ok(w.vragen.every(v => !v.geschrapt));
  assert.deepEqual([V.werkStand(w.id).gezien, L.taken()[0].wat], [false, 'films'], 'nu is de week erna aan de beurt');
});
test('na het verzetten vijftien nieuwe plakken vervangt alles; zag niemand een vraag, dan blijven ze gewoon staan', async () => {
  await verzetNaVraag(2);
  assert.deepEqual(V.plaatsVoor(w.id, leesVragen(tekst(1, 3).replace(/Vraag \d+: /g, ''))).rij, [0, 1, 2], 'losse vragen vullen de lege plekken');
  await plak(tekst(1, 15).replaceAll('Voorbeeldvraag', 'Vers')); assert.equal(opServer()[0], 'Vers 1?'); assert.equal(w.vragen.length, 15);
  V.vergeetVragen(); w.start_op = ams('2027-01-20', '20:00'); await verzetNaVraag(0); assert.ok(standen().every(x => x === 'klaar'));
  assert.equal(V.werkStand(w.id).gezien, false);
});

test('na 19.00 klaargezet en pas later af: het blijft staan zolang de quiz nog een ander moment kan krijgen', async () => {
  klokOp(w.start_op - 1_800_000); await L.laad(); await L.laadWeek(w.id); assert.equal(L.weekVan(w.id).afgezegd, 'geen-vragen');
  assert.equal((await plak(tekst(1, 15).replace('C: fout c', 'C: ' + 'x'.repeat(46)))).fout, 'te-weinig');
  klokOp(w.start_op + 60_000); await L.laad(); await L.laadWeek(w.id); assert.deepEqual([gaten(), standen()[0]], [[], 'mis'], 'om acht uur');
  await opnieuwOpen(); assert.deepEqual(gaten(), [], 'en als de app opnieuw opent'); V.alsnog(w.id); await rust(30); assert.equal(zetten(), 0, 'nu neemt de server niets aan');
  const { verzet } = await import('../src/core/gedeeld/quizbeheer.js'), { nieuweTijden } = await import('../src/features/quizbeheer/tijd.js');
  await L.verander(() => verzet(w.id, nieuweTijden(ams('2027-01-21', '20:00')))); V.zetVeld(w.id, 0, 'a2', 'kort'); await V.bewaar(w.id); assert.equal(w.vragen.length, 15);
});

test('is de quiz begonnen, dan staan er geen halve vragen meer op het toestel', async () => {
  await L.laadWeek(w.id); V.zetVeld(w.id, 0, 'vraag', 'half'); loop(600); assert.ok(mem.get('kb-quizvragen'));
  w.vragen = vijftien().map((v, i) => ({ nr: i + 1, geschrapt: false, ...v }));
  klokOp(w.start_op + 1000); await L.laad(); await L.laadWeek(w.id); assert.equal(mem.get('kb-quizvragen'), undefined);
  assert.equal(V.vraagOp(w.id, 0).vraag, 'Voorbeeldvraag 1?');
});

// ---------- films ----------
test('films kiezen: snel doortikken is één verzoek tegelijk, de laatste stand telt', async () => {
  let los; s.wacht = naam => (naam === 'quiz_zet' ? new Promise(r => { los = r }) : null); let n = 0; const k = () => n++;
  assert.equal(F.wissel(w.id, 107, k), ''); await rust(40); assert.equal(F.wissel(w.id, 108, k), ''); assert.equal(F.wissel(w.id, 109, k), 'vol', 'acht is het maximum');
  F.wissel(w.id, 101, k);
  assert.deepEqual(F.filmsVan(w.id), [102, 103, 104, 105, 106, 107, 108]); assert.equal(F.filmStand(w.id), 'bezig'); await rust(); s.wacht = null; los();
  await rust(40);
  assert.deepEqual(w.films, [102, 103, 104, 105, 106, 107, 108]); assert.equal(zetten(), 2); assert.equal(F.filmStand(w.id), 'bewaard'); assert.ok(n > 0);
});

test('films kiezen zonder internet: je keuze blijft staan, en opnieuw doet het', async () => {
  s.stuk = () => 'voor'; F.wissel(w.id, 107, () => {}); await rust(20); assert.equal(F.filmStand(w.id), 'server'); assert.equal(F.filmsVan(w.id).length, 7);
  assert.equal(w.films.length, 6);
  s.stuk = null; F.nogEens(w.id, () => {}); await rust(40); assert.equal(w.films.length, 7); assert.equal(F.filmStand(w.id), 'bewaard');
});
