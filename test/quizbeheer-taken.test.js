// Het beheer van de filmquiz: wat er wanneer moet gebeuren, wat er dan nog kan, en hoe het scherm dat zegt. Het toestel staat in New York: alles rekent toch
// in Nederlandse tijd.
process.env.TZ = 'America/New_York';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import './hulp/browser.js';

const { addTexts } = await import('../src/core/i18n/index.js'), { setSetting } = await import('../src/core/settings.js');
const lees = f => JSON.parse(readFileSync(new URL(`../src/features/quizbeheer/${f}.json`, import.meta.url), 'utf8'));
addTexts('nl', lees('nl'), 'quizbeheer'); addTexts('en', lees('en'), 'quizbeheer');
const { tijdstip: op, plusDagen } = await import('../src/features/quizbeheer/tijd.js');
const K = await import('../src/features/quizbeheer/taken.js'), W = await import('../src/features/quizbeheer/woorden.js');
const { VRAGEN, eindVan } = await import('../src/features/quiz/klok.js');

/** Een vaste spatie als '_': daar breekt een regel niet. */
const vast = s => s.replace(/\u00a0/g, '_');
beforeEach(() => setSetting('taal', 'nl'));

// ---------- wat moet er nog? ----------
const DAG = 86_400_000;
/** De week van maandag 18 januari 2027. */
const week = (o = {}, maandag = '2027-01-18') => {
  const na = (n, tijd) => op(plusDagen(maandag, n), tijd);
  return { id: maandag, maandag, genre: 'horror', openOp: na(-1, '13:00'), dichtOp: na(-1, '23:59'), filmsOp: na(0, '12:00'), startOp: na(2, '20:00'),
    uitslagOp: na(3, '12:00'), sluitOp: na(3, '23:59'),
    films: [], vragen: 0, bezet: 12, spelers: null, kaartjes: true, geteld: false, afgezegd: null, uitslag: false, prijs: null, ...o };
};
const zes = [1, 2, 3, 4, 5, 6], wat = (...a) => K.takenVan(...a).map(t => t.wat + (t.laat ? '!' : ''));

test('de taken van een week, precies op de grens', () => {
  const q = week(), klaar = week({ films: zes, vragen: VRAGEN });
  assert.deepEqual(K.takenVan(q, q.openOp), [{ wat: 'films', voor: q.filmsOp, laat: false }, { wat: 'vragen', voor: op('2027-01-20', '19:00'), laat: false }]);
  assert.deepEqual(wat(q, q.filmsOp - 1), ['films', 'vragen']); assert.deepEqual(wat(q, q.filmsOp), ['films!', 'vragen']);
  assert.deepEqual(wat(week({ films: zes.slice(0, 4) }), q.openOp), ['films', 'vragen'], 'vier is te weinig');
  assert.deepEqual(wat(week({ films: zes.slice(0, 5) }), q.openOp), ['vragen']); assert.deepEqual(wat(week({ films: zes, vragen: 14 }), q.openOp), ['vragen']);
  const vroeg = week({ films: zes.slice(3), vragen: 14, startOp: op('2027-01-18', '12:30') });   // verzet naar maandagmiddag
  assert.deepEqual(wat(vroeg, q.openOp), ['vragen', 'films'], 'de vragen moeten er dan om 11.30 staan, en de films om 12.00');
  assert.deepEqual(wat(klaar, q.openOp), []); assert.deepEqual(wat(klaar, q.startOp), [], 'tijdens de quiz is er niets te doen');
  assert.deepEqual(wat(klaar, eindVan(q) - 1), []); assert.deepEqual(K.takenVan(klaar, eindVan(q)), [{ wat: 'nakijken', voor: q.uitslagOp }]);
  assert.deepEqual(wat(klaar, q.uitslagOp), []); const hier = { wat: 'los', los: 1, mis: [], mist: 0 };
  assert.deepEqual([q.openOp, q.filmsOp].map(nu => wat(klaar, nu, null, hier, hier).join(' ')), ['keuze hier', 'hier keuze'], 'zien de spelers de films al, dan de vragen');
  for (const afgezegd of ['zelf', 'overslaan', 'te-weinig']) assert.deepEqual(wat(week({ afgezegd }), q.openOp), [], afgezegd);
});

test('afgezegd omdat de vragen er niet stonden: tot de start is hij te redden, en dat gaat voor alles', () => {
  const nu = op('2027-01-20', '19:05'), q = o => week({ films: zes, afgezegd: 'geen-vragen', ...o }), volgende = week({}, '2027-01-25');
  const zeg = (x, moment = nu) => { const [taak] = K.takenVan(x, moment); return [W.taakKop({ q: x, ...taak }, moment), W.taakZin({ q: x, ...taak }, moment)] };
  const zin = 'De quiz is afgezegd omdat ze er niet stonden. Staan alle 15 er vóór vandaag 20.00, dan kan hij nog doorgaan.';
  assert.deepEqual(zeg(q({ vragen: 9 })), [{ kop: 'Nog 6 vragen', zin, knop: 'Naar de vragen' }, 'Nog te doen: de vragen klaarzetten, vóór vandaag 20.00']);
  assert.equal(zeg(q())[0].kop, 'Zet de vragen klaar'); assert.deepEqual(zeg(q({ vragen: 15 })), [
    { kop: 'Laat de quiz toch doorgaan', zin: 'Alle 15 vragen staan er nu. Doorgaan kan tot vandaag 20.00.', knop: 'Bekijk de week' },
    'Nog te doen: de quiz laten doorgaan, vóór vandaag 20.00'
  ]);
  const gister = uitslag(prijs({ stand: 'ingevuld', dag: '2027-01-20' }), { maandag: '2027-01-11' });   // die had er al moeten zijn
  const rij = K.alleTaken({ aan: true, weken: [gister.week, q({ vragen: 15 }), volgende] }, nu, new Map([[gister.week.id, gister]]));
  assert.deepEqual(rij.slice(0, 2).map(t => t.q.maandag + ' ' + t.wat), ['2027-01-18 door', '2027-01-11 kopen']);
  assert.deepEqual(K.takenVan(q(), q().startOp), [], 'daarna kan het alleen nog op een ander moment');
});

test('een verzette quiz: de vragen die de spelers al zagen moeten nieuw', () => {
  const start = op('2027-01-21', '20:00'), q = week({ films: zes, vragen: VRAGEN, startOp: start }), nu = op('2027-01-21', '09:00');
  const d = { week: q, vragen: Array.from({ length: VRAGEN }, (_, i) => ({ nr: i + 1, geschrapt: i < 6 })), spelers: [], prijzen: [] };
  assert.deepEqual([K.isVerzet(week()), K.isVerzet(q)], [false, true]); assert.deepEqual([K.alGezien(q, nu, d), K.vragenKlaar(q, nu, d)], [6, 9]);
  assert.deepEqual(K.takenVan(q, nu, d), [{ wat: 'nieuw', voor: start, n: 6, laat: false }], 'dat kan tot de start: met de rest gaat hij ook door');
  assert.deepEqual(K.takenVan(q, nu), [], 'zonder de hele week weten we het niet');
  assert.equal(K.alGezien(q, start, d), 0, 'daarna is het gewoon een geschrapte vraag');
  const { kop, zin } = W.taakKop({ q, wat: 'nieuw', voor: start, n: 6 }, nu, d);
  assert.deepEqual([kop, zin], ['Zet 6 nieuwe vragen klaar', 'Vóór vandaag 20.00. De spelers zagen de oude al, dus die tellen niet meer mee.']);
  assert.equal(W.taakZin({ q, wat: 'nieuw', voor: start, n: 6 }, nu), 'Nog te doen: nieuwe vragen klaarzetten, vóór vandaag 20.00');
  assert.deepEqual([W.kort(q, nu, d), W.kort(q, nu)], ['6 films, 9 vragen', 'Klaar']);
  const twaalf = K.takenVan({ ...q, vragen: 12 }, nu, { ...d, vragen: d.vragen.slice(0, 12) });
  assert.deepEqual(twaalf.map(t => t.wat), ['vragen'], 'ontbreken er ook vragen, dan gaat dat voor');
});

const speler = (naam, plek, o) => ({
  gebruikersnaam: naam, weergavenaam: naam, punten: 1000 - plek, goed: 9, ms: 1, plek, gespeeld: true, weg: 0, uitgesloten: false, geschorst: false, ...o
});
const prijs = o => ({ id: 'p1', stand: 'invullen', plek: 1, tot: 0, dag: null, gebruikersnaam: 'sanne', weergavenaam: 'Sanne', berichten: [], ...o });
/** Een hele week na de uitslag. o: week (kolommen), maandag, spelers, eerder (doorgegeven prijzen). */
const uitslag = (p, o = {}) => ({
  week: week({ uitslag: true, spelers: 3, prijs: p ? { stand: p.stand, wacht: false } : null, ...o.week }, o.maandag), vragen: [],
  prijzen: p ? [p, ...(o.eerder || [])] : [], spelers: o.spelers || [speler('sanne', 1), speler('bo', 2), speler('kim', 3)]
});

test('de prijs: kopen, antwoorden en doorgeven', () => {
  const nu = op('2027-01-22', '10:00'), t = d => K.takenVan(d.week, nu, d);
  assert.deepEqual(t(uitslag(prijs())), [], 'de winnaar is aan zet');
  assert.deepEqual(t(uitslag(prijs({ stand: 'ingevuld', dag: '2027-01-30' }))), [{ wat: 'kopen', voor: op('2027-01-30', '00:00'), dag: '2027-01-30', laat: false }]);
  assert.equal(t(uitslag(prijs({ stand: 'ingevuld', dag: '2027-01-22' })))[0].laat, true, 'de dag is er al');
  assert.deepEqual(K.takenVan(uitslag(prijs({ stand: 'ingevuld' })).week, nu), [{ wat: 'kopen', voor: null, dag: null, laat: false }], 'zonder de hele week');
  assert.deepEqual(t(uitslag(prijs({ stand: 'voorbij' }))).map(x => x.wat), ['doorgeven']); assert.deepEqual(t(uitslag(prijs({ stand: 'gestuurd' }))), []);
  assert.deepEqual(K.takenVan(week({ uitslag: true, prijs: { stand: 'gestuurd', wacht: true } }), nu).map(x => x.wat), ['antwoorden']);
  assert.deepEqual(t(uitslag(null, { spelers: [speler('sanne', 1, { punten: 0 })] })), [], 'niemand had punten');
  assert.deepEqual(t(uitslag(null, { week: { kaartjes: false } })), [], 'een week zonder kaartjes: er is niets door te geven');
});

test('hoe het met de kaartjes staat, en naar wie ze gaan als de winnaar ze niet krijgt', () => {
  const nu = op('2027-01-22', '10:00'), naar = d => [K.prijsStand(d.week, nu, d), K.volgendeWinnaar(d)?.gebruikersnaam];
  for (const stand of ['invullen', 'ingevuld', 'gestuurd']) assert.deepEqual(naar(uitslag(prijs({ stand }))), [stand, 'bo']);
  assert.deepEqual(naar(uitslag(prijs({ stand: 'voorbij' }))), ['door', 'bo']);
  const zonder = uitslag(prijs({ stand: 'voorbij' }), { spelers: [speler('sanne', null, { uitgesloten: true }), speler('bo', 1)] });
  assert.deepEqual(naar(zonder), ['door', 'bo'], 'de winnaar is uitgesloten');
  const tweede = uitslag(prijs({ gebruikersnaam: 'bo', stand: 'voorbij' }), { eerder: [prijs({ id: 'p0', stand: 'voorbij' })] });
  assert.deepEqual(naar(tweede), ['door', 'kim'], 'sanne had al een beurt');
  const op2 = [speler('sanne', 1), speler('bo', 2, { punten: 0 })];
  assert.deepEqual(naar(uitslag(prijs({ stand: 'voorbij' }), { spelers: op2 })), ['stil', undefined]);
  assert.deepEqual(naar(uitslag(prijs({ stand: 'voorbij' }), { spelers: [speler('sanne', 1, { geschorst: true })] })), ['eruit', undefined]);
  // het account van de winnaar is weg: de server zegt of een ander ze nog kan krijgen
  assert.deepEqual(naar(uitslag(null, { week: { prijs: { stand: 'voorbij', wacht: false } } })), ['door', 'sanne']);
  assert.deepEqual(naar(uitslag(null)), ['weg', 'sanne'], 'ze waren al verstuurd, dus doorgeven kan niet meer');
  assert.equal(naar(uitslag(null, { spelers: [] }))[0], 'geen'); assert.equal(naar(uitslag(null, { week: { kaartjes: false } }))[0], 'zonder');
  assert.equal(K.prijsStand(week({ uitslag: true, prijs: { stand: 'voorbij' } }), nu), 'door', 'zonder de hele week: het grove');
});

test('waarom een week niet doorging: met het aantal aanmeldingen, zolang de server dat weet', () => {
  const nu = op('2027-01-20', '10:00'), q = o => week({ afgezegd: 'te-weinig', ...o });
  assert.deepEqual([0, 1, 3].map(bezet => W.redenVan(q({ bezet }), nu)), ['Niemand gaf zich op.', 'Er was maar 1 aanmelding.', 'Er waren maar 3 aanmeldingen.']);
  assert.equal(W.redenVan(q({ bezet: 0 }), q().sluitOp + 31 * DAG), 'Er waren te weinig aanmeldingen.', 'na een maand zijn ze gewist');
  assert.equal(W.redenVan(q({ afgezegd: 'zelf' }), nu), 'Je hebt hem afgezegd.');
});

test('na de uitslag: bovenaan en in de lijst staat hetzelfde verhaal', () => {
  const nu = op('2027-01-22', '10:00'), eruit = [speler('sanne', null, { uitgesloten: true })];
  const zeg = (d, moment = nu) => {
    const [taak] = K.takenVan(d.week, moment, d), { kop, zin } = taak ? W.taakKop({ q: d.week, ...taak }, moment, d) : W.standKop(d.week, moment, d);
    return [kop, vast(zin), W.kort(d.week, moment, d)];
  };
  const tot = op('2027-01-28', '23:59'), niemand = 'Er is niemand meer om de kaartjes aan te geven.';
  assert.deepEqual(zeg(uitslag(prijs({ tot }))),
    ['Sanne heeft gewonnen', 'Het invulkaartje staat open tot donderdag 23.59. Daarna kun je de kaartjes doorgeven.', 'Wacht op de winnaar']);
  assert.deepEqual(zeg(uitslag(prijs({ stand: 'ingevuld', dag: '2027-01-30' }))),
    ['Koop de kaartjes', 'Vóór zaterdag 30_januari. Dan wil Sanne naar de film.', 'Kaartjes kopen']);
  assert.deepEqual(zeg(uitslag(prijs({ stand: 'ingevuld' }))), ['Koop de kaartjes', '', 'Kaartjes kopen'], 'geen dag: dan ook geen halve zin');
  const wil = dag => { const d = uitslag(prijs({ stand: 'ingevuld', dag })), [taak] = K.takenVan(d.week, nu, d); return [zeg(d)[1], W.taakZin({ q: d.week, ...taak }, nu)] };
  assert.deepEqual(wil('2027-01-22'), ['Sanne wil vandaag naar de film. Lukt dat niet meer, vraag dan of een andere dag ook goed is.',
    'Nog te doen: de kaartjes kopen. De winnaar wil vandaag gaan.'], 'voor vanavond kan het nog');
  assert.deepEqual(wil('2027-01-21'), ['Sanne wilde gisteren gaan. Vraag of een andere dag ook goed is.', 'Nog te doen: de kaartjes kopen. De winnaar wilde gisteren gaan.']);
  assert.deepEqual(zeg(uitslag(prijs({ stand: 'voorbij' }))), ['De kaartjes kunnen naar de volgende', 'Sanne reageerde niet op tijd.', 'Kaartjes doorgeven']);
  assert.deepEqual(zeg(uitslag(prijs({ stand: 'voorbij' }), { spelers: [speler('sanne', 1)] })),
    ['Sanne reageerde niet op tijd', niemand, 'Winnaar reageerde niet']);
  assert.deepEqual(zeg(uitslag(prijs({ stand: 'voorbij' }), { spelers: [...eruit, speler('bo', 1)] })),
    ['De kaartjes kunnen naar de volgende', 'Sanne doet niet meer mee.', 'Kaartjes doorgeven']);
  assert.deepEqual(zeg(uitslag(prijs({ stand: 'voorbij' }), { spelers: eruit })), ['Er is geen winnaar', niemand, 'Geen winnaar'], 'uitgesloten');
  assert.deepEqual(zeg(uitslag(prijs({ stand: 'gestuurd', gestuurdOp: op('2027-01-22', '09:05') }))),
    ['Sanne heeft de kaartjes', 'Verstuurd vandaag om 9.05.', 'Kaartjes verstuurd']);
  assert.deepEqual(zeg(uitslag(null, { week: { prijs: { stand: 'voorbij', wacht: false } } })),
    ['De kaartjes kunnen naar de volgende', 'De winnaar doet niet meer mee.', 'Kaartjes doorgeven'], 'zijn account is weg');
  assert.deepEqual(zeg(uitslag(null)), ['De kaartjes zijn verstuurd', 'De winnaar heeft geen account meer.', 'Kaartjes verstuurd']);
  assert.deepEqual(zeg(uitslag(null, { spelers: [] })), ['Er is geen winnaar', 'Niemand haalde punten.', 'Geen winnaar']);
  assert.deepEqual(zeg(uitslag(null, { week: { kaartjes: false } })), ['De quiz is gespeeld', 'Er viel deze week niets te winnen.', 'Gespeeld']);
  assert.deepEqual(zeg(uitslag(prijs({ gebruikersnaam: 'bo', weergavenaam: 'Bo', plek: 2, tot }), { eerder: [prijs({ id: 'p0', stand: 'voorbij' })] }))[0],
    'Bo krijgt de kaartjes', 'nummer twee heeft niet gewonnen');
  // het overzicht heeft de hele week nog niet: dan staat er geen reden bij die misschien niet klopt
  const alleen = week({ uitslag: true, prijs: { stand: 'voorbij', wacht: false } }), [taak] = K.takenVan(alleen, nu);
  assert.deepEqual([W.taakKop({ q: alleen, ...taak }, nu).zin, W.kort(alleen, nu)], ['', 'Kaartjes doorgeven']);
});

test('een maand later zijn alle namen gewist: dan zegt het scherm niet dat er niemand won', () => {
  const later = uitslag(null, { spelers: [] }), { sluitOp } = later.week;
  assert.deepEqual([K.isGewist(later.week, sluitOp + 30 * DAG - 1), K.isGewist(later.week, sluitOp + 30 * DAG)], [false, true]);
  assert.deepEqual([W.standKop(later.week, sluitOp + 31 * DAG, later), W.kort(later.week, sluitOp + 31 * DAG)], [{ kop: 'De quiz is gespeeld', zin: '' }, 'Gespeeld']);
  const over = uitslag(prijs({ stand: 'gestuurd' }), { spelers: [] });
  assert.equal(W.kort(over.week, sluitOp + 31 * DAG, over), 'Kaartjes verstuurd', 'het gesprek blijft langer');
});

test('over alle weken: het dringendste eerst, en niets meer als de quiz uit staat', () => {
  const nu = op('2027-01-22', '10:00'), deze = uitslag(prijs({ stand: 'ingevuld', dag: '2027-02-10' }));
  const volgende = week({ bezet: 0 }, '2027-01-25'), daarna = week({ bezet: 0, films: zes }, '2027-02-01');
  const rij = (x, d) => K.alleTaken(x, nu, d).map(t => t.q.maandag.slice(5) + ' ' + t.wat), alles = { aan: true, weken: [deze.week, volgende, daarna] };
  assert.deepEqual(rij(alles, new Map([[deze.week.id, deze]])), ['01-25 films', '01-25 vragen', '02-01 vragen', '01-18 kopen'], 'de film is pas op 10 februari');
  assert.deepEqual(rij(alles), ['01-18 kopen', '01-25 films', '01-25 vragen', '02-01 vragen'], 'geen dag bekend: zo snel mogelijk');
  assert.deepEqual(rij({ ...alles, aan: false }), ['01-18 kopen'], 'uit: alleen wat al liep');
  assert.deepEqual(K.alleTaken({ aan: false, weken: [week({ bezet: 3 })] }, week().openOp).length, 2, 'er deden al mensen mee, dus die week gaat door');
  assert.equal(K.weekVanNu([week({ afgezegd: 'overslaan' }), volgende], week().openOp).maandag, '2027-01-25');
  assert.equal(K.weekVanNu([week()], week().sluitOp), null);
});

test('wat vandaag of morgen klaar moet zijn gaat voor de vorige winnaar: anders vervalt de quiz om een berichtje', () => {
  /** De volgorde op dit moment. dag: dan wil de winnaar van vorige week naar de film. zegt: hij schreef ook iets. */
  const elk = (moment, { dag = null, zegt = true }, deze) => {
    const stand = dag ? 'ingevuld' : 'gestuurd', p = prijs({ stand, dag, berichten: [{ vanFillem: !zegt }] });
    const d = uitslag(p, { maandag: '2027-01-11', week: { prijs: { stand, wacht: zegt } } });
    return K.alleTaken({ aan: true, weken: [d.week, week(deze)] }, moment, new Map([[d.week.id, d]])).map(t => t.wat + (t.erna ? '+' + t.erna.wat : ''));
  };
  const films = { vragen: VRAGEN }, vragen = { films: zes, vragen: 13 }, bijna = op('2027-01-20', '18:20');
  assert.deepEqual(elk(bijna, {}, vragen), ['vragen', 'antwoorden'], 'over veertig minuten');
  assert.deepEqual(elk(op('2027-01-17', '14:00'), {}, films), ['films', 'antwoorden'], 'morgen');
  assert.deepEqual(elk(op('2027-01-16', '14:00'), {}, films), ['antwoorden', 'films'], 'overmorgen');
  assert.deepEqual(elk(op('2027-01-18', '13:00'), {}, films), ['films', 'antwoorden'], 'te laat, maar het kan nog');
  // kaartjes koop je liefst twee dagen van tevoren, maar ook dat gaat niet voor wat eerder klaar moet zijn
  const koop = (dag, ...a) => [false, true].map(zegt => elk(a[0], { dag, zegt }, a[1]).join(' '));
  assert.deepEqual(koop('2027-01-21', bijna, vragen), ['vragen kopen', 'vragen antwoorden+kopen'], 'de film is morgen, maar de vragen moeten er over veertig minuten staan');
  assert.deepEqual(koop('2027-01-18', op('2027-01-17', '14:00'), films), ['kopen films', 'antwoorden+kopen films'], 'morgen naar de film, en pas morgenmiddag de films');
  assert.deepEqual(koop('2027-01-20', op('2027-01-17', '14:00'), films), ['films kopen', 'films antwoorden+kopen']);
  assert.deepEqual(koop('2027-01-20', op('2027-01-15', '14:00'), films), ['kopen films', 'antwoorden+kopen films'], 'twee dagen van tevoren is dat eerder');
  assert.deepEqual(koop('2027-01-17', op('2027-01-17', '14:00'), films), ['kopen films', 'antwoorden+kopen films'], 'de dag is er al');
});

test('kaartjes die onderweg zijn of niet aankwamen: hoe dringend dat is, en hoe het in één regel heet', () => {
  const zaterdag = op('2027-01-16', '14:00'), zondag = op('2027-01-17', '14:00');   // maandag om 12.00 moeten de films van de volgende week er staan
  const gaat = { bezig: 'zekerStuur' }, bleef = { bezig: null }, berichten = [{ vanFillem: false }];
  const taken = (p, moment) => {
    const d = uitslag(prijs({ stand: 'gestuurd', ...p }), { maandag: '2027-01-11' });
    return K.alleTaken({ aan: true, weken: [d.week, week({ vragen: VRAGEN })] }, moment, new Map([[d.week.id, d]]));
  };
  const rij = (p, moment = zaterdag) => taken(p, moment).map(t => [t.wat, t.hoe, t.erna && '+' + t.erna.wat].filter(Boolean).join(' '));
  assert.deepEqual(rij({}), ['films'], 'verstuurd, dus klaar'); assert.deepEqual(rij({ zending: gaat }), ['sturen onderweg', 'films']);
  assert.deepEqual(rij({ zending: bleef }), ['sturen mislukt', 'films']); assert.deepEqual(rij({ zending: bleef }, zondag), ['films', 'sturen mislukt']);
  assert.deepEqual(rij({ zending: { bezig: 'praat-p1' } }), ['sturen mislukt', 'films'], 'er gaat iets, maar niet de kaartjes');
  assert.deepEqual(rij({ zending: gaat, berichten }), ['sturen onderweg', 'antwoorden', 'films'], 'allebei');
  assert.deepEqual(rij({ stand: 'ingevuld', dag: '2027-01-18', zending: bleef, berichten }, zondag), ['sturen mislukt +kopen', 'antwoorden +kopen', 'films'], 'morgen naar de film');
  const zin = zending => W.taakZin(taken({ zending }, zaterdag)[0], zaterdag);
  assert.deepEqual([zin(gaat), zin(bleef)], ['De kaartjes worden verstuurd.', 'Kaartjes versturen lukte niet.']);
});

test('het bericht van een winnaar: van wie het is, en alleen zolang er een antwoord op hoort', () => {
  const nu = op('2027-01-29', '10:00'), hij = (naam, ...berichten) => prijs({ id: naam, gebruikersnaam: naam, weergavenaam: naam, stand: 'voorbij', berichten });
  const van = { vanFillem: false }, wij = { vanFillem: true };
  const d = (...prijzen) => ({ ...uitslag(prijzen[0], { week: { prijs: { stand: 'gestuurd', wacht: true } } }), prijzen });
  const kop = x => { const [taak] = K.takenVan(x.week, nu, x); return taak ? W.taakKop({ q: x.week, ...taak }, nu, x).kop : null };
  assert.equal(kop(d(hij('Kim', wij), hij('Sanne', wij, van))), 'Sanne schreef je', 'de kaartjes zijn al van Kim');
  assert.equal(kop(d(hij('Kim', wij, van), hij('Sanne', van))), 'Kim schreef je');
  assert.equal(kop(d(hij('Kim', van, wij))), null, 'je schreef het laatst');
  assert.equal(kop(d(hij('Kim', { ...van, stil: true }))), null, 'er hoeft niets terug');
  assert.equal(kop(d(hij('Kim'))), null);
  assert.equal(W.taakKop({ q: week(), wat: 'antwoorden', voor: null }, nu).kop, 'De winnaar schreef je', 'nog niet opgehaald');
});

test('zagen de spelers alle vragen al, dan moeten er een uur vóór de start nieuwe staan', () => {
  const start = op('2027-01-21', '20:00'), q = week({ films: zes, vragen: VRAGEN, startOp: start }), nu = op('2027-01-21', '09:00'), later = start - 3_600_000;
  const d = { week: q, vragen: Array.from({ length: VRAGEN }, (_, i) => ({ nr: i + 1, geschrapt: true })), spelers: [], prijzen: [] };
  const zeg = (x, moment) => { const [taak] = K.takenVan(x, moment, d), { kop, zin } = W.taakKop({ q: x, ...taak }, moment, d); return [kop, zin, W.taakZin({ q: x, ...taak }, moment)] };
  assert.deepEqual(zeg(q, nu), ['Zet 15 nieuwe vragen klaar', 'Vóór vandaag 19.00. De spelers zagen de oude al. Zonder nieuwe gaat de quiz niet door.',
    'Nog te doen: nieuwe vragen klaarzetten, vóór vandaag 19.00']);
  assert.equal(zeg(q, later)[1], 'Ze hadden er vandaag om 19.00 moeten staan. De spelers zagen de oude al.');
  const af = { ...q, afgezegd: 'geen-vragen' };   // de vijftien oude staan er nog: 'toch laten doorgaan' weigert de server dan
  assert.deepEqual(zeg(af, later + 1), ['Zet 15 nieuwe vragen klaar', 'De quiz is afgezegd omdat de spelers de oude al zagen. Staan er vóór vandaag 20.00 nieuwe, dan kan hij nog doorgaan.',
    'Nog te doen: nieuwe vragen klaarzetten, vóór vandaag 20.00']);
  const weg = (x, moment, heel = d) => K.terugWeg(x, moment, 5, [], heel), nieuwe = { ...d, vragen: d.vragen.map(v => ({ ...v, geschrapt: false })) };
  assert.deepEqual([weg(af, later), weg(af, later, nieuwe), weg({ ...q, afgezegd: 'zelf' }, nu)], ['nieuw', 'door', 'door'], 'tot 19.00 neemt de server hem zo terug');
  const keur = (naar, heel) => K.keurStart({ ...q, startOp: start }, naar, { nu, weken: [], d: heel });
  assert.deepEqual([keur(nu + 1_800_000, d), keur(nu + 1_800_000, nieuwe), keur(start + 3_600_000, d)], ['gezien', '', ''], 'binnen een uur zou hij meteen weer worden afgezegd');
  // de quiz is net voorbij en ging mis: van tevoren staat er al wat er van de vragen overblijft als je hem nu verzet
  const om = start + 600_000, zagen = n => ({ ...d, vragen: d.vragen.map((v, i) => ({ ...v, geschrapt: false, gezien: i < n })) }), na = (wacht, n) => K.keurStart(q, om + wacht, { nu: om, weken: [], d: zagen(n) });
  assert.deepEqual([na(1_800_000, 15), na(1_800_000, 14), na(3_700_000, 15)], ['gezien', '', '']);
  assert.deepEqual([K.valtAf(q, om, zagen(4)), K.valtAf(q, om, null), K.valtAf(q, start - 1, zagen(4)), K.vragenKlaar(q, om, zagen(4))], [4, null, 0, VRAGEN], 'verzet je hem niet, dan tellen ze gewoon');
});

// ---------- wat kan er nog? ----------
test('een afgezegde week toch laten doorgaan', () => {
  const w = (afgezegd, nu, o) => K.terugWeg(week({ afgezegd, vragen: VRAGEN, ...o }), nu, 5), q = week();
  assert.equal(w('overslaan', q.openOp - 1, { bezet: 0 }), 'door'); assert.equal(w('zelf', q.dichtOp), 'door'); assert.equal(w('te-weinig', q.dichtOp), null);
  assert.equal(K.terugWeg(q, q.openOp, 5), null, 'niet afgezegd');
  assert.equal(w('overslaan', q.dichtOp, { bezet: 0 }), null, 'niemand kon zich opgeven');
  assert.equal(w('geen-vragen', q.startOp - 1000, { vragen: 3 }), 'vragen');
  assert.equal(w('geen-vragen', q.startOp - 1000), 'door', 'de vragen staan er nu wel'); assert.equal(w('geen-vragen', q.startOp), 'verzet');
  assert.equal(w('zelf', q.sluitOp), null);
  // de server telt één keer, als het aanmelden dichtgaat. Wie zich daarna afmeldt, houdt de quiz niet meer tegen
  assert.equal(w('geen-vragen', q.startOp - 1000, { bezet: 4, geteld: true }), 'door');
  const zelf = (o, nu = q.dichtOp) => {
    const x = week({ afgezegd: 'zelf', vragen: VRAGEN, bezet: 4, ...o }); return [K.terugWeg(x, nu, 5), K.terugTot(x, 5) === x.startOp];
  };
  assert.deepEqual(zelf({ geteld: true }), ['door', true]); assert.deepEqual(zelf(), [null, false]); assert.deepEqual(zelf({}, q.dichtOp - 1), ['door', false], 'aanmelden kan nog');
  assert.deepEqual(zelf({ bezet: 5 }), ['door', true]); assert.deepEqual(zelf({ afgezegd: 'overslaan', geteld: true }), [null, false], 'een overgeslagen week telt hij opnieuw');
  // de week ervoor is erdoorheen verzet, of een latere week ging al open
  const vorige = week({ startOp: op('2027-01-18', '20:00'), sluitOp: op('2027-01-19', '23:59') }, '2027-01-11'), deze = week({ afgezegd: 'overslaan', vragen: VRAGEN });
  assert.equal(K.terugWeg(deze, q.openOp - 1, 5, [vorige, deze]), 'botst'); assert.equal(K.inDeWeg(deze, deze.sluitOp, [vorige, deze], q.openOp - 1), vorige);
  assert.equal(K.terugWeg(deze, q.openOp - 1, 5, [{ ...vorige, afgezegd: 'zelf' }, deze]), 'door');
});

test('verzetten: welk moment kan', () => {
  const q = week({ vragen: VRAGEN }), volgende = week({}, '2027-01-25'), weken = [q, volgende], nu = op('2027-01-19', '10:00');
  const k = (dag, tijd, o = {}) => K.keurStart(o.q || q, op(dag, tijd), { nu: o.nu ?? nu, weken: o.weken || weken });
  assert.equal(k('2027-01-21', '20:00'), ''); assert.equal(k('2027-01-20', '20:00'), 'zelfde'); assert.equal(k('2027-01-31', 'x'), 'leeg');
  assert.equal(k('2027-01-19', '09:00'), 'voorbij');
  assert.equal(k('2027-01-17', '20:00', { nu: q.openOp }), 'dicht'); assert.equal(k('2027-01-18', '11:00', { nu: q.openOp }), 'films');
  assert.equal(k('2027-01-18', '12:00', { nu: q.openOp }), '');
  assert.equal(k('2027-01-23', '20:00'), '', 'zaterdag kan nog net: de uitslag is zondag om 12.00'); assert.equal(k('2027-01-24', '20:00'), 'botst');
  assert.equal(K.botstMet(q, op('2027-01-24', '20:00'), weken, nu), volgende);
  const open = { ...volgende, afgezegd: 'zelf' }, later = op('2027-01-24', '14:00');
  assert.equal(K.botstMet(q, op('2027-01-30', '20:00'), [q, open], later), open, 'een latere week ging al open: ook afgezegd zit hij in de weg');
  assert.equal(K.botstMet(q, op('2027-01-30', '20:00'), [q, open], nu), null);
  assert.equal(k('2027-01-24', '20:00', { weken: [q, { ...volgende, afgezegd: 'overslaan' }] }), '', 'die week gaat niet door, dus er is ruimte');
  assert.equal(k('2027-01-19', '10:30', { q: { ...q, vragen: 3 } }), 'vragen', 'binnen een uur moeten ze er staan');
  assert.equal(k('2027-01-19', '11:30', { q: { ...q, vragen: 3 } }), '');
  assert.equal(k('2027-01-20', '20:00', { nu: op('2027-01-20', '21:00') }), 'voorbij', 'hetzelfde moment, maar dat is al geweest');
  assert.deepEqual([K.magVerzetten(q, q.uitslagOp - 1), K.magVerzetten(q, q.uitslagOp), K.magAfzeggen(q, q.uitslagOp)], [true, false, false]);
  assert.deepEqual([K.magGenre(q, q.openOp - 1), K.magGenre(q, q.openOp)], [true, false]);
  assert.deepEqual([K.magSchrappen(q, q.startOp - 1), K.magSchrappen(q, q.startOp)], [false, true]);
});

test('dezelfde grenzen als de database', async () => {
  const map = 'supabase/migrations/', sql = readdirSync(map).filter(f => f.endsWith('.sql')).map(f => readFileSync(map + f, 'utf8')).join('\n');
  const { MAX } = await import('../src/features/quizbeheer/keuring.js'), getal = x => +(sql.match(x) || [])[1];
  assert.equal(getal(/constraint quizzen_films check \(pg_catalog\.cardinality\(films\) <= (\d+)/), K.MAX_FILMS);
  assert.equal(getal(/char_length\(vraag\) between 1 and (\d+)/), MAX.vraag);
  assert.equal(getal(/char_length\(antwoorden\[4\]\) between 1 and (\d+)/), MAX.antwoord); assert.equal(getal(/char_length\(bron\) <= (\d+)/), MAX.bron);
});
