// Woordfilter (fase 2, blok S6): scheldwoorden in reviews en berichten van anderen maskeren bij het tonen. Bewust
// alleen bij het tonen (keuze 9 in docs/ontwerp-fase2.md): niets wordt geweigerd of veranderd, ook niet in de sync.
// Namen worden al door de server gecontroleerd (intern.woordfilter, migratie 7). Puur: geen DOM, geen opslag.
//
// Voorzichtig gekozen, zodat gewone filmteksten heel blijven: 'kanker', 'tyfus' en 'tering' alleen in vaste
// scheldsamenstellingen (kankerlijer), niet los en niet in 'kankeronderzoek'; 'nazi', 'hitler' en 'porno' nooit
// (filmrecensies). Liever iets te weinig maskeren dan gewone tekst onleesbaar maken: melden vangt de rest.

/** Overal in een woord (ook als deel van een samenstelling). */
const OVERAL = ['fuck', 'nigger', 'nigga', 'nikker', 'faggot'];
/** Alleen als heel woord, eventueel met een gewone uitgang (s, en, e, je, jes, ing, ed, er, ers). */
const HEEL = ['hoer', 'flikker', 'mongool', 'shit', 'bitch', 'whore', 'slut', 'retard', 'kut', 'klootzak', 'klootzakken', 'cunt', 'twat'];
/** Scheldsamenstellingen: een van deze voorkanten met een van deze achterkanten (kankerlijer, kutfilm, teringzooi). */
const VOOR = ['kanker', 'tyfus', 'tering', 'klere', 'kut'];
const ACHTER = ['lijer', 'lijers', 'hond', 'honden', 'hoer', 'hoeren', 'jood', 'joden', 'zooi', 'film', 'films', 'wijf', 'wijven',
  'mongool', 'mongolen', 'zak', 'zakken', 'kop', 'homo', 'flikker', 'herrie', 'weer'];

const woordTeken = '\\p{L}\\p{N}';
const uitgang = '(?:s|en|e|je|jes|ing|ed|er|ers)?';
const lijst = a => [...a].sort((x, y) => y.length - x.length).join('|');
const PATROON = new RegExp([
  `[${woordTeken}]*(?:${lijst(OVERAL)})[${woordTeken}]*`,
  `(?<![${woordTeken}])(?:${lijst(VOOR)})(?:${lijst(ACHTER)})(?![${woordTeken}])`,
  `(?<![${woordTeken}])(?:${lijst(HEEL)})${uitgang}(?![${woordTeken}])`
].join('|'), 'giu');

/** Een woord maskeren: eerste letter blijft, de rest wordt •. */
const maskeerWoord = w => { const t = Array.from(w); return t[0] + '•'.repeat(t.length - 1) };

/** Tekst met scheldwoorden gemaskeerd ('Wat een k••••••••'). Lege of geen tekst: zoals hij was. */
export function maskeer(tekst) {
  if (typeof tekst !== 'string' || !tekst) return tekst;
  return tekst.replace(PATROON, maskeerWoord);
}

/** Zit er iets in dat gemaskeerd wordt? */
export const heeftScheldwoord = tekst => typeof tekst === 'string' && maskeer(tekst) !== tekst;
