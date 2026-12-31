// De pagina's achter Instellingen (flags.instellingenLijst): wie ziet je films met wie je blokkeerde, jouw code, en meldingen. Wat er staat in elke stand.
import { mem } from './hulp/browser.js';
import { test, before, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
mock.timers.enable({ apis: ['setInterval'] });   // anders houdt een klok het proces open

Object.assign(globalThis, { screen: { width: 390, height: 844 }, window: globalThis, innerWidth: 390, innerHeight: 844, addEventListener() {}, CSS: { escape: s => s }, getComputedStyle: () => ({ getPropertyValue: () => '' }) });
const $ = s => document.querySelector(s); $('#sheet').hidden = true; $('#poort').hidden = true;
globalThis.fetch = async () => { throw new TypeError('geen netwerk in een test') };
const { flags } = await import('../src/flags.js'); Object.assign(flags, { accounts: true, vrienden: true, vriendenDemo: false, reviews: false, quiz: false, meten: false, devBackup: false });
/** De server: wat er in je profiel staat, wie je blokkeerde, en of hij het doet. */
const server = { profiel: null, geblokkeerd: [], stuk: false }, uit = data => { if (server.stuk) throw Object.assign(new Error('stuk'), { status: 500 }); return { data, error: null } };
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
zetClientVoorTest({
  auth: { getSession: async () => ({ data: { session: null } }) }, from: () => ({ select: () => ({ maybeSingle: async () => uit(server.profiel) }) }),
  rpc: async (naam, a) => { if (naam === 'geblokkeerden') return uit(server.geblokkeerd); if (naam === 'deblokkeer' && !server.stuk) server.geblokkeerd = server.geblokkeerd.filter(p => p.gebruikersnaam !== a.naam); return uit(null) }
});
const { store } = await import('../src/core/store/index.js'), { closeSheet, keepTop, show, topS } = await import('../src/core/sheets.js'), { registerTab } = await import('../src/core/router.js');
await import('../src/features/instellingen/index.js'); await import('../src/features/mijnprofiel/index.js'); await import('../src/features/vrienden/echt-actions.js');
const { laadProfiel, vergeetProfiel } = await import('../src/core/gedeeld/profiel.js'), { vergeetMijnProfiel } = await import('../src/features/mijnprofiel/logic.js'), V = await import('../src/core/gedeeld/vrienden.js');
const { herinnerRegel, kanMelden } = await import('../src/features/quiz/herinner-screen.js'), { herinner } = await import('../src/features/quiz/herinner.js');
const { addTexts, t } = await import('../src/core/i18n/index.js'); for (const naam of ['quiz', 'vrienden']) addTexts('nl', (await import(`../src/features/${naam}/nl.json`, { with: { type: 'json' } })).default, naam);
registerTab({ id: 'zoek', view: () => '', order: 1, adres: { pad: '' } });

const LAURA = { id: 'acc-1', gebruikersnaam: 'laura', weergavenaam: 'Laura', openbaar: true, code: 'kx4p7tqm' };
const html = () => $('#panel').innerHTML, wacht = (ms = 10) => new Promise(r => setTimeout(r, ms));
/** De keuzes van een pagina: [naam, staat hij aan]. */
const keuzes = () => html().split('role="radio" ').slice(1).map(s => [s.match(/irnaam">([^<]*)/)[1], /aria-checked="true"/.test(s.split('>')[0])]);
async function open(id, { profiel = LAURA, geblokkeerd = [], stuk = false } = {}) {
  closeSheet(); vergeetProfiel(); vergeetMijnProfiel(); V.vergeetVrienden?.(); Object.assign(server, { profiel, geblokkeerd, stuk }); show({ k: 'instelling', id }); await wacht();
}

before(async () => { await store.init(); mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: 'laura@test.invalid' })); await store.wisselNaar('acc-1') });
beforeEach(() => { flags.reviews = false });

test('wie ziet je films: twee keuzes met een vinkje bij wat het nu is', async () => {
  await open('zichtbaar'); assert.deepEqual(keuzes(), [['Iedereen', true], ['Alleen vrienden', false]]); assert.match(html(), /Je kijklijst zien alleen je vrienden\./); assert.doesNotMatch(html(), /reviews/, 'openbare reviews bestaan nog niet');
  await open('zichtbaar', { profiel: { ...LAURA, openbaar: false } }); assert.deepEqual(keuzes(), [['Iedereen', false], ['Alleen vrienden', true]]);
  flags.reviews = true; keepTop(); assert.match(html(), /openbare reviews/);
});

test('is je profiel nog niet opgehaald, of lukt dat niet, dan staat er wat er is. Zonder profiel kun je er een maken', async () => {
  await open('zichtbaar', { stuk: true }); assert.deepEqual(keuzes(), []); assert.match(html(), /data-act="profielOpnieuw"/); assert.ok(html().includes(t('mijnprofiel.fout.server')));
  await open('code', { stuk: true }); assert.doesNotMatch(html(), /icode/); assert.match(html(), /data-act="profielOpnieuw"/);
  await open('code', { profiel: null }); assert.match(html(), /class="btn pri" data-act="profielMaken"/); assert.doesNotMatch(html(), /data-act="profielDeel"/);
});

test('jouw code staat er groot, en een nieuwe vraagt de app eerst', async () => {
  await open('code'); assert.match(html(), /class="icode"><span>KX4P-7TQM</); assert.match(html(), /class="btn pri metteken" data-act="profielDeel"/); assert.match(html(), />Nieuwe code</);
  topS().codeBevestig = true; keepTop(); assert.match(html(), />Ja, mijn oude code mag weg</); assert.match(html(), />KX4P-7TQM</, 'tot je dat doet blijft hij gelden');
});

test('wie je blokkeerde: het aantal, en de namen zodra je uitklapt. Blokkeerde je niemand, dan valt er niets te tikken', async () => {
  const mensen = [{ gebruikersnaam: 'daan', weergavenaam: 'Daan <3' }, { gebruikersnaam: 'mees', weergavenaam: 'Mees' }];
  await open('zichtbaar', { geblokkeerd: mensen }); assert.match(html(), /irwaarde">2</); assert.match(html(), /data-act="blokOpen" aria-expanded="false"/); assert.match(html(), /Daan &lt;3/); assert.match(html(), /aria-label="Mees deblokkeren"/);
  topS().blokOpen = true; keepTop(); assert.match(html(), /data-act="blokOpen" aria-expanded="true"/);
  topS().blokNog = V.bekendeGeblokkeerden(); await V.deblokkeer('daan'); keepTop(); assert.match(html(), /data-vr-weer="daan"><span>Mag weer</, 'hij staat er nog even, met wat er gebeurde'); assert.match(html(), /data-vr-deblok="mees"/);
  topS().blokNog = null; keepTop(); assert.doesNotMatch(html(), /Daan/); assert.match(html(), /irwaarde">1</);
  await open('zichtbaar'); assert.match(html(), /<div class="irij" ><span class="iricoon">/); assert.match(html(), /irwaarde">Niemand</); assert.doesNotMatch(html(), /blokOpen/);
});

test('meldingen: twee schakelaars, en rechts op de lijst of je er krijgt. Uitgezet in iOS, dan staat er waar je ze aanzet', () => {
  assert.equal(kanMelden(), false, 'in een browser kan het niet'); assert.equal(herinnerRegel.teZien(), false);
  const was = herinner.staat; let staat = { opgeven: false, meedoen: true, magNiet: false }; herinner.staat = () => staat;
  try {
    assert.equal(herinnerRegel.waarde(), 'Filmquiz'); const p = herinnerRegel.pagina(); assert.match(p, /aria-checked="false" data-quiz-meld="opgeven"/); assert.match(p, /aria-checked="true" data-quiz-meld="meedoen"/); assert.match(p, /een dag en een kwartier van tevoren/);
    staat = { opgeven: false, meedoen: false, magNiet: false }; assert.equal(herinnerRegel.waarde(), 'Uit');
    staat = { opgeven: false, meedoen: true, magNiet: true }; assert.equal(herinnerRegel.waarde(), 'Uit'); assert.ok(herinnerRegel.pagina().includes(t('quiz.herinner.magNiet')));
  } finally { herinner.staat = was }
});
