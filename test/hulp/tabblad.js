// Een tweede tabblad nadoen (test/tabbladen*.test.js): dezelfde code nog een keer laden. Elk 'tabblad' heeft zo een eigen geheugen, maar
// de opslag (IndexedDB en localStorage), het kanaal en de sloten delen ze, net als in een browser. Geen tests hier.
import 'fake-indexeddb/auto';
import { registerHooks } from 'node:module';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }
};

// alles uit src/ dat een tabblad laadt, krijgt het nummer van dat tabblad: zo is het een eigen exemplaar
const SRC = new URL('../../src/', import.meta.url).href;
registerHooks({
  resolve(naam, ctx, verder) {
    const r = verder(naam, ctx), tab = ctx.parentURL && new URL(ctx.parentURL).searchParams.get('tab');
    return tab && r.url.startsWith(SRC) && !r.url.includes('?') ? { ...r, url: r.url + '?tab=' + tab } : r;
  }
});

let nummer = 0;
/** Een nieuw tabblad openen. account: id van wie is ingelogd (leeg = niemand). doof: hoort de seintjes van de andere niet (stond stil op
 *  de achtergrond). reserve: zonder IndexedDB. → {store, gebeurtenissen, module(pad)} */
export async function tabblad({ account = null, doof = false, reserve = false } = {}) {
  const nr = ++nummer, module = pad => import(SRC + pad + '?tab=' + nr);
  (await module('flags.js')).flags.tabbladen = true;   // hier gaat het juist om meer tabbladen, wat er ook in flags.js staat
  const { store } = await module('core/store/index.js');
  const { BroadcastChannel: kanaal, indexedDB: idb } = globalThis, gebeurtenissen = [];
  if (doof) globalThis.BroadcastChannel = class extends kanaal { set onmessage(f) { /* hoort niets, praat wel */ } };
  if (reserve) {   // net zo vaak opnieuw proberen als in het echt, maar zonder de pauzes: IndexedDB komt hier toch niet terug
    globalThis.indexedDB = { open() { throw new Error('IndexedDB werkt hier niet') } }; (await module('core/store/local.js')).HEROPEN.pauze = 0;
  }
  try { await store.init() } finally { globalThis.BroadcastChannel = kanaal; globalThis.indexedDB = idb }
  if (account && store.status().gebruiker !== account) await store.wisselNaar(account);
  store.subscribe(e => gebeurtenissen.push(e));
  return { store, gebeurtenissen, module };
}

/** Wacht tot voorwaarde() klopt (seintjes tussen tabbladen komen een fractie later aan). */
export async function tot(voorwaarde, wat = 'de voorwaarde', ms = 2000) {
  const begin = Date.now();
  while (!voorwaarde()) { if (Date.now() - begin > ms) throw new Error('Duurde te lang: ' + wat); await new Promise(r => setTimeout(r, 2)) }
}
/** Even wachten tot alle seintjes verwerkt zijn (om te bewijzen dat er níets gebeurt). */
export const rust = (ms = 40) => new Promise(r => setTimeout(r, ms));
