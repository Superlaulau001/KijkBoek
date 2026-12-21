// Ontdek: planken met kleinere films (zie shelves/). Per plank: gekozen genre, geladen films, pagina's.
import { S, built, buildTab } from '../../core/shell.js';
import { T, tmdbRegion } from '../../core/tmdb/client.js';
import { keyBad } from '../../core/tmdb/meta.js';
import { shelvesFor, SOURCES } from './shelves/index.js';

/** Zoveel kleine films staan er eerst; 'Meer films' laat de rest zien en haalt daarna nieuwe op. */
export const EERST = 5;
const ST = new Map();   // plank-id → {g, items, toon, page, pages, busy, err, loaded, tok}
export const tmdbOn = () => !!T.key;
export const shelves = () => shelvesFor(tmdbRegion());
/** Planken die nog nooit geladen zijn alvast laden (vóór het tekenen: dan staat 'busy' al aan en zie je plaatshouders). */
export function laadPlanken() { if (tmdbOn()) for (const sh of shelves()) if (sh && !stateOf(sh.id).loaded) loadShelf(sh.id, false) }
export function stateOf(id) { if (!ST.has(id)) ST.set(id, { g: 0, items: [], toon: EERST, page: 0, pages: 1, busy: false, err: false, loaded: false, tok: 0 }); return ST.get(id) }
const plankOf = id => shelves().find(s => s.id === id);

/** Films van plank id laden (more: volgende pagina). Tekent Ontdek opnieuw als het klaar is. */
export async function loadShelf(id, more) {
  const sh = plankOf(id), D = stateOf(id); if (!sh) return;
  if (!T.key || T.bad) return; if (more && (D.busy || D.page >= D.pages)) return;
  const tok = ++D.tok, page = more ? D.page + 1 : 1;
  D.busy = true; D.err = false; D.loaded = true;
  try {
    const r = await SOURCES[sh.bron](sh, { page, genre: D.g, regio: tmdbRegion() });
    if (tok !== D.tok) return;
    const seen = new Set(more ? D.items.map(x => x.id) : []);
    const items = r.items.filter(x => !seen.has(x.id));
    D.items = more ? D.items.concat(items) : items; D.page = page; D.pages = r.pages;
  } catch (e) { if (tok === D.tok) { if (e.auth) keyBad(); D.err = true } }
  finally { if (tok === D.tok) { D.busy = false; built.ontdek = -1; if (S.tab === 'ontdek') buildTab('ontdek') } }
}
/** 'Meer films': eerst wat al geladen is, dan de volgende pagina. Geeft true als er iets wordt opgehaald. */
export function meerFilms(id) {
  const D = stateOf(id), ophalen = D.toon >= D.items.length;
  D.toon = Infinity; if (ophalen) loadShelf(id, true); else buildTab('ontdek');
  return ophalen;
}
/** Ander genre op plank id. Geeft false als het al gekozen was. */
export function setGenre(id, g) {
  const D = stateOf(id); if (g === D.g) return false;
  Object.assign(D, { g, items: [], toon: EERST, page: 0, pages: 1 }); loadShelf(id, false); return true;
}
