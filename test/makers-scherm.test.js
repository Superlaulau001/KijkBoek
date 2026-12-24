// Het scherm om makers op Ontdek te zetten (features/makers): wie het ziet, wat het onthoudt, en dat er niets opgestuurd wordt zonder toestemming.
import { mem } from './hulp/browser.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { nepMakers, nepFetch } from './hulp/nepmakers.js';

mem.set('kb-account', JSON.stringify({ id: 'acc-a' }));
const { flags } = await import('../src/flags.js');
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
const L = await import('../src/features/makers/logic.js'), B = await import('../src/features/beheer/logic.js');
const { beheerBlok } = await import('../src/features/beheer/screen.js'), { makersBlok } = await import('../src/features/makers/screen.js');

const wacht = () => new Promise(r => setTimeout(r, 10)), beeld = () => ({ blob: new Blob([new Uint8Array(9)], { type: 'image/webp' }), url: 'blob:nep' });
function begin(opt) {
  Object.assign(flags, { accounts: true, melden: false, makersBeheer: true, ontdekNieuw: false }); const s = nepMakers(opt), client = createClient('https://nep.test.invalid', 'nep', { global: { fetch: nepFetch(s) }, db: { retry: false }, auth: { persistSession: false, autoRefreshToken: false } });
  s.gevraagd = 0; const rpc = client.rpc.bind(client); client.rpc = (naam, ...a) => (naam === 'ben_ik_beheerder' ? (s.gevraagd++, Promise.resolve({ data: s.beheerder, error: null })) : rpc(naam, ...a));
  zetClientVoorTest(client); L.vergeetMakers(); B.vergeetBeheer(); return s;
}
function ingevuld(over = {}) {
  const m = L.werkstuk(''); L.zetToestemming(m, true); for (const k of ['foto', 'foto_klein', 'beeld']) L.zetBeeld(m, k, beeld());
  for (const [k, v] of Object.entries({ voornaam: ' Yara ', achternaam: 'Boumans', citaat_nl: 'Een zin.', 'film.titel': 'Frituur', 'film.minuten': '14', ...over })) L.zetVeld(m, k, v); return m;
}

test('het blok is er voor een beheerder, ook als melden uitstaat; het blok Beheer komt dan niet mee', async () => {
  let s = begin(); assert.equal(makersBlok(), '', 'nog niet bekend'); await wacht(); assert.match(makersBlok(), /mkrOpen/); assert.equal(beheerBlok(), '');
  s = begin({ beheerder: false }); makersBlok(); await wacht(); assert.equal(makersBlok(), ''); assert.equal(s.gevraagd, 1);
  s = begin(); flags.makersBeheer = false; makersBlok(); beheerBlok(); await wacht(); assert.equal(makersBlok(), ''); assert.equal(s.gevraagd, 0, 'met de vlaggen uit gaat er geen verzoek naar de server');
});

test('zonder toestemming gaat er geen foto naar de server, ook niet als je alleen bewaart', async () => {
  const s = begin(), m = ingevuld(); L.zetToestemming(m, false);
  assert.deepEqual(L.mist(m), ['toestemming']); assert.equal(L.kanLater(m), false); assert.deepEqual(await L.slaOp(m), { fout: 'toestemming' }); assert.deepEqual(await L.slaOp(m, { plaatsen: true }), { fout: 'onaf' });
  assert.deepEqual([Object.keys(s.bak).length, s.t.makers.length], [0, 0]);
});

test('wat je invulde blijft staan als je het scherm wegveegt, en is weg na bewaren, weggooien of uitloggen', async () => {
  begin(); const m = L.werkstuk(''); assert.equal(L.half(), null, 'nog niets ingevuld'); L.zetVeld(m, 'vragen.1.vraag_nl', 'Waarom?'); assert.equal(L.werkstuk(''), m); assert.equal(L.half(), m);
  L.gooiWeg(m); assert.equal(L.half(), null); assert.equal(L.werkstuk('').vragen[1].vraag_nl, '');
  const n = ingevuld(); assert.deepEqual(await L.slaOp(n), { ok: true }); assert.equal(L.half(), null); assert.equal(L.stand().makers.length, 1);
  ingevuld(); mem.set('kb-account', JSON.stringify({ id: 'acc-b' })); assert.equal(L.half(), null, 'een ander account ziet het niet'); assert.equal(L.stand().makers, null); mem.set('kb-account', JSON.stringify({ id: 'acc-a' }));
});

test('plaatsen: na een storing nog eens proberen stuurt geen foto dubbel op, en pas aan het eind ziet iedereen hem', async () => {
  const s = begin(), m = ingevuld({ link: 'yaraboumans.nl' }); await L.laad(); s.stuk = r => (r.startsWith('POST makers_items') ? 'voor' : null);
  assert.deepEqual(await L.slaOp(m, { plaatsen: true, week: L.vrij()[0] }), { fout: 'server' }); assert.deepEqual(s.zichtbaar(), []); assert.equal(L.half(), m, 'alles staat er nog');
  s.stuk = null; assert.deepEqual(await L.slaOp(m, { plaatsen: true, week: L.vrij()[0] }), { ok: true });
  assert.deepEqual([s.zichtbaar(), Object.keys(s.bak).length, s.t.makers[0].voornaam, s.t.makers[0].link, s.t.maker_weken[0].maandag], [['Yara'], 3, 'Yara', 'https://yaraboumans.nl', L.dezeWeek()]); assert.equal(L.heeftWeek(), true);
});

test('twee keer snel tikken geeft één maker', async () => {
  const s = begin(), m = ingevuld(), [a, b] = await Promise.all([L.slaOp(m, { plaatsen: true }), L.slaOp(m, { plaatsen: true })]);
  assert.deepEqual([a, b], [{ ok: true }, { fout: 'bezig' }]); assert.equal(s.t.makers.length, 1);
});

test('wat de server weigert, zegt het formulier eerst zelf', () => {
  begin(); const fout = o => L.klopt(ingevuld(o)), schoon = () => L.gooiWeg(L.werkstuk(''));
  for (const [o, moet] of [[{}, ''], [{ leeftijd: '15' }, 'leeftijd'], [{ leeftijd: '16' }, ''], [{ 'film.minuten': '14 min' }, 'minuten'], [{ 'film.minuten': '601' }, 'minuten'], [{ link: 'geen link' }, 'link'], [{ link: 'http://yara.nl/film' }, ''],
    [{ 'vragen.0.vraag_nl': 'Hoe?' }, 'vraag'], [{ 'vragen.0.vraag_en': 'How?' }, 'vraag'], [{ 'vragen.0.vraag_nl': 'Hoe?', 'vragen.0.antwoord_nl': 'Zo.' }, '']]) { assert.equal(fout(o), moet, JSON.stringify(o)); schoon() }
});

test('de foto kwam aan maar het antwoord niet: nog eens proberen gebruikt dezelfde naam, dus er blijft niets achter in de bak', async () => {
  const s = begin(), m = ingevuld(); s.stuk = r => (r.startsWith('POST bak/') ? 'na' : null); assert.deepEqual(await L.slaOp(m), { fout: 'server' }); assert.equal(Object.keys(s.bak).length, 1);
  s.stuk = null; assert.deepEqual(await L.slaOp(m), { ok: true }); assert.equal(Object.keys(s.bak).length, 3);
});
