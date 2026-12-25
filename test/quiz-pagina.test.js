// Wat er op elk moment van de week op de kaart en op de quizpagina staat, en je opgeven en afmelden.
import { mem } from './hulp/browser.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setSetting } from '../src/core/settings.js';
import { store } from '../src/core/store/index.js';
import { addTexts } from '../src/core/i18n/index.js';
import nl from '../src/features/quiz/nl.json' with { type: 'json' };
import en from '../src/features/quiz/en.json' with { type: 'json' };
import { beeldVan } from '../src/features/quiz/logic.js';
import { kaartVan, paginaVan, uitleg, uitslagVan } from '../src/features/quiz/pagina.js';
import { mijnPlek } from '../src/features/quiz/uitslag-screen.js';
void mem; addTexts('nl', nl, 'quiz'); addTexts('en', en, 'quiz'); setSetting('taal', 'nl');

const op = (dag, uur, min = 0, sec = 0) => new Date(2027, 0, dag, uur, min, sec).getTime();   // 10 januari 2027 is een zondag
const week = (n, genre, extra) => ({ id: 'q' + n, maandag: '2027-01-11', genre, openOp: op(10 + 7 * n, 13), dichtOp: op(10 + 7 * n, 23, 59), filmsOp: op(11 + 7 * n, 12), startOp: op(13 + 7 * n, 20),
  uitslagOp: op(14 + 7 * n, 12), sluitOp: op(14 + 7 * n, 23, 59), ...extra });
const quiz = extra => week(0, 'sciencefiction', { bezet: 143, spelers: null, afgezegd: null, meedoen: false, uitgesloten: null, gesprek: null, films: null, punten: null, uitslag: null, ...extra });
const mij = extra => ({ profiel: true, geschorst: false, beheerder: false, gezien: 50, akkoord: true, weerVanaf: null, ...extra });
const stand = extra => ({ stand: 'ok', fout: null, nu: op(10, 13, 5), aan: true, max: 250, minimum: 5, filmsNodig: 50, mij: mij(), quiz: quiz(), volgende: [week(1, 'horror')], prijs: null, ...extra });
const MEE = { meedoen: true, gesprek: 'g1' }, PUNTEN = { punten: 1486, goed: 12, van: 15 };
const TOP = [['zeynep', 'Zeynep', 1932], ['milan', 'Milan', 1905], [null, null, 1861], ['thijs', 'Thijs', 1840], ['puck', 'Puck', 1822]].map(([g, w, p], i) => ({ plek: i + 1, gebruikersnaam: g, weergavenaam: w, punten: p, goed: 14, jij: false }));
/** De pagina en de kaart op dit moment, met een stand die net is opgehaald (nu in s: een stand van eerder). Vaste spaties zijn hier gewone; zie de proef 'regels breken'. */
const zacht = x => JSON.parse(JSON.stringify(x).replace(/\u00a0/g, ' '));
const kijk = (s, nu, gezien = 312) => { const b = beeldVan(stand({ nu, ...s }), nu, gezien), ok = b.stand === 'ok'; return { b, p: ok && zacht(paginaVan(b, nu)), k: ok && zacht(kaartVan(b, nu)) } };
const labels = s => s.knoppen.map(x => x.label + (x.pri ? '*' : ''));

test('zondag, opgeven kan', () => {
  const { p, k } = kijk({}, op(10, 13, 5));
  assert.deepEqual([p.naam, p.win, p.doel], ['Filmquiz: sciencefiction', 'Win twee bioscoopkaartjes voor een film die jij kiest.', 'Haal woensdag om 20.00 de meeste punten in 15 vragen over sciencefiction.']);
  assert.deepEqual([p.stand.kop, p.stand.stoelen.tekst, p.stand.regels, p.stand.onder, labels(p.stand)], ['', '143 van de 250 stoelen bezet', [], ['Opgeven kan tot vanavond 23.59.'], ['Doe mee*']]);
  assert.deepEqual(p.week.map(r => [r.dag, r.klok, r.wat, r.nu, r.geweest]), [['Vandaag', 'tot 23.59', 'opgeven', true, false], ['Morgen', '12.00', 'de films', false, false], ['Woensdag', '20.00', 'de quiz, 4 minuten', false, false], ['Donderdag', '12.00', 'de top 5', false, false]]);
  assert.deepEqual([k.kop, k.regel, k.mee, k.meteen], ['Win twee bioscoopkaartjes', 'Nog 107 stoelen vrij', false, false]);
  assert.deepEqual([p.prijs, p.uitslag, p.films, p.ook, p.oefenen], [null, null, null, '', true]);
  const weinig = kijk({ quiz: quiz({ bezet: 3 }) }, op(10, 13, 5)).p.stand; assert.deepEqual(weinig.onder, ['Opgeven kan tot vanavond 23.59.', 'Nog 2 aanmeldingen nodig, anders gaat de quiz niet door.'], 'onder de knop: komt er iemand bij, dan schuift die niet op');
});

test('blijft het opgeven langer open, dan staat bij \'tot\' de dag dat het sluit', () => {
  const rij = (nu, extra) => { const { p } = kijk({ quiz: quiz({ dichtOp: op(11, 20), ...extra }) }, nu), r = p.week[0]; return [r.dag, r.voluit, r.klok, r.nu] };
  assert.deepEqual([rij(op(10, 22)), rij(op(11, 9)), rij(op(11, 19)), rij(op(11, 21), MEE)],
    [['Morgen', 'Morgen', 'tot 20.00', true], ['Vandaag', 'Vandaag', 'tot 20.00', true], ['Vanavond', 'Vanavond', 'tot 20.00', true], ['Zondag', 'Zondag', '13.00', false]]);
});

test('een week zonder kaartjes: een proefronde, en dat staat er', () => {
  const { p, k } = kijk({ quiz: quiz({ kaartjes: false }) }, op(10, 13, 5));
  assert.deepEqual([p.win, k.kop, labels(p.stand)], ['Dit is een proefronde: er valt deze week niets te winnen.', 'Proefronde, zonder prijs', ['Doe mee*']]);
  assert.equal(kijk({ quiz: quiz({ kaartjes: true }) }, op(10, 13, 5)).k.kop, 'Win twee bioscoopkaartjes');
  const straks = kijk({ quiz: null, volgende: [week(0, 'horror', { kaartjes: false })] }, op(9, 13)); assert.equal(straks.k.kop, 'Proefronde, zonder prijs', 'ook als hij nog open moet gaan');
});
test('waarom je je niet kunt opgeven, met de knop die helpt', () => {
  const st = (m, q, gezien) => kijk({ mij: mij(m), quiz: quiz(q) }, op(10, 14), gezien).p.stand, tot = 'Opgeven kan tot vanavond 23.59.';
  assert.deepEqual([st({ gezien: 31 }, {}, 31).regels, labels(st({ gezien: 31 }, {}, 31))], [['Je hebt 31 films gezien. Nog 19 en je kunt meedoen.', 'Opgeven kan tot vanavond 23.59, vanaf 18 jaar.'], ['Snel raten*', 'Importeer van Letterboxd']], 'wie 17 is, leest dat vóór hij gaat raten');
  const naamloos = st({ profiel: false }); assert.deepEqual([naamloos.regels, naamloos.onder, naamloos.stoelen, labels(naamloos)], [['Kies eerst een gebruikersnaam. Die zien de andere deelnemers.'], [tot], null, ['Kies een naam*']]);
  assert.deepEqual([st({ geschorst: true }).regels, st({ beheerder: true }).regels], [['Je account is geschorst. Je kunt nu niet meedoen.'], ['Jij maakt de vragen, dus je kunt niet meedoen.']]);
  assert.deepEqual(st({ weerVanaf: op(17, 13) }).regels, ['Je hebt de vorige quiz gewonnen.', 'Vanaf zondag 17 januari kun je weer meedoen.']);
  const vol = st({}, { bezet: 250 }); assert.deepEqual([vol.kop, vol.regels, vol.herinner, labels(vol)], ['Alle stoelen zijn bezet', ['Opgeven voor de volgende kan zondag 17 januari om 13.00.'], true, []]);
  assert.equal(kijk({ quiz: quiz({ bezet: 250 }) }, op(10, 14)).k.regel, 'Alle stoelen zijn bezet');
  const uit = kijk({ quiz: quiz({ uitgesloten: 'Je had twee accounts.' }) }, op(12, 14)); assert.deepEqual([uit.p.stand.kop, uit.p.stand.regels, uit.p.stand.reden], ['Je doet niet meer mee aan deze quiz', ['Je had twee accounts.'], true]);
  assert.equal(uit.k.kop, 'Je doet niet meer mee aan deze quiz'); assert.deepEqual([uit.p.films, uit.p.week, uit.p.oefenen], [null, null, false], 'verder is er niets meer te doen');
});

test('de zaal is vol, en je kunt toch al niet meedoen: dan staat dat voorop, en wanneer de volgende opengaat', () => {
  const zo = op(10, 14), v = 'Opgeven voor de volgende kan zondag 17 januari om 13.00', x = (m, gezien, volgende = [week(1, 'horror')]) => kijk({ mij: mij({ gezien, ...m }), quiz: quiz({ bezet: 250 }), volgende }, zo, gezien).p;
  const kort = s => [s.kop, s.regels, s.onder, labels(s), s.herinner];
  assert.deepEqual(kort(x({}, 31).stand), ['Alle stoelen zijn bezet', ['Je hebt 31 films gezien. Nog 19 en je kunt meedoen.', v + ', vanaf 18 jaar.'], [], ['Snel raten*', 'Importeer van Letterboxd'], true], 'anders haast je je voor niets');
  const naam = x({ profiel: false }, 60); assert.deepEqual(kort(naam.stand), ['Alle stoelen zijn bezet', [v + '.', 'Kies eerst een gebruikersnaam. Die zien de andere deelnemers.'], [], ['Kies een naam*'], true]);
  assert.deepEqual([naam.rij.ik, naam.rij.vol], [false, true], 'op jouw plek zit dan al iemand'); assert.deepEqual(x({}, 31, []).stand.regels, ['Je hebt 31 films gezien. Nog 19 en je kunt meedoen.'], 'weten we nog niet wanneer de volgende is, dan staat dat er niet');
});
test('films die je zelf toevoegde, tellen niet mee: dat staat er alleen als het uitmaakt', () => {
  const eigen = nr => ({ id: 'c' + nr, custom: true, logs: [{ d: '2026-12-01' }] }), zie = gezien => kijk({ mij: mij({ gezien }) }, op(10, 14), gezien).p.stand.regels, was = store.films.all;
  assert.equal(zie(48).length, 2); store.films.all = () => [eigen(1), { id: 603, logs: [{ d: '2026-12-01' }] }];
  try { assert.deepEqual(zie(48).slice(0, 2), ['Je hebt 48 films gezien. Nog 2 en je kunt meedoen.', 'Films die je zelf toevoegde, tellen niet mee.']); assert.deepEqual(zie(50), []) } finally { store.films.all = was }
});

test('je doet mee: van zondag tot de uitslag', () => {
  const st = (nu, q) => kijk({ quiz: quiz({ ...MEE, ...q }) }, nu), kort = x => [x.p.stand.kop, x.p.stand.regels, labels(x.p.stand), x.p.stand.stil?.label ?? null];
  assert.deepEqual(kort(st(op(10, 14))), ['Je doet mee', ['Morgen om 12.00 zie je de films.'], [], 'Meld je af']);
  const ma = st(op(11, 13), { films: [603, 78] }); assert.deepEqual([...kort(ma), ma.p.films], ['Je doet mee', ['Woensdag om 20.00 is de quiz.'], [], 'Meld je af', [603, 78]]);
  assert.deepEqual([ma.k.kop, ma.k.regel, ma.k.meteen], ['Je doet mee', 'Woensdag om 20.00 is de quiz.', false]); assert.equal(ma.p.doel, 'Haal de meeste punten in 15 vragen over sciencefiction.', 'wanneer staat er vlak onder al');
  const laat = st(op(11, 13), { films: null }); assert.deepEqual([laat.p.stand.regels, laat.p.films], [['Woensdag om 20.00 is de quiz.', 'De films komen nog.'], null]);
  const zaal = st(op(13, 19, 50)); assert.deepEqual([...kort(zaal), zaal.p.stand.tot, zaal.p.oefenen, zaal.k.meteen, zaal.k.tot], ['De quiz begint over', [], ['Naar binnen*'], null, op(13, 20), false, true, op(13, 20)]);
  assert.deepEqual(kort(st(op(13, 20, 2))), ['De quiz is bezig', [], ['Naar binnen*'], null]);
  const na = st(op(13, 20, 5), { punten: PUNTEN }); assert.deepEqual(kort(na), ['1.486 punten', ['12 van de 15 vragen goed', 'Morgen om 12.00 staat de top 5 in de groep.'], ['Naar de chat*'], null]);
  assert.deepEqual(kort(st(op(13, 20, 5))), ['Je was er niet bij', ['Morgen om 12.00 staat de top 5 in de groep.'], ['Naar de chat*'], null]);
});

test('wat er bovenaan staat: het licht, het gordijn, het zwarte doek, de top 5 of de winnaar, en wie er op de voorste rij zit', () => {
  const x = (nu, q, extra) => { const { p } = kijk({ quiz: quiz(q), ...extra }, nu); return [p.doek, p.rij && [p.rij.ik, p.rij.vol, p.rij.buren]] }, zo = op(10, 14), ma = op(11, 13), na = op(13, 20, 5), don = op(14, 13);
  const uitslag = (plek, van = 131) => ({ ...MEE, spelers: van, punten: plek && PUNTEN, uitslag: { top: TOP, plek, gewonnen: plek === 1, van } }), prijs = stand => ({ prijs: { id: 'p', gesprek: 'f', stand, tot: op(21, 23, 59) }, mij: mij({ weerVanaf: op(24, 13) }) });
  assert.deepEqual([x(zo, { bezet: 0 }), x(zo, { bezet: 1 }), x(zo, {})], [['licht', [false, false, 0]], ['licht', [false, false, 1]], ['licht', [false, false, 8]]], 'jouw stoel is leeg, en naast je zit wie er is');
  assert.deepEqual([x(zo, { ...MEE, bezet: 1 }), x(zo, { ...MEE, bezet: 2 }), x(ma, MEE)], [['licht', [true, false, 0]], ['licht', [true, false, 1]], ['licht', [true, false, 8]]], 'je telt jezelf niet mee als buur');
  assert.deepEqual(x(zo, { bezet: 250 }), ['licht', [false, true, 8]], 'vol: er zit iemand op jouw plek'); assert.deepEqual(x(op(9, 13), {}, { quiz: null, volgende: [week(0, 'horror')] }), ['licht', [false, false, 0]]);
  assert.deepEqual(x(zo, {}, { mij: mij({ gezien: 12 }) })[0], 'licht'); assert.equal(kijk({ mij: mij({ gezien: 12 }) }, zo, 12).p.rij, null, 'te weinig films: op die plek staat hoe ver je bent');
  assert.deepEqual([x(op(13, 19, 50), MEE), x(op(13, 20, 2), MEE)], [['gordijn', [true, false, 8]], ['gordijn', [true, false, 8]]]);
  assert.deepEqual([x(ma, { ...MEE, afgezegd: 'zelf' }), x(ma, { uitgesloten: 'x' })], [['gordijn', null], ['gordijn', null]]);
  assert.deepEqual([x(na, { ...MEE, punten: PUNTEN }), x(na, MEE)], [['zwart', [true, false, 8]], ['zwart', [false, false, 8]]], 'was je er niet, dan is je stoel leeg');
  assert.deepEqual([x(don, uitslag(23)), x(don, uitslag(null)), x(don, uitslag(1)), x(don, uitslag(1, 3))], [['lijst', null], ['lijst', null], ['winst', [true, false, 8]], ['winst', [true, false, 2]]]);
  assert.deepEqual([x(op(15, 9), uitslag(23)), x(op(15, 9), uitslag(1), prijs('invullen')), x(op(15, 9), uitslag(23), { volgende: [] })], [['licht', [false, false, 0]], ['winst', [true, false, 8]], ['gordijn', null]]);
  const won = kijk({ quiz: quiz(uitslag(1)), ...prijs('gestuurd') }, op(15, 9)).p; assert.deepEqual([won.stand.regels, won.stand.onder, won.week, won.prijs.kop, won.opDoek], [[], ['Vanaf zondag 24 januari kun je weer meedoen.'], null, 'Je kaartjes staan klaar', true], 'onder de knop: niet alsof je met het kaartje moet wachten');
  const weer = kijk({ prijs: prijs('gestuurd').prijs }, zo).p; assert.deepEqual([weer.doek, weer.prijs.knop.label, labels(weer.stand)], ['licht', 'Naar het gesprek', ['Doe mee*']], 'je mag alweer meedoen: dan gaat de pagina daarover');
});

test('de uitslag: je plek, je hebt gewonnen, of je speelde niet; en na sluiten blijft hij staan tot de volgende', () => {
  const met = (nu, plek, punten = PUNTEN, extra) => kijk({ quiz: quiz({ ...MEE, spelers: 131, punten, uitslag: { top: TOP, plek, gewonnen: plek === 1, van: 131 } }), ...extra }, nu), mijn = x => [x.p.uitslag.groot, ...x.p.uitslag.rest].join(' ');
  const u = met(op(14, 13), 23); assert.deepEqual([mijn(u), u.p.stand.kop, u.p.stand.regels, labels(u.p.stand)], ['23e van de 131, met 1.486 punten', '', ['De groep sluit vanavond om 23.59.'], ['Naar de chat*']]);
  assert.deepEqual(u.p.uitslag.top.map(x => [x.plek, x.naam, x.punten]), [[1, 'Zeynep', '1.932'], [2, 'Milan', '1.905'], [3, 'Naam verborgen', '1.861'], [4, 'Thijs', '1.840'], [5, 'Puck', '1.822']]);
  assert.equal(u.p.win, '', 'wie speelde, ziet eerst wat het werd'); assert.match(met(op(15, 9), 23).p.win, /^Win twee/);
  assert.deepEqual([u.k.kop, u.k.regel], ['Je werd 23e', 'Bekijk de top 5']); assert.deepEqual([met(op(14, 13), 1).p.uitslag.won, u.p.uitslag.won, met(op(14, 13), 1).k.kop], [true, false, 'Je hebt gewonnen!']);
  const niet = met(op(14, 13), null, null); assert.deepEqual([niet.p.uitslag.plek, niet.p.uitslag.groot, niet.p.uitslag.rest, niet.k.kop, niet.k.regel], [null, '', [], 'De uitslag is er', 'Bekijk de top 5']);
  const later = met(op(15, 9), 23); assert.deepEqual([later.p.mee, later.p.naam, later.p.stand.regels, mijn(later)], [false, 'Filmquiz: horror', ['Opgeven kan zondag om 13.00.'], '23e van de 131, met 1.486 punten']);
  assert.deepEqual([later.k.naam, later.k.regel], ['Filmquiz: horror', 'Opgeven kan zondag om 13.00.']); assert.equal(uitslagVan(null), null);
  const uit = met(op(15, 9), 23, PUNTEN, { volgende: [] }); assert.deepEqual([uit.p.stand.regels, uit.p.week, uit.k], [['Er staat nu geen nieuwe quiz klaar.'], null, null]);
  const p = stand => met(op(14, 13), 1, PUNTEN, { prijs: { id: 'p', gesprek: 'f', stand, tot: op(21, 23, 59) } });
  assert.deepEqual([p('invullen').p.prijs.regel, p('invullen').k.kop, p('invullen').k.regel], ['Vul het kaartje in, dan regelen wij de rest. Dat kan tot en met donderdag 21 januari.', 'Je hebt gewonnen!', 'Vul je kaartje in']);
  assert.deepEqual([p('ingevuld').p.prijs.kop, p('gestuurd').p.prijs.kop, p('voorbij').p.prijs], ['We regelen je kaartjes', 'Je kaartjes staan klaar', null]);
});

test('je doet niet mee: de kaart gaat over de volgende week, en op de pagina staat wat er met deze is', () => {
  const x = (nu, q, extra) => kijk({ quiz: quiz(q), ...extra }, nu), w = x(op(12, 9));
  assert.deepEqual([w.p.naam, w.p.stand.regels, w.p.ook, w.k.naam, w.k.regel, w.p.stand.herinner], ['Filmquiz: horror', ['Opgeven kan zondag om 13.00.'], 'Voor de quiz van morgen kun je je niet meer opgeven.', 'Filmquiz: horror', 'Opgeven kan zondag om 13.00.', true]);
  assert.deepEqual(w.p.week.map(r => [r.dag.replace('.', ''), r.voluit]), [['Zo 17 jan', 'Zondag'], ['Ma 18 jan', 'Maandag'], ['Wo 20 jan', 'Woensdag 20 januari'], ['Do 21 jan', 'Donderdag 21 januari']], 'anders lees je: deze woensdag');
  assert.deepEqual(x(op(15, 9)).p.week.map(r => r.dag), ['Zondag', 'Maandag', 'Woensdag', 'Donderdag'], 'vanaf vrijdag is het gewoon komende woensdag');
  assert.equal(x(op(13, 21)).p.ook, ''); assert.equal(x(op(11, 9), { afgezegd: 'te-weinig' }).p.ook, 'Deze week gaat de quiz niet door. Er waren te weinig aanmeldingen.');
  assert.deepEqual(x(op(12, 9), {}, { mij: mij({ gezien: 12 }) }).p.stand.knoppen.length, 0, 'hier staan er wel 312');
  const te = kijk({ quiz: quiz(), mij: mij({ gezien: 12 }) }, op(12, 9), 12).p.stand; assert.deepEqual(te.regels, ['Je hebt 12 films gezien. Nog 38 en je kunt meedoen.', 'Opgeven kan zondag om 13.00, vanaf 18 jaar.'], 'dat staat er de hele week');
  assert.equal(x(op(12, 9), {}, { volgende: [] }).b.stand, 'uit'); assert.equal(x(op(12, 9), {}, { aan: false }).b.stand, 'uit');
});

test('afgezegd terwijl je meedoet: waarom, en wanneer de volgende is', () => {
  const st = a => kijk({ quiz: quiz({ ...MEE, afgezegd: a }) }, op(11, 9)), v = 'Opgeven voor de volgende kan zondag om 13.00.';
  assert.deepEqual([st('te-weinig').p.stand.kop, st('te-weinig').p.stand.regels, st('te-weinig').p.week], ['Deze week gaat de quiz niet door', ['Er waren te weinig aanmeldingen.', v], null]);
  assert.deepEqual([st('geen-vragen').p.stand.regels, st('zelf').p.stand.regels], [['De vragen waren niet op tijd klaar.', v], [v]]);
  // na het spelen ongeldig verklaard: 'gaat niet door' klopt dan niet, want je deed al mee
  const na = kijk({ quiz: quiz({ ...MEE, afgezegd: 'ongeldig' }) }, op(14, 9)), wie = kijk({ quiz: quiz({ afgezegd: 'ongeldig' }) }, op(14, 9));
  assert.deepEqual([na.p.stand.kop, na.p.stand.regels, na.k.kop, na.p.doek, na.p.week], ['Deze quiz telt niet mee', ['Er ging iets mis, dus er komt geen uitslag.', v], 'Deze quiz telt niet mee', 'gordijn', null]);
  assert.equal(wie.p.ook, 'Deze quiz telt niet mee. Er ging iets mis, dus er komt geen uitslag.'); assert.deepEqual([st('zelf').k.kop, st('zelf').k.regel], ['Deze week gaat de quiz niet door', 'Opgeven kan zondag om 13.00.']);
});

test('net na de laatste vraag, met een stand van ervoor: je punten komen, en dat is iets anders dan dat je er niet bij was', () => {
  const na = op(13, 20, 5), uit = op(14, 12, 1), x = (s, q, nu = na) => { const { b, p, k } = kijk({ ...s, quiz: quiz({ ...MEE, ...q }) }, nu); return { b, p, k, zie: [p.doek, p.stand.kop, ...p.stand.regels, p.rij.ik, k.stoelen[3]] } };
  const eerder = { nu: op(13, 20, 3) }, net = x(eerder); const TOP5 = 'Morgen om 12.00 staat de top 5 in de groep.', KORT = 'Morgen om 12.00 zie je de top 5.';
  assert.deepEqual(net.zie, ['zwart', 'De quiz is voorbij', 'Je punten komen zo.', TOP5, true, 'ik'], 'je hoofd blijft zitten, ook op de kaart');
  const er = x({}, { punten: PUNTEN }); assert.deepEqual([net.k.kop, net.k.regel, labels(net.p.stand)], ['De quiz is voorbij', KORT, ['Naar de chat*']]);
  assert.deepEqual([er.k.regel, er.p.stand.regels.at(-1), labels(er.p.stand)], [KORT, TOP5, ['Naar de chat*']], 'onder je stoel verandert er niets als je punten er zijn: de knop verspringt niet');
  assert.deepEqual(x({ ...eerder, fout: 'offline' }).zie.slice(1, 4), ['De quiz is voorbij', 'Zodra je weer internet hebt, zie je hier hoe het ging.', TOP5]); assert.equal(x({ ...eerder, fout: 'server' }).p.stand.regels[0], 'Je punten komen zo.', 'een haperende server is zo weer terug');
  assert.deepEqual(x({}).zie, ['zwart', 'Je was er niet bij', TOP5, false, ''], 'een stand van erna zonder punten: dan pas weten we het');
  assert.deepEqual(er.zie.slice(1, 4), ['1.486 punten', '12 van de 15 vragen goed', TOP5]);
  // en hetzelfde als de uitslag er hoort te zijn, maar nog niet binnen is
  const oud = { nu: op(14, 11, 50) }; assert.deepEqual(x(oud, { punten: PUNTEN }, uit).zie, ['zwart', '1.486 punten', '12 van de 15 vragen goed', 'De top 5 komt zo.', true, 'ik']); assert.deepEqual(x(oud, {}, uit).zie, ['zwart', 'Je was er niet bij', 'De top 5 komt zo.', false, '']);
  assert.deepEqual(x(eerder, {}, uit).zie, ['zwart', 'De quiz is voorbij', 'De top 5 komt zo.', true, 'ik'], 'je was een halve dag weg');
  assert.deepEqual(x({ ...eerder, fout: 'offline' }, {}, uit).zie.slice(1, 3), ['De quiz is voorbij', 'Zodra je weer internet hebt, zie je hier hoe het ging.']);
});

test('nul punten: wel de streepjes, en winnen kan niet zonder punten', () => {
  const NUL = { punten: 0, goed: 0, van: 15 }, na = kijk({ quiz: quiz({ ...MEE, punten: NUL }) }, op(13, 20, 5)); assert.deepEqual([na.p.stand.kop, na.p.stand.punten, na.p.stand.regels[0]], ['0 punten', NUL, '0 van de 15 vragen goed']);
  const met = (plek, top, nu = op(14, 13)) => kijk({ quiz: quiz({ ...MEE, punten: plek && NUL, uitslag: { top, plek, van: plek ? 3 : 0 } }) }, nu);
  for (const plek of [1, 2, null]) {   // de server geeft iedereen die iets instuurde een plek, maar in de top staat alleen wie punten haalde
    const { p, k } = met(plek, []); assert.deepEqual([p.doek, p.stand.kop, p.stand.regels, k.kop, k.regel], ['zwart', 'Niemand haalde punten', ['De groep sluit vanavond om 23.59.'], 'De uitslag is er', 'Niemand haalde punten'], 'plek ' + plek);
  }
  const laatste = met(131, TOP); assert.deepEqual([laatste.p.doek, laatste.k.kop, laatste.k.regel], ['lijst', 'Je werd 131e', 'Bekijk de top 5']);
});

test('of je won zegt de server: op plek 1 staan is niet genoeg, en wie de kaartjes doorkreeg won niet', () => {
  const met = (uitslag, extra, nu = op(14, 13)) => kijk({ quiz: quiz({ ...MEE, punten: PUNTEN, uitslag: { top: TOP, van: 130, ...uitslag } }), ...extra }, nu);
  const eerste = met({ plek: 1, gewonnen: false }); assert.deepEqual([eerste.p.doek, eerste.p.prijs, eerste.k.kop], ['lijst', null, 'Je staat nu op plek 1'], 'de winnaar viel weg nadat hij de kaartjes had');
  assert.equal(met({ plek: null, gewonnen: true }).p.doek, 'lijst', 'je won, maar je account is nu geschorst');
  const prijs = (plek, stand = 'invullen') => ({ prijs: { id: 'p', gesprek: 'f', stand, plek, tot: op(21, 23, 59) } }), kop = x => [x.p.prijs.kop, x.k.kop, x.k.naam], open = s => kijk(s, op(10, 14));
  assert.deepEqual(kop(open(prijs(2))), ['De kaartjes zijn voor jou!', 'De kaartjes zijn voor jou!', 'Filmquiz']); assert.equal(open(prijs(1)).p.prijs.kop, 'Je hebt gewonnen!');
  assert.equal(open(prijs(2, 'ingevuld')).p.prijs.kop, 'We regelen je kaartjes', 'daarna is er geen verschil meer');
  // je won deze week, en kreeg er ook nog die van een andere week bij: de kaart gaat dan over deze
  assert.deepEqual([met({ plek: 1, gewonnen: true }, prijs(3)).k.kop, met({ plek: 1, gewonnen: true }, prijs(1)).k.regel], ['Je hebt gewonnen!', 'Vul je kaartje in']);
});
test('je speelde wel, maar je telt niet mee: dan was je er niet "niet bij"', () => {
  const zin = punten => mijnPlek(uitslagVan(quiz({ ...MEE, punten, uitslag: { top: TOP, plek: null, van: 130 } }))).replace(/<[^>]+>/g, '');
  assert.deepEqual([zin(PUNTEN), zin(null)], ['Je telt niet mee in deze uitslag', 'Je was er niet bij']);
});
test('afmelden: zolang het open is komt je stoel vrij, daarna kun je zelf ook niet meer terug', () => {
  const af = nu => kijk({ quiz: quiz(MEE) }, nu).p.stand.stil; assert.deepEqual([af(op(10, 14)).label, af(op(10, 14)).uitleg], ['Meld je af', undefined]);
  assert.equal(af(op(11, 9)).uitleg, 'Je kunt je daarna niet meer opgeven voor deze week.');
});
test('een prijs van eerder drukt niet weg wat er deze week speelt', () => {
  const oud = (st = 'invullen') => ({ prijs: { id: 'p', gesprek: 'f', stand: st, tot: op(21, 23, 59) } }), kaart = (nu, q, extra) => { const { k } = kijk({ ...oud(), quiz: quiz(q), ...extra }, nu); return [k.naam, k.kop, k.regel, k.meteen] };
  const punten = { ...MEE, punten: PUNTEN }, uit = plek => ({ ...punten, uitslag: { top: TOP, plek, gewonnen: plek === 1, van: 131 } }), prijs = ['Filmquiz', 'Je hebt gewonnen!', 'Vul je kaartje in', false], deze = 'Filmquiz: sciencefiction';
  assert.deepEqual([kaart(op(10, 14), {}), kaart(op(11, 13), MEE)], [prijs, prijs], 'anders gaat het kaartje voor: daar zit een dag aan vast');
  assert.deepEqual([kaart(op(13, 19, 50), MEE), kaart(op(13, 20, 2), MEE)], [[deze, 'De quiz begint zo', 'Naar binnen', true], [deze, 'De quiz is bezig', 'Naar binnen', true]], 'een tik gaat meteen de zaal in');
  assert.deepEqual([kaart(op(13, 20, 5), punten), kaart(op(14, 13), uit(23))], [[deze, '1.486 punten', 'Morgen om 12.00 zie je de top 5.', false], [deze, 'Je werd 23e', 'Bekijk de top 5', false]], 'anders leek het alsof je deze quiz won');
  assert.deepEqual(kaart(op(14, 13), uit(1)), [deze, 'Je hebt gewonnen!', 'Vul je kaartje in', false], 'tenzij dat zo is'); assert.deepEqual(kaart(op(15, 9), uit(1)), [deze, 'Je hebt gewonnen!', 'Vul je kaartje in', false]);
  // je won een proefronde, en er ligt nog een prijs van een andere week: die hoort niet op het doek
  const { p } = kijk({ ...oud('gestuurd'), quiz: quiz({ ...uit(1), kaartjes: false }) }, op(14, 13)); assert.deepEqual([p.doek, p.opDoek, p.prijs.kop], ['winst', false, 'Je kaartjes staan klaar']); assert.equal(kijk({ ...oud(), quiz: quiz(uit(1)) }, op(14, 13)).p.opDoek, true);
  // de quiz staat uit, en er is dus geen volgende week: je kaartje kun je nog steeds invullen
  for (const q of [uit(23), {}]) { const x = kijk({ ...oud(), quiz: quiz(q), aan: false }, op(15, 9)); assert.deepEqual([x.k.regel, x.p.prijs.knop.label, x.p.stand.regels], ['Vul je kaartje in', 'Vul je kaartje in', ['Er staat nu geen nieuwe quiz klaar.']]) }
  assert.equal(kijk({ ...oud('gestuurd'), aan: false }, op(15, 9)).b.stand, 'uit');
});

test('won je net, dan staat er overal vanaf wanneer je weer mee mag doen, en nergens de zondag ervoor', () => {
  const won = { mij: mij({ weerVanaf: op(24, 13) }), volgende: [week(1, 'horror'), week(2, 'komedie')] }, later = nu => kijk({ ...won, prijs: { id: 'p', gesprek: 'f', stand: 'gestuurd', tot: op(21, 23, 59) } }, nu);
  for (const nu of [op(15, 9), op(17, 14)]) assert.deepEqual([later(nu).k.regel, later(nu).p.stand.onder], ['Weer meedoen vanaf 24 januari.', ['Vanaf zondag 24 januari kun je weer meedoen.']], 'ook als de anderen zich al kunnen opgeven');
  assert.equal(later(op(15, 9)).b.opnieuw.id, 'q2', 'dat is de zondag voor in je agenda'); assert.equal(kijk({ volgende: won.volgende }, op(15, 9)).b.opnieuw.id, 'q1'); assert.equal(kijk({ ...won, volgende: [week(1, 'horror')] }, op(15, 9)).b.opnieuw, null, 'die week kent de server nog niet');
});

test('op de kaart past een lange datum niet: is het een week of langer weg, dan staan er alleen de dag en de maand', () => {
  const dicht = nu => kijk({ quiz: quiz({ ...MEE, afgezegd: 'te-weinig' }) }, nu).k.regel, straks = nu => kijk({ quiz: null, volgende: [week(1, 'horror')] }, nu).k.regel;
  assert.deepEqual([dicht(op(10, 23, 59)), dicht(op(11, 9))], ['Opgeven kan 17 januari.', 'Opgeven kan zondag om 13.00.']);
  assert.deepEqual([straks(op(9, 13)), straks(op(16, 14)), straks(op(17, 9))], ['Opgeven kan 17 januari.', 'Opgeven kan morgen om 13.00.', 'Opgeven kan vandaag om 13.00.']);
});

test('regels breken niet op een rare plek: het getal blijft bij de vragen, en de tijd bij \'om\'', () => {
  const zoek = (s, nu) => { const b = beeldVan(stand({ nu, ...s }), nu, 312); return JSON.stringify([paginaVan(b, nu), kaartVan(b, nu)]) };
  for (const taal of ['nl', 'en']) for (const [s, nu] of [[{}, op(10, 14)], [{ quiz: quiz({ bezet: 250 }) }, op(10, 14)], [{ quiz: quiz({ bezet: 250 }), mij: mij({ profiel: false }) }, op(10, 14)], [{ quiz: quiz(MEE) }, op(11, 13)], [{ quiz: quiz({ ...MEE, afgezegd: 'zelf' }) }, op(11, 13)], [{ quiz: quiz(MEE) }, op(13, 20, 5)], [{}, op(12, 9)]]) {
    setSetting('taal', taal); try { const alles = zoek(s, nu); assert.doesNotMatch(alles, /(\bom|\bat|vanavond) \d|\d (vragen|questions) (over|about)/); assert.match(alles, /\u00a0/) } finally { setSetting('taal', 'nl') }
  }
});

test('hoe het werkt: ook wat je anders pas te laat merkt, en tot wanneer je na de quiz kunt chatten', () => {
  const zinnen = (s, nu) => kijk(s, nu).p.uitleg, chat = l => l.filter(z => z.includes('chatten'));
  assert.deepEqual(zinnen({ quiz: quiz(MEE) }, op(10, 14)), ['Iedereen speelt tegelijk: 15 vragen, met 10 seconden per vraag. Kom je te laat, dan mis je de eerste.',
    'Een goed antwoord is 100 punten. Hoe sneller, hoe meer: tot 150.', 'Je eerste antwoord telt. Ga je tijdens een vraag uit de app, dan telt die vraag niet.', 'Na de quiz kun je met elkaar chatten, tot donderdag 23.59.']);
  assert.deepEqual([chat(zinnen({ quiz: quiz(MEE) }, op(13, 21))), chat(zinnen({ quiz: quiz(MEE) }, op(14, 13)))], [['Na de quiz kun je met elkaar chatten, tot morgen 23.59.'], ['Na de quiz kun je met elkaar chatten, tot vanavond 23.59.']]);
  assert.deepEqual(chat(zinnen({}, op(12, 9))), ['Na de quiz kun je met elkaar chatten, tot donderdag 21 januari 23.59.'], 'de pagina gaat dan over de volgende week');
  // gaat de quiz niet door, of ben je eruit gehaald, dan komt er geen chat
  for (const q of [{ ...MEE, afgezegd: 'zelf' }, { uitgesloten: 'Je had twee accounts.' }]) assert.deepEqual(chat(zinnen({ quiz: quiz(q) }, op(12, 14))), []);
});
test('in het Engels, en op de website', () => {
  assert.match(uitleg({ web: true }).join(' '), /tabblad of venster/);
  setSetting('taal', 'en');
  try {
    const gewoon = s => s.replace(/\u202f/g, ' '), { p } = kijk({ quiz: quiz(MEE) }, op(10, 14)), alle = JSON.stringify(p); assert.equal(uitleg().at(-1), 'The questions are in Dutch.');
    assert.deepEqual(p.stand.regels.map(gewoon), ['See the films tomorrow at 12:00 PM.']); assert.doesNotMatch(alle, /quiz\.pagina|\{\w+\}/);
    const u = uitslagVan(quiz({ ...MEE, punten: PUNTEN, uitslag: { top: TOP, plek: 23, van: 1131 } })); assert.equal([u.groot, ...u.rest].join(' '), '23rd out of 1,131, with 1,486 points');
    for (const [n, s] of [[1, '1st'], [2, '2nd'], [3, '3rd'], [11, '11th'], [22, '22nd'], [113, '113th']]) assert.equal(kijk({ quiz: quiz({ ...MEE, punten: PUNTEN, uitslag: { top: TOP, plek: n, gewonnen: n === 1, van: 131 } }) }, op(14, 13)).k.kop, n === 1 ? 'You won!' : 'You came ' + s);
  } finally { setSetting('taal', 'nl') }
});
