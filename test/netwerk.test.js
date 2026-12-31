// Verzoeken met een tijdslimiet (core/netwerk.js): een verzoek dat blijft hangen, mislukt na de limiet (tijdelijk), zodat
// de sync en de TMDB-rij niet voor altijd vastzitten.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { haalMetLimiet, LIMIET } from '../src/core/netwerk.js';
import { limietVoor } from '../src/core/auth/supabase.js';

/** Nep-fetch die nooit antwoordt, maar wel stopt als het signaal afbreekt (zoals de echte fetch). */
const afgebroken = () => Object.assign(new Error('afgebroken'), { name: 'AbortError' });
const hangt = (invoer, opties) => new Promise((_, mis) => {
  if (opties.signal.aborted) return mis(afgebroken());
  opties.signal.addEventListener('abort', () => mis(afgebroken()));
});

test('hangt het verzoek: na de limiet een TimeoutError die als tijdelijk telt', async () => {
  const t = Date.now();
  await assert.rejects(haalMetLimiet('https://x', {}, 30, hangt), e => e.name === 'TimeoutError' && e.tijdelijk === true);
  assert.ok(Date.now() - t < 1000);
});

test('een gewoon antwoord komt er gewoon door, met de opties van de aanroeper', async () => {
  let gezien = null;
  const r = await haalMetLimiet('https://x', { method: 'POST', body: 'b' }, 1000, async (u, o) => { gezien = o; return { ok: true, status: 200 } });
  assert.equal(r.status, 200);
  assert.equal(gezien.method, 'POST'); assert.equal(gezien.body, 'b'); assert.ok(gezien.signal, 'eigen signaal om af te breken');
});

test('een andere fout (geen netwerk) blijft die fout, niet "te laat"', async () => {
  await assert.rejects(haalMetLimiet('https://x', {}, 1000, async () => { throw new TypeError('Load failed') }), e => e instanceof TypeError && e.message === 'Load failed');
});

test('het signaal van de aanroeper werkt nog: afbreken = afbreken', async () => {
  const c = new AbortController();
  const p = haalMetLimiet('https://x', { signal: c.signal }, 5000, hangt);
  c.abort();
  await assert.rejects(p, e => e.name === 'AbortError');
});

test('ook het lezen van het antwoord valt onder de limiet', async () => {
  // fetch antwoordt meteen, maar het lezen van de inhoud blijft hangen tot het signaal afbreekt
  const traag = async (u, o) => ({ ok: true, json: () => hangt(u, o) });
  const r = await haalMetLimiet('https://x', {}, 30, traag);
  await assert.rejects(r.json(), e => e.name === 'AbortError');
});

test('bij Supabase: iets ophalen en uitloggen mogen korter duren dan versturen', () => {
  const u = 'https://x.supabase.co';
  assert.equal(limietVoor(u + '/rest/v1/films?select=*'), LIMIET.supabaseHaal); assert.equal(limietVoor(u + '/rest/v1/films', 'GET'), LIMIET.supabaseHaal);
  assert.equal(limietVoor(u + '/rest/v1/rpc/sync_films', 'POST'), LIMIET.supabase); 
  // inloggen: iemand kijkt naar de knop (keuring 29 december 2026, nummer 98). Wat een mail stuurt mag langer duren, en een code die de server al aannam werkt geen tweede keer
  assert.equal(limietVoor(u + '/auth/v1/token?grant_type=password', 'POST'), LIMIET.supabaseHaal); for (const f of ['signup', 'recover', 'resend', 'otp', 'verify']) assert.equal(limietVoor(u + '/auth/v1/' + f, 'POST'), LIMIET.supabase, f);
  assert.equal(limietVoor(u + '/auth/v1/logout?scope=local', 'POST'), LIMIET.supabaseUit);
  assert.equal(limietVoor(u + '/auth/v1/token?grant_type=refresh_token', 'POST'), LIMIET.supabaseVers); assert.ok(LIMIET.supabaseVers <= 10e3, 'zolang wacht al het andere');
  for (const f of ['vrienden', 'gesprekken', 'berichten', 'stuur', 'activiteit', 'films_van']) assert.equal(limietVoor(u + '/rest/v1/rpc/' + f, 'POST'), LIMIET.supabaseHaal, f);
  for (const f of ['quiz_vraag', 'quiz_antwoord', 'quiz_uitkomst']) assert.equal(limietVoor(u + '/rest/v1/rpc/' + f, 'POST'), LIMIET.quizSpel, f);
  assert.ok(LIMIET.quizSpel >= 8e3 && LIMIET.quizSpel <= 10e3, 'een vraag duurt tien seconden: korter gooit een antwoord weg dat nog op tijd is, en langer heeft geen zin'); for (const f of ['quiz_stand', 'quiz_meedoen']) assert.equal(limietVoor(u + '/rest/v1/rpc/' + f, 'POST'), LIMIET.quiz, f);
  assert.equal(limietVoor(u + '/storage/v1/object/authenticated/kaartjes/p1/1.png'), LIMIET.kaartje); assert.equal(limietVoor(u + '/storage/v1/object/kaartjes/p1/1.png'), LIMIET.kaartje); assert.ok(LIMIET.kaartje >= 90e3, 'een kaartje van 2 MB moet er ook met slecht bereik doorheen komen');
  assert.equal(limietVoor(u + '/storage/v1/object/kaartjes/p1/1.png', 'POST'), LIMIET.supabase); assert.equal(limietVoor(u + '/storage/v1/object/authenticated/ontdek/1.webp'), LIMIET.supabaseHaal); assert.equal(limietVoor(u + '/rest/v1/rpc/quiz_prijs', 'POST'), LIMIET.supabaseHaal, 'alleen lezen');
  for (const f of ['quiz_afmelden', 'quiz_kaartje']) assert.equal(limietVoor(u + '/rest/v1/rpc/' + f, 'POST'), LIMIET.supabase, f);
  // één klein ding waar iemand op staat te wachten: niet een minuut (keuring 29 december 2026, nummers 10, 15 en 19)
  for (const f of ['vraag_vriend', 'accepteer_vriend', 'verwijder_vriend', 'blokkeer', 'deblokkeer', 'open_gesprek', 'verwijder_bericht', 'maak_groep', 'voeg_toe', 'haal_weg', 'hernoem_groep', 'maak_beheerder', 'verlaat_groep', 'demp']) assert.equal(limietVoor(u + '/rest/v1/rpc/' + f, 'POST'), LIMIET.supabaseHaal, f);
});

test('supabase-js herhaalt een mislukte ophaalactie niet zelf: dat doen de sync en de schermen', async t => {
  const { geefClient, zetClientVoorTest } = await import('../src/core/auth/supabase.js'); zetClientVoorTest(null);
  globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
  let n = 0; t.mock.method(globalThis, 'fetch', async () => { n++; throw new TypeError('Load failed') });
  const c = geefClient(), begin = Date.now(), r = await c.from('app_vlaggen').select('naam'); c.auth.stopAutoRefresh();
  assert.ok(r.error); assert.equal(n, 1); assert.ok(Date.now() - begin < 900, 'meteen een fout, niet na 7 seconden');
  t.mock.method(globalThis, 'fetch', async () => { n++; return new Response('', { status: 503 }) }); n = 0; assert.ok((await c.from('app_vlaggen').select('naam')).error); assert.equal(n, 1); zetClientVoorTest(null);
});
