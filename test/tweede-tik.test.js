// Een snelle tweede tik (core/actions.js): op 'Alles wissen' of een verwijderknop is hij geen ja, en hij raakt ook niet wat er intussen onder je vinger schoof.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zeker, vraagZeker, BEDENKTIJD, VERSCHOVEN, VERSCHOVEN_SERVER, listen, registerActions, registerAttrs } from '../src/core/actions.js';

test('de eerste tik vraagt het, een snelle tweede telt niet, en daarna wel', t => {
  let nu = 1000; t.mock.method(performance, 'now', () => nu); const d = {};
  assert.equal(zeker(d, 'confirm'), false); assert.equal(d.confirm, true, 'de vraag staat er');
  nu += 180; assert.equal(zeker(d, 'confirm'), false, 'dubbeltik');
  nu += BEDENKTIJD; assert.equal(zeker(d, 'confirm'), true);
});

test('een andere knop, of opnieuw gevraagd: weer van voren af aan', t => {
  let nu = 1000; t.mock.method(performance, 'now', () => nu); const c = {};
  zeker(c, 'confirm', 'log0'); nu += 5000;
  assert.equal(zeker(c, 'confirm', 'log1'), false, 'dit is een andere kijkbeurt');
  nu += 5000; c.confirm = null; assert.equal(zeker(c, 'confirm', 'log1'), false);
  vraagZeker(c, 'uit', 3); nu += 100; assert.equal(zeker(c, 'uit', 3), false); nu += BEDENKTIJD; assert.equal(zeker(c, 'uit', 3), true);
});

// ---------- een snelle tweede tik terwijl er onder je vinger iets verschoof (keuring 29 december 2026, nummers 1, 8 en 43) ----------
globalThis.CSS ??= { escape: s => s };
const gedaan = [], wacht = []; let klik;
listen({ addEventListener: (soort, fn) => { klik = fn } });
registerActions({ proefWeer: () => { gedaan.push('weer') }, proefFav: () => { gedaan.push('fav') }, proefVolgende: () => { gedaan.push('volgende') } });
registerAttrs({ proefJa: (b, e, v) => { gedaan.push('ja ' + v) }, proefMaand: (b, e, v) => { gedaan.push('maand ' + v) }, proefVraag: () => new Promise(ok => wacht.push(ok)), proefOpen: () => new Promise(ok => wacht.push(ok)), proefIn: (b, e, v) => { gedaan.push('in ' + v) } }, { perStuk: ['proefJa'], wacht: ['proefVraag'] });
const knop = data => { const b = { tagName: 'BUTTON', dataset: data }; b.closest = () => b; return b };
const tik = (data, { x = 200, y = 300, detail = 1 } = {}) => klik({ target: knop(data), detail, clientX: x, clientY: y });
/** Een nieuwe proef: lang na de vorige tik, met een klok die je zelf vooruit zet. */
function proef(t) { const klok = { nu: (proef.nu = (proef.nu || 0) + 60000) }; t.mock.method(performance, 'now', () => klok.nu); gedaan.length = 0; wacht.length = 0; return klok }

test('de knop onder je vinger is een andere geworden: een snelle tweede tik telt niet', t => {
  const klok = proef(t); tik({ act: 'proefWeer' }); klok.nu += 250; tik({ act: 'proefFav' }, { x: 206, y: 296 });
  assert.deepEqual(gedaan, ['weer'], '"Vandaag weer gezien" maakte van de tweede tik een hartje');
  klok.nu += VERSCHOVEN; tik({ act: 'proefFav' }); assert.deepEqual(gedaan, ['weer', 'fav'], 'even later is het gewoon weer een tik');
});

test('hetzelfde vinkje, maar intussen van iemand anders: telt ook niet', t => {
  const klok = proef(t); tik({ proefJa: 'noor' }); klok.nu += 400; tik({ proefJa: 'pim' });
  assert.deepEqual(gedaan, ['ja noor'], 'Pim koos je niet'); klok.nu += VERSCHOVEN_SERVER; tik({ proefJa: 'pim' }); assert.deepEqual(gedaan, ['ja noor', 'ja pim']);
});

test('je weet waar de volgende knop komt en tikt vlot door: dat telt gewoon (Volgorde, en dan een keuze op dezelfde plek)', t => {
  const klok = proef(t); tik({ act: 'proefWeer' }); klok.nu += VERSCHOVEN; tik({ act: 'proefFav' }); assert.deepEqual(gedaan, ['weer', 'fav']);
  assert.ok(VERSCHOVEN <= 300, 'een dubbeltik is sneller, en langer wachten voelt alsof de app je tik mist');
});

test('een venster staat er meteen, en haalt daarna nog iets op: komt dat binnen, dan telt je volgende tik gewoon (quizbeheer: Vragen, en dan Plakken)', async t => {
  const klok = proef(t); tik({ proefOpen: 'week' }); klok.nu += VERSCHOVEN - 50; wacht.shift()(); await new Promise(r => setImmediate(r));
  klok.nu += 60; tik({ act: 'proefFav' }); assert.deepEqual(gedaan, ['fav'], 'het scherm stond er al sinds de eerste tik');
});

test('na een knop die op de server wacht verandert het scherm op een moment dat je niet ziet aankomen: dan iets langer', async t => {
  const klok = proef(t); tik({ proefVraag: 'sam' }); klok.nu += 700; wacht.shift()(); await new Promise(r => setImmediate(r));
  klok.nu += 400; tik({ proefIn: 'sam' }); assert.deepEqual(gedaan, []); klok.nu += VERSCHOVEN_SERVER - 400; tik({ proefIn: 'sam' }); assert.deepEqual(gedaan, ['in sam']);
});

test('de server was traag: het gaat om het moment waarop de knop veranderde', async t => {
  const klok = proef(t); tik({ proefVraag: 'sam' }); klok.nu += 1500; wacht.shift()(); await new Promise(r => setImmediate(r));
  klok.nu += 100; tik({ proefIn: 'sam' }); assert.deepEqual(gedaan, [], 'je drukte op "Vraag", niet op "Intrekken"');
  klok.nu += VERSCHOVEN_SERVER; tik({ proefIn: 'sam' }); assert.deepEqual(gedaan, ['in sam']);
});

test('wat je bewust snel doet blijft werken: dezelfde knop, een andere plek, en het toetsenbord', t => {
  const klok = proef(t); const na = () => { klok.nu += 120 };
  tik({ act: 'proefVolgende' }); na(); tik({ act: 'proefVolgende' }); na(); tik({ proefMaand: '2026-11' }, { x: 20 }); na(); tik({ proefMaand: '2026-10' }, { x: 20 });
  assert.deepEqual(gedaan, ['volgende', 'volgende', 'maand 2026-11', 'maand 2026-10'], 'door de maanden bladeren draagt elke keer een andere waarde');
  na(); tik({ act: 'proefFav' }, { x: 300, y: 500 }); na(); tik({ act: 'proefWeer' }, { x: 0, y: 0, detail: 0 }); na(); tik({ act: 'proefFav' }, { x: 0, y: 0, detail: 0 });
  assert.deepEqual(gedaan.slice(4), ['fav', 'weer', 'fav']);
});
