// 'Je films en gegevens', 'Opnieuw beginnen' en 'Account' in Instellingen (flags.instellingenLijst): staat alles op je account, vertelt het venster precies wat er
// weggaat, en blijft wat het belooft. Met een nep-Supabase en de nep-server: geen netwerk, geen echt account.
import { mem } from './hulp/browser.js';
import './hulp/verhuizen.js';
import { test, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { nepServer } from './hulp/nepserver.js';

globalThis.matchMedia = vraag => ({ matches: /reduced-motion/.test(vraag) });   // zonder beweging: het scherm staat er meteen
Object.assign(globalThis, { screen: { width: 390, height: 844 }, window: globalThis, innerWidth: 390, innerHeight: 844, addEventListener() {}, removeEventListener() {}, CSS: { escape: s => s }, getComputedStyle: () => ({ getPropertyValue: () => '' }) });
const $ = s => document.querySelector(s); $('#sheet').hidden = true; $('#poort').hidden = true;
globalThis.fetch = async () => { throw new TypeError('geen netwerk in een test') };
const { flags } = await import('../src/flags.js'); Object.assign(flags, { accounts: true, vrienden: true, vriendenDemo: false, meten: false, devBackup: false, goud: false, overzetten: false, profielSync: true });
const { store } = await import('../src/core/store/index.js'), sessie = await import('../src/core/sessie.js'), S = await import('../src/core/sheets.js'), { registerTab } = await import('../src/core/router.js');
await import('../src/features/instellingen/index.js'); await import('../src/features/import/index.js'); await import('../src/features/account/index.js');
const { dispatch } = await import('../src/core/actions.js'), { t } = await import('../src/core/i18n/index.js'), { SERV, setServ } = await import('../src/core/diensten.js');
const { beginOpnieuw } = await import('../src/features/instellingen/opnieuw.js'), { metBezig } = await import('../src/features/instellingen/logic.js'), L = await import('../src/features/account/logic.js');
const { bijWachten } = await import('../src/core/wachten.js');
for (const id of ['zoek', 'profiel']) registerTab({ id, view: () => '', order: 1, adres: { pad: id } });

const server = nepServer({ user_id: 'acc-1' }), verwijderd = [];
const nepSb = {
  geefClient: () => ({ from: () => ({ select: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }), rpc: async () => ({ data: [], error: null }) }),
  bijAfgemeld: () => () => {}, ruimSessie() {}, bestaatNog: async () => true, sessieVan: async () => ({ id: 'acc-1' }), logUit: async () => ({ ok: true }),
  async verwijderAccount() { verwijderd.push(sessie.ingelogd()?.id); return { fout: 'offline' } }, accountInfo: async () => null
};
let elders = 0; bijWachten({ tel: () => elders, stuur: () => {}, waarom: () => (elders ? 'Het gaat om je foto.' : '') });
const html = () => $('#panel').innerHTML, wacht = (ms = 10) => new Promise(r => setTimeout(r, ms)), kaal = () => html().replace(/<svg.*?<\/svg>/g, '').replace(/<[^>]+>/g, '|').replace(/\s*\|[\s|]*/g, '|').replace(/^\||\|$/g, '');
const film = (id, meer) => store.films.put({ key: 'm' + id, id, t: 'Film ' + id, custom: false, rating: 80, watch: false, logs: [{ d: '2026-12-01', r: 80, rev: '', at: id }], ...meer });
const lijst = naam => store.lists.put({ id: crypto.randomUUID(), name: naam, items: [], upd: 1 }), JIJ = { profielnaam: 'Noor', profielzin: 'Altijd de late voorstelling.', profielfoto: 'data:image/webp;base64,AAAA' };
const vul = async () => { for (const id of [1, 2, 3]) await film(id); await film(4, { rating: null, watch: true, logs: [] }); await lijst('Zomer'); for (const [k, v] of Object.entries(JIJ)) await store.prefs.set(k, v); setServ([8, 337]); await store.prefs.set('mensen', [{ id: 5, n: 'Maker 5' }]); await wacht(); await store.syncNu() };
const jij = () => Object.fromEntries(Object.keys(JIJ).map(k => [k, store.prefs.get(k, '')])), opServer = () => Object.fromEntries([...server.tabellen.voorkeuren.values()].filter(v => !v.deleted_at).map(v => [v.name, v.value]));
const pagina = id => { S.closeSheet(); S.show({ k: 'instelling', id }) };
/** Twee keer tikken zoals een mens: de tweede tik komt na de bedenktijd. */
const tweeKeer = async act => { dispatch(act); await wacht(650); dispatch(act); await wacht(30) };

before(async () => { await store.init(); mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: 'noor@test.invalid' })); await sessie.startSessie({ laad: async () => nepSb, server: () => server }); await store.syncNu() });
beforeEach(async () => { elders = 0; server.zetOffline(false); server.weiger(null); S.closeSheet(); await sessie.wisAllesAccount(); SERV.clear(); $('#toast').textContent = '' });

test('je films en gegevens: wat er staat, en dat het veilig op je account staat. Wat je niet hebt, noemt hij niet', async () => {
  pagina('films'); assert.match(kaal(), /Alles staat veilig op je account\|Er staat nog niets in\./);
  await film(8, { rating: null, logs: [], fav: 1 }); await store.syncNu(); S.keepTop(); assert.match(kaal(), /Alles staat veilig op je account\|1 favoriete film\.\|/, 'je zette er een op je pas, en verder nog niets');
  await film(1); await store.syncNu(); pagina('films'); assert.match(kaal(), /Alles staat veilig op je account\|1 film en 1 keer gekeken\.\|/);
  await vul(); pagina('films'); assert.match(kaal(), /\|3 films, 3 keer gekeken, 1 film op je kijklijst en 1 lijst\.\|/);
  assert.deepEqual([...html().matchAll(/data-act="(\w+)"/g)].map(m => m[1]).filter(a => !['back', 'close'].includes(a)), ['lbStart', 'mijnGegevens', 'opnieuwBeginnen']);
});

test('nog niet alles op je account: hoeveel er wacht. Wacht er alleen iets anders dan je films, dan staat er dat je films er wel zijn', async () => {
  server.zetOffline(true); await film(1); await film(2); pagina('films'); assert.match(kaal(), /\|4 wijzigingen staan nog niet op je account\|Die gaan vanzelf mee zodra je internet hebt\.\|2 films/); assert.doesNotMatch(html(), /irstand[^>]*>\s*<svg[^>]*class="[^"]*\baf\b/);
  server.zetOffline(false); await store.syncNu(); S.keepTop(); assert.match(kaal(), /Alles staat veilig op je account/);
  elders = 1; S.keepTop(); assert.match(kaal(), /\|Je films staan veilig op je account\|2 films en 2 keer gekeken\.\|1 wijziging staat nog niet op je account\. Het gaat om je foto\.\|/);
});

test('weigert de server iets, dan staat er waarom, en pas na een tweede tik gooit de app het weg', async () => {
  server.weiger((tabel, r) => (r.key === 'm9' ? '23514' : null)); await film(9); await store.syncNu(); pagina('films');
  assert.ok(kaal().includes(t('account.geweigerd', { n: 1 }))); assert.match(kaal(), /\|Wijziging weggooien\|/); await tweeKeer('geweigerdWeg'); assert.equal(store.status().geweigerd, 0); assert.match(kaal(), /Alles staat veilig/);
});

test('mijn gegevens downloaden: de regel zegt hoe ver het is, en in een venster dat wist staat dezelfde knop', async () => {
  await vul(); pagina('films'); assert.match(kaal(), /\|Mijn gegevens downloaden\|/); let los; const klaar = metBezig('downloaden', S.keepTop, () => new Promise(r => { los = r })); assert.match(kaal(), /\|Gegevens ophalen…\|/); assert.match(html(), /data-act="mijnGegevens"[^>]*aria-busy="true"/); los(); await klaar;
  L.P.bewaard = true; S.keepTop(); assert.match(kaal(), /\|Bewaard\|/); L.P.bewaard = false; L.legKlaar({ blob: 1 }); S.keepTop(); assert.match(kaal(), new RegExp(`\\|${t('account.downloadKlaar')}\\|`)); L.legKlaar(null);
  dispatch('opnieuwBeginnen'); assert.match(html(), /<button class="btn[^"]*" data-act="mijnGegevens"[^>]*>Eerst mijn gegevens downloaden</);
});

test('opnieuw beginnen: het venster zegt wat er weggaat en wat er blijft, en noemt alleen wat er is', async () => {
  const venster = () => { S.closeSheet(); dispatch('opnieuwBeginnen'); return kaal() };
  assert.match(venster(), /Opnieuw beginnen\?\|Dit gaat weg\|[^|]*\|Je kijklijst\|Dit blijft\|Je account en je vrienden\|/); assert.doesNotMatch(venster(), /\b0 /, 'geen "0 films"');
  await vul(); assert.match(venster(), /\|3 films, met je sterren en je dagboek\|Je kijklijst en 1 lijst\|Je favoriete makers\|Dit blijft\|Je account, je naam, je foto en je vrienden\|Dit kan niet terug\. Het geldt ook voor je andere toestellen\.\|/);
  flags.vrienden = false; assert.match(venster(), /\|Je account, je naam en je foto\|/); flags.vrienden = true;
});

test('opnieuw beginnen: pas na een tweede tik, en dan zijn je films weg en je naam, zin, foto en diensten niet', async () => {
  await vul(); pagina('films'); dispatch('opnieuwBeginnen'); dispatch('wipe'); assert.match(kaal(), /\|Tik nog een keer\|/); dispatch('wipe'); await wacht(20); assert.equal(store.films.all().length, 4, 'een dubbeltik telt niet');
  await wacht(650); dispatch('wipe'); assert.match(kaal(), /\|Bezig met wissen…\|/); await wacht(60); assert.equal(S.topS().k, 'instelling', 'het venster is dicht, je staat weer op de pagina');
  assert.deepEqual([store.films.all().length, store.lists.all().length, store.prefs.get('mensen', [])], [0, 0, []]); assert.deepEqual(jij(), JIJ); assert.deepEqual([...SERV], [8, 337]);
  await store.syncNu(); assert.equal(server.tabellen.films.size, 0); const daar = opServer(); assert.deepEqual([daar.profielnaam, daar.profielzin, daar.profielfoto, daar.diensten, daar.mensen], [JIJ.profielnaam, JIJ.profielzin, JIJ.profielfoto, [8, 337], undefined], 'ook op je andere toestellen');
});

test('lukt wissen niet, dan is er niets weg. Is het niet zeker en blijkt het later wel gelukt, dan komen je naam en foto alsnog terug', async () => {
  await vul(); server.zetOffline(true); assert.ok((await beginOpnieuw()).fout); assert.equal(store.films.all().length, 4); assert.deepEqual(jij(), JIJ); server.zetOffline(false); await store.syncNu();
  const { wisAlles, stand, overzicht } = server; server.wisAlles = async () => { await wisAlles(); server.stand = server.overzicht = async () => { throw new TypeError('Load failed') }; throw new TypeError('Load failed') };
  try { assert.deepEqual(await beginOpnieuw(), { fout: 'onzeker' }) } finally { Object.assign(server, { wisAlles, stand, overzicht }) }
  assert.equal(server.tabellen.voorkeuren.size, 0); await store.syncNu(); await wacht(30); assert.equal(store.films.all().length, 0); assert.deepEqual(jij(), JIJ); await store.syncNu(); assert.equal(opServer().profielnaam, 'Noor');
});

test('account: je adres, en onderaan verwijderen, met een eigen venster dat eerst vraagt', async () => {
  pagina('account'); assert.match(kaal(), /Account\|E-mailadres\|noor@test\.invalid\|Wachtwoord veranderen\|Account verwijderen\|Je account en alles wat erin staat$/); assert.doesNotMatch(html(), /opnieuwBeginnen|data-act="wipe"/, 'opnieuw beginnen staat op een andere pagina');
  dispatch('accountWeg'); assert.match(kaal(), /Account verwijderen\?\|Dit gaat weg\|Je account en je vrienden\|Al je films, sterren en lijsten\|Dit kan niet terug\. Je kunt daarna wel een nieuw account maken\./); assert.doesNotMatch(kaal(), /Dit blijft/);
  dispatch('accountVerwijderen'); assert.match(kaal(), /\|Tik nog een keer\|/); await wacht(20); assert.deepEqual(verwijderd, []); await wacht(650); dispatch('accountVerwijderen'); await wacht(30);
  assert.deepEqual(verwijderd, ['acc-1']); assert.equal(S.topS().k, 'accountWeg', 'mislukt: je blijft waar je was'); assert.match(kaal(), /\|Account verwijderen\|/); assert.equal($('#toast').textContent, t('account.verwijderFout.mislukt'));
});
