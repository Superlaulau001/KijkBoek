// Het scherm met alle reviews van een film (features/film/reviews.js) als het laden niet lukt: een knop om het nog eens te proberen, en vanzelf
// zodra het internet of de app terug is. Eerder moest je terug naar de film en opnieuw op 'Alle reviews' tikken.
import { mem } from './hulp/browser.js';
import { test, before } from 'node:test';
import assert from 'node:assert/strict';

const luister = {}, sein = soort => (luister[soort] || []).forEach(fn => fn({ type: soort }));
Object.assign(globalThis, { screen: { width: 390, height: 844 }, window: globalThis, innerWidth: 390, innerHeight: 844, addEventListener(soort, fn) { (luister[soort] ||= []).push(fn) } });
document.addEventListener = globalThis.addEventListener; document.querySelector('#sheet').hidden = true;
globalThis.DOMParser = class { parseFromString(tekst) { return { querySelectorAll: () => [], body: { textContent: tekst } } } };
let kapot = true, gevraagd = 0;
const antwoord = { page: 1, total_pages: 1, total_results: 1, results: [{ id: 'a'.repeat(24), author: 'Kijker', content: 'Mooie film', created_at: '2026-01-02' }] };
globalThis.fetch = async (url, opt) => {
  const v = String(url).includes('/functions/v1/tmdb') && opt?.body ? JSON.parse(opt.body).verzoeken : [], n = v.filter(x => x.pad.endsWith('/reviews')).length;
  gevraagd += n; if (!n || kapot) throw new TypeError('Load failed');
  return new Response(JSON.stringify({ antwoorden: v.map(() => ({ status: 200, at: Date.now(), data: antwoord })) }), { status: 200 });
};
mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: '' }));
const { flags } = await import('../src/flags.js'); Object.assign(flags, { accounts: true, tmdbServer: true, tmdbUit: false, reviews: false });
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
zetClientVoorTest({ auth: { getSession: async () => ({ data: { session: { access_token: 'tok' } } }) } });
const { store } = await import('../src/core/store/index.js'); await import('../src/features/film/index.js');
const { T } = await import('../src/core/tmdb/client.js'), { show, closeSheet } = await import('../src/core/sheets.js'), { dispatch } = await import('../src/core/actions.js');
const beeld = () => document.querySelector('#panel').innerHTML, open = id => show({ k: 'reviews', id, t: 'Film ' + id, eigen: [] });
const tot = async (klopt, wat) => { const begin = Date.now(); while (!klopt()) { if (Date.now() - begin > 6000) throw new Error('Duurde te lang: ' + wat); await new Promise(r => setTimeout(r, 5)) } };
const mislukt = () => beeld().includes('Reviews konden niet laden'), gelukt = () => beeld().includes('Mooie film');

before(async () => { await store.init(); T.key = 'server' });

test('laden mislukt: er staat een knop, en die probeert het opnieuw', async () => {
  kapot = true; open(1); await tot(mislukt, 'de melding'); assert.match(beeld(), /data-act="revnog"[^>]*>[^<]*Opnieuw proberen/);
  dispatch('revnog'); await tot(() => gevraagd > 1 && mislukt(), 'nog steeds geen internet: de melding blijft');
  kapot = false; dispatch('revnog'); await tot(gelukt, 'de reviews'); assert.ok(!mislukt());
});

test('staat je eigen review er al, dan ook een knop voor de rest', async () => {
  kapot = true; show({ k: 'reviews', id: 9, t: 'Film 9', eigen: [{ r: 80, d: '2026-01-01', rev: 'Van mij' }] }); await tot(mislukt, 'de melding');
  assert.match(beeld(), /Jouw review/); assert.match(beeld(), /data-act="revnog"/);
  kapot = false; dispatch('revnog'); await tot(gelukt, 'de reviews'); assert.match(beeld(), /Jouw review/); assert.doesNotMatch(beeld(), /data-act="revnog"/);
});

test('internet terug, of terug in de app: het laadt vanzelf, maar alleen als het nodig is', async () => {
  for (const [id, weg, terug] of [[2, 'offline', 'online'], [3, 'verborgen', 'visible']]) {
    kapot = true; open(id); await tot(mislukt, 'de melding'); kapot = false;
    const zicht = stand => { document.visibilityState = stand; sein('visibilitychange') };
    if (terug === 'online') { sein(weg); sein(terug) } else { zicht('hidden'); zicht(terug) }
    await tot(gelukt, 'de reviews na ' + terug);
    const n = gevraagd; sein('offline'); sein('online'); zicht('hidden'); zicht('visible'); await new Promise(r => setTimeout(r, 30));
    assert.equal(gevraagd, n, 'ze staan er al: niet nog eens ophalen'); assert.ok(gelukt());
  }
  closeSheet();
});
