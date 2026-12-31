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

test('een deel herstellen gaat ook over elke tabel met eigen gegevens', () => {
  for (const b of ['herstellen', 'terughalen']) for (const t of Object.values(TABELLEN)) assert.match(blok(b), new RegExp(`\\('${t}'[,)]`), `${t} in '${b}'`);
});

test('de rij teruggezet is er een die de app begrijpt, en komt vóór wat er teruggehaald wordt', () => {
  for (const b of ['merk', 'terughalen']) {
    const [, naam, aan, waarde] = /values \('(\w+)', (true), '([^']+)'\)/.exec(blok(b));
    assert.equal(naam, 'teruggezet');
    assert.deepEqual(stuk({ aan: aan === 'true', waarde, at: '2026-12-23T15:00:00+00:00' }), { van: '2026-12-23T03:00:00.000Z', tot: '2026-12-23T15:00:00+00:00' });
  }
  // anders haalt een telefoon in de tussentijd de oudere versie uit de kopie op, en is kwijt wat er na de kopie veranderde
  assert.ok(blok('terughalen').indexOf('app_vlaggen') < blok('terughalen').indexOf('insert into public.%'), 'het merk eerst');
});

test('wat een beheerder verborg, blijft na het terugzetten weg, en wie opnieuw begon houdt zijn account', () => {
  // echt uitgevoerd in tools/backup-proef.mjs; hier alleen dat het er staat, en op de goede plek
  const o = blok('overdoen'), v = blok('vrijmaken'); assert.ok(o.indexOf('insert into intern.verborgen') < o.indexOf('perform intern.verberg('), 'eerst de rijen, dan de namen');
  assert.match(v, /b\.j->'nieuw'/); assert.match(v, /not \(b\.j->'accounts' \? u\.id::text\)/, 'nooit een account dat er na de backup nog was');
  assert.ok(doc.indexOf('```sql vrijmaken') < doc.indexOf('auth.admin.createUser'), 'eerst het adres vrij, dan pas het nieuwe account');
});
