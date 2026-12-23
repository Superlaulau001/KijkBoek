// De website laadt zichzelf opnieuw met de nieuwste versie (core/herlaad.js): alleen als hij te bereiken is, en nooit in een kringetje.
// Hoe dat in een echte browser met een service worker gaat: tools/rooktest/website.mjs.
import { test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map(); let vol = false;
globalThis.localStorage = {
  getItem: k => mem.get(k) ?? null, setItem: (k, v) => { if (vol) throw new Error('vol'); mem.set(k, String(v)) }, removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size }
};
globalThis.document = Object.assign(new EventTarget(), { querySelector: () => ({ hidden: true }) });
mock.timers.enable({ apis: ['setInterval', 'Date'], now: 1e12 });
let gedaan = [], net = 'goed'; globalThis.location = { reload: () => gedaan.push('herlaad') };
globalThis.fetch = async (pad, o) => { assert.deepEqual([pad, o.method, o.cache], ['/', 'HEAD', 'no-store'], 'langs de service worker en de cache'); if (net === 'weg') throw new TypeError('Failed to fetch'); return net === 'slot' ? { ok: false, type: 'opaqueredirect' } : { ok: net === 'goed', type: 'basic' } };
Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: { getRegistration: async () => ({ unregister: async () => { gedaan.push('service worker weg') } }) } });
const { haalNieuwste, straksNieuwste } = await import('../src/core/herlaad.js');
const even = () => new Promise(r => setTimeout(r, 10)), straks = async reden => { gedaan = []; straksNieuwste(reden); await even(); return gedaan.length };
beforeEach(() => { gedaan = []; net = 'goed'; vol = false; mem.clear() });

test('de service worker gaat weg, want die geeft anders weer de oude versie', async () => { await haalNieuwste(); assert.deepEqual(gedaan, ['service worker weg', 'herlaad']) });

test('is de website niet te bereiken, dan blijft de bewaarde versie staan: zonder internet is er anders niets meer', async () => {
  net = 'weg'; await haalNieuwste(); assert.deepEqual(gedaan, ['herlaad']); net = 'stuk'; gedaan = []; await haalNieuwste(); assert.deepEqual(gedaan, ['herlaad']);
  net = 'slot'; gedaan = []; await haalNieuwste(); assert.deepEqual(gedaan, ['service worker weg', 'herlaad'], 'het slot van de testversie');
});

test('vanzelf: hooguit één keer per dag om dezelfde reden, en niet zolang de website er niet is', async () => {
  net = 'weg'; assert.equal(await straks('13.1 naar 14.0'), 0); net = 'goed'; assert.equal(await straks('13.1 naar 14.0'), 2, 'die ene keer is nog niet gebruikt');
  assert.equal(await straks('13.1 naar 14.0'), 0); assert.equal(await straks('inlogcode'), 2, 'een andere reden'); assert.equal(await straks('13.1 naar 14.0'), 0, 'en dan niet om en om');
  mock.timers.tick(25 * 3600e3); assert.equal(await straks('13.1 naar 14.0'), 2);
});

test('kan de browser niets onthouden, dan nooit vanzelf', async () => { vol = true; assert.equal(await straks('x'), 0); assert.equal(await straks('x'), 0) });
