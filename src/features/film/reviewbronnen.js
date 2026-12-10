// Reviews uit meerdere bronnen, in een vaste volgorde: eerst van gebruikers van de app, daarna van TMDB.
// Nu: jouw eigen reviews (uit je kijkbeurten) en TMDB. Fase 2 zet hier 'gebruikers' tussen (reviews van anderen,
// met melden/blokkeren/filter; zie docs/roadmap.md). Puur: geen DOM en geen opslag, zodat het te testen is.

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
