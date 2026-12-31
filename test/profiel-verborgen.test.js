// Je profiel is na meldingen verborgen (features/mijnprofiel): wat je leest als je je naam wilt wijzigen.
// Keuring 29 december 2026, nummer 47: er stond 'wordt bekeken', ook als er niets meer openstond. Daar wacht je dan voor niets op.
import './hulp/browser.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

Object.assign(globalThis, { window: globalThis, screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 844, addEventListener() {}, removeEventListener() {} });
const { foutTekst } = await import('../src/features/mijnprofiel/screen.js'), { CONTACT } = await import('../src/app.config.js');
const { addTexts } = await import('../src/core/i18n/index.js'), { setSetting } = await import('../src/core/settings.js');

test('de app zegt eerlijk dat het verborgen is, en waar je heen kunt als dat niet klopt', async () => {
  for (const [taal, wat] of [['nl', /na meldingen verborgen/], ['en', /hidden after reports/]]) {
    addTexts(taal, (await import(`../src/features/mijnprofiel/${taal}.json`, { with: { type: 'json' } })).default, 'mijnprofiel'); setSetting('taal', taal);
    const tekst = foutTekst({ fout: 'verborgen' }); assert.match(tekst, wat); assert.ok(tekst.includes(CONTACT), tekst); assert.doesNotMatch(tekst, /bekeken|review|[{}]/);
    assert.doesNotMatch(foutTekst({ fout: 'naam-bezet', deels: true }), /[{}]|@/);
  }
});
