// Stap 7b: titels altijd Engels, beschrijving in de app-taal (Engels als terugval), uit TMDB-translations.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fullOf, nlBeschrijving, beschrijving, isGenoeg } from '../src/core/tmdb/map.js';

const tr = (...l) => ({ translations: l.map(([taal, land, overview, title]) => ({ iso_639_1: taal, iso_3166_1: land, data: { overview, title } })) });
const detail = extra => ({ id: 862, title: 'Toy Story', original_title: 'Toy Story', overview: 'English overview', release_date: '1995-10-30', ...extra });

test('fullOf: Engelse titel, beide beschrijvingen uit translations', () => {
  const { m } = fullOf(detail({ translations: tr(['nl', 'NL', 'Nederlandse beschrijving', 'Toy Story NL'], ['de', 'DE', 'Deutsch', 'x']) }));
  assert.equal(m.t, 'Toy Story', 'titel blijft Engels');
  assert.deepEqual(m.ovt, { en: 'English overview', nl: 'Nederlandse beschrijving' });
  assert.equal(m.ov, 'English overview');
});

test('nl-NL gaat voor; anders nl-BE; anders leeg', () => {
  assert.equal(nlBeschrijving(tr(['nl', 'BE', 'Vlaams'], ['nl', 'NL', 'Nederlands'])), 'Nederlands');
  assert.equal(nlBeschrijving(tr(['nl', 'BE', 'Vlaams'])), 'Vlaams');
  assert.equal(nlBeschrijving(tr(['nl', 'NL', ''], ['nl', 'BE', 'Vlaams'])), 'Vlaams', 'lege nl-NL telt niet');
  assert.equal(nlBeschrijving(tr(['fr', 'FR', 'Français'])), '');
  assert.equal(nlBeschrijving(undefined), '');
});

test('beschrijving: app-taal, anders Engels; oude records zonder ovt', () => {
  const m = { ov: 'English', ovt: { en: 'English', nl: 'Nederlands' } };
  assert.equal(beschrijving(m, 'nl'), 'Nederlands');
  assert.equal(beschrijving(m, 'en'), 'English');
  assert.equal(beschrijving({ ov: 'English', ovt: { en: 'English', nl: '' } }, 'nl'), 'English', 'geen nl op TMDB: Engels');
  assert.equal(beschrijving({ ov: 'English' }, 'nl'), 'English', 'oud record');
  assert.equal(beschrijving(undefined, 'nl'), '');
  const { m: zonder } = fullOf(detail({}));
  assert.equal(zonder.ovt, undefined, 'zonder translations geen ovt');
});

test('isGenoeg: oude records één keer verversen bij openen, niet in het Engels, niet op de achtergrond', () => {
  const nu = Date.UTC(2026, 11, 9), vers = { full: 1, b: '', at: nu - 1000, ov: 'English' };
  assert.equal(isGenoeg({ ...vers, ovt: { en: 'E', nl: 'N' } }, { full: true, urgent: true, taal: 'nl', nu }), true);
  assert.equal(isGenoeg(vers, { full: true, urgent: true, taal: 'nl', nu }), false, 'oud record, film geopend, Nederlands');
  assert.equal(isGenoeg(vers, { full: true, urgent: false, taal: 'nl', nu }), true, 'achtergrond: niet alles opnieuw');
  assert.equal(isGenoeg(vers, { full: true, urgent: true, taal: 'en', nu }), true, 'Engels: m.ov is al goed');
  assert.equal(isGenoeg({ ...vers, at: nu - 8 * 864e5, ovt: {} }, { full: true, urgent: true, taal: 'en', nu }), false, 'ouder dan een week');
  assert.equal(isGenoeg({ id: 1, t: 'x' }, { full: true, taal: 'nl', nu }), false, 'nog geen details');
  assert.equal(isGenoeg({ id: 1, t: 'x', at: nu - 1000 }, { full: false, taal: 'nl', nu }), true);
  assert.equal(isGenoeg({ id: 1, t: 'x' }, { full: false, taal: 'nl', nu }), false, 'zonder ophaaldatum: opnieuw ophalen (6-maandenregel)');
  assert.equal(isGenoeg(undefined, { full: false, taal: 'nl', nu }), false);
});
