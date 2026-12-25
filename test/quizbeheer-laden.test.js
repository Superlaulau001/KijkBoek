// Het quizbeheer is veel code. De app haalt het pas op als een beheerder Instellingen opent (features/quizbeheer/index.js); bij ieder ander blijft het weg.
import { mem } from './hulp/browser.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
Object.assign(globalThis, { window: globalThis, screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 844, addEventListener() {} });
const { flags } = await import('../src/flags.js'); flags.accounts = true;
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js'), { t } = await import('../src/core/i18n/index.js');
const { settingsParts } = await import('../src/features/instellingen/logic.js'), { vergeetBeheer } = await import('../src/features/beheer/logic.js');
await import('../src/features/quizbeheer/index.js');

const gevraagd = []; let beheerder = false;
zetClientVoorTest({ rpc: async naam => { gevraagd.push(naam); return { data: naam === 'ben_ik_beheerder' ? beheerder : null, error: null } } });
mem.set('kb-account', JSON.stringify({ id: 'acc-a', email: 'a@voorbeeld.example' }));
/** Instellingen tekenen, wachten, en nog eens tekenen. → wat er dan staat, en of de rest van het beheer er is (dan zijn zijn teksten er) */
async function instellingen() {
  settingsParts('acties'); await new Promise(r => setTimeout(r, 30)); settingsParts('acties');
  for (let i = 0; i < 100 && beheerder && flags.quizBeheer && !settingsParts('acties'); i++) await new Promise(r => setTimeout(r, 20));
  return { html: settingsParts('acties'), geladen: t('quizbeheer.titel') !== 'quizbeheer.titel' };
}

test('het quizbeheer komt er pas bij als een beheerder Instellingen opent', async () => {
  flags.quizBeheer = false; beheerder = true;
  assert.deepEqual(await instellingen(), { html: '', geladen: false }, 'met de vlag uit'); assert.deepEqual(gevraagd, [], 'dan vraagt hij de server ook niets');
  flags.quizBeheer = true; beheerder = false;
  assert.deepEqual(await instellingen(), { html: '', geladen: false }, 'een gewone gebruiker'); assert.deepEqual(gevraagd, ['ben_ik_beheerder']);
  beheerder = true; vergeetBeheer(); const nu = await instellingen();
  assert.equal(nu.geladen, true); assert.match(nu.html, /data-act="qbOpen"/);
  beheerder = false; vergeetBeheer(); settingsParts('acties'); await new Promise(r => setTimeout(r, 30));
  assert.equal(settingsParts('acties'), '', 'ook als het er al is, ziet alleen een beheerder het');
});
