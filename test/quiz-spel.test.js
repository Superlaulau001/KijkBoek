// Het spelen van de filmquiz (features/quiz/spel.js) tegen een quiz op het toestel (lokaal.js), met een nagebootste klok.
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { maakSpel } from '../src/features/quiz/spel.js';
import { maakLokaal } from '../src/features/quiz/lokaal.js';

const NU = Date.parse('2027-01-13T19:00:00Z');
const VRAGEN = Array.from({ length: 3 }, (_, i) => ({ vraag: 'Vraag ' + (i + 1), antwoorden: ['a', 'b', 'c', 'd'], goed: i + 1 }));
/** Een quiz van drie vragen die over 1 seconde begint. stuk: soort → fout, zolang die erin staat. */
function opstelling({ stuk = {}, zicht = () => true, start = 1000 } = {}) {
  mock.timers.reset(); mock.timers.enable({ apis: ['Date', 'setTimeout'], now: NU });
  const quiz = { startOp: NU + start, aantal: 3 }, echt = maakLokaal({ quiz, vragen: VRAGEN }), log = [], bron = { nu: Date.now };
  for (const soort of ['vraag', 'antwoord', 'uitkomst']) bron[soort] = async (nr, wat) => { log.push([soort, nr, Date.now() - quiz.startOp]); return stuk[soort] ? { fout: stuk[soort] } : echt[soort](nr, wat) };
  let n = 0, anders = 0; const spel = maakSpel({ quiz, bron, bij: () => n++, anders: () => anders++, zichtbaar: zicht, toeval: () => 0.5 });
  const door = async ms => { for (let i = 0; i < ms; i += 50) { mock.timers.tick(50); await new Promise(r => setImmediate(r)) } };
  return { quiz, spel, s: spel.s, bron, echt, log, door, stuk, keer: () => n, anders: () => anders };
}

test('wachten, vraag, kiezen, uitkomst, volgende vraag, en klaar', async () => {
  const o = opstelling(); o.spel.begin();
  assert.equal(o.s.deel, 'voor'); assert.equal(o.spel.totVolgende(), 1000); assert.equal(o.log.length, 0, 'voor de start vraagt hij niets op');
  await o.door(1100); assert.deepEqual([o.s.deel, o.s.nr, o.s.vraag, o.s.antwoorden.length], ['vraag', 1, 'Vraag 1', 4]);
  assert.deepEqual(o.log.map(x => x.slice(0, 2)), [['vraag', 1]], 'maar één keer'); assert.ok(o.log[0][2] >= 0 && o.log[0][2] <= 1, 'precies op tijd');
  await o.door(2000); assert.equal(o.spel.kies(1), true); assert.equal(o.spel.kies(2), false, 'je eerste antwoord telt'); assert.equal(o.s.vast, false);
  await o.door(50); assert.deepEqual([o.s.keuze, o.s.vast], [1, true]);
  await o.door(8000); assert.deepEqual([o.s.deel, o.s.uitkomst], ['uitkomst', null], 'de tijd is om, het antwoord komt nog');
  assert.equal(o.spel.kies(3), false);
  await o.door(1600); assert.equal(o.s.uitkomst.goed, 1); assert.ok(o.s.uitkomst.punten > 130 && o.s.uitkomst.punten < 142); assert.equal(o.s.totaal, o.s.uitkomst.punten);
  await o.door(3500); assert.deepEqual([o.s.deel, o.s.nr, o.s.vraag, o.s.keuze, o.s.uitkomst], ['vraag', 2, 'Vraag 2', null, null], 'een schone nieuwe vraag');
  o.spel.kies(4); await o.door(12_000); assert.deepEqual([o.s.uitkomst.goed, o.s.uitkomst.punten, o.s.aantalGoed], [2, 0, 1]);
  await o.door(15_000); assert.deepEqual([o.s.nr, o.s.keuze, o.s.uitkomst.goed], [3, null, 3], 'niets gekozen');
  await o.door(5000); assert.equal(o.s.deel, 'na'); const n = o.log.length; await o.door(3000); assert.equal(o.log.length, n, 'daarna is hij stil');
});

test('uit de app tijdens een vraag: die telt niet, en de volgende gewoon wel', async () => {
  const o = opstelling(); o.spel.begin(); assert.equal(o.spel.verborgen(), false, 'voor de start mag je weg');
  await o.door(2000); assert.equal(o.spel.verborgen(), true); await o.door(50);
  assert.deepEqual([o.s.weg, o.s.keuze, o.s.vast], [true, null, true]); assert.equal(o.spel.kies(1), false);
  await o.door(11_500); assert.deepEqual([o.s.uitkomst.punten, o.s.weg], [0, true]); assert.equal(o.spel.verborgen(), false, 'bij de uitkomst mag je weg');
  await o.door(3000); assert.equal(o.s.nr, 2); o.spel.kies(2); await o.door(100); assert.equal(o.spel.verborgen(), false, 'al gekozen: dan mag je weg'); assert.equal(o.s.weg, false);
});

test('weg uit de app zonder internet, en het komt pas terug als de tijd om is: je was weg, en er kwam geen antwoord te laat aan', async () => {
  const o = opstelling(); o.spel.begin(); await o.door(2000); o.stuk.antwoord = 'offline'; assert.equal(o.spel.verborgen(), true); await o.door(9500); delete o.stuk.antwoord;
  await o.door(1500); assert.equal(o.s.uitkomst.goed, 1); assert.deepEqual([o.s.weg, o.s.mislukt, o.s.keuze], [true, null, null]);
  // kende de server toch een antwoord van je (van een ander toestel), dan telt dat
  const p = opstelling(); p.spel.begin(); await p.door(2000); await p.echt.antwoord(1, { keuze: 1 }); p.stuk.antwoord = 'offline'; p.spel.verborgen(); await p.door(11_000); assert.deepEqual([p.s.weg, p.s.mislukt, p.s.keuze], [false, null, 1]);
});

test('een tik op het moment dat de vraag verschijnt telt niet: dan was hij nog voor de vraag ervoor', async () => {
  const o = opstelling(); o.spel.begin(); await o.door(1100); assert.equal(o.s.vraag, 'Vraag 1');
  assert.equal(o.spel.kies(2), false); assert.equal(o.s.keuze, null); await o.door(150); assert.equal(o.spel.kies(2), false);
  await o.door(150); assert.equal(o.spel.kies(1), true); assert.equal(o.s.keuze, 1);
  // komt de vraag later binnen, dan telt het vanaf dat moment
  const p = opstelling({ stuk: { vraag: 'offline' } }); p.spel.begin(); await p.door(3000); delete p.stuk.vraag; await p.door(550); assert.equal(p.s.vraag, 'Vraag 1');
  while (p.s.vraag && !p.spel.kies(1)) await p.door(50); assert.equal(p.s.keuze, 1);
  assert.equal(opstelling().spel.verborgen(), false);
});
test('weg uit de app in dat eerste moment telt wel als weg', async () => {
  const o = opstelling(); o.spel.begin(); await o.door(1100); assert.equal(o.spel.verborgen(), true); assert.equal(o.s.weg, true);
});

/** Het eerste verzoek van deze soort komt nooit terug, tot laat[0](…). */
function hangt(o, soort) { const echt = o.bron[soort], laat = []; o.bron[soort] = async (nr, wat) => { if (laat.length) return echt(nr, wat); return new Promise(ok => { laat.push(ok) }) }; return laat }
test('een verzoek blijft hangen: er gaat er een achteraan, voor de vraag, je antwoord en de uitkomst', async () => {
  const o = opstelling(); hangt(o, 'vraag'); hangt(o, 'antwoord'); hangt(o, 'uitkomst'); o.spel.begin(); await o.door(2400); assert.equal(o.s.vraag, null);
  await o.door(300); assert.equal(o.s.vraag, 'Vraag 1', 'na anderhalve seconde vraagt hij het nog eens');
  await o.door(400); o.spel.kies(1); await o.door(1400); assert.equal(o.s.vast, false); await o.door(200); assert.deepEqual([o.s.keuze, o.s.vast], [1, true]);
  await o.door(9500); assert.equal(o.s.uitkomst?.goed, 1); assert.ok(o.s.uitkomst.punten >= 100); assert.equal(o.s.deel, 'uitkomst', 'en je ziet hem nog');
});
test('een traag antwoord dat toch nog komt: één keer opgestuurd is genoeg, en twee fouten zijn een fout', async () => {
  const o = opstelling(), echt = o.bron.antwoord; let keer = 0; o.bron.antwoord = (nr, wat) => { keer++; return new Promise(ok => { setTimeout(() => ok(echt(nr, wat)), 1000) }) };
  o.spel.begin(); await o.door(2000); o.spel.kies(1); await o.door(1100); assert.deepEqual([o.s.vast, keer], [true, 1]);
  const p = opstelling({ stuk: { antwoord: 'te-laat' } }), traag = p.bron.antwoord; p.bron.antwoord = (nr, wat) => new Promise(ok => { setTimeout(() => ok(traag(nr, wat)), 2000) });
  p.spel.begin(); await p.door(2000); p.spel.kies(1); await p.door(3400); assert.equal(p.s.mislukt, null); await p.door(300); assert.equal(p.s.mislukt, 'te-laat');
});
test('het internet is terug, of je bent terug in de app: meteen opnieuw, en wat daarna nog binnenkomt verandert niets', async () => {
  const o = opstelling(), laat = hangt(o, 'vraag'); o.spel.begin(); await o.door(1500); assert.deepEqual([o.s.vraag, laat.length], [null, 1], 'het eerste verzoek hangt');
  o.spel.kijk(); await o.door(50); assert.equal(o.s.vraag, 'Vraag 1'); await o.door(400); assert.equal(o.spel.kies(1), true); await o.door(50);
  laat[0]({ ok: true, nr: 1, vraag: 'oud', antwoorden: ['x', 'x', 'x', 'x'], antwoord: null }); await o.door(50);
  assert.deepEqual([o.s.vraag, o.s.keuze, o.s.vast], ['Vraag 1', 1, true]); await o.door(10_600); assert.equal(o.s.uitkomst.goed, 1);
});

test('een verborgen scherm haalt geen vraag op; terug in beeld wel, met de tijd die er nog is', async () => {
  let zien = false; const o = opstelling({ zicht: () => zien }); o.spel.begin(); await o.door(5000);
  assert.deepEqual([o.s.deel, o.s.vraag, o.log.length], ['vraag', null, 0]); assert.equal(o.spel.verborgen(), false, 'je zag hem nog niet');
  zien = true; o.spel.kijk(); await o.door(100); assert.equal(o.s.vraag, 'Vraag 1'); assert.ok(o.spel.tijdOver() < 6000);
});

test('later binnen: je valt midden in vraag 2, met de punten die je al had', async () => {
  const o = opstelling(); await o.door(1500); await o.echt.antwoord(1, { keuze: 1 }); await o.door(17_000);
  o.spel.begin(); await o.door(100); assert.deepEqual([o.s.nr, o.s.vraag], [2, 'Vraag 2']); assert.ok(o.s.totaal >= 140); assert.equal(o.s.aantalGoed, 1);
});
test('al beantwoord op een ander toestel: dan staat dat antwoord er', async () => {
  const o = opstelling(); await o.door(2000); await o.echt.antwoord(1, { keuze: 3 }); o.spel.begin(); await o.door(100);
  assert.deepEqual([o.s.keuze, o.s.vast], [3, true]); assert.equal(o.spel.kies(1), false);
});
test('het andere toestel was net eerder: wat de server heeft, telt', async () => {
  const o = opstelling(); o.spel.begin(); await o.door(2000); await o.echt.antwoord(1, { keuze: 3 }); o.spel.kies(1); assert.equal(o.s.keuze, 1); await o.door(50); assert.equal(o.s.keuze, 3);
});

test('internet weg bij het ophalen: hij probeert het door, en zegt dat het hapert', async () => {
  const o = opstelling({ stuk: { vraag: 'offline' } }); o.spel.begin(); await o.door(3000); assert.equal(o.s.storing, true); const keer = o.log.length; assert.ok(keer >= 3 && keer <= 6, String(keer));
  delete o.stuk.vraag; await o.door(700); assert.deepEqual([o.s.storing, o.s.vraag], [false, 'Vraag 1']);
});
test('internet weg bij het versturen: opnieuw, tot het echt te laat is', async () => {
  const o = opstelling({ stuk: { antwoord: 'offline' } }); o.spel.begin(); await o.door(2000); o.spel.kies(1); await o.door(1000); assert.equal(o.s.vast, false);
  delete o.stuk.antwoord; await o.door(600); assert.equal(o.s.vast, true); assert.equal(o.s.mislukt, null);
  o.stuk.antwoord = 'server'; await o.door(12_900); assert.equal(o.s.nr, 2); o.spel.kies(2); await o.door(11_000); assert.equal(o.s.mislukt, 'server');
});
test('te vroeg volgens de server (de klok loopt iets voor): meteen nog eens', async () => {
  const o = opstelling({ stuk: { vraag: 'te-vroeg' } }); o.spel.begin(); await o.door(1300); assert.equal(o.s.storing, false); delete o.stuk.vraag; await o.door(200); assert.equal(o.s.vraag, 'Vraag 1');
});
test('uit de quiz gehaald, of afgezegd: hij stopt en zegt waarom', async () => {
  const o = opstelling({ stuk: { vraag: 'uitgesloten' } }); o.spel.begin(); await o.door(1500); assert.equal(o.s.stop, 'uitgesloten'); const n = o.log.length; await o.door(3000); assert.equal(o.log.length, n);
  const p = opstelling(); p.spel.begin(); p.spel.stopOm('afgezegd'); await p.door(2000); assert.deepEqual([p.s.stop, p.log.length], ['afgezegd', 0]);
});
test('verzet terwijl je wacht: hij begint op de nieuwe tijd', async () => {
  const o = opstelling(); o.spel.begin(); await o.door(500); o.spel.kijk({ startOp: NU + 60_000, aantal: 3 }); await o.door(2000); assert.equal(o.s.deel, 'voor'); assert.equal(o.log.length, 0);
});
test('verzet terwijl de quiz al bezig was: alles begint schoon opnieuw, ook bij vraag 1', async () => {
  const o = opstelling(); o.spel.begin(); await o.door(2000); o.spel.kies(1); await o.door(10_500); assert.ok(o.s.totaal > 100);
  const p = opstelling(); p.spel.begin(); await p.door(2000); p.spel.kies(1); await p.door(100); assert.deepEqual([p.s.nr, p.s.keuze, p.s.vast], [1, 1, true]);
  for (const x of [o, p]) x.nieuw = { startOp: Date.now() + 5000, aantal: 3 };
  p.spel.kijk(p.nieuw); assert.deepEqual([p.s.deel, p.s.nr, p.s.vraag, p.s.keuze, p.s.vast, p.s.totaal], ['voor', 1, null, null, false, 0]);
  p.echt.gegeven.clear(); const wacht = p.log.length; await p.door(3000); assert.equal(p.log.length, wacht, 'tot de nieuwe start vraagt hij niets');
});
test('de server zegt steeds dat het niet de goede tijd is: tijden ophalen, en steeds minder vaak vragen', async () => {
  const o = opstelling({ stuk: { vraag: 'te-vroeg' } }); o.spel.begin(); await o.door(9500);
  assert.equal(o.anders(), 1, 'één keer, niet bij elk antwoord'); assert.ok(o.log.length <= 11, 'niet elke tel: ' + o.log.length); assert.equal(o.s.storing, false);
});
test('gestopt is gestopt: een antwoord dat nog onderweg was verandert niets meer', async () => {
  const o = opstelling(); o.spel.begin(); await o.door(2000); o.spel.kies(1); o.spel.stop(); const n = o.keer(); await o.door(5000); assert.equal(o.keer(), n);
});
