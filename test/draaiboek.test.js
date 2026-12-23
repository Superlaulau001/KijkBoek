// Het draaiboek voor het terugzetten van de server (docs/terugzetten.md) bestaat uit SQL die je bijna nooit gebruikt. Komt er een tabel met eigen
// gegevens bij, dan moet hij daar ook in: anders komt na het terugzetten terug wat iemand met 'Alles wissen' weghaalde.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TABELLEN } from '../src/core/store/servervorm.js';
import { stuk } from '../src/core/store/teruggezet.js';

const doc = readFileSync(new URL('../docs/terugzetten.md', import.meta.url), 'utf8');
const blok = naam => doc.split('```sql ' + naam + '\n')[1].split('\n```')[0];

test("het draaiboek doet 'Alles wissen' over in elke tabel met eigen gegevens", () => {
  for (const t of Object.values(TABELLEN)) assert.match(blok('overdoen'), new RegExp(`update public\\.${t} +set deleted_at = now\\(\\)`), t);
  assert.match(blok('overdoen'), /update public\.kijkbeurten set [^;]*rev = ''/, 'ook de tekst van een review');
});

test('de rij uit de laatste stap is er een die de app begrijpt', () => {
  const [, naam, aan, waarde] = /values \('(\w+)', (true), '([^']+)'\)/.exec(blok('merk'));
  assert.equal(naam, 'teruggezet');
  assert.deepEqual(stuk({ aan: aan === 'true', waarde, at: '2026-12-23T15:00:00+00:00' }), { van: '2026-12-23T03:00:00.000Z', tot: '2026-12-23T15:00:00+00:00' });
});
