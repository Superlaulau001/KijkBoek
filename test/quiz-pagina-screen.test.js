// Hoe de kaart bij Groepen, de quizpagina en de uitslag eruitzien in html: in elke stand, in twee talen, met namen van anderen die van alles kunnen zijn.
import './hulp/browser.js';
import { registerHooks } from 'node:module';
import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { QUIZSTANDEN, nepQuiz, zetStand } from '../tools/rooktest/nepquiz.mjs';
registerHooks({ load: (url, ctx, next) => { const source = nepQuiz(url, './bron.js'); return source ? { format: 'module', source, shortCircuit: true } : next(url, ctx) } });   // standen die het voorbeeld zelf niet heeft
Object.assign(globalThis, { window: globalThis, screen: { width: 390, height: 844 }, innerWidth: 390, innerHeight: 844, addEventListener() {} });
const { flags } = await import('../src/flags.js'), { setSetting } = await import('../src/core/settings.js'), { closeSheet, show } = await import('../src/core/sheets.js');
await import('../src/features/quiz/index.js');
const D = await import('../src/features/quiz/demo/bron.js'), { quizKaart } = await import('../src/features/quiz/kaart-screen.js');
const { GENRES, beeldFilm } = await import('../src/features/quiz/genres.js'), { stoelenVan } = await import('../src/features/quiz/pagina.js');
flags.quizDemo = true; globalThis.matchMedia = q => ({ matches: /reduced-motion/.test(q) });

const pagina = () => { show({ k: 'quiz' }, { replace: true }); return document.querySelector('#panel').innerHTML };
const tekst = h => h.replace(/<[^>]+>/g, ' ').replace(/[\s\u00a0]+/g, ' ').trim(), knoppen = h => [...h.matchAll(/<button.*?<\/button>/gs)].map(m => m[0]);
/** Wat een schermlezer hoort: alles wat aria-hidden is, telt niet mee. */
const gehoord = h => { let uit = h, was; do { was = uit; uit = uit.replace(/<(\w+)[^>]*aria-hidden="true"[^>]*>(?:(?!<\1[\s>])[\s\S])*?<\/\1>/g, ' ') } while (uit !== was); return tekst(uit) };
/** Het vak met deze naam, zonder wat eromheen staat. */
const vak = (h, naam) => h.split(`data-deel="${naam}"`)[1]?.split('data-deel="')[0] || '';
/** De stand nog een beetje anders: f(quiz) past de quiz aan. */
const metQuiz = f => { const nep = globalThis.__quizNep, was = nep.stand; nep.stand = (...a) => { const s = was(...a); return { ...s, quiz: s.quiz && { ...s.quiz, ...f(s.quiz) } } } };
beforeEach(() => setSetting('taal', 'nl')); after(() => { closeSheet(); globalThis.__quizNep = null; D.vergeet(); setSetting('taal', 'nl') });

test('elke stand tekent in twee talen: geen vergeten tekst, hooguit één knop in de accentkleur, en elke knop heeft een naam', async () => {
  const zonderKaart = ['laden', 'offline', 'mislukt', 'geen', 'niets-nieuws'];
  for (const taal of ['nl', 'en']) for (const naam of QUIZSTANDEN) {
    setSetting('taal', taal); await zetStand(naam, D); const h = pagina(), k = quizKaart(), waar = naam + ' ' + taal;
    for (const html of [h, k]) assert.doesNotMatch(html, /quiz\.[a-z]|\{\w+\}|undefined|NaN|null|\[object/, waar);
    assert.ok((h.match(/class="btn pri/g) || []).length <= 1, waar + ': meer dan één hoofdknop');
    for (const b of knoppen(h + k)) assert.ok(gehoord(b) || /aria-label="[^"]+"/.test(b), waar + ': een knop zonder naam: ' + b.slice(0, 120));
    assert.equal(knoppen(k).length, zonderKaart.includes(naam) ? 0 : 1, waar + ': de kaart is één knop'); if (k) assert.match(k, /data-act="quiz(Speel)?"/);
    if (!['laden', 'offline', 'mislukt', 'geen'].includes(naam)) { assert.match(h, /<h2/, waar); assert.doesNotMatch(h, /<h[3-6]/, waar + ': de koppen lopen door van 1 naar 2') }
  }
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

test('namen van anderen: nooit html, scheldwoorden gemaskeerd, en een verborgen naam is herkenbaar geen naam', async () => {
  const mens = (plek, weergavenaam, gebruikersnaam = 'x' + plek) => ({ plek, weergavenaam, gebruikersnaam, punten: 2000 - plek, goed: 12, jij: false, goud: plek === 1 });
  await zetStand('uitslag', D); metQuiz(q => ({ uitslag: { ...q.uitslag, top: [mens(1, '<img src=x onerror=alert(1)>'), mens(2, 'Zey "&" co'), mens(3, 'Fucking goed'), mens(4, null, null), mens(5, '', 'alleen_naam')] } }));
  const h = pagina(), d = vak(h, 'doek'); assert.doesNotMatch(h, /<img src=x/); assert.match(d, /&lt;img src=x onerror=alert\(1\)&gt;/); assert.match(d, /Zey &quot;&amp;&quot; co/); assert.match(d, /F•••••• goed/);
  assert.match(d, /<b aria-hidden="true" class="qnaamloos">Naam verborgen<\/b>/); assert.equal((d.match(/qnaamloos/g) || []).length, 1); assert.match(d, /alleen_naam/); assert.doesNotMatch(d, /goud/, 'een gouden stoel hoort hier niet');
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
