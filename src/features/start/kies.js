// Welke films er op Start staan (puur, los te testen).
/** Wat Start van een film bewaart en laat zien. Met opzet zonder de score van TMDB. */
export const kaartVan = m => ({ id: m.id, t: m.t, y: m.y, p: m.p });
/** Alleen films die je nog niet zag. gezien(id) → ja of nee. */
export const ongezien = (items, gezien) => items.filter(x => !gezien(x.id));

/** De Top 10: de eerste tien met een affiche, in de volgorde van TMDB, ook wat je al zag. Zijn het er minder, dan geen Top 10. */
export function topTien(items) { const l = items.filter(x => x.p).slice(0, 10); return l.length === 10 ? l : [] }

/** Favorites beginnen elke week op een andere pagina, en lopen na de laatste pagina bij 1 verder tot ze rond zijn. */
export const FAV_PAGINAS = 20;
export const beginPagina = week => 1 + ((week % FAV_PAGINAS) + FAV_PAGINAS) % FAV_PAGINAS;
/** De pagina na `pag`, of 0 als je weer bij het begin bent. */
export function volgendePagina(pag, pags, begin) { const n = pag >= pags ? 1 : pag + 1; return n === begin ? 0 : n }

/** Schuifrijen: hoeveel films er eerst staan, en hoe vaak er een portie bij komt als je aan het einde verder veegt. */
export const RIJ = { eerst: { favorites: 15, omdat: 12, fresh: 15, cinema: 15, soon: 15 }, keer: 4 };
/** Hoeveel films een rij laat zien nadat hij `keer` keer is aangevuld (nooit vaker dan RIJ.keer). */
export const hoeveel = (soort, keer = 0) => RIJ.eerst[soort] * (1 + Math.min(keer, RIJ.keer));
/** Een nieuwe pagina films achter de lijst, zonder dubbele. */
export function voegToe(items, erbij) { const ids = new Set(items.map(x => String(x.id))); return [...items, ...erbij.filter(x => !ids.has(String(x.id)) && ids.add(String(x.id)))] }
/** 'Binnenkort' op datum, maar wat al in beeld staat (tot en met de film met id `laatste`) blijft op zijn plek. */
export function opDatum(items, laatste) {
  const n = items.findIndex(x => x.id === laatste) + 1;
  return [...items.slice(0, n), ...items.slice(n).sort((a, b) => a.d.localeCompare(b.d))];
}
