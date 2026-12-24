// Het rekenwerk van het makersscherm: welk stuk van een foto, en wie er wanneer maker van de week is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAAT, beginVak, binnen, maakGroot, vakHoog, gezichtStuk, fotoStuk, filmStuk, teKlein, grootste } from '../src/features/makers/maat.js';
import { weekRijen, vrijeWeken, opDeFoto, weekVan, plusWeken } from '../src/features/makers/weken.js';

const SOORTEN = { iphone: { b: 3024, h: 4032 }, liggend: { b: 4032, h: 3024 }, smal: { b: 1080, h: 2400 }, klein: { b: 300, h: 400 }, vierkant: { b: 2000, h: 2000 }, strook: { b: 6000, h: 900 } };
const past = (s, f) => s.x >= 0 && s.y >= 0 && s.b > 0 && s.x + s.b <= f.b + 1 && s.y + s.h <= f.h + 1;
const vorm = s => s.b / s.h, bijna = (a, b, speling, wat) => assert.ok(Math.abs(a - b) <= speling, `${wat}: ${a}, verwacht ${b}`);

test('elke foto: het vak blijft in de foto en houdt zijn vorm, waar je het ook heen schuift en hoe groot je het maakt', () => {
  for (const [naam, f] of Object.entries(SOORTEN)) for (const x of [-1, 0, .4, 2]) for (const b of [0, .3, 5]) {
    const vak = maakGroot(binnen({ x, y: x, b: .5 }, f), b, f), s = gezichtStuk(vak, f);
    assert.ok(past(s, f), `${naam}: ${JSON.stringify(s)}`); bijna(vorm(s), 360 / 459, .02, naam);
  }
});

test('de hele foto: groot genoeg voor Ontdek, nooit opgeblazen, en van een liggende foto het staande stuk met het gezicht', () => {
  for (const [naam, f] of Object.entries(SOORTEN)) {
    const { stuk, maat } = fotoStuk(beginVak(f), f); assert.ok(past(stuk, f), naam); bijna(vorm(maat), vorm(stuk), .01, naam); assert.ok(vorm(maat) <= .76, naam + ' staat rechtop'); assert.ok(maat.b <= stuk.b + 1, naam + ' niet opgeblazen');
    if (stuk.b >= 1170 && stuk.h >= 1740) assert.ok(maat.b >= 1170 && maat.h >= 1740 && (maat.b <= 1171 || maat.h <= 1741), `${naam}: ${maat.b} × ${maat.h}`);
  }
  const f = SOORTEN.liggend, links = fotoStuk({ x: 0, y: .1, b: .2 }, f).stuk, midden = fotoStuk({ x: .4, y: .1, b: .2 }, f).stuk;
  assert.equal(links.x, 0); bijna(midden.x + midden.b / 2, f.b / 2, 1, 'het gezicht in het midden');
});

test('een beeld uit de film wordt 16:9, en een te kleine foto valt op', () => {
  for (const f of Object.values(SOORTEN)) { const { stuk, maat } = filmStuk(f); assert.ok(past(stuk, f)); bijna(vorm(maat), 16 / 9, .02, 'vorm'); assert.ok(maat.b <= 1200 && maat.b <= stuk.b) }
  assert.deepEqual([teKlein('foto', SOORTEN.iphone), teKlein('foto', SOORTEN.klein), teKlein('film', { b: 1920, h: 800 }), teKlein('film', SOORTEN.klein)], [false, true, false, true]);
});

test('het vak begint in het midden bovenaan, en groter maken houdt het midden vast', () => {
  const f = SOORTEN.iphone, vak = beginVak(f), hoogte = v => v.y + vakHoog(v, f) / 2, kleiner = maakGroot(vak, .3, f);
  bijna(vak.x + vak.b / 2, .5, 1e-9, 'midden'); bijna(kleiner.x + kleiner.b / 2, .5, 1e-9, 'nog steeds'); bijna(hoogte(kleiner), hoogte(vak), 1e-9, 'ook in de hoogte'); assert.equal(maakGroot(vak, 9, f).b, grootste(f)); assert.equal(MAAT.klein.b, 360);
});

const NU = '2026-12-21', yara = { id: 'y', opOntdek: true }, bo = { id: 'b', opOntdek: true }, concept = { id: 'c', opOntdek: false }, makers = [yara, bo, concept], w = (maandag, maker_id) => ({ maandag, maker_id });
test('de weken: deze week, altijd een lege erbij, en over oud en nieuw heen', () => {
  assert.equal(plusWeken('2026-12-28', 1), '2027-01-04'); assert.equal(plusWeken('2026-10-19', 1), '2026-10-26', 'ook als de klok verzet wordt');
  assert.deepEqual(weekRijen({ makers, weken: [] }, NU).map(r => [r.maandag, r.maker, r.blijft]), [[NU, null, null], ['2026-12-28', null, null], ['2027-01-04', null, null]]);
  const rijen = weekRijen({ makers, weken: [w('2026-12-14', 'y'), w('2027-01-04', 'b')] }, NU);
  assert.deepEqual(rijen.map(r => [r.maandag, r.maker?.id, r.blijft?.id]), [[NU, undefined, 'y'], ['2026-12-28', undefined, 'y'], ['2027-01-04', 'b', undefined], ['2027-01-11', undefined, 'b']]);
});

test('een maker die niet op Ontdek staat is geen maker van de week: dan blijft de vorige staan', () => {
  const weken = [w('2026-12-14', 'b'), w(NU, 'c')]; assert.equal(opDeFoto({ makers, weken }, NU), bo); assert.equal(opDeFoto({ makers, weken: [w(NU, 'c')] }, NU), null);
  const [rij] = weekRijen({ makers, weken }, NU); assert.deepEqual([rij.maker.id, rij.blijft.id], ['c', 'b']);
});

test('een nieuwe maker krijgt de eerste vrije maandag, en wie al een week heeft houdt die', () => {
  const weken = [w('2026-12-07', 'b'), w(NU, 'y'), w('2027-01-04', 'b')]; assert.deepEqual(vrijeWeken({ weken }, NU).slice(0, 3), ['2026-12-28', '2027-01-11', '2027-01-18']);
  assert.deepEqual([weekVan({ weken }, 'b', NU), weekVan({ weken }, 'y', NU), weekVan({ weken }, 'c', NU)], ['2027-01-04', NU, '']);
});
