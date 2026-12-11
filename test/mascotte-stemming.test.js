// Stemming van het maatje: op Start (jouw situatie) en naast de sterren (jouw cijfer).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startStemming, cijferStemming } from '../src/features/mascotte/logic.js';

const log = d => ({ d, r: 80 });

test('Start: \'s nachts slaperig, ook als je vandaag al keek', () => {
  assert.equal(startStemming({ uur: 2, vandaag: '2026-12-10', logs: [log('2026-12-10')] }).staat, 'slapen');
});

test('Start: vandaag gelogd = juichen', () => {
  const s = startStemming({ uur: 20, vandaag: '2026-12-10', logs: [log('2026-12-01'), log('2026-12-10')] });
  assert.equal(s.actie, 'juich'); assert.equal(s.kop, 'groet.avond');
});

test('Start: een week niets = verdrietig, met het aantal dagen', () => {
  const s = startStemming({ uur: 14, vandaag: '2026-12-10', logs: [log('2026-12-03')] });
  assert.equal(s.staat, 'verdrietig'); assert.equal(s.n, 7);
  assert.equal(startStemming({ uur: 14, vandaag: '2026-12-10', logs: [log('2026-12-04')] }).actie, 'hallo');
});

test('Start: nog geen films = gewoon zwaaien', () => {
  assert.equal(startStemming({ uur: 9, vandaag: '2026-12-10', logs: [] }).actie, 'hallo');
});

test('Sterren: grenzen van de stemmingen', () => {
  assert.deepEqual([10, 30, 32, 58, 60, 88, 90, 98, 100].map(r => cijferStemming(r).groep),
    ['laag', 'laag', 'twijfel', 'twijfel', 'goed', 'goed', 'top', 'top', 'vijf']);
  assert.equal(cijferStemming(20).staat, 'verdrietig');
  assert.equal(cijferStemming(100).actie, 'juich');
});

test('Groet: bij elke volledige start, en bij terugkomen alleen op een nieuwe dag', async () => {
  const { groetNodig, moetGroeten } = await import('../src/features/mascotte/logic.js');
  assert.equal(moetGroeten({ koud: true, laatst: '2026-12-11', vandaag: '2026-12-11' }), true);    // opnieuw opgestart
  assert.equal(moetGroeten({ koud: false, laatst: '2026-12-11', vandaag: '2026-12-11' }), false);  // terug, zelfde dag
  assert.equal(moetGroeten({ koud: false, laatst: '2026-12-10', vandaag: '2026-12-11' }), true);   // terug, nieuwe dag
  assert.equal(groetNodig('', '2026-12-11'), true);              // nog nooit gegroet
  assert.equal(groetNodig('2026-12-11', '2026-12-11'), false);   // vandaag al
  assert.equal(groetNodig('2026-12-10', '2026-12-11'), true);    // gisteren
  assert.equal(groetNodig('', ''), false);                       // geen dag bekend: niet groeten
});
