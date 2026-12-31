// core/wekker.js: meldingen die de telefoon zelf klaarzet, met een nagebootst Capacitor-pakket.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX, VAN, maakWekker } from '../src/core/wekker.js';

const NU = 1_800_000_000_000;
function telefoon({ mag = 'granted', na = 'granted', app = true, pakket = true, staat = [] } = {}) {
  const log = []; let stand = mag, lijst = staat.map(id => ({ id }));
  // zoals het echte plugin-object: een Proxy, dus wie het per ongeluk uit een async functie teruggeeft, roept .then() aan
  const plug = new Proxy({}, { get: (_, naam) => async a => {
    log.push([naam, a]);
    if (naam === 'then') throw new Error('Het plugin-object mag nooit uit een async functie komen');
    if (naam === 'checkPermissions') return { display: stand };
    if (naam === 'requestPermissions') { stand = na; return { display: na } }
    if (naam === 'getPending') return { notifications: lijst };
    if (naam === 'cancel') { assert.ok(a.notifications.length, 'cancel met een lege lijst geeft een fout'); lijst = lijst.filter(n => !a.notifications.some(x => x.id === n.id)) }
    if (naam === 'cancelAll') lijst = [];
    if (naam === 'schedule') lijst = [...lijst.filter(n => !a.notifications.some(x => x.id === n.id)), ...a.notifications];
    return undefined;
  } });
  const w = maakWekker({ cap: { isNativePlatform: () => app, isPluginAvailable: () => pakket }, maak: () => plug, nu: () => NU });
  return { w, log, namen: () => log.map(x => x[0]), staat: () => lijst };
}
const melding = (n, op) => ({ id: VAN + n, op, titel: 'Titel ' + n, tekst: 'Tekst', naar: 'quiz' });

test('op de website, of zonder het pakket: kan niet, en er gebeurt niets', async () => {
  for (const opt of [{ app: false }, { pakket: false }]) {
    const t = telefoon(opt); assert.equal(await t.w.stand(), 'kanNiet'); assert.equal(await t.w.vraag(), 'kanNiet'); assert.equal(await t.w.plan([melding(1, NU + 1e6)]), false);
    t.w.stil(); t.w.opTik(() => {}); assert.deepEqual(t.log, []);
  }
});
test('toestemming: alleen vragen als dat nog niet gebeurd is', async () => {
  const a = telefoon({ mag: 'prompt' }); assert.equal(await a.w.stand(), 'vraag'); assert.equal(await a.w.vraag(), 'aan'); assert.ok(a.namen().includes('requestPermissions'));
  const b = telefoon({ mag: 'prompt', na: 'denied' }); assert.equal(await b.w.vraag(), 'uit');
  const c = telefoon({ mag: 'denied' }); assert.equal(await c.w.vraag(), 'uit'); assert.ok(!c.namen().includes('requestPermissions'), 'iOS vraagt het toch geen tweede keer');
});
test('plannen zonder toestemming doet niets, en vraagt ook niets', async () => {
  const t = telefoon({ mag: 'prompt' }); assert.equal(await t.w.plan([melding(1, NU + 1e6)]), false); assert.deepEqual(t.namen(), ['checkPermissions']);
});
test('plannen: wat in het verleden ligt blijft weg, de tijd is een Date, en wat er van ons te veel staat gaat weg', async () => {
  const t = telefoon({ staat: [VAN + 1, VAN + 9, 42] });
  assert.equal(await t.w.plan([melding(2, NU + 3e6), melding(1, NU + 1e6), melding(3, NU - 1000), { ...melding(4, NU + 1e6), id: 5 }]), true);
  const zet = t.log.find(x => x[0] === 'schedule')[1].notifications;
  assert.deepEqual(zet.map(n => n.id), [VAN + 1, VAN + 2]); assert.ok(zet[0].schedule.at instanceof Date); assert.equal(zet[0].schedule.at.getTime(), NU + 1e6); assert.equal(zet[0].extra.naar, 'quiz');
  assert.deepEqual(t.staat().map(n => n.id).sort((a, b) => a - b), [42, VAN + 1, VAN + 2], 'van een ander nummer blijven we af');
});
test('een lege lijst haalt alles van ons weg; hooguit MAX tegelijk; twee keer vlak na elkaar: de laatste telt', async () => {
  const t = telefoon({ staat: [VAN + 1] }); await t.w.plan([]); assert.deepEqual(t.staat(), []); assert.ok(!t.namen().includes('schedule'));
  const v = telefoon(); await v.w.plan(Array.from({ length: 60 }, (_, i) => melding(i, NU + 1e6 + i))); assert.equal(v.staat().length, MAX);
  const d = telefoon(), a = d.w.plan([melding(1, NU + 1e6)]), b = d.w.plan([melding(2, NU + 1e6)]); assert.deepEqual([await a, await b], [false, true]); assert.deepEqual(d.staat().map(n => n.id), [VAN + 2]);
});
test('een deel weghalen: alleen van ons, en alleen wat je noemt; plan je intussen opnieuw, dan telt dat', async () => {
  const t = telefoon({ staat: [VAN + 1, VAN + 2, 41] }); assert.equal(await t.w.haalWeg(id => id % 10 === 1), true); assert.deepEqual(t.staat().map(n => n.id), [VAN + 2, 41]);
  await t.w.haalWeg(id => id % 10 === 5); assert.equal(t.namen().filter(x => x === 'cancel').length, 1, 'niets te halen: ook niets annuleren');
  const u = telefoon({ staat: [VAN + 1] }), weg = u.w.haalWeg(() => true), plan = u.w.plan([melding(1, NU + 1e6)]); assert.deepEqual([await weg, await plan], [false, true]); assert.deepEqual(u.staat().map(n => n.id), [VAN + 1]);
  const v = telefoon({ mag: 'denied', staat: [VAN + 1] }); assert.equal(await v.w.haalWeg(() => true), false);
});
test('uitloggen: alles meteen weg, zonder eerst iets te vragen', async () => {
  const t = telefoon({ staat: [VAN + 1] }); t.w.stil(); await null; assert.deepEqual(t.namen(), ['cancelAll']);
});
test('tik op een melding', async () => {
  const gezien = []; let luister;
  const w = maakWekker({ cap: { isNativePlatform: () => true, isPluginAvailable: () => true }, maak: () => ({ addListener: async (naam, fn) => { luister = fn } }) });
  w.opTik(naar => gezien.push(naar)); luister({ actionId: 'tap', notification: { extra: { naar: 'quiz' } } }); luister({ actionId: 'dismiss', notification: {} }); luister({ actionId: 'tap' });
  assert.deepEqual(gezien, ['quiz', undefined]);
});
