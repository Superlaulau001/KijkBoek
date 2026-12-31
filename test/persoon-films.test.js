// De pagina van een maker (features/persoon): ook wie alleen schrijft of produceert heeft films (keuring 29 december 2026, nummer 35), en een film die jij zag staat bij
// 'Jouw films', ook als hij of zij daar niet bij de eerste tien namen hoort (nummer 36). Met een nagemaakte server; alle namen zijn verzonnen.
import './hulp/zonder-toeval.js';
import { mem } from './hulp/browser.js';
import { test, mock, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
mock.timers.enable({ apis: ['setInterval'] });
Object.assign(globalThis, { window: globalThis, screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 844, addEventListener() {} });
document.querySelector('#sheet').hidden = true; mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: '' }));
const { flags } = await import('../src/flags.js'); Object.assign(flags, { accounts: true, tmdbServer: true });
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js'); zetClientVoorTest({ auth: { getSession: async () => ({ data: { session: { access_token: 'tok' } } }) } });
let werk = { cast: [], crew: [] }, stuk = false, los = null;
globalThis.fetch = async (url, opt) => {
  const l = JSON.parse(opt.body).verzoeken; if (los && l.some(v => /credits/.test(v.pad))) await los.p;
  return new Response(JSON.stringify({ antwoorden: l.map(v => stuk ? { status: 503, fout: 'tmdb' } : { status: 200, at: Date.now(), data: /credits/.test(v.pad) ? structuredClone(werk) : { id: +v.pad.split('/')[2], title: 'x' } }) }), { status: 200 });
};
const { store } = await import('../src/core/store/index.js'), { META } = await import('../src/core/tmdb/meta.js'), { S } = await import('../src/core/shell.js'); await store.init();
const { addTexts } = await import('../src/core/i18n/index.js'); addTexts('nl', { regie: 'Regie', acteur: 'Acteur' }, 'film'); await import('../src/features/persoon/index.js');
const { openPerson } = await import('../src/features/persoon/actions.js'), { closeSheet } = await import('../src/core/sheets.js'), { dispatch } = await import('../src/core/actions.js');
const wacht = (ms = 30) => new Promise(r => setTimeout(r, ms)), pagina = () => (document.querySelector('#pbody').innerHTML || document.querySelector('#panel').innerHTML.split('id="pbody">')[1]);
const film = (id, title, o = {}) => ({ id, title, release_date: '2014-11-05', poster_path: '/p.jpg', vote_count: 900, popularity: 50, adult: false, ...o });
/** Wat er staat, per kop: { 'Jouw films': ['Titel | regel eronder', …], … }; en de losse zinnen onder 'zin'. */
function staat() {
  const uit = { zin: [...pagina().matchAll(/<p class="small[^>]*>([\s\S]*?)<\/p>/g)].map(x => x[1].replace(/<svg[\s\S]*?<\/svg>|<[^>]+>/g, '').trim()) };
  for (const deel of pagina().split('<h').slice(1)) { const kop = /^\d[^>]*>([^<]*)/.exec(deel)[1]; uit[kop] = [...deel.matchAll(/<li[\s\S]*?<\/li>/g)].map(([r]) => r.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, '|').split('|').map(x => x.trim()).filter(x => x && !/^\d,\d/.test(x)).slice(0, 2).join(' | ')) }
  return uit;
}
const gezien = (id, t, rating = 80) => store.films.put({ key: 'm' + id, id, t, custom: false, rating, watch: false, logs: [{ d: '2026-12-01', r: rating, rev: '', at: Date.now() }] });
const vol = (id, t, cast = [], dir = []) => META.set(id, { id, t, ot: t, y: '2014', p: '/p.jpg', b: '', at: Date.now(), full: 1, dir, cast, rec: [], wp: { flat: [], free: [], rent: [], buy: [] }, wpr: 'NL' });
const open = async (id, naam) => { document.querySelector('#pbody').innerHTML = ''; document.querySelector('#pbody').__kbHtml = null; openPerson(id, naam) };
beforeEach(async () => { closeSheet(); await store.wisAlles(); stuk = false; los = null });

test('iemand die alleen schrijft of produceert: zijn films staan er, met wat hij deed, en jouw film staat bij Jouw films', async () => {
  werk = { cast: [], crew: [film(101, 'Grote Film', { department: 'Production', job: 'Producer', popularity: 90 }), film(102, 'Boekfilm', { department: 'Writing', job: 'Novel' }), film(103, 'Eigen Werk', { department: 'Writing', job: 'Screenplay' }),
    film(103, 'Eigen Werk', { department: 'Production', job: 'Producer' }), film(104, 'Iets met licht', { department: 'Lighting', job: 'Gaffer' }), film(105, 'Bijna niemand zag dit', { department: 'Writing', job: 'Writer', vote_count: 3 })] };
  await gezien(102, 'Boekfilm'); vol(102, 'Boekfilm'); await open(501, 'Peter Pen'); await wacht();
  assert.deepEqual(staat(), { zin: [], 'Jouw films': ['Boekfilm | 2014, schrijver'], 'Andere films': ['Grote Film | 2014, productie', 'Eigen Werk | 2014, schrijver'] });
});
test('een kleine rol, buiten de eerste tien namen: jouw film staat bij Jouw films, en niet nog eens bij Andere films', async () => {
  werk = { crew: [], cast: [film(201, 'Ensemblefilm', { character: 'Ober' }), film(202, 'Nog Een')] };
  await gezien(201, 'Ensemblefilm', 90); vol(201, 'Ensemblefilm', Array.from({ length: 10 }, (_, i) => [600 + i, 'Speler ' + i, 'Rol ' + i, ''])); await open(502, 'Bijrol Bert'); await wacht();
  assert.deepEqual(staat(), { zin: [], 'Jouw films': ['Ensemblefilm | 2014, Ober'], 'Andere films': ['Nog Een | 2014, acteur'] });
});
test('zolang de app het niet weet, zegt hij niet dat je nog niets van iemand zag; lukt het laden niet, dan ook niet', async () => {
  werk = { crew: [], cast: [film(301, 'Verstopt', { character: 'Buurman' })] }; await gezien(301, 'Verstopt'); vol(301, 'Verstopt');
  los = {}; los.p = new Promise(r => { los.klaar = r }); await open(503, 'Stille Sanne'); await wacht(); assert.deepEqual(staat(), { zin: ['Films laden…'] });
  los.klaar(); await wacht(); assert.deepEqual(staat(), { zin: [], 'Jouw films': ['Verstopt | 2014, Buurman'] }); closeSheet();
  stuk = true; await open(504, 'Pech Petra'); await wacht(); assert.deepEqual(staat(), { zin: ['De films laden lukt nu niet.'] }); stuk = false; werk = { crew: [], cast: [film(302, 'Ongezien', { character: 'Heks' })] };
  dispatch('popnieuw'); await wacht(); assert.deepEqual(staat(), { zin: ['Je hebt nog geen films van deze persoon gelogd.'], 'Jouw films': [], 'Andere films': ['Ongezien | 2014, Heks'] });
});
test('open je iemand vanuit Zoeken, dan staat de foto er meteen, en met een hartje bewaar je die mee (keuring van 29 december 2026, 74)', async () => {
  werk = { cast: [], crew: [] }; const { handle } = await import('../src/core/actions.js'), kop = () => /<span class="ph">(.*?)<\/span>/.exec(document.querySelector('#panel').innerHTML)[1], tik = dataset => handle({ dataset, getAttribute: () => null });
  tik({ person: '506', pname: 'Fleur Foto', pfoto: '/fleur.jpg' }); await wacht(); assert.match(kop(), /<img src="[^"]*\/w185\/fleur\.jpg"/);
  dispatch('plike'); assert.equal(store.prefs.get('mensen', [])[0].ph, '/fleur.jpg'); assert.match(kop(), /fleur\.jpg/); closeSheet(); await wacht();
  tik({ person: '507', pname: 'Zonder Foto' }); await wacht(); assert.equal(kop(), '');
});
test('een regisseur die ook veel produceert: eerst wat hij zelf maakte of speelde, dan pas de rest', async () => {
  werk = { cast: [film(403, 'Als Zichzelf', { character: 'Self', popularity: 1 })], crew: [film(401, 'Zijn Film', { department: 'Directing', job: 'Director', popularity: 5 }), film(401, 'Zijn Film', { department: 'Writing', job: 'Writer' }),
    film(402, 'Kaskraker', { department: 'Production', job: 'Executive Producer', popularity: 999 }), film(404, 'Oude Hit', { department: 'Production', job: 'Producer' }), film(405, 'Mijn Lieveling', { department: 'Directing', job: 'Director' })] };
  await gezien(404, 'Oude Hit', 100); await gezien(405, 'Mijn Lieveling', 60); vol(404, 'Oude Hit'); vol(405, 'Mijn Lieveling', [], [[505, 'Rita Regie', '']]); await open(505, 'Rita Regie'); assert.deepEqual(staat()['Jouw films'], ['Mijn Lieveling | 2014, regie']); await wacht();
  assert.deepEqual(staat(), { zin: [], 'Jouw films': ['Mijn Lieveling | 2014, regie', 'Oude Hit | 2014, productie'], 'Andere films': ['Zijn Film | 2014, regie', 'Als Zichzelf | 2014, Self', 'Kaskraker | 2014, productie'] });
  assert.ok(S.docs.size >= 2);
});
