// Het beheer van de filmquiz rekent in Nederlandse tijd: ook rond de zomertijd, en ook als het toestel ergens anders op de wereld is.
process.env.TZ = 'America/New_York';   // Laurens op reis
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './hulp/browser.js';

const { addTexts } = await import('../src/core/i18n/index.js'), { setSetting } = await import('../src/core/settings.js');
const lees = f => JSON.parse(readFileSync(new URL(`../src/features/quizbeheer/${f}.json`, import.meta.url), 'utf8'));
addTexts('nl', lees('nl'), 'quizbeheer'); addTexts('en', lees('en'), 'quizbeheer');
const {
  tijdstip: nl, inNederland, plusDagen, nieuweTijden, dagTekst, klokTekst, wanneer, totWanneer, datumTekst, losseDag, korteDag, zelfdeTijd
} = await import('../src/features/quizbeheer/tijd.js');

const iso = ms => (Number.isFinite(ms) ? new Date(ms).toISOString().slice(0, 16) : null), T = s => Date.parse(s);
/** Een vaste spatie als '_': daar breekt een regel niet. */
const vast = s => s.replace(/\u00a0/g, '_');
beforeEach(() => setSetting('taal', 'nl'));

test('dag en tijd in Nederland → tijdstip, in de winter en in de zomer', () => {
  assert.equal(iso(nl('2027-01-20', '20:00')), '2027-01-20T19:00'); assert.equal(iso(nl('2027-07-21', '20:00')), '2027-07-21T18:00');
  assert.equal(iso(nl('2027-01-01', '00:15')), '2026-12-31T23:15'); assert.equal(iso(nl('2027-07-01', '00:00')), '2027-06-30T22:00');
  assert.equal(iso(nl('2027-01-20', '20:00:00')), '2027-01-20T19:00', 'sommige browsers geven seconden mee');
});

test('rond de zomertijd: 28 maart 2027 gaat de klok vooruit, 31 oktober terug', () => {
  assert.equal(iso(nl('2027-03-27', '20:00')), '2027-03-27T19:00'); assert.equal(iso(nl('2027-03-28', '20:00')), '2027-03-28T18:00');
  assert.equal(iso(nl('2027-03-28', '01:59')), '2027-03-28T00:59');
  assert.equal(iso(nl('2027-03-28', '03:00')), '2027-03-28T01:00', 'een minuut later op de klok');
  assert.deepEqual(inNederland(nl('2027-03-28', '02:30')), { dag: '2027-03-28', tijd: '03:30' }, '02.30 bestaat die nacht niet');
  assert.equal(iso(nl('2027-10-30', '20:00')), '2027-10-30T18:00'); assert.equal(iso(nl('2027-10-31', '20:00')), '2027-10-31T19:00');
  assert.equal(iso(nl('2027-10-31', '01:59')), '2027-10-30T23:59');
  assert.equal(iso(nl('2027-10-31', '02:30')), '2027-10-31T01:30', 'die nacht is er twee keer een 02.30: de tweede, net als de database');
  assert.equal(iso(nl('2027-10-31', '03:00')), '2027-10-31T02:00');
});

test('heen en terug, elk half uur van het jaar', () => {
  for (let ms = T('2027-01-01T00:00:00Z'); ms < T('2028-01-01T00:00:00Z'); ms += 1_800_000) {
    const { dag, tijd } = inNederland(ms), terug = nl(dag, tijd);
    if (terug !== ms) assert.equal(iso(ms), iso(terug - 3_600_000), 'alleen het uur dat twee keer komt');
  }
});

test('wat geen dag of tijd is, is geen tijdstip', () => {
  const kan = [
    ['2027-02-31', '20:00'], ['2027-13-01', '20:00'], ['', '20:00'], ['2027-01-20', ''], ['2027-01-20', '24:00'], ['2027-01-20', '20:60'],
    ['20-01-2027', '20:00'], [null, null], [undefined, '20:00']
  ];
  for (const [d, k] of kan) assert.ok(Number.isNaN(nl(d, k)), `${d} ${k}`);
  assert.equal(plusDagen('2027-02-28', 1), '2027-03-01'); assert.equal(plusDagen('2027-01-01', -1), '2026-12-31');
  assert.equal(plusDagen('2027-03-27', 1), '2027-03-28', 'ook als de dag 23 uur duurt');
});

test('in woorden, in Nederlandse tijd terwijl het toestel in New York staat', () => {
  const start = nl('2027-01-20', '20:00');
  assert.equal(klokTekst(start), '20.00'); assert.equal(vast(datumTekst(start)), 'woensdag 20_januari'); assert.equal(zelfdeTijd(start), false);
  assert.equal(wanneer(start, nl('2027-01-20', '00:05')), 'vandaag om 20.00', 'in New York is het dan nog dinsdag');
  assert.equal(wanneer(start, nl('2027-01-19', '23:55')), 'morgen om 20.00');
  assert.equal(wanneer(start, nl('2027-01-17', '12:00')), 'woensdag om 20.00');
  assert.equal(vast(totWanneer(start, nl('2027-01-13', '12:00'))), 'woensdag 20_januari 20.00', 'over een week: dan met de datum');
  assert.equal(dagTekst(start, nl('2027-01-21', '09:00')), 'gisteren'); assert.equal(vast(dagTekst(start, nl('2027-01-22', '00:01'))), 'woensdag 20_januari');
  assert.equal(vast(losseDag('2027-02-05')), 'vrijdag 5_februari'); assert.equal(vast(korteDag('2027-02-05')), '5_februari');
  setSetting('taal', 'en'); assert.equal(vast(wanneer(start, nl('2027-01-19', '10:00'))), 'tomorrow at 8:00_PM');
  assert.equal(vast(totWanneer(start, nl('2027-01-01', '10:00'))), 'Wednesday, January_20 at 8:00_PM');
});

test('verzetten: de uitslag de dag erna om 12.00, de groep dicht om 23.59, of als de volgende opengaat', () => {
  const { uitslagOp, sluitOp } = nieuweTijden(nl('2027-01-21', '20:30'));
  assert.deepEqual([iso(uitslagOp), iso(sluitOp)], ['2027-01-22T11:00', '2027-01-22T22:59']);
  const zondag = nl('2027-01-24', '13:00');   // dan gaat de volgende week open
  assert.equal(nieuweTijden(nl('2027-01-23', '20:00'), zondag).sluitOp, zondag, 'de quiz op zaterdag: de groep is zondag om 13.00 weg');
  assert.equal(iso(nieuweTijden(nl('2027-01-23', '20:00'), zondag).uitslagOp), '2027-01-24T11:00');
  assert.equal(iso(nieuweTijden(nl('2027-03-27', '20:00')).uitslagOp), '2027-03-28T10:00', 'over de zomertijd heen');
});
