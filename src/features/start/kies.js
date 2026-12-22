// Welke films er op Start staan (puur, los te testen).
/** Wat Start van een film bewaart en laat zien. Met opzet zonder de score van TMDB. */
export const kaartVan = m => ({ id: m.id, t: m.t, y: m.y, p: m.p });

/** De Top 10: de eerste tien met een affiche, in de volgorde van TMDB, ook wat je al zag. Zijn het er minder, dan geen Top 10. */
export function topTien(items) { const l = items.filter(x => x.p).slice(0, 10); return l.length === 10 ? l : [] }

/* Fillem favorites: elke week een vel postzegels. `week` is het doorlopende nummer van weekNr() (core/tijd.js). */
/** Zoveel zegels gaan er op een vel. */
export const OP_VEL = 9;
/** Elk vel begint op een andere pagina bij TMDB, en gaat na de laatste pagina bij 1 verder tot het rond is. */
export const FAV_PAGINAS = 20;
export const beginPagina = week => 1 + ((week % FAV_PAGINAS) + FAV_PAGINAS) % FAV_PAGINAS;
/** De pagina na `pag`, of 0 als je weer bij het begin bent. */
export function volgendePagina(pag, pags, begin) { const n = pag >= pags ? 1 : pag + 1; return n === begin ? 0 : n }
/** Een nieuwe pagina films achter de lijst, zonder dubbele. */
export function voegToe(items, erbij) { const ids = new Set(items.map(x => String(x.id))); return [...items, ...erbij.filter(x => !ids.has(String(x.id)) && ids.add(String(x.id)))] }

/**
 * De films op het vel van `week`: de eerste negen die je nog niet had gezien toen dat vel begon. Een film die je daarna een cijfer
 * geeft, blijft dus staan. logsVan(id) → je kijkbeurten. Het gaat om het moment van invoeren (`at`), niet om de datum: die kan
 * leeg zijn of in het verleden liggen. weekVan(ts) → het weeknummer van een moment.
 */
export const velFilms = (items, week, logsVan, weekVan) => items.filter(x => !logsVan(x.id).some(l => weekVan(l.at || 0) < week)).slice(0, OP_VEL);
/** Hoe een zegel erbij staat: 'gezien' (gestempeld), 'weg' (op je kijklijst en nog niet gezien) of 'heel'. d = je record of null. */
export const standVan = d => (d?.logs.length ? 'gezien' : d?.watch ? 'weg' : 'heel');
