// Vrienden zoeken in de tab Zoeken: wanneer het veld opengaat en welke knoppen eronder staan, wat er onder Vrienden staat, en het voorbeeld dat net zo zoekt als de server.
// Makers en studio's zoeken: zoeken-makers.test.js.
// Hoe het voelt (tikken, het toetsenbord, terug, een andere tab) staat in een echte Chrome: tools/rooktest/zoeken.mjs.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import './hulp/browser.js';
import { flags } from '../src/flags.js';
Object.assign(flags, { accounts: false, vrienden: false, vriendenDemo: true });
const { S } = await import('../src/core/shell.js'), { setSetting } = await import('../src/core/settings.js'), { addTexts } = await import('../src/core/i18n/index.js');
for (const naam of ['vrienden', 'chat', 'zoeken']) for (const taal of ['nl', 'en']) addTexts(taal, (await import(`../src/features/${naam}/${taal}.json`, { with: { type: 'json' } })).default, naam);
const W = await import('../src/features/zoeken/waar.js'), B = await import('../src/features/vrienden/demo/bron.js');
const { zoekWie } = await import('../src/features/zoeken/waar-actions.js'), { vriendenUit } = await import('../src/features/zoeken/vrienden-screen.js'), { mensRij, metKnop } = await import('../src/features/vrienden/mensrij.js');

beforeEach(() => { Object.assign(flags, { zoekVrienden: true, zoekMakers: true, vrienden: false, vriendenDemo: true }); Object.assign(S, { q: '', zoekIn: 'films' }); W.zetBezig(false); setSetting('taal', 'nl'); B.vergeet() });
/** Alleen de woorden. Een vakje dat niet is ingevuld ('{n}') of een sleutel zonder tekst hoort nooit in beeld. */
const tekst = html => { const t = html.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<(span|div)[^>]*aria-hidden="true"[^>]*>[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); assert.doesNotMatch(t, /\{\w+\}|undefined|NaN|\[object|(zoeken|chat|vrienden)\.\w/); return t };
/** Zoeken naar vrienden op dit woord. → wat er onder het veld staat */
const zoek = q => { Object.assign(S, { q, zoekIn: 'vrienden' }); B.zoekMensen(q); return vriendenUit() };
const namen = l => l.map(p => p.naam);

test('het veld gaat open bij je eerste tik, en blijft open als je iets typte of iets anders dan films koos', () => {
  assert.deepEqual([W.kopOpen(), W.waarNu()], [false, 'films']); W.zetBezig(true); assert.equal(W.kopOpen(), true); W.zetBezig(false); assert.equal(W.kopOpen(), false);
  S.q = 'e'; assert.equal(W.kopOpen(), true); S.q = ''; S.zoekIn = 'vrienden'; assert.deepEqual([W.kopOpen(), W.inVrienden(), W.inFilms(), W.toevoegActie()], [true, true, false, 'zoekVrienden']);
  S.zoekIn = 'makers'; assert.deepEqual([W.kopOpen(), W.inMakers(), W.inVrienden()], [true, true, false]);
});

test('de knoppen, in de volgorde die Laurens koos. Wat uit staat, is er niet, en zoek je dan toch daar, dan zijn het films', () => {
  assert.deepEqual(W.plekken(), ['films', 'vrienden', 'makers']); flags.zoekMakers = false; S.zoekIn = 'makers'; assert.deepEqual([W.plekken(), W.waarNu()], [['films', 'vrienden'], 'films']);
  Object.assign(flags, { zoekVrienden: false }); W.zetBezig(true); S.q = 'e'; assert.deepEqual([W.plekken(), W.kopOpen()], [['films'], false], 'met één plek valt er niets te kiezen: het veld blijft staan waar het staat');
});

test('zonder de tab Vrienden, of met de vlag uit, zoek je alleen films en makers', () => {
  for (const uit of [{ vriendenDemo: false }, { zoekVrienden: false }]) {
    Object.assign(flags, { zoekVrienden: true, vrienden: false, vriendenDemo: true }, uit); W.zetBezig(true); Object.assign(S, { q: 'e', zoekIn: 'vrienden' });
    assert.deepEqual([W.metVrienden(), W.plekken(), W.waarNu(), W.toevoegActie()], [false, ['films', 'makers'], 'films', 'nieuwGesprek'], JSON.stringify(uit));
    B.zoekMensen('oma'); zoekWie(); assert.equal(B.anderen().stand, 'ok', 'het zoekveld laat de bron van Vrienden met rust');
  }
  Object.assign(flags, { zoekVrienden: true, vrienden: true }); assert.equal(W.metVrienden(), true, 'met echte vrienden en zonder voorbeeld');
  Object.assign(flags, { vrienden: false, vriendenDemo: true }); S.zoekIn = 'films'; zoekWie(); assert.equal(B.anderen().stand, 'leeg', 'kan het wel, dan wist zoeken naar films de vorige uitkomst');
});

test('het voorbeeld zoekt zoals de server: het begin van de gebruikersnaam, vanaf drie letters, zonder je vrienden', () => {
  const op = q => { B.zoekMensen(q); const z = B.anderen(); return [z.stand, namen(z.lijst)] };
  assert.deepEqual(op(''), ['leeg', []]); assert.deepEqual(op('om'), ['leeg', []]); for (const q of ['oma', '@OMAR', ' omar ']) assert.deepEqual(op(q), ['ok', ['Omar']], q);
  assert.deepEqual(op('mar'), ['ok', []], 'niet middenin'); assert.deepEqual(op('mil'), ['ok', []], 'Milan is al een vriend'); assert.deepEqual(op('zzz'), ['ok', []]);
});

test('vragen, intrekken, en wie jou al vroeg is meteen een vriend. Elke keer één seintje', () => {
  const gehoord = []; B.opWijziging(wat => gehoord.push(wat)); B.zoekMensen('oma'); const omar = B.anderen().lijst[0]; assert.deepEqual([omar.vriend, omar.status], [false, null]);
  assert.deepEqual(B.vraag(omar.id), { ok: true, persoon: { weergavenaam: 'Omar', status: 'verstuurd' } }); assert.deepEqual([namen(B.verstuurd()), B.anderen().lijst[0].status, B.vrienden().lijst.some(p => p.id === omar.id)], [['Omar'], 'verstuurd', false]);
  B.vraag(omar.id); assert.deepEqual(namen(B.verstuurd()), ['Omar'], 'nog een keer vragen verandert niets'); B.intrekken(omar.id); assert.deepEqual([B.verstuurd(), B.anderen().lijst[0].status], [[], null]);
  const isa = B.verzoeken()[0]; assert.deepEqual([isa.naam, isa.status], ['Isa', 'binnen']); assert.equal(B.vraag(isa.id).persoon.status, 'vrienden'); assert.deepEqual([B.verzoeken(), B.persoon(isa.id).vriend], [[], true]);
  assert.ok(gehoord.length >= 3 && gehoord.every(w => w === 'persoon'), gehoord.join());
});

test('wie je blokkeert vind je niet meer, en is ook geen vriend meer', () => {
  B.zoekMensen('oma'); B.blokkeer(B.anderen().lijst[0].id); assert.deepEqual(B.anderen().lijst, []); const milan = B.vrienden().lijst.find(p => p.naam === 'Milan'); B.blokkeer(milan.id); B.zoekMensen('mil'); assert.deepEqual([B.anderen().lijst, B.persoon(milan.id).vriend], [[], false]);
});

test('nog niets getypt: wie jou vroeg, wie jij vroeg, uitnodigen, en wat je kunt typen', () => {
  assert.match(tekst(zoek('').html), /^Isa wil vrienden worden Vrienden uitnodigen Typ minstens drie letters van iemands gebruikersnaam\. Voorbeeld/);
  B.zoekMensen('oma'); B.vraag(B.anderen().lijst[0].id); assert.match(tekst(zoek('  ').html), /^Isa wil vrienden worden Verstuurd Omar @omar\.kijkt Intrekken Vrienden uitnodigen/, 'alleen spaties is ook niets');
});

test('getypt: eerst je eigen vrienden, vanaf drie letters ook anderen met een knop, en VoiceOver hoort hoeveel', () => {
  let u = zoek('mi'); assert.match(tekst(u.html), /^Je vrienden Amir @amir\.kijkt Milan @milan\.kijkt Typ minstens drie letters om ook andere mensen te vinden\. Voorbeeld/); assert.match(u.zeg, /^2 /); assert.doesNotMatch(u.html, /ndoe/);
  u = zoek('oma'); assert.match(tekst(u.html), /^Andere mensen Omar @omar\.kijkt Vraag Voorbeeld/); assert.match(u.html, /data-vr-vraag="[^"]+" aria-label="Vraag: Omar"/); assert.match(u.html, /<button class="nrij" data-vriend=/, 'een tik op Omar zelf is zijn profiel');
  u = zoek('mil'); assert.match(tekst(u.html), /^Je vrienden Milan @milan\.kijkt Voorbeeld/); u = zoek('x'); assert.match(tekst(u.html), /^Typ minstens drie letters/); assert.equal(u.zeg, 'Typ minstens drie letters om ook andere mensen te vinden.');
  u = zoek('zzz'); assert.match(tekst(u.html), /^Niemand gevonden met deze naam Zoek op het begin van iemands gebruikersnaam\. Vrienden uitnodigen/); assert.equal(u.zeg, 'Niemand gevonden met deze naam');
});

test('ook in het Engels, zonder een Nederlands woord', () => {
  setSetting('taal', 'en'); for (const q of ['', 'mi', 'oma', 'zzz']) assert.doesNotMatch(tekst(zoek(q).html), /\b(Vraag|vrienden|Andere|mensen|Typ|letters van|Niemand|Voorbeeld|Zoek)\b/, q); assert.match(tekst(zoek('oma').html), /^Other people Omar @omar\.kijkt Ask/);
});

test('een naam is nooit opmaak, en de knop past bij hoe jullie ervoor staan', () => {
  const p = { id: 'a"b', naam: '<img src=x>', gebruikersnaam: 'x<y', status: null }; for (const html of [mensRij(p), metKnop(p)]) assert.doesNotMatch(html, /<img|x<y|a"b/);
  assert.deepEqual([null, 'verstuurd', 'binnen'].map(status => /data-(vr-\w+)=/.exec(metKnop({ ...p, status }))[1]), ['vr-vraag', 'vr-in', 'vr-ja']);
});
