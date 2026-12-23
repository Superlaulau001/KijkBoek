// Reviews uit meerdere bronnen, in een vaste volgorde: jouw eigen (uit je kijkbeurten), dan die van andere gebruikers (vlag `reviews`), daarna TMDB.
// Puur: geen DOM en geen opslag, zodat het te testen is.

// Schrijvers op TMDB maken hun tekst op met sterretjes en streepjes (Markdown). Zonder lookbehind: iOS 16.0 tot 16.3 kent dat niet, en laadt dan het hele bestand niet.
const paar = (teken, ander) => new RegExp(`(^|[\\s(\\["'“‘>${ander}-])(\\${teken}{1,3})([^\\s${teken}](?:[^\\n${teken}]*[^\\s${teken}])?)\\2(?=$|[\\s)\\]"'”’.,:;!?${ander}-])`, 'gm');
const STER = paar('*', '_'), STREEP = paar('_', '*');
/** Tekst zonder opmaaktekens: '_**Mooi**_' → 'Mooi', en geen '#' of '>' vooraan een regel. '5 * 3', 'F**k' en 'naam_met_streepjes' blijven zoals ze zijn. */
export function zonderOpmaak(tekst) {
  let t = tekst, oud;
  do { oud = t; t = t.replace(STER, '$1$3').replace(STREEP, '$1$3') } while (t !== oud);
  return t.replace(/^(?:#{1,6}\s+|>\s?)/gm, '');
}

/** De vaste volgorde van de bronnen. */
export const BRONNEN = ['eigen', 'gebruikers', 'tmdb'];

const nieuwsteEerst = (a, b) => (b.d || '').localeCompare(a.d || '') || (b.at || 0) - (a.at || 0);

/** Jouw reviews uit de kijkbeurten van record d (alleen met tekst), nieuwste eerst: [{bron, r, d, c}]. */
export function eigenReviews(d) {
  return ((d && d.logs) || []).filter(l => l && typeof l.rev === 'string' && l.rev.trim())
    .sort(nieuwsteEerst).map(l => ({ bron: 'eigen', r: l.r || null, d: l.d || '', c: l.rev.trim() }));
}

/**
 * Reviews per bron samenvoegen tot één lijst in de volgorde van BRONNEN.
 * per = { eigen: [...], tmdb: [...] }; elk item krijgt `bron`. Onbekende bronnen komen achteraan.
 */
export function samenvoegen(per) {
  const namen = [...BRONNEN, ...Object.keys(per || {}).filter(n => !BRONNEN.includes(n))];
  return namen.flatMap(n => ((per && per[n]) || []).map(r => ({ ...r, bron: n })));
}
