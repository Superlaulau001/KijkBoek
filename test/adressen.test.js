// Adressen van de website: welk adres hoort bij welk scherm en andersom, en wat de geschiedenis van de browser moet doen (core/adressen.js).
// Hoe dat in een echte browser gaat: tools/rooktest/adressen.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerTab, registerSheet } from '../src/core/router.js';
import { FILTER, ONBEKEND, laagVan, sleutels, isLos, echt, adresVan, plekVan, titelVan, adresVanKnop, stapVoor } from '../src/core/adressen.js';

let vriendenAan = true, groepenAan = true;
registerTab({ id: 'zoek', build() {}, order: 1, adres: { pad: '' } });
registerTab({ id: 'browse', build() {}, order: 2, adres: { pad: 'zoeken', titel: () => 'Zoeken' } });
registerTab({ id: 'sociaal', build() {}, order: 3, enabled: () => vriendenAan, adres: { pad: 'vrienden', veld: 'soc', delen: { act: '', chat: 'chat', groepen: 'groepen' }, heeft: d => d !== 'groepen' || groepenAan, titel: d => 'V ' + d } });
registerTab({ id: 'profiel', build() {}, order: 4, adres: { pad: 'profiel', veld: 'cv', delen: { profiel: '', kijk: 'kijklijst' }, titel: d => 'P ' + d } });
registerTab({ id: 'clips', build() {}, order: 5, enabled: () => false });
registerSheet('film', () => {}, { pad: 'film', id: d => d.cur.id, van: id => ({ k: 'film', cur: { id } }), titel: d => d.cur.t, attr: 'open' });
registerSheet('list', () => {}, { pad: 'lijst', id: d => d.lid, van: lid => ({ k: 'list', lid }), onder: ['profiel', 'kijk'], attr: 'list' });
registerSheet('gesprek', () => {}, { pad: 'gesprek', id: d => d.id, onder: ['sociaal', 'chat'], attr: 'gesprek' });
registerSheet('vellen', () => {}, { pad: 'vellen' });
registerSheet('vriend', () => {}, { id: d => d.naam });   // komt terug na verversen, maar staat niet in het adres
registerSheet('vraag', () => {});
registerSheet(ONBEKEND, () => {}, { id: d => d.pad, los: true });

const plek = (tab, deel = '', ...lagen) => ({ tab, deel, stand: null, lagen }), film = id => ({ k: 'film', id: String(id) });

test('elk adres is heen en terug hetzelfde scherm', () => {
  for (const [adres, p] of Object.entries({
    '/': plek('zoek'), '/zoeken': plek('browse'), '/vrienden': plek('sociaal', 'act'), '/vrienden/chat': plek('sociaal', 'chat'),
    '/profiel': plek('profiel', 'profiel'), '/profiel/kijklijst': plek('profiel', 'kijk'), '/film/550': plek('zoek', '', film(550)), '/vellen': plek('zoek', '', { k: 'vellen', id: '' }),
    '/lijst/a-1': plek('profiel', 'kijk', { k: 'list', id: 'a-1' }), '/gesprek/g1': plek('sociaal', 'chat', { k: 'gesprek', id: 'g1' })
  })) { assert.deepEqual(plekVan(adres), p, adres); assert.equal(adresVan(p), adres) }
  assert.deepEqual(plekVan('/film/550/'), plek('zoek', '', film(550)), 'een streep aan het eind maakt niet uit');
  assert.deepEqual(plekVan('/film/c%2Fb'), plek('zoek', '', film('c/b')), 'een vreemd teken in een eigen id');
  assert.equal(adresVan(plek('zoek', '', film('c/b'))), '/film/c%2Fb');
});

test('onbekend adres: een melding boven Start, en het adres blijft staan zoals je het typte', () => {
  for (const adres of ['/bestaatniet', '/film', '/film/1/2', '/profiel/bestaatniet', '/vellen/3', '/%E0%A4%A', '/onbekend', '/vraag', '/vriend/laura', '/filter']) {
    const p = plekVan(adres); assert.deepEqual(p, plek('zoek', '', { k: ONBEKEND, id: adres }), adres); assert.equal(adresVan(p), adres);
  }
});

test('een tab of onderdeel dat uit staat bestaat niet; stond je er al, dan ga je naar iets dat er wel is', () => {
  assert.equal(plekVan('/clips').lagen[0].k, ONBEKEND);
  groepenAan = false; assert.deepEqual(echt('sociaal', 'groepen'), { tab: 'sociaal', deel: 'act' }); assert.deepEqual(plekVan('/vrienden/groepen'), plek('sociaal', 'act')); groepenAan = true;
  vriendenAan = false;
  assert.equal(plekVan('/vrienden').lagen[0].k, ONBEKEND); assert.equal(plekVan('/gesprek/g1').lagen[0].k, ONBEKEND); assert.deepEqual(echt('sociaal', 'chat'), { tab: 'zoek', deel: '' });
  vriendenAan = true;
});

test('in het adres staat nooit een gebruikersnaam of een zoekwoord: dan blijft het adres eronder staan', () => {
  assert.equal(adresVan(plek('sociaal', 'act', laagVan({ k: 'vriend', naam: 'laura' }))), '/vrienden');
  assert.equal(adresVan({ ...plek('browse', '', FILTER), stand: { q: 'geheim' } }), '/zoeken');
  assert.equal(adresVan(plek('zoek', '', film(1), { k: 'vraag', id: '' }, 'zegel')), '/film/1');
});

test('titel: van het bovenste venster dat er een heeft, anders van de tab; Start alleen de naam van de app', () => {
  const p = plek('profiel', 'kijk');
  assert.equal(titelVan(plek('zoek')), ''); assert.equal(titelVan(p), 'P kijk');
  assert.equal(titelVan(p, [{ k: 'film', cur: { id: 1, t: 'Heat' } }, { k: 'vraag' }]), 'Heat');
  assert.equal(titelVan(p, [{ k: 'film', cur: { id: 1, t: 'Heat' } }, { k: 'film', cur: { id: 2 } }]), '', 'nog niet bekend: niet de titel van de film eronder');
});

test('cmd-klik: alleen knoppen die naar een scherm met een adres gaan', () => {
  assert.equal(adresVanKnop({ open: '550' }), '/film/550'); assert.equal(adresVanKnop({ list: 'a-1' }), '/lijst/a-1');
  assert.equal(adresVanKnop({ tab: 'browse' }), '/zoeken'); assert.equal(adresVanKnop({ tab: 'zoek' }), '/'); assert.equal(adresVanKnop({ cv: 'kijk' }), '/profiel/kijklijst'); assert.equal(adresVanKnop({ soc: 'act' }), '/vrienden');
  for (const d of [{ act: 'watch', open: '550' }, { vriend: 'laura' }, { tab: 'clips' }, { cv: 'weg' }, {}]) assert.equal(adresVanKnop(d), null, JSON.stringify(d));
});

test('lagen die niet uit zichzelf terugkomen', () => {
  assert.ok(isLos('zegel')); assert.ok(isLos({ k: 'vraag', id: '' })); assert.ok(isLos({ k: ONBEKEND, id: '/x' }));
  assert.ok(!isLos(film(1))); assert.ok(!isLos({ k: 'vriend', id: 'laura' })); assert.ok(!isLos(FILTER)); assert.ok(!isLos(undefined));
});

// ---- wat de browser moet doen ----
const stap = (hier, nieuw, los) => stapVoor({ ...hier, nieuw: sleutels(nieuw), los });
/** Een browser met een geschiedenis: elke stap van de app uitvoeren zoals adres.js dat doet. */
function browser(begin) {
  const regels = [{ van: begin.lagen.map(() => -1), oud: sleutels(begin) }]; let n = 0;
  return {
    get n() { return n }, get aantal() { return regels.length }, get waar() { return regels[n].oud },
    naar(p, los) {
      const s = stap({ n, ...regels[n] }, p, los), r = { van: s.van, oud: sleutels(p) };
      if (s.doe === 'ga') n += s.stap; else if (s.doe === 'duw') { regels.length = ++n; regels.push(r) } else if (s.doe === 'vervang') regels[n] = r;
      assert.deepEqual(regels[n].oud, sleutels(p), 'na ' + s.doe + ' staat de browser waar de app is'); return s.doe;
    },
    terug() { n--; return regels[n].oud }
  };
}

test('film, maker, film: drie regels erbij, en sluiten loopt ze één voor één terug', () => {
  const b = browser(plek('zoek')), a = film(1), m = { k: 'list', id: 'x' }, c = film(2);
  assert.equal(b.naar(plek('zoek')), 'niets');
  assert.deepEqual([plek('zoek', '', a), plek('zoek', '', a, m), plek('zoek', '', a, m, c)].map(p => b.naar(p)), ['duw', 'duw', 'duw']); assert.equal(b.aantal, 4);
  assert.equal(b.naar(plek('zoek', '', a, m)), 'ga'); assert.equal(b.naar(plek('zoek')), 'ga'); assert.equal(b.n, 0);
  assert.equal(b.naar(plek('zoek', '', a)), 'duw'); assert.equal(b.aantal, 2, 'wat je vooruit had, valt weg');
});

test('alles in één keer dicht: in één stap terug naar waar je begon', () => {
  const b = browser(plek('browse')); b.naar(plek('browse', '', film(1))); b.naar(plek('browse', '', film(1), film(2))); b.naar(plek('browse', '', film(1), film(2), film(3)));
  assert.deepEqual(stap({ n: 3, van: [0, 1, 2], oud: b.waar }, plek('browse')), { doe: 'ga', stap: -3 });
});

test('een andere tab of een ander onderdeel is een regel erbij, ook met een venster open', () => {
  const b = browser(plek('zoek')); b.naar(plek('zoek', '', film(1)));
  assert.equal(b.naar(plek('profiel', 'profiel')), 'duw'); assert.equal(b.naar(plek('profiel', 'kijk')), 'duw'); assert.equal(b.naar(plek('profiel', 'kijk', film(2))), 'duw');
  assert.equal(b.naar(plek('profiel', 'kijk')), 'ga'); assert.deepEqual([b.terug(), b.terug(), b.terug()], [['profiel|profiel'], ['zoek|', 'film:1'], ['zoek|']]);
});

test('via een link binnen: er is niets om naar terug te gaan, dus sluiten zet een regel erbij', () => {
  const b = browser(plek('zoek', '', film(1)));
  b.naar(plek('zoek', '', film(1), film(2))); assert.equal(b.naar(plek('zoek', '', film(1))), 'ga', 'van film 2 kan het wel');
  assert.equal(b.naar(plek('zoek')), 'duw'); assert.deepEqual(b.terug(), ['zoek|', 'film:1']);
});

test('een venster dat plaats maakt voor een ander, en een korte vraag die verdwijnt, laten geen regel achter', () => {
  const b = browser(plek('zoek')), vraag = { k: 'vraag', id: '' };
  b.naar(plek('zoek', '', film(1))); assert.equal(b.naar(plek('zoek', '', film(2))), 'vervang'); assert.equal(b.aantal, 2); assert.equal(b.naar(plek('zoek')), 'ga');
  b.naar(plek('zoek', '', film(1))); b.naar(plek('zoek', '', film(1), vraag)); assert.equal(b.naar(plek('profiel', 'kijk'), true), 'vervang');
  assert.deepEqual(b.terug(), ['zoek|', 'film:1']);
});

test('Zoeken: wat je instelde is één stap terug, hoe vaak je ook iets verandert; het filter blijft onder een film', () => {
  const b = browser(plek('browse')); assert.equal(b.naar(plek('browse', '', FILTER)), 'duw'); assert.equal(b.naar(plek('browse', '', FILTER)), 'niets');
  assert.equal(b.naar(plek('browse', '', FILTER, film(1))), 'duw'); assert.equal(b.naar(plek('browse', '', FILTER)), 'ga'); assert.equal(b.naar(plek('browse')), 'ga'); assert.equal(b.n, 0);
});
