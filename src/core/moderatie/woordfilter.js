// Woordfilter (fase 2, blok S6): scheldwoorden in reviews en berichten van anderen maskeren bij het tonen. Bewust
// alleen bij het tonen (keuze 9 in docs/ontwerp-fase2.md): niets wordt geweigerd of veranderd, ook niet in de sync.
// De server weigert met dezelfde lijsten een grove weergavenaam of bio (intern.tekst_toegestaan, migratie 21; een
// weergavenaam daar met een paar woorden extra). test/woordfilter-server.test.js houdt de lijsten gelijk: pas je hier
// iets aan, maak dan ook een nieuwe migratie. Gebruikersnamen controleert de server strenger. Puur: geen DOM, geen opslag.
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
/** De gewone uitgangen achter een woord uit HEEL. */
const UITGANG = ['s', 'en', 'e', 'je', 'jes', 'ing', 'ed', 'er', 'ers'];
/** Gewone woorden die toevallig zo lijken (lichtjes flikkeren): nooit maskeren. */
const UITZONDERING = ['flikkeren', 'flikkering'];
/** Voor de test die de lijsten met de server vergelijkt. */
export const LIJSTEN = { OVERAL, HEEL, VOOR, ACHTER, UITGANG, UITZONDERING };

const lijst = a => [...a].sort((x, y) => y.length - x.length).join('|');
// Woord voor woord vergelijken, en niet met een 'lookbehind' door de hele tekst: iOS kent dat pas vanaf 16.4. Op een oudere iPhone was dit
// patroon dan een fout bij het laden, en startte de app helemaal niet (tools/check-regels.mjs, 5g, let daarop).
const WOORD = /[\p{L}\p{N}]+/gu;
const FOUT = new RegExp(`${lijst(OVERAL)}|^(?:(?:${lijst(VOOR)})(?:${lijst(ACHTER)})|(?:${lijst(HEEL)})(?:${UITGANG.join('|')})?)$`, 'iu');

/** Een woord maskeren: eerste letter blijft, de rest wordt •. Een uitzondering blijft heel. */
const maskeerWoord = w => { if (UITZONDERING.includes(w.toLowerCase())) return w; const t = Array.from(w); return t[0] + '•'.repeat(t.length - 1) };

/** Tekst met scheldwoorden gemaskeerd ('Wat een k••••••••'). Lege of geen tekst: zoals hij was. */
export function maskeer(tekst) {
  if (typeof tekst !== 'string' || !tekst) return tekst;
  return tekst.replace(WOORD, w => (FOUT.test(w) ? maskeerWoord(w) : w));
}

/** Zit er iets in dat gemaskeerd wordt? */
export const heeftScheldwoord = tekst => typeof tekst === 'string' && maskeer(tekst) !== tekst;
