// Later kan er een nieuw soort bericht bij komen (bijvoorbeeld een stemming). Wie de app nog niet heeft bijgewerkt, ziet dan geen leeg vakje, maar wat hij kan doen.
import './hulp/browser.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
Object.assign(globalThis, { window: globalThis, screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 844, addEventListener() {} });
const { naarBericht } = await import('../src/core/gedeeld/chat.js'), { berichtVan, persoonVan } = await import('../src/features/vrienden/echt-vormen.js');
const { regelsHtml } = await import('../src/features/chat/bericht-screen.js'), { voorproef } = await import('../src/features/chat/lijst-screen.js');
for (const taal of ['nl', 'en']) (await import('../src/core/i18n/index.js')).addTexts(taal, (await import(`../src/features/chat/${taal}.json`, { with: { type: 'json' } })).default, 'chat');

const milan = persoonVan({ gebruikersnaam: 'milan', weergavenaam: 'Milan', status: 'vrienden' });
const van = o => berichtVan(naarBericht({ id: 'b9', volgnr: 9, van_mij: false, gebruikersnaam: 'milan', weergavenaam: 'Milan', tekst: null, film_id: null, created_at: '2026-12-20T10:00:00Z', ...o }), milan, () => null);
const inGesprek = b => regelsHtml([{ soort: 'bericht', b, eerste: true, laatste: true }], { foutTekst: () => '' });

test('een soort bericht dat deze versie niet kent: in het gesprek en in de lijst staat dat je de app moet bijwerken', () => {
  const b = van({ stemming: { vraag: 'Wat kijken we?' } }), tekst = /Werk de app bij om dit bericht te zien/;
  assert.match(inGesprek(b), tekst); assert.match(voorproef(b, false), tekst);
  for (const o of [{ tekst: 'Hoi' }, { film_id: 5 }, { verwijderd: true }, { verborgen: true }]) { assert.doesNotMatch(inGesprek(van(o)), tekst); assert.doesNotMatch(voorproef(van(o), false), tekst) }
});
