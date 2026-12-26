// Het spelen van de filmquiz (features/quiz/spel.js) tegen een quiz op het toestel (lokaal.js), met een nagebootste klok.
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { maakSpel } from '../src/features/quiz/spel.js';
import { maakLokaal } from '../src/features/quiz/lokaal.js';

const NU = Date.parse('2027-01-13T19:00:00Z');
const VRAGEN = Array.from({ length: 3 }, (_, i) => ({ vraag: 'Vraag ' + (i + 1), antwoorden: ['a', 'b', 'c', 'd'], goed: i + 1 }));
/** Een quiz van drie vragen die over 1 seconde begint. stuk: soort → fout, zolang die erin staat. Een tweede in dezelfde test: laat eerst aankomen wat nog onderweg is,
 *  want de nagebootste klok begint opnieuw. */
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
  await o.door(150); assert.equal(o.spel.kies(1), true); assert.equal(o.s.keuze, 1); await o.door(50);
  // komt de vraag later binnen, dan telt het vanaf dat moment
  const p = opstelling({ stuk: { vraag: 'offline' } }); p.spel.begin(); await p.door(3000); delete p.stuk.vraag; await p.door(550); assert.equal(p.s.vraag, 'Vraag 1');
  while (p.s.vraag && !p.spel.kies(1)) await p.door(50); assert.equal(p.s.keuze, 1); await p.door(50);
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
/** Zo lang (ms) is een verzoek heen en terug onderweg: reis(soort, nr, ms na het begin van de vraag). Infinity: het komt nooit aan. → hoeveel er weggingen */
function onderweg(o, reis) {
  const tel = {}, wacht = ms => new Promise(ok => { setTimeout(ok, ms) });
  for (const soort of ['vraag', 'antwoord', 'uitkomst']) { const echt = o.bron[soort]; o.bron[soort] = async (nr, wat) => {
    const ms = reis(soort, nr, Date.now() - o.quiz.startOp - (nr - 1) * 15_000); tel[soort + nr] = (tel[soort + nr] || 0) + 1;
    if (ms === Infinity) return new Promise(() => {}); await wacht(ms / 2); const r = await echt(nr, wat); await wacht(ms / 2); return r } }
  return tel;
}
test('trager dan drie seconden: je ziet elke vraag, je antwoord telt, en de server krijgt er steeds minder verzoeken bij', async () => {
  const o = opstelling(), tel = onderweg(o, () => 3100); o.spel.begin(); await o.door(4050); assert.equal(o.s.vraag, null); await o.door(100); assert.equal(o.s.vraag, 'Vraag 1', 'het eerste antwoord telt, ook al ging er allang een tweede weg');
  assert.equal(o.s.storing, false); await o.door(1500); assert.equal(o.spel.kies(1), true); await o.door(10_050); assert.deepEqual([o.s.deel, o.s.uitkomst?.goed, o.s.aantalGoed], ['uitkomst', 1, 1]);
  assert.deepEqual(tel, { vraag1: 2, antwoord1: 1, uitkomst1: 1 }, 'na twee trage antwoorden wacht hij langer met een tweede'); await o.door(3500); assert.equal(o.s.vraag, 'Vraag 2'); assert.equal(tel.vraag2, 1);
  // werkt alles weer snel, dan gaat er bij een verzoek dat blijft hangen weer na anderhalve seconde een achteraan
  const p = opstelling(); let ms = 3100; const n = onderweg(p, (soort, nr, na) => (nr === 3 && na < 1000 ? Infinity : ms)); p.spel.begin(); await p.door(15_500); ms = 100; await p.door(15_700); assert.equal(p.s.vraag, null); await p.door(1500); assert.deepEqual([p.s.vraag, n.vraag3], ['Vraag 3', 2]);
});
test('er komt nooit iets terug: hooguit vier verzoeken om een vraag en twee om de uitkomst, en na 4,5 seconde zegt hij dat het hapert', async () => {
  const o = opstelling(), tel = onderweg(o, () => Infinity); o.spel.begin(); await o.door(5400); assert.equal(o.s.storing, false); await o.door(300); assert.equal(o.s.storing, true); await o.door(10_200); assert.deepEqual(tel, { vraag1: 4, uitkomst1: 2 });
});
test('een gat in het internet: hij vraagt het opnieuw, ook als verzoeken spoorloos verdwijnen', async () => {
  for (const [gat, er] of [[1000, 1600], [3000, 4100], [6000, 6600]]) { const o = opstelling(); onderweg(o, (soort, nr, na) => (na < gat ? Infinity : 100)); o.spel.begin(); await o.door(1000 + er - 50); assert.equal(o.s.vraag, null, gat + ''); await o.door(100); assert.equal(o.s.vraag, 'Vraag 1', gat + '') }
});
test('van twee verzoeken blijft er een hangen en geeft het andere meteen een fout: dan wachten we niet op het eerste', async () => {
  const o = opstelling(); hangt(o, 'vraag'); o.stuk.vraag = 'offline'; o.spel.begin(); await o.door(4600); assert.equal(o.s.vraag, null); delete o.stuk.vraag; await o.door(600); assert.equal(o.s.vraag, 'Vraag 1');
});
test('je antwoord blijft hangen tot na de uitkomst: dan zegt het scherm meteen dat het niet op tijd aankwam', async () => {
  const o = opstelling(); onderweg(o, soort => (soort === 'antwoord' ? Infinity : 100)); o.spel.begin(); await o.door(8000); o.spel.kies(1); await o.door(4400); assert.deepEqual([o.s.deel, o.s.uitkomst, o.s.keuze], ['uitkomst', null, 1]);
  await o.door(400); assert.equal(o.s.uitkomst.goed, 1); assert.deepEqual([o.s.mislukt, o.s.keuze, o.s.totaal], ['te-laat', null, 0]); await o.door(3400); assert.deepEqual([o.s.nr, o.s.mislukt], [2, null], 'de volgende vraag begint schoon');
});
test('je gaat weg terwijl de vraag nog onderweg is: hij komt pas in beeld als je terug bent', async () => {
  let zien = true; const o = opstelling({ zicht: () => zien }), tel = onderweg(o, () => 1000); o.spel.begin(); await o.door(1500); zien = false; await o.door(4000); assert.deepEqual([o.s.vraag, tel.vraag1], [null, 1], 'en hij vraagt intussen niets');
  zien = true; o.spel.kijk(); await o.door(1100); assert.equal(o.s.vraag, 'Vraag 1');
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
test('afgezegd volgens de server: zag je nog geen vraag, dan gaat hij niet door, en anders telt hij niet mee', async () => {
  const o = opstelling({ stuk: { vraag: 'afgezegd' } }); o.spel.begin(); await o.door(1500); assert.equal(o.s.stop, 'afgezegd');
  for (const soort of ['vraag', 'antwoord', 'uitkomst']) {
    const p = opstelling(); p.spel.begin(); await p.door(2000); p.stuk[soort] = 'afgezegd'; if (soort === 'antwoord') p.spel.kies(1); await p.door(15_000); assert.equal(p.s.stop, 'ongeldig', soort);
  }
  const q = opstelling(); q.spel.begin(); await q.door(2000); q.spel.kijk({ startOp: NU + 30_000, aantal: 3 }); q.stuk.vraag = 'afgezegd'; await q.door(29_000);
  assert.equal(q.s.stop, 'afgezegd', 'verzet: dan begint alles opnieuw');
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
test('gekozen en meteen gesloten terwijl het internet hapert: je antwoord gaat stil door tot het er is, of tot de tijd om is', async () => {
  for (const [doe, moet] of [[o => o.spel.kies(1), { keuze: 1, weg: false }], [o => o.spel.verborgen(), { keuze: null, weg: true }]]) for (const fout of ['offline', 'server', 'onbekend']) {
    const o = opstelling({ stuk: { antwoord: fout } }); o.spel.begin(); await o.door(2000); assert.equal(doe(o), true); await o.door(200); o.spel.stop(); const n = o.keer(), stand = JSON.stringify(o.s); await o.door(2000);
    delete o.stuk.antwoord; await o.door(600); const { ms, ...er } = o.echt.gegeven.get(1); assert.deepEqual(er, moet); assert.ok(ms > 3000 && ms < 3800, String(ms));
    const keer = o.log.length; await o.door(12_000); assert.deepEqual([o.keer(), JSON.stringify(o.s), o.log.length], [n, stand, keer], 'het scherm hoort er niets meer van, en verder vraagt hij niets');
  }
  const o = opstelling({ stuk: { antwoord: 'offline' } }); o.spel.begin(); await o.door(2000); o.spel.kies(1); o.spel.stop(); await o.door(25_000); assert.ok(o.log.at(-1)[2] < 10_900 && o.log.at(-1)[2] > 10_000, 'na de tijd niet meer: ' + o.log.at(-1)[2]);
  const p = opstelling(); onderweg(p, (soort, nr, na) => (soort === 'antwoord' && na < 3000 ? Infinity : 100)); p.spel.begin(); await p.door(2000); p.spel.kies(1); p.spel.stop(); await p.door(6000); assert.equal(p.echt.gegeven.get(1).keuze, 1, 'ook als het verzoek zelf blijft hangen');
});
test('gesloten, en de server zegt nee, of de quiz ging niet door: dan houdt hij op', async () => {
  for (const fout of ['te-laat', 'afgezegd', 'ander-account']) { const o = opstelling({ stuk: { antwoord: fout } }); o.spel.begin(); await o.door(2000); o.spel.kies(1); o.spel.stop(); const n = o.keer(); await o.door(5000); assert.deepEqual([o.keer(), o.log.filter(x => x[0] === 'antwoord').length, o.s.stop], [n, 1, null], fout) }
  const o = opstelling({ stuk: { antwoord: 'offline' } }); o.spel.begin(); await o.door(2000); o.spel.kies(1); await o.door(100); o.spel.stopOm('afgezegd'); const n = o.log.length; await o.door(5000); assert.equal(o.log.length, n);
  const p = opstelling({ stuk: { antwoord: 'offline' } }); p.spel.begin(); await p.door(2000); p.spel.kies(1); await p.door(100); p.spel.kijk({ startOp: Date.now() + 60_000, aantal: 3 }); const m = p.log.length; await p.door(5000); assert.equal(p.log.length, m, 'verzet: dan bestaat die vraag niet meer');
});
test('een antwoord dat pas in de volgende vraag binnenkomt raakt die vraag niet', async () => {
  const o = opstelling(); onderweg(o, (soort, nr) => (nr === 1 ? 15_500 : 3000)); o.spel.begin(); await o.door(16_700); assert.deepEqual([o.s.nr, o.s.deel, o.s.vraag], [2, 'vraag', null], 'vraag 1 staat niet onder vraag 2');
  await o.door(2500); assert.equal(o.s.vraag, 'Vraag 2');
  const p = opstelling(); onderweg(p, (soort, nr) => (soort === 'antwoord' && nr === 1 ? 16_000 : 100)); p.spel.begin(); await p.door(3000); assert.equal(p.spel.kies(1), true);
  await p.door(16_500); assert.deepEqual([p.s.nr, p.s.vraag, p.s.keuze, p.s.vast], [2, 'Vraag 2', null, false], 'je keuze van vraag 1 staat niet bij vraag 2');
});
test('per ongeluk uitgesloten en weer toegelaten, midden in dezelfde vraag: je speelt gewoon verder, en wat de server niet kent mag over', async () => {
  const eruit = async (o, ms) => { o.spel.stopOm('uitgesloten'); await o.door(ms) }, weer = o => { o.s.stop = null; o.spel.begin() };   // zo doet spelen.js het
  const o = opstelling(), tel = onderweg(o, (soort, nr, na) => (soort === 'antwoord' && na < 1800 ? Infinity : 100)); o.spel.begin(); await o.door(2500); assert.equal(o.spel.kies(1), true); await o.door(100); await eruit(o, 300);
  weer(o); assert.deepEqual([o.s.vraag, o.s.keuze], ['Vraag 1', null], 'je antwoord kwam nooit aan: kies opnieuw'); assert.equal(o.spel.kies(2), true); await o.door(4000);
  assert.deepEqual([o.s.keuze, o.s.vast, o.echt.gegeven.get(1).keuze, tel.antwoord1], [2, true, 2, 2], 'je eerste keuze gaat er niet alsnog overheen');
  const p = opstelling(); p.spel.begin(); await p.door(2000); p.spel.kies(1); await p.door(100); await eruit(p, 1000); weer(p); assert.deepEqual([p.s.keuze, p.s.vast], [1, true], 'de server had het al'); assert.equal(p.spel.kies(2), false);
  const q = opstelling(); onderweg(q, (soort, nr, na) => (na < 1000 ? Infinity : 100)); q.spel.begin(); await q.door(1500); await eruit(q, 1500); weer(q); await q.door(150); assert.equal(q.s.vraag, 'Vraag 1', 'de vraag zelf was nog onderweg, en kwam nooit');
  const r = opstelling(); onderweg(r, soort => (soort === 'antwoord' ? Infinity : 100)); r.spel.begin(); await r.door(9000); r.spel.kies(1); await r.door(100); await eruit(r, 2500); weer(r); await r.door(1500);
  assert.deepEqual([r.s.deel, r.s.mislukt, r.s.uitkomst?.goed], ['uitkomst', 'te-laat', 1], 'de tijd is intussen om: dan staat er dat je antwoord niet aankwam');
});
test('er even uit terwijl de server je antwoord al had: je staat er weer in met wat je koos, ook als de bevestiging nog onderweg was', async () => {
  /** Op 2,5 s kies je 1, op 3,5 s heeft de server dat, en op 4,5 s hoor je het. Eruit op 3,6 s, en er weer in na zoveel ms. */
  const eruit = async (ms, erna = 1000) => {
    const o = opstelling(); onderweg(o, soort => (soort === 'antwoord' ? 2000 : 100)); o.spel.begin(); await o.door(3500); assert.equal(o.spel.kies(1), true); await o.door(1100);
    o.spel.stopOm('uitgesloten'); await o.door(ms); o.s.stop = null; o.spel.begin(); await o.door(erna); return o;
  };
  const p = await eruit(1500, 0); assert.deepEqual([p.s.keuze, p.s.vast], [1, true], 'het kwam binnen terwijl je eruit was'); assert.equal(p.spel.kies(3), false);
  const q = await eruit(300, 300); assert.deepEqual([q.s.keuze, q.s.vast], [null, false]); await q.door(400); assert.deepEqual([q.s.keuze, q.s.vast], [1, true], 'en als je er net weer in bent'); assert.equal(q.spel.kies(3), false);
  const r = await eruit(200, 300); assert.equal(r.spel.kies(3), true); assert.equal(r.s.keuze, 3); await r.door(500); assert.deepEqual([r.s.keuze, r.s.vast], [1, true], 'je eerste antwoord telt'); await r.door(3000); assert.equal(r.s.keuze, 1);
  // is de quiz intussen verzet, dan hoort dat antwoord niet bij de nieuwe eerste vraag
  const v = opstelling(); onderweg(v, soort => (soort === 'antwoord' ? 6000 : 100)); v.spel.begin(); await v.door(3000); v.spel.kies(1); await v.door(500); v.spel.kijk({ startOp: Date.now() + 1000, aantal: 3 });
  await v.door(7000); assert.deepEqual([v.s.vraag, v.s.keuze, v.s.vast], ['Vraag 1', null, false]);
});
test('verzet: wat nog onderweg was uit de vorige ronde komt niet in beeld, en telt ook niet mee', async () => {
  const o = opstelling(); let ms = 6000; onderweg(o, () => ms); o.spel.begin(); await o.door(1200); o.spel.kijk({ startOp: Date.now() + 2000, aantal: 3 }); ms = 12_000;
  await o.door(6000); assert.deepEqual([o.s.nr, o.s.deel, o.s.vraag], [1, 'vraag', null], 'de vraag van de vorige ronde');
  // later binnen, en hij wordt verzet terwijl je punten tot nu toe nog onderweg zijn
  const p = opstelling(); await p.door(2000); await p.echt.antwoord(1, { keuze: 1 }); await p.door(16_000); onderweg(p, soort => (soort === 'uitkomst' ? 2000 : 100)); p.spel.begin();
  await p.door(300); p.spel.kijk({ startOp: Date.now() + 5000, aantal: 3 }); await p.door(3000); assert.deepEqual([p.s.deel, p.s.totaal, p.s.aantalGoed], ['voor', 0, 0], 'de punten van de vorige ronde');
});
