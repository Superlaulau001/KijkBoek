// core/levensloop.js: voorgrond/achtergrond en internet, met nep-bronnen (geen browser nodig).
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { ANDER_VENSTER, maakLevensloop } from '../src/core/levensloop.js';

function bronnen({ zichtbaar = true, online = true } = {}) {
  const doc = new EventTarget(); doc.visibilityState = zichtbaar ? 'visible' : 'hidden';
  const win = new EventTarget(); const nav = { onLine: online };
  const zicht = z => { doc.visibilityState = z ? 'visible' : 'hidden'; doc.dispatchEvent(new Event('visibilitychange')) };
  const net = o => { nav.onLine = o; win.dispatchEvent(new Event(o ? 'online' : 'offline')) };
  const pageshow = persisted => { const e = new Event('pageshow'); e.persisted = persisted; win.dispatchEvent(e) };
  return { doc, win, nav, zicht, net, pageshow };
}

test('voorgrond en achtergrond via zichtbaarheid', () => {
  const b = bronnen(), L = maakLevensloop(b), log = [];
  L.opVoorgrond(() => log.push('voor')); L.opAchtergrond(() => log.push('achter'));
  assert.equal(L.isVoorgrond(), true);
  b.zicht(false); assert.equal(L.isVoorgrond(), false);
  b.zicht(true);
  assert.deepEqual(log, ['achter', 'voor']);
});

test('twee bronnen (browser + iOS) seinen samen maar één keer', () => {
  const b = bronnen(), L = maakLevensloop(b), log = [];
  L.opVoorgrond(() => log.push('voor')); L.opAchtergrond(() => log.push('achter'));
  L.zetActief(false); b.zicht(false);      // iOS eerst, dan de browser
  b.zicht(true); L.zetActief(true);        // andersom
  assert.deepEqual(log, ['achter', 'voor']);
});

test('Bedieningspaneel in de iOS-app (alleen appStateChange) telt ook', () => {
  const b = bronnen(), L = maakLevensloop(b), log = [];
  L.opVoorgrond(() => log.push('voor'));
  L.zetActief(false); L.zetActief(true);
  assert.deepEqual(log, ['voor']);
});

test('terug uit de paginacache: altijd voorgrond, gewone pageshow niet', () => {
  const b = bronnen(), L = maakLevensloop(b); let n = 0;
  L.opVoorgrond(() => n++);
  b.pageshow(false); assert.equal(n, 0);
  b.pageshow(true); assert.equal(n, 1);
});

test('de browser zet een tabblad stil: opStil, opWakker, en alsWakker wacht tot het weer loopt', () => {
  const b = bronnen(), L = maakLevensloop(b), log = [];
  L.opStil(() => log.push('stil')); L.opWakker(() => log.push('wakker')); L.opVoorgrond(() => log.push('voor'));
  L.alsWakker(() => log.push('meteen'));
  b.zicht(false); b.doc.dispatchEvent(new Event('freeze')); b.doc.dispatchEvent(new Event('freeze')); L.alsWakker(() => log.push('straks'));
  assert.deepEqual(log, ['meteen', 'stil'], 'er loopt nog niets');
  b.doc.dispatchEvent(new Event('resume')); assert.deepEqual(log.slice(2), ['wakker', 'straks']);
  b.zicht(true); assert.deepEqual(log.slice(4), ['voor'], 'niet nog een keer wakker');
  // een browser die 'resume' overslaat: zichtbaar is ook wakker
  b.zicht(false); b.doc.dispatchEvent(new Event('freeze')); b.zicht(true); assert.deepEqual(log.slice(5), ['stil', 'wakker', 'voor']);
});

test('online/offline, eenmalig en afmelden', () => {
  const b = bronnen({ online: false }), L = maakLevensloop(b), log = [];
  assert.equal(L.isOnline(), false);
  const af = L.opOnline(() => log.push('altijd'));
  L.opOnline(() => log.push('eenmalig'), { eenmalig: true });
  L.opOffline(() => log.push('weg'));
  b.net(true); b.net(false); af(); b.net(true);
  assert.deepEqual(log, ['altijd', 'eenmalig', 'weg']);
  assert.equal(L.isOnline(), true);
});

test('een fout in één luisteraar houdt de andere niet tegen', () => {
  const b = bronnen(), L = maakLevensloop(b); let ok = false;
  const fout = console.error; console.error = () => {};
  try {
    L.opVoorgrond(() => { throw new Error('stuk') }); L.opVoorgrond(() => { ok = true });
    b.zicht(false); b.zicht(true);
  } finally { console.error = fout }
  assert.equal(ok, true);
});

test('verborgen: een ander tabblad meteen, het Bedieningspaneel niet', () => {
  const b = bronnen(), L = maakLevensloop({ ...b, vensters: false }), log = [];
  L.opVerborgen(() => log.push('weg')); L.opZichtbaar(() => log.push('terug'));
  L.zetActief(false); L.zetActief(true); assert.deepEqual(log, [], 'alleen de app-stand van iOS: je ziet hem nog');
  b.zicht(false); assert.equal(L.isVerborgen(), true); b.zicht(true); assert.deepEqual(log, ['weg', 'terug']); assert.equal(L.isVerborgen(), false);
  b.win.dispatchEvent(new Event('blur')); assert.equal(L.isVerborgen(), false, 'in de iOS-app zijn er geen andere vensters');
});
test('verborgen op de website: een ander venster telt als je daar een seconde later nog bent', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const b = bronnen(), log = []; let focus = true; b.doc.hasFocus = () => focus;
    const L = maakLevensloop({ ...b, vensters: true }), zet = f => { focus = f; b.win.dispatchEvent(new Event(f ? 'focus' : 'blur')) };
    L.opVerborgen(() => log.push('weg')); L.opZichtbaar(() => log.push('terug'));
    zet(false); mock.timers.tick(ANDER_VENSTER - 1); zet(true); mock.timers.tick(ANDER_VENSTER * 2); assert.deepEqual(log, [], 'een verkeerde klik');
    zet(false); mock.timers.tick(ANDER_VENSTER); assert.deepEqual(log, ['weg']); assert.equal(L.isVoorgrond(), true, 'de rest van de app loopt gewoon door');
    zet(true); assert.deepEqual(log, ['weg', 'terug']);
    zet(false); b.zicht(false); b.zicht(true); mock.timers.tick(ANDER_VENSTER * 2); assert.deepEqual(log, ['weg', 'terug', 'weg', 'terug'], 'tabblad weg en terug: niet nog eens');
  } finally { mock.timers.reset() }
});
