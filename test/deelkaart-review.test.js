// Het deelkaartje ('Verhaal'): een review die je op 'Alleen voor mij' zette, komt er niet op (keuring 29 december 2026, nummer 24).
import { mem } from './hulp/browser.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const { flags } = await import('../src/flags.js'); let getekend = [];
const x = new Proxy({}, { get: (o, n) => (n in o ? o[n] : n === 'measureText' ? s => ({ width: s.length * 10 }) : n === 'fillText' ? s => getekend.push(s) : () => {}), set: (o, n, w) => { o[n] = w; return true } });
globalThis.getComputedStyle = () => ({ getPropertyValue: () => '#111' }); globalThis.Path2D = class {};
document.createElement = () => ({ getContext: () => x, toBlob: klaar => klaar(null) });   // het plaatje zelf hoeft niet: dan gaat het deelmenu ook niet open
const { shareCard } = await import('../src/features/film/share.js');
const kaart = async log => { getekend = []; await shareCard({ f: { id: 5, t: 'Paddington 2', custom: false }, d: { key: 'm5', id: 5, t: 'Paddington 2', rating: 80, watch: false, logs: [{ d: '2026-12-01', r: 80, rev: 'Mijn eigen gedachte', at: 1, ...log }] } }); return getekend.join(' | ') };

beforeEach(() => { mem.set('kb-account', JSON.stringify({ id: 'acc-1' })); Object.assign(flags, { accounts: true, vrienden: true, reviews: true }) });

test('Alleen voor mij: de tekst staat niet op het kaartje, de film en je cijfer wel', async () => {
  const k = await kaart({ openbaar: false, openbaarGekozen: true }); assert.doesNotMatch(k, /gedachte/); assert.match(k, /4,0.*Paddington 2/);
});
test('een oude review waarvoor je nog niets koos is ook alleen van jou', async () => { assert.doesNotMatch(await kaart({}), /gedachte/) });
test('een openbare review staat er gewoon op', async () => { assert.match(await kaart({ openbaar: true }), /“Mijn eigen gedachte”/) });
test('zonder openbare reviews valt er niets te kiezen: dan komt je tekst mee, zoals altijd', async () => { flags.reviews = false; assert.match(await kaart({}), /“Mijn eigen gedachte”/) });
