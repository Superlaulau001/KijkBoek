// De weken van de filmquiz voor quizbeheer.mjs: een nagebootste server die op elk moment van de week kan staan, met verzonnen mensen en vragen over de
// verzonnen films van nepfilms.mjs. Zo mogen de foto's in git (deze repo is openbaar).
import { ams, nepQuizBeheer } from '../../test/hulp/nepquizbeheer.js';
import { FILMS, idVan } from './nepfilms.mjs';

/** Het nummer van een verzonnen film, op zijn titel. */
export const filmNr = titel => { const i = FILMS.findIndex(f => f[1] === titel); if (i < 0) throw new Error('geen film: ' + titel); return idVan(i) };
export const WEEKFILMS = ['Nachtbus 88', 'Kermis in maart', 'Hotel Halfweg', 'Perron 5a', 'Kamer zonder nummer', 'Een hond genaamd Dinsdag'];

/** [vraag, film, niveau, het goede antwoord, drie andere] */
const LIJST = [
  ['Op welke dag stapt er in Nachtbus 88 een zesde passagier in?', 0, 'makkelijk', 'Op dinsdag', 'Op maandag', 'Op donderdag', 'Op zondag'],
  ['Wat is er vreemd aan de kermis in Kermis in maart?', 1, 'makkelijk', 'Niemand heeft haar besteld', 'Ze staat op het ijs', 'Alles is er gratis',
    'Er klinkt geen muziek'],
  ['Hoe lang blijven de gasten in Hotel Halfweg?', 2, 'makkelijk', 'Een dag langer dan gepland', 'Een uur korter dan gepland', 'Precies zeven nachten',
    'Tot de eerste sneeuw'],
  ['Wat klopt er niet aan het perron in Perron 5a?', 3, 'makkelijk', 'Het bestaat niet', 'Het staat onder water', 'Er komt nooit een trein', 'Het is te kort'],
  ['Wat telt de nieuwe portier elke nacht in Kamer zonder nummer?', 4, 'gemiddeld', 'De kamers', 'De gasten', 'De sleutels', 'De trappen'],
  ['Hoeveel honden lopen er rond in Een hond genaamd Dinsdag?', 5, 'gemiddeld', 'Zeven', 'Vijf', 'Acht', 'Twaalf'],
  ['Wie maakte Nachtbus 88, zijn eerste film na een paar jaar stilte?', 0, 'gemiddeld', 'Ravi Adan', 'Teun Vos', 'Bo Hendriks', 'Kofi Sluis'],
  ['Hoe noemt de zesde passagier de chauffeur in Nachtbus 88?', 0, 'gemiddeld', 'Bij zijn voornaam', 'Kapitein', 'Meneer', 'Ouwe jongen'],
  ['Waar ligt het hotel uit Hotel Halfweg?', 2, 'gemiddeld', 'Tussen twee steden', 'Aan een bergmeer', 'Op een eiland', 'Naast een vliegveld'],
  ['Hoeveel is de kermis te vroeg in Kermis in maart?', 1, 'gemiddeld', 'Een maand', 'Een week', 'Een dag', 'Een half jaar'],
  ['Wat doet de hond Dinsdag altijd als enige?', 5, 'gemiddeld', 'De weg naar huis vinden', 'Boven op bed slapen', 'Naar de maan blaffen', 'Schoenen begraven'],
  ['Wat begint er in Perron 5a elke avond opnieuw?', 3, 'moeilijk', 'Iemand staat te wachten', 'De klok loopt terug', 'De lichten gaan uit', 'Er fluit een conducteur'],
  ['Welke film van Ilse Vermeer kwam er na Baan vier?', 3, 'moeilijk', 'Perron 5a', 'Negen lepels', 'Maanpost', 'Theepauze'],
  ['Wat is er met de kamers in Kamer zonder nummer?', 4, 'moeilijk', 'Er is er steeds een meer', 'Ze ruilen van plek', 'Ze worden kleiner', 'Ze zijn allemaal gelijk'],
  ['Hoeveel vaste passagiers heeft de laatste bus in Nachtbus 88?', 0, 'moeilijk', 'Vijf', 'Drie', 'Acht', 'Negen']
];
const bron = film => `https://voorbeeld.example/${WEEKFILMS[film].toLowerCase().replace(/\W+/g, '-')}`;
export const VRAGEN = LIJST.map(([vraag, film, niveau, ...antwoorden]) => ({
  vraag, antwoorden, goed: 1, film_id: filmNr(WEEKFILMS[film]), bron: bron(film), niveau
}));
/** Dezelfde vragen als tekst, zoals Claude ze geeft (docs/quizvragen-maken.md). */
export const TEKST = LIJST.map(([vraag, film, niveau, ...a], i) => [
  `Vraag ${i + 1}: ${vraag}`, ...a.map((x, j) => `${'ABCD'[j]}: ${x}`), `Film: ${WEEKFILMS[film]}`, `Bron: ${bron(film)}`, `Niveau: ${niveau}`
].join('\n')).join('\n\n');

const NAMEN = ['Noor Aydin', 'Sanne de Wit', 'Milan', 'Bo Tan', 'Jasmijn', 'Pim van Leeuwen', 'Thijs', 'Fatima El Amrani', 'Daan', 'Lotte Bakker', 'Ravi',
  'Eva Smit', 'Omar', 'Julia', 'Sem', 'Yara', 'Koen', 'Iris', 'Levi', 'Mila', 'Finn', 'Zoë', 'Ayoub'];
/** n mensen; de eerste is de beste. speel: ze hebben ook gespeeld. Eén van hen heeft geen weergavenaam. */
const mensen = (n, speel) => Array.from({ length: n }, (_, i) => {
  const ronde = Math.floor(i / NAMEN.length), naam = NAMEN[i % NAMEN.length] + (ronde ? ' ' + (1 + ronde) : ''), goed = speel ? .98 - (i % 23) * .033 : null;
  return [naam.toLowerCase().replace(/[^a-z]+/g, '_') + (ronde ? i : ''), i === 6 ? null : naam, goed, { weg: speel && i % 7 === 4 ? [6, 9] : [] }];
});

/**
 * De server op `dag` `tijd` (Nederland). week: {films, vragen, mensen, speel} van de week van 18 januari. vorige: hoe het met de prijs van de week ervoor staat:
 * 'open', 'ingevuld', 'schreef', 'stil' of 'gestuurd'. uit: de quiz staat uit en er is nog nooit iets geweest.
 */
export function quizWereld(dag, tijd, { films = 6, vragen = 15, aantal = 23, speel = true, vorige = 'gestuurd', uit = false, ...week } = {}) {
  let basis = ams('2027-01-07', '10:00'), start = Date.now();
  const s = nepQuizBeheer({ nu: () => basis + Date.now() - start }); s.klok = (d, t) => { basis = ams(d, t); start = Date.now(); s.weken.forEach(s.bij) };
  if (uit) { s.aan = false; s.klok(dag, tijd); return s }
  s.erbij(s.week('2027-01-04', { genre: 'thriller', films: [filmNr('Dubbel zes')] }), mensen(3));
  const w1 = s.week('2027-01-11', { genre: 'animatie', films: WEEKFILMS.map(filmNr), vragen: VRAGEN }); s.erbij(w1, mensen(19, true)); s.vorige = w1;
  s.klok('2027-01-14', '12:01');
  if (vorige !== 'open' && vorige !== 'stil') {
    const keus = { film_id: filmNr('Maanpost'), film2_id: filmNr('De goudvis zwijgt'), bioscoop: 'Filmhuis De Hoek, Utrecht', dag: '2027-01-29', dagdeel: 'avond' };
    s.klok('2027-01-14', '18:20'); s.vulIn(w1, keus);
  }
  if (vorige === 'schreef') { s.klok('2027-01-15', '09:12'); s.schrijf(w1, 'Hoi! Mag het ook een dag later? Mijn zus kan alleen op zaterdag.') }
  if (vorige === 'gestuurd') {
    const prijs = s.huidige(w1).id, beelden = [prijs + '/1.png'];
    s.klok('2027-01-15', '10:30'); s.bak[beelden[0]] = { bytes: 1, body: null }; s.rpc('quiz_stuur', { prijs, tekst: '', beelden });
  }
  s.deze = s.week('2027-01-18', { genre: 'mysterie', films: WEEKFILMS.slice(0, films).map(filmNr), vragen: VRAGEN.slice(0, vragen), ...week });
  const speeltAl = ams(dag, tijd) > s.deze.start_op + 225_000;
  s.week('2027-01-25', { genre: 'komedie', films: [filmNr('Tante Tornado'), filmNr('De kaasdief')] }); s.week('2027-02-01', { genre: 'horror' });
  s.week('2027-02-08', { genre: 'drama', afgezegd_om: 'overslaan' }); s.week('2027-02-15', { genre: 'western' });
  if (ams(dag, tijd) > s.deze.open_op) s.erbij(s.deze, mensen(aantal, speel && speeltAl));
  s.klok(dag, tijd); s.log.length = 0; return s;
}
