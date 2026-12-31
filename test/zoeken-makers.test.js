// Regisseurs, acteurs en studio's zoeken (features/zoeken: makers.js, makers-logic.js en makers-screen.js): wie we laten zien, hoe er gezocht wordt, en wat er staat.
// Hoe het voelt (tikken, een studio openen en weer terug) staat in een echte Chrome: tools/rooktest/zoeken.mjs. Nep-server, geen netwerk; de namen zijn verzonnen.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { mem } from './hulp/browser.js';
const { flags } = await import('../src/flags.js');
flags.accounts = true; flags.tmdbServer = true; mem.set('kb-account', JSON.stringify({ id: 'acc-1', email: '' }));
const { zetClientVoorTest } = await import('../src/core/auth/supabase.js');
zetClientVoorTest({ auth: { getSession: async () => ({ data: { session: { access_token: 'tok-1' } } }) } });

const film = (title, vote_count = 900) => ({ media_type: 'movie', title, vote_count }), serie = (name, vote_count = 900) => ({ media_type: 'tv', name, vote_count });
const mens = (id, name, vak, known_for, rest) => ({ id, name, known_for_department: vak, known_for, ...rest });
const MENSEN = [mens(1, 'Yara Winter', 'Directing', [film('Cactusfeest'), film('Mevrouw Okapi'), film('Maanpost')], { profile_path: '/yara.jpg' }), mens(2, 'Yann Vos', 'Acting', [film('Dubbel zes')])];
const BEDRIJVEN = [{ id: 71, name: 'Yara & Zus', origin_country: 'DK' }, { id: 72, name: 'Yarrow Films', logo_path: '/y.png', origin_country: '' }];
let antwoord, bundels = [];   // antwoord: wat elk pad teruggeeft (null = dat deel mislukt), of 'storing'. bundels: wat er naar de server ging, per verzoek
globalThis.fetch = async (url, opt = {}) => {
  const { verzoeken } = JSON.parse(opt.body); bundels.push(verzoeken.map(v => `${v.pad}?${v.params.query}`));
  if (antwoord === 'storing') return new Response('{"fout":"druk"}', { status: 503 });
  return new Response(JSON.stringify({ antwoorden: verzoeken.map(v => { const results = antwoord[v.pad]; return results ? { status: 200, data: { results }, at: Date.now() } : { status: 500, fout: 'stuk' } }) }), { status: 200 });
};
Object.defineProperty(globalThis.navigator, 'onLine', { value: true, configurable: true, writable: true });

const { S } = await import('../src/core/shell.js'), { setSetting } = await import('../src/core/settings.js'), { addTexts } = await import('../src/core/i18n/index.js');
for (const naam of ['zoeken', 'film']) for (const taal of ['nl', 'en']) addTexts(taal, (await import(`../src/features/${naam}/${taal}.json`, { with: { type: 'json' } })).default, naam);
const { alleMakers, studiosVan, bedoeldeStudios, MAX_STUDIOS } = await import('../src/features/zoeken/makers.js'), { OPNIEUW_NA, PAUZE } = await import('../src/features/zoeken/titels.js');
const { zoekMakers, zorgVoorMakers, makersOpnieuw, makerStand, _wis } = await import('../src/features/zoeken/makers-logic.js'), { makersUit } = await import('../src/features/zoeken/makers-screen.js');

const goed = { '/search/person': MENSEN, '/search/company': BEDRIJVEN };
beforeEach(() => { _wis(); bundels = []; antwoord = goed; navigator.onLine = true; Object.assign(S, { q: '', zoekIn: 'makers' }); setSetting('taal', 'nl') });
const wacht = ms => new Promise(r => setTimeout(r, ms));
/** Zoeken op q, tot het antwoord (of de fout) er is. */
const zoek = (q, fn = zoekMakers) => new Promise((klaar, mis) => { setTimeout(() => mis(new Error('duurde te lang: ' + q)), 3000).unref(); fn(q, klaar, true) });
const namen = l => l.map(x => x.naam), stand = q => { const { mensen, studios, ...rest } = makerStand(q); return [namen(mensen), namen(studios), rest] };
/** Alleen de woorden. Een vakje dat niet is ingevuld of een sleutel zonder tekst hoort nooit in beeld. */
const tekst = html => { const t = html.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<(span|div)[^>]*aria-hidden="true"[^>]*>[\s\S]*?<\/\1>/g, '').replace(/<(?!\/?(span|b|i)\b)[^>]+>/g, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(); assert.doesNotMatch(t, /\{\w+\}|undefined|NaN|\[object|(zoeken|film|ui)\.\w/); return t.replaceAll('&amp;', '&') };
const uit = q => { S.q = q; return makersUit() };

test('wie er meedoet: iedereen van wie de persoonspagina iets kan laten zien, in de volgorde van TMDB', () => {
  const m = alleMakers([
    mens(1, 'Regisseur', 'Directing', [film('Een'), film('Twee'), film('Drie')], { profile_path: '/r.jpg' }), mens(2, 'Schrijver', 'Writing', [film('Een', 21)]), mens(3, 'Serieheld', 'Acting', [serie('Lang')]),
    mens(4, 'Naamgenoot', 'Acting', [film('Zelden gezien', 20)]), mens(5, 'Zonder films', 'Directing', []), mens(6, 'Schrijft series', 'Writing', [serie('Lang')]),
    mens(7, 'Cameraman', 'Camera', [film('Een')]), mens(8, 'Niet voor hier', 'Acting', [film('Een')], { adult: true }), mens(9, 'Gemengd', 'Acting', [{ ...film('Niet voor hier'), adult: true }, film('Een')]), null, {}
  ]);
  assert.deepEqual(m.map(x => [x.naam, x.soort, x.films]), [['Regisseur', 'regie', ['Een', 'Twee']], ['Schrijver', 'anders', ['Een']], ['Serieheld', 'acteur', []], ['Gemengd', 'acteur', ['Een']]]);
  assert.deepEqual([m[0].foto, m[1].foto], ['/r.jpg', '']); assert.deepEqual(alleMakers(undefined), []);
});

test("studio's: eerst onze eigen lijst, dan die met een logo, elke naam één keer, en niet te veel", () => {
  const s = (id, name, logo_path = '', origin_country = '') => ({ id, name, logo_path, origin_country });
  assert.deepEqual(studiosVan([s(900, 'A24', '/ander.png'), s(41077, 'A24', '/a24.png', 'US')], 'a24'), [{ id: 41077, naam: 'A24', land: 'US', vast: true }], 'een ander bedrijf met dezelfde naam doet niet mee');
  assert.deepEqual(namen(studiosVan([s(1, 'Klein Licht'), s(2, 'Groot Licht', '/l.png'), s(3, 'klein licht'), s(4, ''), null], 'licht')), ['Groot Licht', 'Klein Licht']);
  assert.deepEqual(namen(studiosVan(undefined, 'pix')), ['Pixar'], 'een bekende studio staat er al vóór het antwoord'); assert.deepEqual(studiosVan([s(1, 'Iets')], ' '), []); assert.deepEqual(studiosVan([], '!!'), []);
  assert.equal(studiosVan(Array.from({ length: 20 }, (_, i) => s(i + 1, 'Licht ' + i)), 'licht').length, MAX_STUDIOS);
  const bekend = q => namen(studiosVan([], q)); assert.deepEqual([bekend('pi'), bekend('bros'), bekend('warner bros'), bekend('disney pict'), bekend('studio'), bekend('ghib')], [['Pixar'], [], ['Warner Bros. Pictures'], ['Walt Disney Pictures'], ['Studio Ghibli'], ['Studio Ghibli']], "een gewoon woord als 'Pictures' telt niet op zichzelf");
  assert.deepEqual(bedoeldeStudios([{ naam: 'Pixar', vast: true }, { naam: 'Yara & Zus' }, { naam: 'Yara' }], 'yara').map(namen), [['Pixar', 'Yara'], ['Yara & Zus']]); assert.deepEqual(bedoeldeStudios([], ''), [[], []]);
});

test("typen: na de pauze één verzoek met twee vragen, en daarna staat het in het geheugen", async () => {
  let klaar = 0; for (const q of ['y', 'ya', 'Yar ']) zoekMakers(q, () => klaar++); assert.deepEqual(stand('yar'), [[], [], { klaar: false }], 'nog geen "niets gevonden"'); await wacht(PAUZE / 2); assert.deepEqual(bundels, []);
  await wacht(PAUZE); assert.deepEqual([klaar, bundels], [1, [['/search/person?yar', '/search/company?yar']]]); assert.deepEqual(stand('YAR'), [['Yara Winter', 'Yann Vos'], ['Yarrow Films', 'Yara & Zus'], { klaar: true }]);
  zoekMakers('yar', () => klaar++, true); zorgVoorMakers('yar', () => klaar++); await wacht(20); assert.deepEqual([klaar, bundels.length], [1, 1], 'terug-wissen vraagt niets');
  assert.deepEqual(stand('yara'), [['Yara Winter'], ['Yara & Zus'], { klaar: false }], 'verder typen: wat nog past blijft staan');
});

test('één letter is te kort, maar een bekende studio staat er wel al', async () => {
  zoekMakers('p', () => assert.fail('er is niets te melden'), true); zorgVoorMakers('p', () => assert.fail()); await wacht(20); assert.deepEqual([bundels, stand('p')], [[], [[], ['Pixar', 'Paramount Pictures'], { klaar: true, kort: true }]]);
  assert.deepEqual(stand('  '), [[], [], { klaar: true, kort: true }]);
});

test("mislukt het deel met de studio's, dan staan de mensen er gewoon. Mislukt alles, dan een melding, en 'Opnieuw' doet het weer", async () => {
  antwoord = { ...goed, '/search/company': null }; await zoek('yara'); assert.deepEqual(stand('yara'), [['Yara Winter', 'Yann Vos'], [], { klaar: true }]);
  antwoord = { ...goed, '/search/person': null }; await zoek('pixar'); assert.deepEqual(stand('pixar'), [[], ['Pixar'], { klaar: true, fout: true }]);
  antwoord = 'storing'; await zoek('yann'); assert.deepEqual(stand('yann'), [['Yann Vos'], [], { klaar: true, fout: true }], 'wat al binnen was en past, staat er nog');
  const n = bundels.length; zorgVoorMakers('yann', () => {}); await wacht(20); assert.equal(bundels.length, n, 'niet meteen vanzelf opnieuw: dat zou een kringetje worden');
  antwoord = goed; await new Promise(r => { let k = 0; makersOpnieuw('yann', () => { if (++k === 2) r() }) }); assert.deepEqual(stand('yann')[2], { klaar: true });
});

test("vond hij niemand en lukte alleen het deel met de studio's niet, dan staat er niet 'Niets gevonden', en daarna vindt hij de studio gewoon (keuring van 29 december 2026, 73)", async t => {
  const half = { '/search/person': [], '/search/company': null }, heel = { ...half, '/search/company': [{ id: 81, name: 'Tekenzolder', origin_country: 'IE' }] };
  antwoord = half; await zoek('tekenzolder'); let u = uit('tekenzolder'); assert.match(tekst(u.html), /^Zoeken lukte even niet\./); assert.match(u.html, /data-act="zoekopnieuw"/); const n = bundels.length;
  antwoord = heel; zorgVoorMakers('tekenzolder', () => {}); await wacht(20); assert.equal(bundels.length, n, 'niet meteen vanzelf');
  await new Promise(r => { let k = 0; makersOpnieuw('tekenzolder', () => { if (++k === 2) r() }) }); assert.deepEqual(stand('tekenzolder'), [[], ['Tekenzolder'], { klaar: true }]);
  antwoord = { ...goed, '/search/company': null }; await zoek('yarrow'); assert.deepEqual(stand('yarrow'), [['Yara Winter', 'Yann Vos'], [], { klaar: true }], 'er staat al iets: dan geen melding');
  const nu = Date.now(); t.mock.method(Date, 'now', () => nu + OPNIEUW_NA + 1); antwoord = goed; await zoek('yarrow', zorgVoorMakers); assert.deepEqual(stand('yarrow')[1], ['Yarrow Films', 'Yara & Zus'], 'even later zoekt hij het vanzelf nog eens');
});

test("zonder internet wordt er niet gezocht, en staan alleen de bekende studio's er. Weer internet: vanzelf verder", async () => {
  navigator.onLine = false; zoekMakers('neon', () => assert.fail(), true); await wacht(20); assert.deepEqual([bundels, stand('neon')], [[], [[], ['Neon'], { klaar: true, offline: true }]]);
  assert.equal(tekst(uit('neon').html), 'Studio’s Neon Studio Geen internet.'); assert.equal(makersUit().zeg, 'Geen internet.'); navigator.onLine = true; await zoek('neon', zorgVoorMakers); assert.deepEqual(stand('neon')[2], { klaar: true });
});

test("nog niets getypt: wat je kunt zoeken, en een paar bekende studio's", () => {
  const u = uit(' '); assert.match(tekst(u.html), /^Zoek een regisseur, acteur of studio\. Bekende studio’s A24 Pixar /); assert.equal(u.html.split('data-studio=').length - 1, 16); assert.match(u.html, /<button data-studio="3\|Pixar">Pixar</); assert.equal(u.zeg, '');
});

test('gevonden: wie, wat hij deed, en waar een tik heen gaat', async () => {
  await zoek('yara'); let u = uit('yara');
  assert.equal(tekst(u.html), 'Mensen Yara Winter maakte Cactusfeest en Mevrouw Okapi Yann Vos speelde in Dubbel zes Studio’s Yarrow Films Studio Yara & Zus Studio, Denemarken'); assert.deepEqual([u.zeg, u.bezig], ['4 resultaten', false]);
  assert.match(u.html, /data-person="1" data-pname="Yara Winter" data-pfoto="\/yara\.jpg"/); assert.match(u.html, /data-studio="71\|Yara &amp; Zus"/); assert.match(u.html, /<span class="raak">Yara<\/span> Winter/);
  antwoord = { '/search/person': [], '/search/company': BEDRIJVEN.slice(0, 1) }; await zoek('yara & zus'); assert.equal(tekst(uit('yara & zus').html), 'Studio’s Yara & Zus Studio, Denemarken');
  antwoord = goed; await zoek('pix'); assert.match(tekst(uit('pix').html), /^Studio’s Pixar Studio Mensen Yara Winter .* Meer studio’s Yarrow Films Studio Yara & Zus Studio, Denemarken$/, 'een bekende studio staat boven de mensen, de rest eronder');
});

test('nog bezig, niets gevonden, en te kort', async () => {
  let u = uit('zzz'); assert.match(u.html, /zlaadt/); assert.deepEqual([u.bezig, u.zeg], [true, '']); antwoord = { '/search/person': [], '/search/company': [] }; await zoek('zzz');
  u = uit('zzz'); assert.deepEqual([tekst(u.html), u.zeg, u.bezig], ['Niets gevonden. Probeer minder letters.', 'Niets gevonden.', false]); u = uit('q'); assert.deepEqual([tekst(u.html), u.zeg], ['Zoek een regisseur, acteur of studio.', 'Zoek een regisseur, acteur of studio.']);
  antwoord = 'storing'; await zoek('stuk'); u = uit('stuk'); assert.match(u.html, /data-act="zoekopnieuw"/); assert.match(tekst(u.html), /^Zoeken lukte even niet\. /);
});

test('ook in het Engels, zonder een Nederlands woord', async () => {
  setSetting('taal', 'en'); await zoek('yara'); assert.equal(tekst(uit('yara').html), 'People Yara Winter made Cactusfeest and Mevrouw Okapi Yann Vos was in Dubbel zes Studios Yarrow Films Studio Yara & Zus Studio, Denmark');
  assert.match(tekst(uit('').html), /^Find a director, actor or studio\. Well-known studios A24 /); antwoord = { '/search/person': [], '/search/company': [] }; await zoek('zzz'); assert.equal(tekst(uit('zzz').html), 'Nothing found. Try fewer letters.');
});

test('een naam is nooit opmaak', async () => {
  antwoord = { '/search/person': [mens(1, 'Bo <img src=x> "O\'Neil"', 'Directing', [film('<b>Vet</b>')])], '/search/company': [{ id: 5, name: 'Bo "<i>" & zn', origin_country: 'NL' }] }; await zoek('bo');
  const { html } = uit('bo'); assert.doesNotMatch(html, /<img src=x|<b>Vet|"<i>"/); assert.match(html, /data-studio="5\|Bo &quot;&lt;i&gt;&quot; &amp; zn"/);
});
