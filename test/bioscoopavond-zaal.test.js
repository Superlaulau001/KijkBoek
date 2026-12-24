// De bioscoopzaal (features/bioscoopavond/zaal, een proef op de testserver): waar je kijkt, wat er op welk moment gebeurt, en of alle plaatjes er zijn.
// Hoe het eruitziet is in de browser nagekeken; dat staat in docs/ontwerp/bioscoopzaal/README.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { addTexts } from '../src/core/i18n/index.js';
import { setSetting } from '../src/core/settings.js';
import { avond, FILM, OPEN } from '../src/features/bioscoopavond/klok.js';
import { TESTFILM } from '../src/features/bioscoopavond/testfilm.js';
import { doekplek, leesbaar, opScherm, randen, schermvorm, stand, tussen } from '../src/features/bioscoopavond/zaal/camera.js';
import { DOEK, DUUR, GORDIJN, rij, stoelplek } from '../src/features/bioscoopavond/zaal/maten.js';
import { maakFilmlicht } from '../src/features/bioscoopavond/zaal/filmlicht.js';
import { Doek } from '../src/features/bioscoopavond/zaal/gordijn.js';
import { momenten } from '../src/features/bioscoopavond/zaal/proef.js';
import { gordijnTekst, zaalHtml } from '../src/features/bioscoopavond/zaal/screen.js';
import { DICHT, verloop } from '../src/features/bioscoopavond/zaal/verloop.js';
import { VRIENDEN } from '../src/features/bioscoopavond/zaal/vrienden.js';

const map = new URL('../src/features/bioscoopavond/', import.meta.url), json = p => JSON.parse(readFileSync(new URL(p, map), 'utf8'));
addTexts('nl', json('nl.json'), 'bioscoopavond'); addTexts('en', json('en.json'), 'bioscoopavond'); setSetting('taal', 'nl');
const SETS = Object.fromEntries(['achter', 'achterhoog', 'zit', 'zithoog'].map(n => [n, json(`zaal/beelden/loges-${n}.json`)]));
const SCHERMEN = { laptop: [1280, 720], 'grote laptop': [1728, 1000], 'groot scherm': [1920, 950], 'heel breed': [2560, 1080], 'iPad liggend': [1180, 760], 'grote iPad liggend': [1366, 950], 'iPad staand': [820, 1100], 'iPad mini staand': [744, 1050] };

test('elk plaatje dat de zaal nodig heeft is er, klopt met de lijst, en er ligt niets te veel', () => {
  const nodig = new Set();
  for (const [naam, { maat, lagen }] of Object.entries(SETS)) {
    const beelden = Object.values(lagen).flatMap(l => Object.values(l.beelden)); assert.deepEqual([...beelden].sort(), Object.keys(maat).sort(), naam);
    for (const b of beelden) { nodig.add(b); assert.equal(statSync(new URL('zaal/beelden/' + b, map)).size, maat[b], b) }
    for (const laag of ['voor', 'gordijn', 'gloed', 'strook']) assert.ok(lagen[laag], naam + ' ' + laag);
  }
  for (const n of ['zit', 'zithoog']) for (const laag of ['toneel', 'voorO', 'gordijnO']) assert.ok(SETS[n].lagen[laag], 'op je stoel zie je het gordijn open: ' + laag);
  assert.deepEqual(readdirSync(new URL('zaal/beelden/', map)).filter(n => n.endsWith('.webp')).sort(), [...nodig].sort());
});

test('je kijkt nooit buiten de plaatjes, op geen enkel scherm en op geen enkele plek, ook niet onderweg', () => {
  for (const [scherm, [b, h]] of Object.entries(SCHERMEN)) {
    const vorm = schermvorm(b, h);
    for (const links of [0, 76, 220]) for (const plek of ['deur', 'stoel', 'film']) {
      const vak = SETS[(plek === 'deur' ? 'achter' : 'zit') + (vorm === 'hoog' ? 'hoog' : '')].vak, [L, R, T, O] = randen(stand(vorm, plek, b / h), vak, b, h, links);
      assert.ok(L >= vak[0] - links * (R - L) / b - .001 && R <= vak[1] + .001 && T <= vak[2] + .001 && O >= vak[3] - .001, `${scherm} ${plek} ${links}`);
      assert.ok(Math.abs((R - L) / (T - O) - b / h) < 1e-6, 'niet uitgerekt: ' + scherm);
    }
  }
});

test('het doek staat in het midden, in zijn geheel in beeld, en is 16:9', () => {
  for (const [scherm, [b, h]] of Object.entries(SCHERMEN)) {
    const vorm = schermvorm(b, h), cam = stand(vorm, 'film', b / h), beeld = randen(cam, SETS['zit' + (vorm === 'hoog' ? 'hoog' : '')].vak, b, h), [x, y, dx, dy] = doekplek(cam.oog, beeld, b, h);
    assert.ok(Math.abs(x + dx / 2 - b / 2) < 1, 'midden: ' + scherm); assert.ok(Math.abs(dx / dy - 16 / 9) < .001, scherm);
    assert.ok(x > 0 && y > 0 && y + dy < h, 'in beeld: ' + scherm); assert.ok(dx > b * .5 || dy > h * .49, `groot genoeg op ${scherm}: ${Math.round(dx / b * 100)}% breed, ${Math.round(dy / h * 100)}% hoog`);
  }
});

test('met het menu ernaast staat het doek in het midden van wat overblijft', () => {
  const cam = stand('breed', 'deur', 16 / 9), beeld = randen(cam, SETS.achter.vak, 1280, 720, 220), [x, , dx] = doekplek(cam.oog, beeld, 1280, 720);
  assert.ok(Math.abs(x + dx / 2 - (220 + 1060 / 2)) < 1);
});

test('onderweg naar je stoel: het begin en het eind kloppen precies', () => {
  const a = stand('breed', 'deur', 1.6), b = stand('breed', 'stoel', 1.6); assert.deepEqual(tussen(a, b, 0), a); assert.deepEqual(tussen(a, b, 1), b);
  b.oog[0] = 9; assert.equal(stand('breed', 'stoel', 1.6).oog[0], 0, 'elke keer een eigen kopie');
});

const op = (sinds, rest = {}) => verloop({ ...avond({ nu: sinds * 1000, begin: 0, duur: 734 }), zit: true, na: null, ...rest });

test('een hele avond: wachten, licht uit, aftelstrook, gordijn open, en dan pas de film', () => {
  const deur = { zit: false };
  assert.equal(op(-OPEN - 1, deur).plek, 'deur'); assert.ok(op(-OPEN - 1, deur).zaal < op(-OPEN, deur).zaal, 'de zaal is nog dicht: weinig licht'); assert.ok(op(100, deur).zaal < .2, 'tijdens de film is het donker bij de deur');
  const wacht = op(-60); assert.deepEqual([wacht.plek, wacht.gordijn, wacht.tekst, wacht.film], ['stoel', DICHT, true, false]);
  const begin = op(.5); assert.ok(begin.zaal < wacht.zaal, 'het licht dimt'); assert.deepEqual([begin.plek, begin.gordijn, begin.tekst, begin.aftel], ['film', DICHT, false, null]);
  assert.ok(op(2).aftel > 0 && op(2).gordijn < 0, 'de aftelstrook begint als het gordijn nog dicht is');
  assert.ok(op(5).gordijn > 0 && op(5).gordijn < DUUR); assert.equal(op(5).film, false); assert.ok(op(8.6).aftel < 7, 'van 7 tot 1');
  const film = op(FILM); assert.deepEqual([film.film, film.aftel], [true, null]); assert.ok(film.gordijn > DUUR, 'het gordijn is helemaal open als de film begint'); assert.ok(film.zaal < .02);
});

test('na de film: gordijn dicht, licht aan, en dan pas wie hem maakte', () => {
  const na = n => op(9999, { na: n }); assert.deepEqual([na(0).film, na(0).gordijn, na(0).tekst], [true, DUUR, false]);
  assert.ok(na(4).gordijn < na(2).gordijn); assert.equal(na(9).gordijn, DICHT); assert.equal(na(9).zaal, 1); assert.equal(na(9).tekst, true); assert.equal(na(4).tekst, false);
  let vorige = Infinity; for (let t = 0; t < 12; t += .1) { const g = na(t).gordijn; assert.ok(g <= vorige, 'het gordijn gaat maar één kant op'); assert.ok(vorige === Infinity || vorige - g < 1, 'zonder sprong'); vorige = g }
});

test("met 'Verminder beweging' beweegt er niets: het gordijn is dicht of open", () => {
  const stil = (sinds, rest) => op(sinds, { stil: true, ...rest }).gordijn;
  assert.deepEqual([stil(3), stil(6), stil(FILM), stil(9999, { na: 1 }), stil(9999, { na: 2 })], [DICHT, DICHT, DUUR, DUUR, DICHT]); assert.equal(op(5, { stil: true }).aftel, null);
});

test('het gordijn: dicht vallen de helften over elkaar, open hangt er niets voor het doek', () => {
  const doek = new Doek(GORDIJN), binnenrand = (kant, t) => kant * doek.punt(kant, 0, 3, t, DUUR)[0];   // afstand tot het midden
  for (const kant of [-1, 1]) { assert.ok(binnenrand(kant, DICHT) < 0, 'dicht'); assert.ok(binnenrand(kant, DUUR) > DOEK.b / 2, 'open'); assert.ok(binnenrand(kant, DUUR + 5) > DOEK.b / 2, 'open, en hangt stil') }
});

test('zes namen op zes verschillende stoelen, in de rij vlak voor je', () => {
  assert.equal(new Set(VRIENDEN.map(v => v.plek.join())).size, 6);
  for (const { naam, plek: [r, i] } of VRIENDEN) assert.ok(r === VRIENDEN[0].plek[0] && i < rij(r).stoelen, naam);
});

test('de namen kun je altijd lezen: op de stoelen, of anders boven de hoofden', () => {
  const opStoelen = [];
  for (const [scherm, [b, h]] of Object.entries(SCHERMEN)) {
    const vorm = schermvorm(b, h), cam = stand(vorm, 'stoel', b / h), beeld = randen(cam, SETS['zit' + (vorm === 'hoog' ? 'hoog' : '')].vak, b, h);
    if (leesbaar(VRIENDEN.map(v => v.plek), cam.oog, beeld, b, h)) opStoelen.push(scherm);
    else for (const { naam, plek } of VRIENDEN) {
      const p = stoelplek(...plek), [x, y] = opScherm([p.x, p.y + 1.36, p.z - .3], cam.oog, beeld, b, h); assert.ok(x > 25 && x < b - 25 && y > h / 2 && y < h - 4, `${naam} op ${scherm}: ${Math.round(x)}, ${Math.round(y)}`);
    }
  }
  assert.deepEqual(opStoelen, ['laptop', 'grote laptop', 'groot scherm', 'iPad liggend', 'grote iPad liggend']);
});

test('het licht van de film gaat zacht mee met het beeld, en blijft gelijk als we het beeld niet mogen bekijken', async () => {
  const oud = [globalThis.document, globalThis.createImageBitmap], even = () => new Promise(r => setTimeout(r)); let beeld = [255, 0, 0, 255], fout = null;
  globalThis.document = { createElement: () => ({ getContext: () => ({ drawImage() {}, getImageData: () => ({ data: Array.from({ length: 16 * 9 }, () => beeld).flat() }) }) }) };
  globalThis.createImageBitmap = async () => { if (fout) throw Object.assign(new Error(fout), { name: fout }); return { close() {} } };
  try {
    const verder = async licht => { let l; for (let i = 0; i < 30; i++) { l = licht(.1); await even() } return l };
    const licht = maakFilmlicht({ readyState: 4 }), eerst = licht(.03), rood = await verder(licht); assert.ok(eerst.sterk < .1 && rood.sterk > eerst.sterk); assert.ok(rood.kleur[0] > rood.kleur[1] + .5, 'rood');
    beeld = [0, 0, 0, 255]; assert.ok((await verder(licht)).sterk < .05, 'bijna donker'); beeld = [255, 255, 255, 255];
    fout = 'InvalidStateError'; await verder(licht); fout = null; assert.ok((await verder(licht)).sterk > .9, 'even geen beeld: daarna gewoon verder');
    fout = 'SecurityError'; const zacht = await verder(licht); fout = null; assert.deepEqual([zacht.sterk, (await verder(licht)).sterk].map(s => s.toFixed(2)), ['0.30', '0.30']);
  } finally { [globalThis.document, globalThis.createImageBitmap] = oud }
});

test('wat er op het gordijn staat, en van wie de film is', () => {
  assert.deepEqual(gordijnTekst(TESTFILM, 872), ['Tears of Steel', 'nog 14:32']); assert.deepEqual(gordijnTekst(TESTFILM, null), ['Tears of Steel', 'van Ian Hubert']);
  const html = zaalHtml(TESTFILM); for (const iets of [TESTFILM.titel, TESTFILM.maker, TESTFILM.van, TESTFILM.licentie, TESTFILM.licentieSite]) assert.ok(html.includes(iets), iets);
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1]); assert.equal(new Set(ids).size, ids.length);
});

test('het proefbalkje springt naar de goede momenten', () => {
  const m = momenten(734), fase = k => avond({ nu: m[k] * 1000, begin: 0, duur: 734 }).fase;
  assert.deepEqual(Object.keys(m).map(fase), ['dicht', 'open', 'open', 'open', 'film', 'film']);
});
