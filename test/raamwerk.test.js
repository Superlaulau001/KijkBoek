// i18n, router en actions
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };

const { t, addTexts, lang, deviceLang } = await import('../src/core/i18n/index.js');
const { setSetting, getSetting } = await import('../src/core/settings.js');
const router = await import('../src/core/router.js');
const { registerActions, dispatch } = await import('../src/core/actions.js');

test('t(): standaard de taal van het toestel; Nederlands met invullen en meervoud', () => {
  assert.equal(getSetting('taal'), 'auto');
  assert.equal(lang(), deviceLang());
  setSetting('taal', 'nl');
  assert.equal(lang(), 'nl');
  assert.equal(t('tab.zoek'), 'Start');
  addTexts('nl', { proef: { films: { one: '1 film', other: '{n} films' }, hallo: 'Hoi {naam}' } });
  assert.equal(t('proef.films', { n: 1 }), '1 film');
  assert.equal(t('proef.films', { n: 3 }), '3 films');
  assert.equal(t('proef.hallo', { naam: 'Sam' }), 'Hoi Sam');
  assert.equal(t('bestaat.niet'), 'bestaat.niet');
});

test('t(): Engels, en terugval op Nederlands', () => {
  setSetting('taal', 'en');
  assert.equal(t('tab.zoek'), 'Home');
  assert.equal(t('proef.hallo', { naam: 'Sam' }), 'Hoi Sam'); // geen Engelse tekst: Nederlands
  setSetting('taal', 'nl');
  assert.equal(getSetting('regio'), 'NL');
  assert.throws(() => setSetting('onzin', 1));
});

test('router: tabs, sheets en routes', () => {
  router.registerTab({ id: 'a', view: () => {} });
  router.registerTab({ id: 'b', view: () => {}, nav: false });
  assert.deepEqual(router.navTabs().map(x => x.id), ['a']);
  assert.throws(() => router.registerTab({ id: 'a', view: () => {} }));
  let aan = false; router.registerTab({ id: 'c', view: () => {}, enabled: () => aan });
  assert.deepEqual(router.navTabs().map(x => x.id), ['a'], 'staat een tab uit, dan is er geen knop'); aan = true; assert.deepEqual(router.navTabs().map(x => x.id), ['a', 'c']);
  router.registerSheet('s', d => d.x * 2);
  assert.equal(router.getSheet('s')({ x: 2 }), 4);
  let kreeg = null;
  router.registerRoute('film', p => { kreeg = p.id; });
  assert.equal(router.navigate('film', { id: 7 }), true);
  assert.equal(kreeg, 7);
  assert.equal(router.navigate('onbekend'), false);
});

test('actions: dispatch', () => {
  let n = 0;
  registerActions({ plus: () => n++ });
  assert.equal(dispatch('plus'), true);
  assert.equal(dispatch('min'), false);
  assert.equal(n, 1);
});
