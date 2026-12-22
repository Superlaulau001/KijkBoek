// Wachtrij voor posters van internet (core/posterrij.js): een paar tegelijk, en wat je ziet gaat voor.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { maakRij, rangVan, RANG, PLEKKEN } from '../src/core/posterrij.js';

const tick = () => new Promise(r => setTimeout(r, 0));
/** Een rij waarvan we zelf bepalen wanneer iets klaar is. */
function proef(rang, opt) {
  const doe = maakRij(rang, opt), gestart = [], klaar = {};
  const vraag = k => doe(k, () => new Promise((ja, nee) => { gestart.push(k); klaar[k] = { ja, nee } }));
  return { vraag, gestart, klaar };
}

test('posterrij: niet meer tegelijk dan er plekken zijn; is er een klaar, dan komt de volgende', async () => {
  const p = proef(() => RANG.scherm), n = PLEKKEN[RANG.scherm];
  for (let i = 0; i < n + 3; i++) p.vraag('p' + i);
  await tick();
  assert.equal(p.gestart.length, n);
  p.klaar.p0.ja(); await tick(); await tick();
  assert.equal(p.gestart.length, n + 1); assert.equal(p.gestart.at(-1), 'p' + n, 'wie het eerst kwam');
});

test('posterrij: de film die je opent gaat voor, ook als de rest al vol zit', async () => {
  const rangen = {}, p = proef(k => rangen[k] ?? RANG.onderScherm);
  for (let i = 0; i < 40; i++) p.vraag('start' + i);
  await tick();
  const bezig = p.gestart.length;
  rangen.film = RANG.beeld; p.vraag('film'); await tick();
  assert.equal(p.gestart.length, bezig + 1); assert.equal(p.gestart.at(-1), 'film');
});

test('posterrij: de volgorde volgt wat je nu ziet', async () => {
  let tijd = 0; const rangen = { a: RANG.verborgen, b: RANG.verborgen }, p = proef(k => rangen[k] ?? RANG.scherm, { plekken: [1, 1, 1, 1, 1, 1], nu: () => tijd });
  p.vraag('eerst'); await tick();
  p.vraag('a'); p.vraag('b'); await tick();
  rangen.b = RANG.beeld; tijd = 1000;   // je wisselt naar de tab van b
  p.klaar.eerst.ja(); await tick(); await tick();
  assert.deepEqual(p.gestart, ['eerst', 'b']);
});

test('posterrij: antwoord en fout komen aan, en een fout geeft de plek vrij', async () => {
  const p = proef(() => RANG.beeld, { plekken: [1] });
  const een = p.vraag('een'), twee = p.vraag('twee'); await tick();
  p.klaar.een.nee(new Error('weg')); await assert.rejects(een, /weg/);
  await tick(); p.klaar.twee.ja('plaatje');
  assert.equal(await twee, 'plaatje');
});

test('posterrij: rang van een poster', () => {
  const sheet = { hidden: true, contains: i => i.inSheet }, doc = { querySelector: () => sheet }, raam = { innerHeight: 800, innerWidth: 400 };
  const img = (o = {}) => ({ isConnected: true, closest: () => null, getBoundingClientRect: () => ({ top: 10, bottom: 100, left: 10, right: 100, ...o.vak }), ...o });
  const onder = { top: 900, bottom: 1000 }, rang = i => rangVan(i, doc, raam);
  assert.equal(rang(img()), RANG.beeld);
  assert.equal(rang(img({ vak: onder })), RANG.scherm);
  assert.equal(rang(img({ closest: () => ({}) })), RANG.verborgen);
  assert.equal(rang(img({ isConnected: false })), RANG.weg);
  sheet.hidden = false;
  assert.equal(rang(img({ inSheet: true })), RANG.beeld, 'het open venster');
  assert.equal(rang(img({ inSheet: true, vak: onder })), RANG.scherm);
  assert.equal(rang(img()), RANG.onderBeeld, 'de pagina eronder');
  assert.equal(rang(img({ vak: onder })), RANG.onderScherm);
});
