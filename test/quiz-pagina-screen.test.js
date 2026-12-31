// Hoe de kaart bij Groepen, de quizpagina en de uitslag eruitzien in html: in elke stand, in twee talen, met namen van anderen die van alles kunnen zijn.
import './hulp/browser.js';
import { registerHooks } from 'node:module';
import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { QUIZSTANDEN, nepQuiz, zetStand } from '../tools/rooktest/nepquiz.mjs';
registerHooks({ load: (url, ctx, next) => { const source = nepQuiz(url, './bron.js'); return source ? { format: 'module', source, shortCircuit: true } : next(url, ctx) } });   // standen die het voorbeeld zelf niet heeft
Object.assign(globalThis, { window: globalThis, screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 844, addEventListener() {} });
let laptop = false; globalThis.matchMedia = q => ({ get matches() { return /reduced-motion/.test(q) || laptop && /min-width/.test(q) }, addEventListener() {} });   // zonder beweging, en zo nodig een groot scherm
const { flags } = await import('../src/flags.js'), { setSetting } = await import('../src/core/settings.js'), { closeSheet, keepTop, show } = await import('../src/core/sheets.js');
await import('../src/features/quiz/index.js'); await import('../src/features/import/index.js');   // de zin over de gouden stoel hoort bij het importeren
const D = await import('../src/features/quiz/demo/bron.js'), { quizKaart } = await import('../src/features/quiz/kaart-screen.js');
const { GENRES, beeldFilm } = await import('../src/features/quiz/genres.js'), { stoelenVan } = await import('../src/features/quiz/pagina.js');
const { META } = await import('../src/core/tmdb/meta.js'), { store } = await import('../src/core/store/index.js'), { S } = await import('../src/core/shell.js');
flags.quizDemo = true;

const pagina = () => { show({ k: 'quiz' }, { replace: true }); return document.querySelector('#panel').innerHTML };
const tekst = h => h.replace(/<[^>]+>/g, ' ').replace(/(&nbsp;|[\s\u00a0])+/g, ' ').trim(), knoppen = h => [...h.matchAll(/<button.*?<\/button>/gs)].map(m => m[0]);
/** Wat een schermlezer hoort: alles wat aria-hidden is, telt niet mee. */
const gehoord = h => { let uit = h, was; do { was = uit; uit = uit.replace(/<(\w+)[^>]*aria-hidden="true"[^>]*>(?:(?!<\1[\s>])[\s\S])*?<\/\1>/g, ' ') } while (uit !== was); return tekst(uit) };
/** Het vak met deze naam, zonder wat eromheen staat. */
const vak = (h, naam) => h.split(`data-deel="${naam}"`)[1]?.split('data-deel="')[0] || '';
/** Wat je in dat vak leest, en wat er op de knoppen staat. */
const lees = (h, naam) => gehoord(vak(h, naam).replace(/^[^>]*>/, '').replace(/<div $/, '')), opKnop = (h, naam) => knoppen(vak(h, naam)).map(gehoord);
/** De stand nog een beetje anders: f(quiz) past de quiz aan. */
const metQuiz = f => { const nep = globalThis.__quizNep, was = nep.stand; nep.stand = (...a) => { const s = was(...a); return { ...s, quiz: s.quiz && { ...s.quiz, ...f(s.quiz) } } } };
beforeEach(() => setSetting('taal', 'nl')); after(() => { closeSheet(); globalThis.__quizNep = null; D.vergeet(); setSetting('taal', 'nl') });

test('elke stand tekent in twee talen: geen vergeten tekst, hooguit één knop in de accentkleur, en elke knop heeft een naam', async () => {
  const zonderKaart = ['geen', 'niets-nieuws'];   // zolang we de stand niet weten, staat er een lege kaart: zo schuiven je groepen niet weg
  for (const taal of ['nl', 'en']) for (const naam of QUIZSTANDEN) {
    setSetting('taal', taal); await zetStand(naam, D); const h = pagina(), k = quizKaart(), waar = naam + ' ' + taal;
    for (const html of [h, k]) assert.doesNotMatch(html, /quiz\.[a-z]|\{\w+\}|undefined|NaN|null|\[object/, waar);
    assert.ok((h.match(/class="btn pri/g) || []).length <= 1, waar + ': meer dan één hoofdknop');
    for (const b of knoppen(h + k)) assert.ok(gehoord(b) || /aria-label="[^"]+"/.test(b), waar + ': een knop zonder naam: ' + b.slice(0, 120));
    assert.equal(knoppen(k).length, zonderKaart.includes(naam) ? 0 : 1, waar + ': de kaart is één knop'); if (k) assert.match(k, /data-act="quiz(Speel)?"/);
    if (!['laden', 'offline', 'mislukt', 'geen'].includes(naam)) { assert.match(h, /<h2/, waar); assert.doesNotMatch(h, /<h[3-6]/, waar + ': de koppen lopen door van 1 naar 2') }
  }
});

test('wat er per stand op de pagina staat, vak voor vak', async () => {
  const zie = async (naam, ...vakken) => { await zetStand(naam, D); const h = pagina(); return vakken.map(v => lees(h, v)) }, stuk = naam => vak(pagina(), naam), goud = flags.goud; flags.goud = true;
  const WIN = 'Win twee bioscoopkaartjes voor een film die jij kiest. Haal ', OVER = 'de meeste punten in 15 vragen over ', CHAT = 'Naar de chat', INVULLEN = 'Vul je kaartje in', SLUIT = 'De groep sluit vanavond om 23.59.';
  try {
    const open = WIN + 'woensdag om 20.00 ' + OVER + 'sciencefiction.', TOT = 'Opgeven kan tot vanavond 23.59.';
    assert.deepEqual(await zie('open', 'prijs', 'doek', 'stand', 'knop', 'goud', 'onder', 'films', 'uitslag'), ['', open, '143 van de 250 stoelen bezet', 'Doe mee', '', TOT, '', '']);
    // te weinig films: hoeveel nog, met een lijn die volloopt, en wat importeren je nog meer geeft
    assert.deepEqual(await zie('te-weinig', 'stand', 'knop', 'goud'), ['Je hebt 31 films gezien. Nog 19 en je kunt meedoen. ' + TOT.replace('.59.', '.59, vanaf 18 jaar.'), 'Snel raten Importeer van Letterboxd', 'Importeer je 50 geziene films of meer, dan krijg je een gouden stoel in al je groepen.']);
    assert.match(stuk('stand'), /class="qlijn"[^>]*><i style="width:62%">/); assert.match(stuk('goud'), /class="zst goud"/, 'met de stoel erbij');
    assert.deepEqual(await zie('mee', 'doek', 'stand', 'knop', 'onder'), [open, 'Je doet mee Morgen om 12.00 zie je de films. 144 van de 250 stoelen bezet', '', 'Meld je af']);
    // de films van de week, elk een knop naar die film. Alleen voor wie meedoet, en pas als ze er zijn
    const [films, stand] = await zie('films', 'films', 'stand'); assert.match(films, /^Hier gaan de vragen over \S/); assert.equal(stand, 'Je doet mee Woensdag om 20.00 is de quiz.');
    assert.deepEqual([...stuk('films').matchAll(/data-open="(\d+)"/g)].map(m => +m[1]), D.stand().quiz.films); assert.ok(D.stand().quiz.films.length >= 3);
    assert.deepEqual(await zie('geen-films', 'films', 'stand'), ['', 'Je doet mee Woensdag om 20.00 is de quiz. De films komen nog.']); assert.deepEqual(await zie('niet', 'films', 'onder'), ['', 'Voor de quiz van woensdag kun je je niet meer opgeven.']);
    // na de laatste vraag: je punten met een streepje per vraag, ook als het er nul zijn
    const streepjes = () => [/<i><\/i>/g, /<i class="leeg"><\/i>/g].map(r => (stuk('doek').match(r) || []).length), TOP5 = 'Morgen om 12.00 staat de top 5 in de groep.';
    assert.deepEqual([await zie('punten', 'doek', 'stand', 'knop'), streepjes()], [['1.486 punten 12 van de 15 vragen goed', TOP5, CHAT], [12, 3]]);
    assert.deepEqual([await zie('punten-nul', 'doek', 'stand', 'knop'), streepjes()], [['0 punten 0 van de 15 vragen goed', TOP5, CHAT], [0, 15]]);
    assert.deepEqual(await zie('net-klaar', 'doek', 'stand', 'knop'), ['De quiz is voorbij Je punten komen zo.', TOP5, CHAT]); assert.deepEqual(await zie('net-klaar-offline', 'doek', 'stand'), ['De quiz is voorbij Zodra je weer internet hebt, zie je hier hoe het ging.', TOP5]);
    assert.deepEqual(await zie('er-niet', 'doek', 'stand', 'knop'), ['Je was er niet bij', TOP5, CHAT]); assert.deepEqual(await zie('uitslag-nul', 'doek', 'stand', 'knop'), ['Niemand haalde punten', SLUIT, CHAT]);
    // gewonnen: het kaartje is de hoofdknop, met de top 5 en de chat eronder
    const [doek, onder, knop, top] = await zie('gewonnen', 'doek', 'stand', 'knop', 'uitslag'); assert.match(doek, /^Je hebt gewonnen! Vul het kaartje in, .*\d/); assert.deepEqual([onder, knop], ['', INVULLEN]); assert.match(top, new RegExp(`^De top 5 1, Jij, 1\\.968 punten 2, Zeynep.*${SLUIT} ${CHAT}$`));
    const later = await zie('gewonnen-later', 'stand', 'knop', 'onder', 'uitslag'); assert.deepEqual(later.slice(0, 2), ['', INVULLEN]); assert.match(later[2], /^Vanaf zondag \d+ \w+ kun je weer meedoen\.$/); assert.match(later[3], /^De vorige quiz 1, Jij.*Thijs, 1\.840 punten$/, 'dat je won, staat al op het doek');
    // een prijs van een andere week staat los bovenaan, en neemt het doek niet over
    assert.deepEqual(await zie('gestuurd-open', 'prijs', 'doek', 'knop'), ['Je kaartjes staan klaar Je vindt ze in het gesprek met Fillem. Naar het gesprek', open, 'Doe mee']); assert.deepEqual((await zie('gewonnen-proef-prijs', 'doek', 'knop')), ['Je hebt gewonnen! 1.968 punten', '']);
    for (const naam of ['zaal-prijs', 'uitslag-prijs', 'prijs-geen-week']) assert.match((await zie(naam, 'prijs'))[0], /^Je hebt gewonnen! .* Vul je kaartje in$/, naam);
    assert.match((await zie('voorbij', 'uitslag'))[0], /^De vorige quiz 1, Zeynep.* 23e van de 143, met 1\.486 punten$/); assert.deepEqual(await zie('voorbij-nul', 'uitslag'), ['De vorige quiz Niemand haalde punten']);
  } finally { flags.goud = goud }
});

test('je hoofd komt één keer omhoog: als je net meedoet, en niet als je allang meedeed', async () => {
  let keren = 0; const deel = { classList: { add: k => { if (k === 'qkomt') keren++ }, remove() {} }, querySelector: () => null }, paneel = document.querySelector('#panel'), qpag = document.querySelector('#panel .qpag'), eerst = [{ ...paneel }, { ...qpag }];
  /** De pagina staat open terwijl de stand van de ene in de andere verandert. */
  const zie = async (...namen) => {
    closeSheet(); const l = []; for (const naam of namen) { await zetStand(naam, D); l.push([D.stand(), D.nu()]) }
    const zet = ([s, nu]) => { globalThis.__quizNep = null; globalThis.__quizNep = { uur: (nu - D.nu()) / 3600e3, stand: () => s } };
    zet(l[0]); show({ k: 'quiz' }); keren = 0; for (const x of l.slice(1)) { zet(x); keepTop() } return keren;
  };
  Object.assign(qpag, { isConnected: true, children: [], querySelector: () => deel }); paneel.querySelector = () => ({ textContent: 'Filmquiz' });
  try {
    assert.deepEqual([await zie('open', 'mee'), await zie('open', 'mee', 'mee', 'films'), await zie('open', 'mee', 'open', 'mee')], [1, 1, 2]);
    for (const l of [['mee', 'mee'], ['laden', 'mee'], ['offline', 'mee', 'films'], ['laden', 'zaal'], ['bezig', 'net-klaar', 'punten']]) assert.equal(await zie(...l), 0, l.join(', ') + ': je zat er al');
  } finally { Object.assign(paneel, eerst[0]); Object.assign(qpag, { isConnected: false }, eerst[1]) }
});

test('de titel in de balk: het genre erbij zodra dat niet meer op het doek staat', async () => {
  const titel = async naam => { await zetStand(naam, D); return tekst(pagina().match(/<h1[^>]*>(.*?)<\/h1>/s)[1]) }, GENRE = 'Filmquiz: sciencefiction';
  assert.deepEqual([await titel('open'), await titel('mee'), await titel('laden')], ['Filmquiz', 'Filmquiz', 'Filmquiz']); for (const naam of ['zaal', 'punten', 'uitslag', 'gewonnen', 'afgezegd']) assert.equal(await titel(naam), GENRE, naam);
});

test('een waarschuwing als je je weer kunt opgeven, maar niet voor wie nooit mee kan doen', async () => {
  const regels = async naam => { await zetStand(naam, D); const h = pagina(); return [...opKnop(h, 'hier'), ...opKnop(h, 'agenda')] };
  assert.deepEqual([await regels('mee'), await regels('niet'), await regels('vol'), await regels('uitslag')].flat(), ['Zet de quiz in je agenda', 'Zet het opgeven in je agenda', 'Zet de volgende keer in je agenda', 'Zet de volgende keer in je agenda'], 'de knop zegt wat er in je agenda komt');
  for (const naam of ['beheerder', 'geschorst']) assert.deepEqual(await regels(naam), [], naam); assert.equal((await regels('geen-naam')).length, 1, 'een profiel maken kan nog');
});

test('de kaart is even hoog zolang we de stand niet weten: dan schuiven je groepen niet onder je vinger weg', async () => {
  const vorm = () => { const h = quizKaart(); return [(h.match(/class="gstoel[ "]/g) || []).length, (h.match(/<small>/g) || []).length, (h.match(/<b>/g) || []).length] }, leegBeeld = h => !/class="po"/.test(h);
  await zetStand('open', D); const klaar = vorm(); assert.deepEqual(klaar, [7, 2, 1]);
  for (const [naam, hoort] of [['laden', 'Filmquiz.'], ['offline', 'Filmquiz. Laden lukte niet.'], ['mislukt', 'Filmquiz. Laden lukte niet.']]) {
    await zetStand(naam, D); const h = quizKaart(); assert.deepEqual(vorm(), klaar, naam); assert.equal(gehoord(h).replace(/ \./g, '.'), hoort); assert.match(h, /data-act="quiz"/, 'een tik opent de pagina'); assert.ok(leegBeeld(h)); assert.match(h, /<small>&nbsp;<\/small>/, 'een lege regel is ook een regel');
  }
  for (const naam of QUIZSTANDEN) { await zetStand(naam, D); if (quizKaart()) assert.deepEqual(vorm(), klaar, naam) }
  await zetStand('geen', D); assert.equal(quizKaart(), '', 'komt er geen quiz, dan ook geen kaart');
});

test('de kaart: een filmbeeld op het doek, je gouden stoel, en op een laptop zie je dat hij openstaat', async () => {
  const id = beeldFilm('sciencefiction'), was = META.get(id); await zetStand('open', D); META.delete(id); assert.doesNotMatch(quizKaart(), /class="po"/);
  META.set(id, { ...was, b: '/beeld.webp' }); try { assert.match(quizKaart(), /class="gzaaltje"[^>]*><span class="po"><img[^>]*\/beeld\.webp/) } finally { if (was) META.set(id, was); else META.delete(id) }
  await zetStand('zaal', D); META.set(id, { b: '/beeld.webp' }); assert.doesNotMatch(quizKaart(), /class="po"/, 'vlak voor de start hangt het gordijn ervoor'); META.delete(id);
  // je gouden stoel: dezelfde als in je groepen
  await zetStand('mee', D); assert.doesNotMatch(quizKaart(), /gstoel goud/); const { get } = store.prefs, cache = store.films.cache, nieuw = Array.from({ length: 50 }, (_, i) => 'goud-' + i);
  store.prefs.get = k => (k === 'import' ? { films: 60 } : get.call(store.prefs, k)); for (const k of nieuw) cache.set(k, { logs: [{}] });
  try { assert.match(quizKaart(), /<span class="gstoel goud"><span class="av m32 jij"/) } finally { store.prefs.get = get; for (const k of nieuw) cache.delete(k) }
  // op een laptop staat de pagina naast de lijst
  const kaart = document.querySelector('#v-sociaal .qkaart'), zet = []; Object.assign(kaart, { setAttribute: (k, v) => zet.push(k + '=' + v), removeAttribute: k => zet.push('-' + k) });
  S.tab = 'sociaal'; S.soc = 'groepen'; laptop = true;
  try { closeSheet(); show({ k: 'quiz' }); assert.equal(zet.at(-1), 'aria-current=true'); quizKaart(); await null; assert.equal(zet.at(-1), 'aria-current=true', 'ook als de lijst opnieuw getekend wordt'); closeSheet(); assert.equal(zet.at(-1), '-aria-current') } finally { laptop = false; S.tab = 'zoek'; closeSheet() }
});

test('de kaart: de naam, de prijs en hoeveel plaats er is, als losse zinnen voor een schermlezer', async () => {
  const kaart = async naam => { await zetStand(naam, D); return gehoord(quizKaart()).replace(/ \./g, '.') };
  assert.equal(await kaart('open'), 'Filmquiz: sciencefiction. Win twee bioscoopkaartjes. Nog 107 stoelen vrij.');
  assert.equal(await kaart('vol'), 'Filmquiz: sciencefiction. Win twee bioscoopkaartjes. Alle stoelen zijn bezet.');
  assert.equal(await kaart('uitslag'), 'Filmquiz: sciencefiction. Je werd 23e. Bekijk de top 5.');
  assert.equal(await kaart('gewonnen'), 'Filmquiz: sciencefiction. Je hebt gewonnen! Vul je kaartje in.');
  await zetStand('zaal', D); assert.match(quizKaart(), /data-act="quizSpeel".*data-tot="\d+"/s, 'vlak voor de start gaat een tik meteen naar binnen');
  flags.quizDemo = false; try { assert.equal(quizKaart(), '', 'geen quiz in deze versie: dan is er bij Groepen niets extra') } finally { flags.quizDemo = true }
});

test('de week is een lijst van vier regels, elk in één keer voor te lezen', async () => {
  await zetStand('open', D); const w = vak(pagina(), 'week');
  assert.match(w, /<h2 id="qweek">De week<\/h2>\s*<ol class="qweek tot" role="list" aria-labelledby="qweek">/);
  assert.deepEqual(w.match(/<li.*?<\/li>/gs).map(gehoord), ['Vandaag tot 23.59, opgeven', 'Morgen 12.00, de films', 'Woensdag 20.00, de quiz, 4 minuten', 'Donderdag 12.00, de top 5']);
  assert.equal((w.match(/aria-current="step"/g) || []).length, 1);
  await zetStand('niet', D); const later = vak(pagina(), 'week').match(/<li.*?<\/li>/gs); assert.match(gehoord(later[2]), /^Woensdag \d+ \w+ 20\.00, de quiz/, 'voluit, dus niet "Wo 6 jan"'); assert.match(later[2], /<b aria-hidden="true">Wo \d+ \w+\.?<\/b>/);
});

test('de uitslag: elke regel in één keer voor te lezen, jij in je eigen kleur, en je plek groot eronder', async () => {
  await zetStand('uitslag-top5', D); const h = pagina(), rijen = vak(h, 'doek').match(/<li.*?<\/li>/gs);
  assert.deepEqual(rijen.map(gehoord), ['1, Zeynep, 1.932 punten', '2, filmliefhebber_uit_groningen_1, 1.905 punten', '3, Jij, 1.861 punten', '4, Thijs, 1.840 punten', '5, Puck, 1.822 punten']);
  assert.deepEqual(rijen.map(r => /class="jij"/.test(r)), [false, false, true, false, false]); assert.equal(gehoord(vak(h, 'stand')).replace(/^>\s*/, '').split(' De groep')[0], '3e van de 143, met 1.861 punten');
  await zetStand('uitslag-drie', D); assert.equal(vak(pagina(), 'doek').match(/<li/g).length, 3, 'speelden er minder dan vijf, dan zijn er minder regels');
  await zetStand('uitslag-niet', D); assert.match(tekst(vak(pagina(), 'stand')), /Je was er niet bij/);
});

// Keuring 29 december 2026, nummer 117: van "Sophie de Vries" was als winnaar alleen "Sophie …" te zien
test('een naam in de top 5 staat er helemaal: hij mag op twee regels, en de letters worden kleiner als dat nodig is', async () => {
  const { regelBreedte: b } = await import('../src/features/quiz/uitslag-screen.js');
  assert.deepEqual([b('Sophie de Vries'), b('Charlotte')], [8.25, 9.25], "op twee regels telt de langste: 'de Vries'"); assert.equal(b('Jo'), 2.25); assert.ok(b('SCHILDERS') > b('schilders') && b('mmmm') > b('nnnn')); assert.equal(b(''), 1, 'nooit nul: daar deelt de opmaak door');
  assert.ok(b('Annemarie van der Wolkenstein-Smit') < 20, 'eerlijk verdeeld'); await zetStand('uitslag', D); assert.match(vak(pagina(), 'doek'), /<li style="--tekens:6\.3">.*?Zeynep/s);
});

test('namen van anderen: nooit html, scheldwoorden gemaskeerd, en een verborgen naam is herkenbaar geen naam', async () => {
  const mens = (plek, weergavenaam, gebruikersnaam = 'x' + plek) => ({ plek, weergavenaam, gebruikersnaam, punten: 2000 - plek, goed: 12, jij: false });
  await zetStand('uitslag', D); metQuiz(q => ({ uitslag: { ...q.uitslag, top: [mens(1, '<img src=x onerror=alert(1)>'), mens(2, 'Zey "&" co'), mens(3, 'Fucking goed'), mens(4, null, null), mens(5, '', 'alleen_naam')] } }));
  const h = pagina(), d = vak(h, 'doek'); assert.doesNotMatch(h, /<img src=x/); assert.match(d, /&lt;img src=x onerror=alert\(1\)&gt;/); assert.match(d, /Zey &quot;&amp;&quot; co/); assert.match(d, /F•••••• goed/);
  assert.match(d, /<b aria-hidden="true" class="qnaamloos">Naam verborgen<\/b>/); assert.equal((d.match(/qnaamloos/g) || []).length, 1); assert.match(d, /alleen_naam/);
  await zetStand('uitgesloten', D); metQuiz(() => ({ uitgesloten: 'Je had <b>twee</b> accounts & meer.' })); assert.match(vak(pagina(), 'stand'), /Je had &lt;b&gt;twee&lt;\/b&gt; accounts &amp; meer\./, 'een mens schreef de reden');
});

test('elk genre heeft één vaste film voor het beeld op de kaart, en een genre dat we niet kennen geeft een leeg doek', () => {
  const genres = Object.keys(GENRES), films = genres.map(beeldFilm);
  assert.ok(films.every(id => Number.isInteger(id) && id > 0), 'elk genre heeft een film'); assert.equal(new Set(films).size, genres.length, 'elk genre een andere');
  for (const g of ['bestaat-niet', '', undefined, 'constructor']) assert.equal(beeldFilm(g), null);
});

test('de zeven stoelen op de kaart lopen vol naar verhouding', () => {
  const rij = (...a) => stoelenVan(...a).map(x => ({ '': '.', ander: 'o', ik: 'J' })[x]).join('');
  assert.deepEqual([rij(0, 250, false), rij(1, 250, false), rij(143, 250, false), rij(249, 250, false), rij(250, 250, false)], ['.......', '..o....', '.oo.oo.', 'ooo.ooo', 'ooooooo'], 'je eigen plek blijft vrij zolang er plaats is');
  assert.deepEqual([rij(1, 250, true), rij(2, 250, true), rij(144, 250, true), rij(249, 250, true), rij(250, 250, true)], ['...J...', '..oJ...', '.ooJo..', 'oooJoo.', 'oooJooo'], 'zolang er plaats is, is er ook een lege stoel');
  for (let n = 0, eerder = 0; n <= 250; n++) { const bezet = stoelenVan(n, 250, false).filter(Boolean).length; assert.ok(bezet >= eerder && bezet >= (n ? 1 : 0), 'n = ' + n); eerder = bezet }
  assert.equal(rij(260, 250, false), 'ooooooo', 'meer dan vol bestaat niet');
});
