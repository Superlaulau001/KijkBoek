// Tab-stand (core/tabstand.js): binnen 2 minuten terug = alles zoals je het liet, daarna als nieuw.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { besluit, bewaarStand, standVan, vergeetStand, herstelRijen, TERUG_BINNEN } from '../src/core/tabstand.js';

test('besluit: nooit open, binnen 2 minuten, te lang weg', () => {
  assert.equal(TERUG_BINNEN, 120000);
  assert.equal(besluit(undefined, 1000), 'nieuw');
  assert.equal(besluit({ weg: 0 }, TERUG_BINNEN - 1), 'herstel');
  assert.equal(besluit({ weg: 0 }, TERUG_BINNEN), 'opnieuw');
});

// kleine nep-DOM: een rij met een kop ervoor
const rij = (kop, x = 0) => ({ scrollLeft: x, previousElementSibling: { textContent: kop } });
const sectie = rijen => ({ querySelectorAll: () => rijen });

test('bewaren en herstellen: verticale plek en horizontale rijen met dezelfde kop', () => {
  const a = rij('Voor jou', 300), b = rij('Laatst gezien', 0);
  bewaarStand('zoek', { scrollTop: 1234 }, sectie([a, b]), 5000);
  const st = standVan('zoek');
  assert.equal(st.y, 1234); assert.equal(st.weg, 5000);
  const a2 = rij('Voor jou'), b2 = rij('Laatst gezien');
  herstelRijen(st, sectie([a2, b2]));
  assert.equal(a2.scrollLeft, 300); assert.equal(b2.scrollLeft, 0);
  // rijen verschoven (andere kop op die plek): niets terugzetten op de verkeerde rij
  const c = rij('Iets anders'); herstelRijen(st, sectie([c]));
  assert.equal(c.scrollLeft, 0);
  vergeetStand('zoek'); assert.equal(standVan('zoek'), undefined);
});

test('zonder tab of scrollvlak: niets bewaren', () => {
  bewaarStand(null, { scrollTop: 5 }, null); bewaarStand('x', null, null);
  assert.equal(standVan('x'), undefined);
});
