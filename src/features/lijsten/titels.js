// 6-maandenregel (core/tmdb/bewaar.js): de filmtitels in je lijsten komen van TMDB en worden bijgewerkt
// als de meta ververst. Los bestand zonder DOM, zodat het in node --test te testen is.

/** Lijsten waarvan een filmtitel verandert door verse meta (Map String(id) → meta). Geeft gewijzigde kopieën. */
export function lijstTitels(ls, vers) {
  const uit = [];
  for (const L of ls) {
    let anders = false;
    const items = L.items.map(it => { const m = vers.get(String(it.id)); if (m && m.t && it.t !== m.t) { anders = true; return { ...it, t: m.t } } return it });
    if (anders) uit.push({ ...L, items });
  }
  return uit;
}
