// Volgorde van de zoekresultaten op titel: bekende films eerst, zolang ze bij je zoekwoord passen.
// TMDB zet de beste tekst-treffer bovenaan ('harr' → 'Seri & Harr'); wij wegen ook mee hoe bekend een film is
// ('harr' → Harry Potter). Puur (geen DOM, geen opslag), zodat het te testen is.
//
// score = bekendheid + overeenkomst + een klein beetje de volgorde van TMDB
// - bekendheid: log10(1 + stemmen) + 0,5 × log10(1 + populariteit). Stemmen = hoe bekend ooit (0 tot ±4,5),
//   populariteit = hoe druk het nu is bij TMDB (0 tot ±1,5). Log: 30.000 stemmen is niet 1000× beter dan 30.
// - overeenkomst: zoekwoord = de hele titel → +2 ('alien' → Alien), titel begint ermee → +1 ('harr' → Harry Potter),
//   elk woord begint een woord in de titel → +0,5 ('harr' → Seri & Harr), anders −1 (TMDB vond het via een andere
//   titel, bijv. 'dune' → Anatomy of a Fall: niet weg, wel onder films die echt zo heten).
//   'The', 'A', 'De', 'Het' en 'Een' vooraan tellen niet mee ('godfather' = The Godfather), en een apostrof, streepje of
//   punt mag je weglaten ('oceans' = Ocean's, 'xmen' = X-Men).
// - TMDB-volgorde: +0,5 voor de eerste, aflopend tot 0 voor de twintigste (bij gelijke stand wint TMDB).
// Gevolg: bekende films staan bovenaan zolang ze bij je zoekwoord passen. Hoe meer je typt, hoe minder films er nog
// passen ('seri & harr' past niet meer bij Harry Potter), zodat de film die je bedoelt vanzelf bovenaan komt. Een precieze
// titel wint van een ongeveer 100× bekendere film die alleen zo begint: 'her' → Her, maar 'star' → Star Wars, niet The Star.
// (Eerst groeide de bonus met de lengte van het zoekwoord; toen kwamen onbekende 'Godfather'-films boven The Godfather Part II.)
import { norm, zoekVormen } from '../../core/format.js';

export const GEWICHT = { precies: 2, begin: 1, woord: 0.5, geen: -1, volgorde: 0.5, populariteit: 0.5 };
const LIDWOORD = /^(the|a|an|de|het|een) /;

/** Hoe bekend is film f ({vc: stemmen, pop: populariteit})? */
export const bekendheid = f => Math.log10(1 + Math.max(0, f.vc || 0)) + GEWICHT.populariteit * Math.log10(1 + Math.max(0, f.pop || 0));

/** Hoe goed past zoekwoord q bij film f (titel of originele titel)? */
export const overeenkomst = (f, q) => past(f, norm(q || ''));

function past(f, q) {
  if (!q) return 0;
  const woorden = q.split(' ');
  let beste = GEWICHT.geen;
  for (const n of [f.t, f.ot].filter(Boolean).flatMap(zoekVormen)) {
    const kaal = n.replace(LIDWOORD, '');
    if (n === q || kaal === q) return GEWICHT.precies;
    if (n.startsWith(q) || kaal.startsWith(q)) beste = Math.max(beste, GEWICHT.begin);
    else { const tw = n.split(' '); if (woorden.every(w => tw.some(x => x.startsWith(w)))) beste = Math.max(beste, GEWICHT.woord) }
  }
  return beste;
}

/**
 * Films (met pos = plek bij TMDB, 0 = eerste) in de volgorde voor zoekwoord qRuw. Geeft een nieuwe lijst.
 * Bij gelijke score blijft de volgorde van TMDB.
 */
export function rangschik(films, qRuw) {
  const q = norm(qRuw || '');
  const score = (f, i) => bekendheid(f) + past(f, q) + GEWICHT.volgorde * Math.max(0, 1 - (f.pos ?? i) / 20);
  return films.map((f, i) => ({ f, s: score(f, i), i })).sort((a, b) => b.s - a.s || a.i - b.i).map(x => x.f);
}
