// Makers op Ontdek beheren (core/gedeeld/makers.js), met een echte supabase-js tegen een nagebootste server (hulp/nepmakers.js).
import './hulp/browser.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { nepMakers, nepFetch } from './hulp/nepmakers.js';
import { haalMakers, bewaarMaker, plaatsMaker, haalVanOntdek, verwijderMaker, zetWeek, stuurBeeld, nieuwPad } from '../src/core/gedeeld/makers.js';
import { foutSoort, limietVoor } from '../src/core/auth/supabase.js';
import { LIMIET } from '../src/core/netwerk.js';

const opstelling = opt => { const s = nepMakers(opt); return { s, bron: { foutSoort, client: createClient('https://nep.test.invalid', 'nep', { global: { fetch: nepFetch(s) }, db: { retry: false }, auth: { persistSession: false, autoRefreshToken: false } }) } } };
const maker = (x = {}) => ({ id: crypto.randomUUID(), voornaam: 'Yara', achternaam: 'Boumans', citaat_nl: 'Om half zes stond de eerste klant er.', foto: 'makers/a.jpg', foto_klein: 'makers/b.jpg', toestemming_op: '2026-12-24', vragen: [], film: { id: crypto.randomUUID(), titel: 'Frituur', minuten: 14, beeld: 'films/c.jpg' }, ...x });
const vraag = n => ({ vraag_nl: 'Vraag ' + n, antwoord_nl: 'Antwoord ' + n }), jpg = (n = 10) => new Blob([new Uint8Array(n)], { type: 'image/jpeg' });

test('bewaren, plaatsen en weer weghalen: iedereen ziet hem pas na het plaatsen', async () => {
  const { s, bron } = opstelling(), m = maker();
  assert.deepEqual(await bewaarMaker(m, bron), { ok: true }); assert.deepEqual(s.zichtbaar(), []);
  let r = await haalMakers(bron); assert.deepEqual([r.makers[0].voornaam, r.makers[0].film.titel, r.makers[0].opOntdek], ['Yara', 'Frituur', false]);
  assert.deepEqual(await plaatsMaker(m, bron), { ok: true }); assert.deepEqual(s.zichtbaar(), ['Yara']); r = await haalMakers(bron); assert.equal(r.makers[0].opOntdek, true);
  assert.deepEqual(await bewaarMaker({ ...m, woonplaats: 'Breda' }, bron), { ok: true }); assert.deepEqual(s.zichtbaar(), ['Yara'], 'wijzigen haalt hem er niet af');
  assert.deepEqual(await haalVanOntdek(m.id, bron), { ok: true }); assert.deepEqual(s.zichtbaar(), []); assert.equal(s.t.makers.length, 1, 'alles blijft bewaard');
});

test('valt het internet weg bij welk verzoek dan ook, dan is er nooit een halve maker te zien, en opnieuw proberen geeft niets dubbel', async () => {
  const alles = async (m, bron) => { for (const doe of [() => stuurBeeld(m.foto, jpg(), bron), () => stuurBeeld(m.film.beeld, jpg(), bron), () => bewaarMaker(m, bron), () => plaatsMaker(m, bron)]) { const r = await doe(); if (r.fout) return r } return { ok: true } };
  const proef = opstelling(); await alles(maker({ vragen: [vraag(1)] }), proef.bron); const n = proef.s.log.length; assert.ok(n >= 8);
  for (const wanneer of ['voor', 'na']) for (let i = 0; i < n; i++) {
    const { s, bron } = opstelling(), m = maker({ vragen: [vraag(1)] }); let k = 0; s.stuk = () => (k++ === i ? wanneer : null);
    assert.deepEqual(await alles(m, bron), { fout: 'server' }, `verzoek ${i} ${wanneer}`);
    for (const x of s.t.makers.filter(y => y.gepubliceerd)) assert.ok(x.foto in s.bak && s.t.makers_items.some(f => f.gepubliceerd && f.beeld in s.bak), 'nooit half');
    assert.deepEqual(await alles(m, bron), { ok: true }); assert.deepEqual(s.zichtbaar(), ['Yara']);
    assert.deepEqual([s.t.makers.length, s.t.makers_items.length, s.t.maker_vragen.length, Object.keys(s.bak).length], [1, 1, 1, 2], `verzoek ${i} ${wanneer}: niets dubbel`);
  }
});

test('een concept zonder film kan ook; een vraag weghalen haalt hem ook op de server weg', async () => {
  const { s, bron } = opstelling(), m = maker({ film: { id: crypto.randomUUID(), titel: '' }, foto: null, citaat_nl: null, vragen: [vraag(1), vraag(2), vraag(3)] });
  assert.deepEqual(await bewaarMaker(m, bron), { ok: true }); assert.deepEqual([s.t.makers_items.length, s.t.maker_vragen.length], [0, 3]); assert.equal((await haalMakers(bron)).makers[0].film, null);
  await bewaarMaker({ ...m, vragen: [vraag(3)] }, bron); assert.deepEqual(s.t.maker_vragen.map(v => [v.nr, v.vraag_nl]), [[1, 'Vraag 3']]);
});

test('een film zonder titel blijft bewaard voor later, en kan zo niet op Ontdek (keuring 29 december 2026, nummer 120)', async () => {
  const { s, bron } = opstelling(), id = crypto.randomUUID(), m = maker({ film: { id, titel: null, minuten: 14, zin_nl: 'Over een frietkraam.', beeld: 'films/c.jpg' } });
  assert.deepEqual(await bewaarMaker(m, bron), { ok: true }); const { film } = (await haalMakers(bron)).makers[0];
  assert.deepEqual([film.id, film.titel, film.minuten, film.zin_nl, film.beeld], [id, null, 14, 'Over een frietkraam.', 'films/c.jpg']); assert.deepEqual(await plaatsMaker(m, bron), { fout: 'ongeldig' }); assert.deepEqual(s.zichtbaar(), []);
  assert.deepEqual(await bewaarMaker({ ...m, film: { ...m.film, titel: 'Frituur' } }, bron), { ok: true }); assert.deepEqual(await plaatsMaker(m, bron), { ok: true }); assert.deepEqual(s.zichtbaar(), ['Yara']);
});

test('haal je de titel weer weg, dan is hij weg, ook als er verder niets is ingevuld', async () => {
  const { bron } = opstelling(), film = { id: crypto.randomUUID(), titel: 'Werktitel' }, m = maker({ film }); await bewaarMaker(m, bron); assert.equal((await haalMakers(bron)).makers[0].film.titel, 'Werktitel');
  await bewaarMaker({ ...m, film: { ...film, titel: null, bestaat: true } }, bron); assert.equal((await haalMakers(bron)).makers[0].film.titel, null);
});

test('maker van de week: kiezen, een ander kiezen en leegmaken', async () => {
  const { s, bron } = opstelling(), a = maker(), b = maker({ voornaam: 'Bo' }); await bewaarMaker(a, bron); await bewaarMaker(b, bron);
  await zetWeek('2026-12-28', a.id, bron); await zetWeek('2026-12-28', b.id, bron); await zetWeek('2026-12-21', a.id, bron);
  assert.deepEqual((await haalMakers(bron)).weken.map(w => [w.maandag, w.maker_id]), [['2026-12-21', a.id], ['2026-12-28', b.id]]);
  assert.deepEqual(await zetWeek('2026-12-29', a.id, bron), { fout: 'ongeldig' }, 'dat is een dinsdag');
  await zetWeek('2026-12-28', null, bron); assert.equal(s.t.maker_weken.length, 1);
  await verwijderMaker(a.id, bron); assert.deepEqual([s.t.makers.length, s.t.makers_items.length, s.t.maker_weken.length], [1, 1, 0], 'zijn film en zijn week gaan mee'); assert.deepEqual(await verwijderMaker(a.id, bron), { ok: true });
});

test('wie geen beheerder is krijgt overal nee, ook waar de server alleen nul rijen teruggeeft', async () => {
  const { s, bron } = opstelling(), m = maker(); await bewaarMaker(m, bron); await plaatsMaker(m, bron); s.beheerder = false; const nee = { fout: 'geen-toegang' };
  for (const doe of [() => bewaarMaker(m, bron), () => plaatsMaker(m, bron), () => haalVanOntdek(m.id, bron), () => zetWeek('2026-12-28', m.id, bron), () => stuurBeeld('makers/z.jpg', jpg(), bron)]) assert.deepEqual(await doe(), nee);
  assert.deepEqual(s.zichtbaar(), ['Yara']);
});

test('een plaatje: steeds een nieuwe naam die de database aankan, en te groot is een eigen melding', async () => {
  const { bron } = opstelling(), a = nieuwPad('makers', 'image/webp'), b = nieuwPad('films', 'image/jpeg');
  assert.match(a, /^makers\/[0-9a-f-]{36}\.webp$/); assert.match(b, /^films\/[0-9a-f-]{36}\.jpg$/); assert.notEqual(nieuwPad('films', 'image/jpeg'), b);
  assert.deepEqual(await stuurBeeld(b, jpg(2097153), bron), { fout: 'te-groot' });
  assert.equal(limietVoor('https://x.supabase.co/storage/v1/object/ontdek/' + b, 'POST'), LIMIET.supabase, 'een plaatje van 2 MB haalt dat ook op traag internet (270 kbit per seconde)');
});
