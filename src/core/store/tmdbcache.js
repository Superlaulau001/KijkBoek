// De TMDB-cache van core/store (titels, posters, details): geen eigen gegevens, wordt nooit gesynchroniseerd.
// Apart gezet zodat store/index.js klein blijft. In reserve-modus (geen IndexedDB) staat hij ook in het geheugen,
// en worden alleen de records van films in je bibliotheek in localStorage bewaard.
import * as local from './local.js';

/** heeftFilm(key) → staat die film in de bibliotheek? */
export function maakTmdbCache(heeftFilm) {
  const metaReserve = new Map();
  // zonder de aanraders: in localStorage is weinig plek, en een eigen film met zijn poster is belangrijker
  const vanBibliotheek = () => [...metaReserve.values()].filter(m => heeftFilm('m' + m.id)).map(({ recs, ...m }) => m);
  return {
    async all() { const l = await local.allMeta(); if (local.isReserve()) l.forEach(m => metaReserve.set(m.id, m)); return l; },
    putMany(list) {
      if (local.isReserve()) list.forEach(m => metaReserve.set(m.id, m));
      return local.putMeta(list, vanBibliotheek);
    },
    /** Records weghalen (6-maandenregel, core/tmdb/bewaar.js). */
    remove(ids) {
      if (!ids.length) return Promise.resolve();
      if (local.isReserve()) ids.forEach(id => metaReserve.delete(id));
      return local.delMeta(ids, vanBibliotheek);
    }
  };
}
