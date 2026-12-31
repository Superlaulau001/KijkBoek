// Is er een vraag leeg, dan houden de andere hun nummer, ook op een ander toestel. Eerst nummerde de server ze door: plakte je op de laptop 'Vraag 7', dan verving
// je de vraag die op je telefoon nummer 8 was (keuring 29 december 2026, nummer 121). Tegen een nagebootste server die doet wat migratie 57 doet.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { L, V, begin, herstart, loop, open, rust, schoon, staat, staatNiet, vijftien } from './hulp/quizbeheerscherm.js';
import { mem } from './hulp/browser.js';

let s, w; beforeEach(schoon);
const zet = async o => { ({ s, w } = await begin('2027-01-19', '20:00', o)); await L.laadWeek(w.id) };
const vraag = (nr, tekst = `Voorbeeldvraag ${nr}?`) => { const { film_id: filmId, ...v } = vijftien()[nr - 1]; return { nr, film: '', filmId, ...v, vraag: tekst } };
const neerzetten = (...nrs) => V.neemOver(w.id, { echt: true, vragen: nrs.map(nr => vraag(nr)) }, []);
const BEHALVE7 = Array.from({ length: 15 }, (_, i) => i + 1).filter(nr => nr !== 7);
/** Hetzelfde account op een toestel dat van niets weet. */
const anderToestel = async () => { await herstart(); mem.delete('kb-quizvragen'); await L.laad(); await L.laadWeek(w.id); await rust() };
const hier = () => V.plekken(w.id).map(p => (p ? +/\d+/.exec(p.v.vraag)?.[0] : 0)), daar = () => w.vragen.map(v => `${v.nr}: ${v.vraag}`);

test('vraag 7 is nog leeg: op een ander toestel ook, en plak je daar vraag 7, dan komt hij op zijn eigen plek', async () => {
  await zet({ vragen: [] }); await neerzetten(...BEHALVE7); assert.equal(w.vragen.length, 14);
  await anderToestel(); assert.deepEqual(hier(), [1, 2, 3, 4, 5, 6, 0, 8, 9, 10, 11, 12, 13, 14, 15]);
  const plek = V.plaatsVoor(w.id, { echt: true, vragen: [vraag(7)] }); assert.deepEqual([plek.rij, plek.vervangt], [[6], []], 'hij vervangt niets');
  await neerzetten(7); assert.deepEqual(daar(), vijftien().map((_, i) => `${i + 1}: Voorbeeldvraag ${i + 1}?`));
});

test('haal je er op het ene toestel een weg, dan is op het andere alleen dat nummer anders', async () => {
  await zet(); await V.haalWeg(w.id, 2); assert.equal(w.vragen.length, 14); const na = structuredClone(w.vragen);
  await anderToestel(); assert.deepEqual(hier().slice(0, 5), [1, 2, 0, 4, 5]);
  // en omgekeerd: hier veranderde je nog iets toen dat op het andere toestel gebeurde
  await neerzetten(3); s.stuk = naam => (naam === 'quiz_zet' ? 'voor' : null); V.zetVeld(w.id, 9, 'vraag', 'Van de telefoon?'); await loop(3000);
  s.stuk = null; w.vragen = na; w.versie++; await L.laadWeek(w.id); assert.deepEqual([...V.verschil(w.id).keys()], [2, 9]);
  await open('qbVragen', { id: w.id }); 
  staat('2 vragen zijn op een ander toestel anders.', 'Voorbeeldvraag 3? goed 3 Op het andere toestel is deze leeg', 'Op het andere toestel: Voorbeeldvraag 10?'); staatNiet('Op het andere toestel: Voorbeeldvraag 4?');
});

test('stond er nog iets van een oudere app op dit toestel, zonder nummers, dan raakt er niets kwijt en krijgt alles weer zijn eigen nummer', async () => {
  await zet({ vragen: [] }); s.stuk = naam => (naam === 'quiz_zet' ? 'na' : null); await neerzetten(...BEHALVE7); await loop(600);
  const oud = JSON.parse(mem.get('kb-quizvragen')), kaal = af => JSON.stringify(JSON.parse(af).map(({ nr, ...v }) => v));   // zo stond het er toen
  for (const lijst of Object.values(oud)) for (const x of Array.isArray(lijst) ? lijst : [lijst]) { const m = x?.plekken ? x : x?.[1]; if (m?.plekken) { m.basis = kaal(m.basis); if (m.weg) m.weg.af = kaal(m.weg.af) } }
  mem.set('kb-quizvragen', JSON.stringify(oud)); w.vragen.forEach((v, i) => { v.nr = i + 1 });
  await herstart(); mem.set('kb-quizvragen', JSON.stringify(oud)); s.stuk = null; await L.laadWeek(w.id); await rust(200);
  assert.deepEqual([V.werkStand(w.id).anders, hier()], [false, [1, 2, 3, 4, 5, 6, 0, 8, 9, 10, 11, 12, 13, 14, 15]]);
  await neerzetten(7); assert.deepEqual(daar(), vijftien().map((_, i) => `${i + 1}: Voorbeeldvraag ${i + 1}?`));
});
