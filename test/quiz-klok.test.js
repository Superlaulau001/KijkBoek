// De klok van de filmquiz: de fasen van een week, waar je in de quiz bent, de punten, en dat app en database dezelfde maten gebruiken.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { MARGE, REGELS, STAP, TIJD, VRAGEN, aftelTekst, beginVan, eindVan, faseVan, momentVan, puntenVoor, volgendeWissel } from '../src/features/quiz/klok.js';
import { maakServerklok } from '../src/core/serverklok.js';

const T = s => Date.parse(s);
const week = {   // 11 januari 2027, wintertijd
  openOp: T('2027-01-10T12:00:00Z'), dichtOp: T('2027-01-10T22:59:00Z'), filmsOp: T('2027-01-11T11:00:00Z'), startOp: T('2027-01-13T19:00:00Z'),
  uitslagOp: T('2027-01-14T11:00:00Z'), sluitOp: T('2027-01-14T22:59:00Z'), afgezegd: null
};

test('de fasen van een week, precies op de grens', () => {
  const op = [[week.openOp, 'straks', 'open'], [week.dichtOp, 'open', 'wacht'], [week.startOp, 'wacht', 'bezig'], [eindVan(week), 'bezig', 'nakijken'],
    [week.uitslagOp, 'nakijken', 'uitslag'], [week.sluitOp, 'uitslag', 'voorbij']];
  for (const [ms, voor, na] of op) { assert.equal(faseVan(week, ms - 1), voor); assert.equal(faseVan(week, ms), na) }
  assert.equal(faseVan({ ...week, afgezegd: 'te-weinig' }, week.dichtOp), 'afgezegd');
  assert.equal(faseVan({ ...week, afgezegd: 'te-weinig' }, week.sluitOp), 'voorbij');
  assert.equal(eindVan(week) - week.startOp, 225_000, '3 minuten en 45 seconden');
});

test('waar je in de quiz bent: tien seconden vraag, vijf seconden uitkomst, vijftien keer', () => {
  const in_ = s => { const { deel, nr, over } = momentVan(week, week.startOp + s * 1000); return [deel, nr, over / 1000] };
  assert.deepEqual(in_(-20), ['voor', 1, 20]);
  assert.deepEqual(in_(0), ['vraag', 1, 10]); assert.deepEqual(in_(9.9), ['vraag', 1, 0.1]);
  assert.deepEqual(in_(10), ['uitkomst', 1, 5]); assert.deepEqual(in_(15), ['vraag', 2, 10]);
  assert.deepEqual(in_(14 * 15), ['vraag', 15, 10]); assert.deepEqual(in_(224), ['uitkomst', 15, 1]); assert.deepEqual(in_(225), ['na', 15, 0]);
  assert.equal(beginVan(week, 3), week.startOp + 30_000);
  assert.deepEqual(momentVan({ startOp: 0, aantal: 3 }, 45_000).deel, 'na', 'een oefening is korter');
});

test('de volgende wissel, en aftellen', () => {
  assert.equal(volgendeWissel(week, week.openOp - 1), week.openOp); assert.equal(volgendeWissel(week, week.openOp), week.dichtOp);
  assert.equal(volgendeWissel(week, week.filmsOp), week.startOp - 15 * 60_000, 'dan gaat de zaal open'); assert.equal(volgendeWissel(week, week.startOp), eindVan(week));
  assert.equal(volgendeWissel(week, week.sluitOp), null); assert.equal(volgendeWissel({ ...week, afgezegd: 'zelf' }, week.dichtOp), week.sluitOp);
  assert.deepEqual([161_000, 160_001, 59_000, 1, 0, -5, 3_909_000].map(aftelTekst), ['2:41', '2:41', '0:59', '0:01', '0:00', '0:00', '1:05:09']);
});

test('punten: 150 meteen, 125 halverwege, 100 op het laatste moment', () => {
  assert.deepEqual([0, 5000, 10_000, 4400, 10_900, -3].map(puntenVoor), [150, 125, 100, 128, 100, 150]);
});

test('de database gebruikt dezelfde maten als de app', () => {
  const map = 'supabase/migrations/', sql = readdirSync(map).filter(f => f.endsWith('.sql')).sort().map(f => readFileSync(map + f, 'utf8')).join('\n');
  const maat = naam => { const alle = [...sql.matchAll(new RegExp(`function intern\\.${naam}\\(\\)[^$]*\\$\\$ select (\\d+) \\$\\$`, 'g'))]; return Number(alle.at(-1)?.[1]) };   // de laatste migratie telt
  assert.deepEqual([maat('quiz_aantal'), maat('quiz_stap') * 1000, maat('quiz_tijd') * 1000, maat('quiz_marge') * 1000, maat('quiz_regels')], [VRAGEN, STAP, TIJD, MARGE, REGELS]);
});
test('andere maten horen bij een nieuwe versie van de spelregels', () => {
  // Verander je een maat, zet REGELS dan ook één hoger en zet de nieuwe maten hieronder erbij. Wie de app nog niet bijwerkte kan zich dan niet opgeven, want met de
  // oude maten mist hij de meeste vragen. Wie zich al opgaf houdt dat niet tegen: daarom doe je dit alleen als er niemand meedoet (docs/quiz-live.md).
  const MATEN = { 1: [15, 15_000, 10_000, 1_000] };
  assert.deepEqual([VRAGEN, STAP, TIJD, MARGE], MATEN[REGELS]);
});

test('de klok van de server: de meting met de kortste reis telt', () => {
  let ik = 1000; const k = maakServerklok(() => ik);
  assert.equal(k.nu(), 1000); assert.equal(k.bekend(), false);
  ik = 1400; k.meet(6200, 1000);          // 400 ms onderweg: op 1200 was het daar 6200
  assert.equal(k.nu(), 6400); assert.equal(k.bekend(), true);
  ik = 2000; k.meet(6960, 1960);          // 40 ms onderweg: op 1980 was het daar 6960, dus 4980 verschil
  assert.equal(k.nu(), 6980);
  ik = 3000; k.meet(7700, 2400);          // 600 ms onderweg: minder goed, telt niet
  assert.equal(k.nu(), 7980);
  ik = 4000 + 10 * 60_000; k.meet(ik + 4960, ik - 200); assert.equal(k.nu(), ik + 5060, 'na tien minuten telt ook een die iets langer onderweg was');
  k.meet(NaN, ik); assert.equal(k.nu(), ik + 5060, 'een rare tijd telt niet');
});
test('een goede meting wordt maar langzaam minder waard: een trage bederft hem niet, ook niet als hij al een tijd oud is', () => {
  let ik = 1040; const k = maakServerklok(() => ik), verschil = () => k.nu() - ik; k.meet(6020, 1000); assert.equal(verschil(), 5000, '40 ms onderweg');
  for (const minuten of [0, 5, 11, 60]) { const van = 1040 + minuten * 60_000; ik = van + 3000; k.meet(van + 5000, van); assert.equal(verschil(), 5000, `na ${minuten} minuten, drie seconden terugweg`) }
  // zat hij er zelf anderhalve seconde naast, dan telt de eerste goede meteen
  const l = maakServerklok(() => ik); l.meet(ik + 2000, ik - 3000); assert.equal(l.nu() - ik, 3500); l.meet(ik + 4980, ik - 40); assert.equal(l.nu() - ik, 5000);
});
test('de klok van de telefoon is verzet: dan telt de nieuwe meting, ook als die langer onderweg was', () => {
  let ik = 1000; const k = maakServerklok(() => ik);
  k.meet(5000, 980); ik = 1300; k.meet(6300, 900); assert.equal(Math.round(k.nu()), 6500, 'ook als de oude meting nog vers is');
  ik = 3_601_300; k.meet(5300, 3_601_000); assert.equal(Math.round(k.nu()), 5450);
});
