// Er verandert iets aan de quiz terwijl jij speelt: het spel (spelen.js) en de stand van de server (echt.js) samen, met een nagemaakte server.
// tools/rooktest/quizingreep.mjs doet hetzelfde in een browser, met de echte database.
import { mem } from './hulp/browser.js';
import { laag } from './hulp/neplaag.js';
import { afterEach, beforeEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { flags } from '../src/flags.js';
Object.assign(globalThis, { window: globalThis, screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 844, addEventListener() {}, matchMedia: () => ({ matches: true }), getComputedStyle: () => ({ fontSize: '16px' }) });
await import('../src/features/quiz/index.js');
const { openSpel, sluitSpel } = await import('../src/features/quiz/spelen.js'), E = await import('../src/features/quiz/echt.js'), { zetClientVoorTest } = await import('../src/core/auth/supabase.js');

const START = Date.parse('2027-01-13T19:00:00Z'), iso = ms => new Date(ms).toISOString(), eerst = { ...flags }, HEEN = 50, TERUG = 50;
/** Wat er op de server staat: mee = je doet mee, uit = waarom je bent uitgesloten, nee = wat de server bij elke vraag zegt, ook al staat er in de stand niets. */
let db, roep, naAntwoord;
const stil = async () => { for (let i = 0; i < 10; i++) await new Promise(r => setImmediate(r)) }, slaap = ms => new Promise(r => { setTimeout(r, ms) });
const door = async ms => { for (let over = ms; over > 0; over -= 25) { mock.timers.tick(Math.min(25, over)); await stil() } };
const keer = naam => roep.filter(x => x === naam).length;
const stand = () => ({ nu: iso(Date.now()), aan: true, max: 250, minimum: 5, films_nodig: 50, mij: { profiel: true, gezien: 312 }, volgende: [], prijs: null, quiz: {
  id: 'q0', maandag: '2027-01-11', genre: 'horror', open_op: '2027-01-10T12:00:00Z', dicht_op: '2027-01-10T22:59:00Z', films_op: '2027-01-11T11:00:00Z', start_op: iso(db.start), uitslag_op: '2027-01-14T11:00:00Z', sluit_op: '2027-01-14T22:59:00Z',
  bezet: 10, meedoen: db.mee && !db.uit, uitgesloten: db.uit, afgezegd: db.afgezegd
} });
const antwoord = (naam, a) => {
  if (naam === 'quiz_stand') return { data: stand(), error: null }; const nee = db.nee || (db.uit ? 'uitgesloten' : db.afgezegd ? 'afgezegd' : null); if (nee) return { data: null, error: { code: 'P0001', message: nee } };
  const v = { nr: a.nr, vraag: 'Vraag ' + a.nr, antwoorden: ['a', 'b', 'c', 'd'] };
  return { data: naam === 'quiz_vraag' ? { ...v, over_ms: db.start + (a.nr - 1) * 15_000 + 10_000 - Date.now(), antwoord: null } : naam === 'quiz_antwoord' ? { keuze: a.keuze, weg: a.weg } : { ...v, goed: 1, keuze: null, weg: false, punten: 0, geschrapt: false, totaal: 0, aantal_goed: 0, film_id: null }, error: null };
};
beforeEach(async () => {
  mock.timers.enable({ apis: ['Date', 'setTimeout'], now: START - 20_000 }); mock.method(Math, 'random', () => 0.5); mock.method(performance, 'now', () => Date.now() - START);
  Object.assign(flags, { vrienden: true, chat: true, groepen: true, quiz: true, vriendenDemo: false, quizDemo: false }); mem.set('kb-account', JSON.stringify({ id: 'acc-a' })); db = { start: START, mee: true, uit: null, afgezegd: null, nee: null }; roep = []; naAntwoord = () => {};
  zetClientVoorTest({ rpc: async (naam, a) => { roep.push(naam); await slaap(HEEN); const uit = antwoord(naam, a); naAntwoord(naam, uit); await slaap(TERUG); return uit } });
  E.vergeet(); E.ververs(); await door(200); openSpel(E.stand().quiz); assert.equal(laag().deel, 'voor'); await door(21_000); assert.deepEqual([laag().deel, laag().van('.qvraag')], ['vraag', '<h2>Vraag 1</h2>']);
});
afterEach(async () => { sluitSpel(); await door(3000); E.vergeet(); mock.timers.reset(); mock.restoreAll(); mem.delete('kb-account'); Object.assign(flags, eerst) });

test('per ongeluk uitgesloten, en meteen weer toegelaten: het spel hoorde het bij de vraag, maar de stand daarna zegt dat je meedoet', async () => {
  // precies bij het ophalen van vraag 2 ben je uitgesloten, en voordat de app vraagt waarom, mag je alweer meedoen
  naAntwoord = (naam, uit) => { if (naam === 'quiz_vraag' && uit.error) db.nee = null }; await door(12_000); assert.equal(laag().deel, 'uitkomst'); db.nee = 'uitgesloten'; await door(1700);
  let gezien = false; for (let i = 0; i < 20; i++) { gezien ||= laag().deel === 'stop'; await door(50) } assert.equal(gezien, true, 'heel even stond er dat je niet meer meedoet');
  assert.deepEqual([laag().deel, laag().van('.qvraag')], ['vraag', '<h2>Vraag 2</h2>']); await door(15_000); assert.equal(laag().van('.qvraag'), '<h2>Vraag 3</h2>');
});
test('zegt de server bij elke vraag nee terwijl de stand zegt dat je meedoet, dan proberen we het één keer, en niet steeds opnieuw', async () => {
  db.nee = 'uitgesloten'; await door(16_000); const vragen = keer('quiz_vraag'), standen = keer('quiz_stand'); assert.equal(laag().deel, 'stop'); await door(60_000);
  assert.equal(laag().deel, 'stop'); assert.equal(keer('quiz_vraag'), vragen); assert.ok(keer('quiz_stand') - standen < 6, 'en ook de stand niet vaker dan anders: ' + (keer('quiz_stand') - standen));
});
test('meldde je je op een ander toestel af, dan gaat het spel niet weer open', async () => {
  await door(12_000); db.mee = false; db.nee = 'niet-gevonden'; await door(2500); assert.equal(laag().deel, 'stop'); const vragen = keer('quiz_vraag'); await door(20_000); assert.deepEqual([laag().deel, keer('quiz_vraag')], ['stop', vragen]);
});
test('is de stand nog van ervoor, dan blijft staan dat je niet meer meedoet, en daarna ook waarom', async () => {
  await door(12_000); let laat = true; const { rpc } = { rpc: antwoord };   // er is net een stand onderweg, die van vóór het uitsluiten is en pas daarna binnenkomt
  zetClientVoorTest({ rpc: async (naam, a) => { roep.push(naam); await slaap(HEEN); const uit = rpc(naam, a); if (naam === 'quiz_stand' && laat) { laat = false; await slaap(4000) } await slaap(TERUG); return uit } });
  E.kijk({ opnieuw: true }); await door(100); db.uit = 'Je speelde met twee accounts.'; await door(2900); assert.equal(laag().deel, 'stop'); assert.doesNotMatch(laag().van('.qzaalvak'), /twee accounts/);
  for (let i = 0; i < 34; i++) { await door(50); assert.equal(laag().deel, 'stop', 'ook als de oude stand binnenkomt') } assert.match(laag().van('.qzaalvak'), /twee accounts/);
  // mag je daarna weer meedoen, dan volgt het spel de stand, ook als dat vaker gebeurt
  for (let i = 0; i < 2; i++) { db.uit = null; E.kijk({ opnieuw: true }); await door(500); assert.equal(laag().deel, 'vraag'); db.uit = 'Toch niet.'; E.kijk({ opnieuw: true }); await door(500); assert.equal(laag().deel, 'stop') }
});
