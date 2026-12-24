// Het beheer van de filmquiz: Nederlandse tijd (ook rond de zomertijd en op reis), wat er wanneer moet gebeuren, en wat er dan nog kan.
process.env.TZ = 'America/New_York';   // Laurens op reis: het scherm rekent toch in Nederlandse tijd
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import './hulp/browser.js';

const { addTexts } = await import('../src/core/i18n/index.js'), { setSetting } = await import('../src/core/settings.js');
const lees = f => JSON.parse(readFileSync(new URL(`../src/features/quizbeheer/${f}.json`, import.meta.url), 'utf8'));
addTexts('nl', lees('nl'), 'quizbeheer'); addTexts('en', lees('en'), 'quizbeheer');
const {
  tijdstip, inNederland, plusDagen, nieuweTijden, dagTekst, klokTekst, wanneer, totWanneer, datumTekst, losseDag, korteDag, zelfdeTijd
} = await import('../src/features/quizbeheer/tijd.js');
const K = await import('../src/features/quizbeheer/taken.js'), W = await import('../src/features/quizbeheer/woorden.js');
const { VRAGEN, eindVan } = await import('../src/features/quiz/klok.js');

const iso = ms => (Number.isFinite(ms) ? new Date(ms).toISOString().slice(0, 16) : null), T = s => Date.parse(s), nl = (dag, tijd) => tijdstip(dag, tijd);
/** Een vaste spatie als '_': daar breekt een regel niet. */
const vast = s => s.replace(/\u00a0/g, '_');
beforeEach(() => setSetting('taal', 'nl'));

test('dag en tijd in Nederland → tijdstip, in de winter en in de zomer', () => {
  assert.equal(iso(nl('2027-01-20', '20:00')), '2027-01-20T19:00'); assert.equal(iso(nl('2027-07-21', '20:00')), '2027-07-21T18:00');
  assert.equal(iso(nl('2027-01-01', '00:15')), '2026-12-31T23:15'); assert.equal(iso(nl('2027-07-01', '00:00')), '2027-06-30T22:00');
  assert.equal(iso(nl('2027-01-20', '20:00:00')), '2027-01-20T19:00', 'sommige browsers geven seconden mee');
});

test('rond de zomertijd: 28 maart 2027 gaat de klok vooruit, 31 oktober terug', () => {
  assert.equal(iso(nl('2027-03-27', '20:00')), '2027-03-27T19:00'); assert.equal(iso(nl('2027-03-28', '20:00')), '2027-03-28T18:00');
  assert.equal(iso(nl('2027-03-28', '01:59')), '2027-03-28T00:59');
  assert.equal(iso(nl('2027-03-28', '03:00')), '2027-03-28T01:00', 'een minuut later op de klok');
  assert.deepEqual(inNederland(nl('2027-03-28', '02:30')), { dag: '2027-03-28', tijd: '03:30' }, '02.30 bestaat die nacht niet');
  assert.equal(iso(nl('2027-10-30', '20:00')), '2027-10-30T18:00'); assert.equal(iso(nl('2027-10-31', '20:00')), '2027-10-31T19:00');
  assert.equal(iso(nl('2027-10-31', '01:59')), '2027-10-30T23:59');
  assert.equal(iso(nl('2027-10-31', '02:30')), '2027-10-31T01:30', 'die nacht is er twee keer een 02.30: de tweede, net als de database');
  assert.equal(iso(nl('2027-10-31', '03:00')), '2027-10-31T02:00');
});

test('heen en terug, elk half uur van het jaar', () => {
  for (let ms = T('2027-01-01T00:00:00Z'); ms < T('2028-01-01T00:00:00Z'); ms += 1_800_000) {
    const { dag, tijd } = inNederland(ms), terug = nl(dag, tijd);
    if (terug !== ms) assert.equal(iso(ms), iso(terug - 3_600_000), 'alleen het uur dat twee keer komt');
  }
});

test('wat geen dag of tijd is, is geen tijdstip', () => {
  const kan = [
    ['2027-02-31', '20:00'], ['2027-13-01', '20:00'], ['', '20:00'], ['2027-01-20', ''], ['2027-01-20', '24:00'], ['2027-01-20', '20:60'],
    ['20-01-2027', '20:00'], [null, null], [undefined, '20:00']
  ];
  for (const [d, k] of kan) assert.ok(Number.isNaN(nl(d, k)), `${d} ${k}`);
  assert.equal(plusDagen('2027-02-28', 1), '2027-03-01'); assert.equal(plusDagen('2027-01-01', -1), '2026-12-31');
  assert.equal(plusDagen('2027-03-27', 1), '2027-03-28', 'ook als de dag 23 uur duurt');
});

test('in woorden, in Nederlandse tijd terwijl het toestel in New York staat', () => {
  const start = nl('2027-01-20', '20:00');
  assert.equal(klokTekst(start), '20.00'); assert.equal(vast(datumTekst(start)), 'woensdag 20_januari'); assert.equal(zelfdeTijd(start), false);
  assert.equal(wanneer(start, nl('2027-01-20', '00:05')), 'vandaag om 20.00', 'in New York is het dan nog dinsdag');
  assert.equal(wanneer(start, nl('2027-01-19', '23:55')), 'morgen om 20.00');
  assert.equal(wanneer(start, nl('2027-01-17', '12:00')), 'woensdag om 20.00');
  assert.equal(vast(totWanneer(start, nl('2027-01-13', '12:00'))), 'woensdag 20_januari 20.00', 'over een week: dan met de datum');
  assert.equal(dagTekst(start, nl('2027-01-21', '09:00')), 'gisteren'); assert.equal(vast(dagTekst(start, nl('2027-01-22', '00:01'))), 'woensdag 20_januari');
  assert.equal(vast(losseDag('2027-02-05')), 'vrijdag 5_februari'); assert.equal(vast(korteDag('2027-02-05')), '5_februari');
  setSetting('taal', 'en'); assert.equal(vast(wanneer(start, nl('2027-01-19', '10:00'))), 'tomorrow at 8:00_PM');
  assert.equal(vast(totWanneer(start, nl('2027-01-01', '10:00'))), 'Wednesday, January_20 at 8:00_PM');
});

test('verzetten: de uitslag de dag erna om 12.00, de groep dicht om 23.59, of als de volgende opengaat', () => {
  const { uitslagOp, sluitOp } = nieuweTijden(nl('2027-01-21', '20:30'));
  assert.deepEqual([iso(uitslagOp), iso(sluitOp)], ['2027-01-22T11:00', '2027-01-22T22:59']);
  const zondag = nl('2027-01-24', '13:00');   // dan gaat de volgende week open
  assert.equal(nieuweTijden(nl('2027-01-23', '20:00'), zondag).sluitOp, zondag, 'de quiz op zaterdag: de groep is zondag om 13.00 weg');
  assert.equal(iso(nieuweTijden(nl('2027-01-23', '20:00'), zondag).uitslagOp), '2027-01-24T11:00');
  assert.equal(iso(nieuweTijden(nl('2027-03-27', '20:00')).uitslagOp), '2027-03-28T10:00', 'over de zomertijd heen');
});

// ---------- wat moet er nog? ----------
/** De week van maandag 18 januari 2027. */
const week = (o = {}, maandag = '2027-01-18') => {
  const op = (n, tijd) => nl(plusDagen(maandag, n), tijd);
  return { id: maandag, maandag, genre: 'horror', openOp: op(-1, '13:00'), dichtOp: op(-1, '23:59'), filmsOp: op(0, '12:00'), startOp: op(2, '20:00'),
    uitslagOp: op(3, '12:00'), sluitOp: op(3, '23:59'),
    films: [], vragen: 0, bezet: 12, spelers: null, kaartjes: true, afgezegd: null, uitslag: false, prijs: null, ...o };
};
const zes = [1, 2, 3, 4, 5, 6], op = (dag, tijd) => nl(dag, tijd), wat = (...a) => K.takenVan(...a).map(t => t.wat + (t.laat ? '!' : ''));

test('de taken van een week, precies op de grens', () => {
  const q = week(), klaar = week({ films: zes, vragen: VRAGEN });
  assert.deepEqual(K.takenVan(q, q.openOp), [{ wat: 'films', voor: q.filmsOp, laat: false }, { wat: 'vragen', voor: op('2027-01-20', '19:00'), laat: false }]);
  assert.deepEqual(wat(q, q.filmsOp - 1), ['films', 'vragen']); assert.deepEqual(wat(q, q.filmsOp), ['films!', 'vragen']);
  assert.deepEqual(wat(week({ films: zes.slice(0, 4) }), q.openOp), ['films', 'vragen'], 'vier is te weinig');
  assert.deepEqual(wat(week({ films: zes.slice(0, 5) }), q.openOp), ['vragen']); assert.deepEqual(wat(week({ films: zes, vragen: 14 }), q.openOp), ['vragen']);
  assert.deepEqual(wat(klaar, q.openOp), []); assert.deepEqual(wat(klaar, q.startOp), [], 'tijdens de quiz is er niets te doen');
  assert.deepEqual(wat(klaar, eindVan(q) - 1), []); assert.deepEqual(K.takenVan(klaar, eindVan(q)), [{ wat: 'nakijken', voor: q.uitslagOp }]);
  assert.deepEqual(wat(klaar, q.uitslagOp), []);
  for (const afgezegd of ['zelf', 'overslaan', 'te-weinig', 'geen-vragen']) assert.deepEqual(wat(week({ afgezegd }), q.openOp), [], afgezegd);
});

test('een verzette quiz: de vragen die de spelers al zagen moeten nieuw', () => {
  const start = op('2027-01-21', '20:00'), q = week({ films: zes, vragen: VRAGEN, startOp: start }), nu = op('2027-01-21', '09:00');
  const d = { week: q, vragen: Array.from({ length: VRAGEN }, (_, i) => ({ nr: i + 1, geschrapt: i < 6 })), spelers: [], prijzen: [] };
  assert.deepEqual([K.isVerzet(week()), K.isVerzet(q)], [false, true]); assert.deepEqual([K.alGezien(q, nu, d), K.vragenKlaar(q, nu, d)], [6, 9]);
  assert.deepEqual(K.takenVan(q, nu, d), [{ wat: 'nieuw', voor: start, n: 6 }], 'dat kan tot de start: met de oude gaat hij ook door');
  assert.deepEqual(K.takenVan(q, nu), [], 'zonder de hele week weten we het niet');
  assert.equal(K.alGezien(q, start, d), 0, 'daarna is het gewoon een geschrapte vraag');
  const { kop, zin } = W.taakKop({ q, wat: 'nieuw', voor: start, n: 6 }, nu, d);
  assert.deepEqual([kop, zin], ['Zet 6 nieuwe vragen klaar', 'Vóór vandaag 20.00. De spelers zagen de oude al, dus die tellen niet meer mee.']);
  assert.equal(W.taakZin({ q, wat: 'nieuw', voor: start, n: 6 }, nu), 'Nog te doen: nieuwe vragen klaarzetten, vóór vandaag 20.00');
  assert.deepEqual([W.kort(q, nu, d), W.kort(q, nu)], ['6 films, 9 vragen', 'Klaar']);
  const twaalf = K.takenVan({ ...q, vragen: 12 }, nu, { ...d, vragen: d.vragen.slice(0, 12) });
  assert.deepEqual(twaalf.map(t => t.wat), ['vragen'], 'ontbreken er ook vragen, dan gaat dat voor');
});

const DAG = 86_400_000;
const speler = (naam, plek, o) => ({
  gebruikersnaam: naam, weergavenaam: naam, punten: 1000 - plek, goed: 9, ms: 1, plek, gespeeld: true, weg: 0, uitgesloten: false, geschorst: false, ...o
});
const prijs = o => ({ id: 'p1', stand: 'invullen', plek: 1, tot: 0, dag: null, gebruikersnaam: 'sanne', weergavenaam: 'Sanne', berichten: [], ...o });
/** Een hele week na de uitslag. o: week (kolommen), spelers, eerder (doorgegeven prijzen). */
const uitslag = (p, o = {}) => ({
  week: week({ uitslag: true, spelers: 3, prijs: p ? { stand: p.stand, wacht: false } : null, ...o.week }), vragen: [],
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
  const op2 = [speler('sanne', 1), speler('bo', 2, { punten: 0 })]; assert.deepEqual(naar(uitslag(prijs({ stand: 'voorbij' }), { spelers: op2 })), ['stil', undefined]);
  assert.deepEqual(naar(uitslag(prijs({ stand: 'voorbij' }), { spelers: [speler('sanne', 1, { geschorst: true })] })), ['eruit', undefined]);
  // het account van de winnaar is weg: de server zegt of een ander ze nog kan krijgen
  assert.deepEqual(naar(uitslag(null, { week: { prijs: { stand: 'voorbij', wacht: false } } })), ['door', 'sanne']);
  assert.deepEqual(naar(uitslag(null)), ['weg', 'sanne'], 'ze waren al verstuurd, dus doorgeven kan niet meer');
  assert.equal(naar(uitslag(null, { spelers: [] }))[0], 'geen'); assert.equal(naar(uitslag(null, { week: { kaartjes: false } }))[0], 'zonder');
  assert.equal(K.prijsStand(week({ uitslag: true, prijs: { stand: 'voorbij' } }), nu), 'door', 'zonder de hele week: het grove');
});

test('waarom een week niet doorging: met het aantal aanmeldingen, zolang de server dat weet', () => {
  const nu = op('2027-01-20', '10:00'), q = o => week({ afgezegd: 'te-weinig', ...o });
  assert.deepEqual([0, 1, 3].map(bezet => W.redenVan(q({ bezet }), nu)), ['Niemand meldde zich aan.', 'Er was maar 1 aanmelding.', 'Er waren maar 3 aanmeldingen.']);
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

// ---------- wat kan er nog? ----------
test('een afgezegde week toch laten doorgaan', () => {
  const w = (afgezegd, nu, o) => K.terugWeg(week({ afgezegd, vragen: VRAGEN, ...o }), nu, 5), q = week();
  assert.equal(w('overslaan', q.openOp - 1, { bezet: 0 }), 'door'); assert.equal(w('zelf', q.dichtOp), 'door'); assert.equal(w('te-weinig', q.dichtOp), null);
  assert.equal(K.terugWeg(q, q.openOp, 5), null, 'niet afgezegd');
  assert.equal(w('overslaan', q.dichtOp, { bezet: 0 }), null, 'niemand kon zich opgeven');
  assert.equal(w('geen-vragen', q.startOp - 1000, { vragen: 3 }), 'vragen');
  assert.equal(w('geen-vragen', q.startOp - 1000), 'door', 'de vragen staan er nu wel'); assert.equal(w('geen-vragen', q.startOp), 'verzet');
  assert.equal(w('zelf', q.sluitOp), null);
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
