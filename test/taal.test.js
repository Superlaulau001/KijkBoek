// Stap 7a: taal (automatisch/nl/en), meervoud via Intl.PluralRules, relatieve tijd, datums en getallen.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map();
globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
const toestel = talen => Object.defineProperty(globalThis, 'navigator', { value: { languages: talen, language: talen[0] }, configurable: true });
toestel(['nl-NL']);

const { t, addTexts, lang, locale, deviceLang, pluralOf, fmtRelative, applyPageTexts } = await import('../src/core/i18n/index.js');
const { setSetting, getSetting } = await import('../src/core/settings.js');
const { fmtDate, fmtShort, maanden, maandenKort, fmtR, fmtDuur } = await import('../src/core/format.js');

test('automatisch: de taal van het toestel; andere talen worden Engels', () => {
  assert.equal(getSetting('taal'), 'auto');
  assert.equal(lang(), 'nl'); assert.equal(locale(), 'nl-NL');
  toestel(['nl-BE', 'fr-BE']); setSetting('taal', 'auto'); assert.equal(lang(), 'nl');
  toestel(['de-DE']); setSetting('taal', 'auto'); assert.equal(lang(), 'en'); assert.equal(deviceLang(), 'en');
  toestel(['en-GB']); setSetting('taal', 'auto'); assert.equal(lang(), 'en');
  setSetting('taal', 'nl'); assert.equal(lang(), 'nl', 'een gekozen taal wint van het toestel');
  assert.equal(JSON.parse(mem.get('kb-instellingen')).taal, 'nl', 'de keuze wordt bewaard');
  toestel(['nl-NL']);
});

test('meervoud via Intl.PluralRules', () => {
  addTexts('nl', { mv: { films: { one: '1 film', other: '{n} films' }, alleen: { other: '{n} keer' } } });
  addTexts('en', { mv: { films: { one: '1 film', other: '{n} films' } } });
  for (const taal of ['nl', 'en']) {
    setSetting('taal', taal);
    assert.equal(t('mv.films', { n: 0 }), '0 films'); assert.equal(t('mv.films', { n: 1 }), '1 film'); assert.equal(t('mv.films', { n: 2 }), '2 films');
    assert.equal(pluralOf(1), 'one'); assert.equal(pluralOf(5), 'other');
  }
  setSetting('taal', 'nl');
  assert.equal(t('mv.alleen', { n: 1 }), '1 keer', 'alleen other: altijd other');
  assert.equal(t('mv.films'), '{n} films', 'zonder n: other');
});

test('relatieve tijd: woord bij 1, anders een getal', () => {
  const nu = Date.UTC(2026, 11, 9, 12), uur = 36e5;
  setSetting('taal', 'nl');
  assert.equal(fmtRelative(nu - 24 * uur, nu), 'gisteren');
  assert.equal(fmtRelative(nu - 48 * uur, nu), '2 dagen geleden');
  assert.equal(fmtRelative(nu - 2 * uur, nu), '2 uur geleden');
  assert.equal(fmtRelative(nu - 5 * 6e4, nu), '5 minuten geleden');
  assert.equal(fmtRelative(nu - 7 * 24 * uur, nu), 'vorige week');
  assert.equal(fmtRelative(nu - 10e3, nu), 'nu');
  setSetting('taal', 'en');
  assert.equal(fmtRelative(nu - 24 * uur, nu), 'yesterday');
  assert.equal(fmtRelative(nu + 3 * 24 * uur, nu), 'in 3 days');
  assert.equal(fmtRelative(nu - 400 * 24 * uur, nu), 'last year');
  setSetting('taal', 'nl');
});

test('datums in nl en en (Nederlands precies zoals altijd: geen punt na de maand)', () => {
  setSetting('taal', 'nl');
  assert.equal(fmtDate('2026-03-07'), '7 maart 2026'); assert.equal(fmtShort('2026-03-07'), '7 mrt');
  assert.equal(maanden()[0], 'januari'); assert.deepEqual(maandenKort().slice(0, 3), ['jan', 'feb', 'mrt']);
  assert.equal(fmtDate(''), '');
  setSetting('taal', 'en');
  assert.equal(fmtDate('2026-03-07'), 'March 7, 2026'); assert.equal(fmtShort('2026-03-07'), 'Mar 7');
  assert.equal(maanden()[11], 'December');
  setSetting('taal', 'nl');
});

test('getallen en duur volgen de taal', () => {
  setSetting('taal', 'nl'); assert.equal(fmtR(72), '3,6'); assert.equal(fmtDuur(95), '1 uur en 35 minuten');
  setSetting('taal', 'en'); assert.equal(fmtR(72), '3.6'); assert.equal(fmtDuur(95), '1 hour and 35 minutes'); assert.equal(fmtDuur(120), '2 hours');
  setSetting('taal', 'nl');
});

test('paginateksten: <html lang> en aria-labels uit index.html', () => {
  const el = { dataset: { tAria: 'ui.kijklijst' }, attrs: {}, setAttribute(k, v) { this.attrs[k] = v } };
  const doc = { documentElement: {}, querySelectorAll: () => [el] };
  setSetting('taal', 'en'); applyPageTexts(doc);
  assert.equal(doc.documentElement.lang, 'en'); assert.equal(el.attrs['aria-label'], 'Watchlist');
  setSetting('taal', 'nl'); applyPageTexts(doc);
  assert.equal(doc.documentElement.lang, 'nl'); assert.equal(el.attrs['aria-label'], 'Kijklijst');
});
