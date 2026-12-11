// TMDB via de server (deel B): bundelen (core/tmdb/bundel.js) en de route in core/tmdb/client.js met flags.tmdbServer.
// Nep-fetch en nep-Supabase, geen netwerk; de filmgegevens zijn verzonnen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { maakBundel } from '../src/core/tmdb/bundel.js';

const mem = new Map();
globalThis.localStorage = {
  getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k),
  key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; }
};

test('bundel: verzoeken vlak na elkaar gaan samen, hooguit max per keer, antwoorden in volgorde', async () => {
  const gestuurd = [];
  const vraag = maakBundel({ max: 3, wacht: 5, stuur: async v => { gestuurd.push(v.map(x => x.n)); return v.map(x => ({ n: x.n * 10 })) } });
  const uit = await Promise.all([1, 2, 3, 4, 5].map(n => vraag({ n })));
  assert.deepEqual(uit.map(x => x.n), [10, 20, 30, 40, 50]);
  assert.deepEqual(gestuurd, [[1, 2, 3], [4, 5]]);
});

test('bundel: fout of ontbrekend antwoord komt bij elk verzoek uit die bundel', async () => {
  const kapot = maakBundel({ wacht: 1, stuur: async () => { throw new Error('weg') } });
  await assert.rejects(Promise.all([kapot({}), kapot({})]), /weg/);
  const kort = maakBundel({ wacht: 1, stuur: async () => [{ ok: 1 }] });
  const [a, b] = await Promise.allSettled([kort({}), kort({})]);
  assert.equal(a.status, 'fulfilled'); assert.equal(b.status, 'rejected');
  assert.equal(b.reason.tijdelijk, true, 'ontbrekend antwoord: tijdelijk (later opnieuw), niet "deze film bestaat niet"');
});

test('client: met tmdbServer en ingelogd gaat het via de functie, met _at; anders rechtstreeks', async () => {
  const { flags } = await import('../src/flags.js');
  flags.accounts = true; flags.tmdbServer = true;
  mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: '' }));
  const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
  zetClientVoorTest({ auth: { getSession: async () => ({ data: { session: { access_token: 'tok-1' } } }) } });
  const verzoeken = [];
  globalThis.fetch = async (url, opt = {}) => {
    verzoeken.push({ url: String(url), opt });
    const body = JSON.parse(opt.body);
    return new Response(JSON.stringify({ antwoorden: body.verzoeken.map(v => (v.pad === '/movie/404' ? { status: 404, fout: 'niet-gevonden' } : { status: 200, data: { id: +v.pad.split('/')[2], title: 'Verzonnen' }, at: 1.7e12 })) }), { status: 200 });
  };
  const { tmdb } = await import('../src/core/tmdb/client.js');
  const { metaOf } = await import('../src/core/tmdb/map.js');
  const [a, b] = await Promise.all([tmdb('/movie/11', {}, { geheugen: false }), tmdb('/movie/12', { page: 2 }, { geheugen: false })]);
  assert.equal(verzoeken.length, 1, 'twee verzoeken, één aanroep');
  const v = verzoeken[0];
  assert.match(v.url, /\/functions\/v1\/tmdb$/);
  assert.deepEqual(v.opt.headers, { 'Content-Type': 'text/plain' }, 'eenvoudig verzoek: geen eigen headers, dus geen preflight');
  assert.equal(JSON.parse(v.opt.body).token, 'tok-1', 'sessie in de body');
  assert.deepEqual(JSON.parse(v.opt.body).verzoeken[1], { pad: '/movie/12', params: { language: 'en-US', page: '2' } }, 'params als tekst');
  assert.equal(a.id, 11); assert.equal(b._at, 1.7e12);
  assert.equal(metaOf(a).at, 1.7e12, 'de 6-maandenregel telt vanaf de ophaaldatum op de server');
  await assert.rejects(tmdb('/movie/404', {}, { geheugen: false }), e => e.status === 404 && !e.tijdelijk);

  // noodknop op de server
  globalThis.fetch = async () => new Response(JSON.stringify({ fout: 'tmdb-uit' }), { status: 503 });
  await assert.rejects(tmdb('/movie/13', {}, { geheugen: false }), e => e.uit === true);

  // uitgelogd: niet via de server (en zonder sleutel in .env lukt rechtstreeks ook niet)
  mem.delete('kb-account'); verzoeken.length = 0;
  globalThis.fetch = async (url, opt) => { verzoeken.push({ url: String(url), opt }); return new Response('{}') };
  await tmdb('/movie/14', {}, { geheugen: false }).catch(() => {});
  assert.ok(!verzoeken.some(x => x.url.includes('/functions/v1/')), 'uitgelogd: niet naar de functie');
});
