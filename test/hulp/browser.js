// Een heel klein nep-toestel voor tests van schermlogica: localStorage in het geheugen, IndexedDB (fake-indexeddb) en een document dat
// overal een leeg element teruggeeft. Importeer dit vóór de app-bestanden.
import 'fake-indexeddb/auto';
import { registerHooks } from 'node:module';
registerHooks({ load: (url, ctx, next) => (url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, ctx)) });   // opmaak overslaan

export const mem = new Map();
globalThis.localStorage = {
  getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size }
};
const element = () => ({
  textContent: '', innerHTML: '', childNodes: [], firstChild: null, hidden: false, inert: false, scrollTop: 0, offsetHeight: 0, dataset: {},
  style: { setProperty() {} }, classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  addEventListener() {}, setAttribute() {}, removeAttribute() {}, getAttribute: () => null, querySelector: () => null, querySelectorAll: () => [],
  getBoundingClientRect: () => ({ top: 0, bottom: 0, left: 0, width: 0, height: 0 }), scrollTo() {}, focus() {}, blur() {}, contains: () => false, matches: () => false
});
const elementen = new Map();
globalThis.document = {
  querySelector: s => elementen.get(s) || elementen.set(s, element()).get(s), querySelectorAll: () => [], addEventListener() {},
  body: element(), documentElement: { lang: 'nl', dataset: {}, style: {}, classList: element().classList }, visibilityState: 'visible', activeElement: null
};
globalThis.MutationObserver = class { observe() {} };
globalThis.requestAnimationFrame = () => 0;
globalThis.matchMedia = () => ({ matches: false });
if (!('onLine' in navigator)) Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });

const { setSetting } = await import('../../src/core/settings.js');
setSetting('taal', 'nl');
