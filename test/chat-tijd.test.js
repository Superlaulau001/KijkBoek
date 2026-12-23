// Hoe laat een bericht kwam, staat overal op dezelfde manier: in de lijst met gesprekken en onder het bericht zelf.
import './hulp/browser.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
Object.assign(globalThis, { window: globalThis, screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 844, addEventListener() {} });
const { setSetting } = await import('../src/core/settings.js'), { fmtKlok, fmtKort } = await import('../src/core/i18n/index.js'), { regelsHtml } = await import('../src/features/chat/bericht-screen.js');

test('in het Nederlands 6.19, in het Engels 6:19 AM', () => {
  const nu = new Date(2026, 11, 23, 14, 0).getTime(), om = new Date(2026, 11, 23, 6, 19).getTime(), b = { id: 'b1', van: { id: 'x', naam: 'Milan' }, moment: om, tekst: 'Hoi', status: 'ok' };
  const html = () => regelsHtml([{ soort: 'bericht', b, eerste: true, laatste: true }], { open: 'b1', foutTekst: () => '' }), netjes = s => s.replace(/\s/g, ' ');
  for (const [taal, moet] of [['nl', '6.19'], ['en', '6:19 AM']]) {
    setSetting('taal', taal); const h = netjes(html()); assert.deepEqual([fmtKlok(om), fmtKort(om, nu)].map(netjes), [moet, moet]);
    assert.equal(h.match(/class="bonder"><span aria-hidden="true">([^<]*)</)[1], moet, 'in beeld'); assert.equal(h.match(/class="vo">(\d[^<]*)<\/span><\/button>/)[1], moet, 'voor VoiceOver');
  }
  setSetting('taal', 'nl');
});
