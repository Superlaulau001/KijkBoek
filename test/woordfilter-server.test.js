// Review ronde 2, punt 11: het woordfilter van de app (src/core/moderatie/woordfilter.js) en dat van de server
// (intern.tekst_toegestaan, nieuwste migratie die hem maakt) gebruiken dezelfde lijsten. Pas je er één aan en de andere
// niet, dan faalt deze test. Plus de voorbeelden uit de review: gewone tekst heel, scheldwoorden gemaskeerd.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { LIJSTEN, maskeer, heeftScheldwoord } from '../src/core/moderatie/woordfilter.js';

const map = new URL('../supabase/migrations/', import.meta.url);
const laatste = readdirSync(map).filter(f => f.endsWith('.sql')).sort()
  .filter(f => /function intern\.tekst_toegestaan\(/.test(readFileSync(new URL(f, map), 'utf8'))).pop();
const sql = readFileSync(new URL(laatste, map), 'utf8');
/** De lijst `naam constant text[] := array[...]` uit de functie. */
function lijstUitSql(naam) {
  const m = sql.match(new RegExp(`\\b${naam} constant text\\[\\] := array\\[([^\\]]*)\\]`));
  assert.ok(m, `lijst ${naam} staat in ${laatste}`);
  return [...m[1].matchAll(/'([^']*)'/g)].map(x => x[1]);
}

test('woordfilter: app en server hebben dezelfde lijsten', () => {
  const paren = { overal: 'OVERAL', heel: 'HEEL', voor: 'VOOR', achter: 'ACHTER', uitgang: 'UITGANG', uitzondering: 'UITZONDERING', gewoon: 'GEWOON' };
  for (const [sqlNaam, jsNaam] of Object.entries(paren)) {
    assert.deepEqual([...lijstUitSql(sqlNaam)].sort(), [...LIJSTEN[jsNaam]].sort(), `${sqlNaam} (${laatste}) = ${jsNaam}`);
  }
});

test('woordfilter: gewone tekst heel, ook wat op een scheldwoord lijkt', () => {
  for (const t of ['Hoera, weekend!', 'Kankeronderzoek is mijn werk', 'Lichtjes flikkeren', 'Flikkering in beeld', 'Nazir', 'Yoshitaka',
    'Ik heb kanker overleefd', 'Shitake-paddenstoel', 'Knikkers', 'Een knikkerbaan', 'verknikkerd', 'Mongools restaurant', 'De Mongoolse steppe',
    'They sniggered']) {
    assert.equal(maskeer(t), t, t); assert.equal(heeftScheldwoord(t), false, t);
  }
});

test('woordfilter: echte scheldwoorden gemaskeerd', () => {
  assert.equal(maskeer('vieze flikkers'), 'vieze f•••••••');
  assert.equal(maskeer('teringzooi!'), 't•••••••••!');
  assert.equal(maskeer('shit_happens'), 's•••_happens');
  assert.equal(maskeer('motherfucker'), 'm•••••••••••');
  assert.equal(maskeer('Wat een kút-film, KÚT'), 'Wat een k••-film, K••', 'een accent helpt niet');
  assert.equal(maskeer('ku\u0301t'), 'k••', 'ook niet als los teken achter de letter');
  assert.equal(maskeer('knikkers en nikkers'), 'knikkers en n••••••', 'naast een gewoon woord telt het gewoon');
});
