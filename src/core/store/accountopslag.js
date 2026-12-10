// Wat core/store per account in localStorage bewaart, naast de records zelf: de sync-cursors (kb-sync-<id>) en de
// kopie van vóór het overzetten (kb-adopt-kopie, zie adopt.js). Apart gezet zodat store/index.js klein blijft.

export const ADOPT_KOPIE = 'kb-adopt-kopie';
const cursorSleutel = id => 'kb-sync-' + id;

/** Sync-cursors (servertijd per tabel, en 'gewist') voor één account. */
export function syncCursors(id) {
  const k = cursorSleutel(id), lees = () => { try { return JSON.parse(localStorage.getItem(k)) || {} } catch (e) { return {} } };
  return { get: t => lees()[t] || null, set: (t, v) => { try { localStorage.setItem(k, JSON.stringify({ ...lees(), [t]: v })) } catch (e) {} } };
}

/** Cursors van een account weg. Met gewist (servertijd van 'Alles wissen'): alleen dat moment blijft staan, zodat
 *  dit toestel zijn eigen wissen niet nog eens uitvoert (sync.js, wasGewist). */
export function wisCursors(id, { gewist } = {}) {
  try {
    if (gewist) localStorage.setItem(cursorSleutel(id), JSON.stringify({ gewist: { at: gewist } }));
    else localStorage.removeItem(cursorSleutel(id));
  } catch (e) {}
}

export function leesKopie() { try { return JSON.parse(localStorage.getItem(ADOPT_KOPIE)) } catch (e) { return null } }
export function bewaarKopie(o) { localStorage.setItem(ADOPT_KOPIE, JSON.stringify(o)) }   // gooit bij een volle opslag: dan niet overzetten
export function wisKopie() { try { localStorage.removeItem(ADOPT_KOPIE) } catch (e) {} }
/** De kopie weg als hij van dit account is (account verwijderd of alles gewist: dan hoort ook die weg). */
export function wisKopieVan(id) { const k = leesKopie(); if (k && k.account === id) wisKopie() }

/** Alle records van één account echt weghalen (local = store/local.js). Aanroepen binnen de schrijfrij van de store. */
export async function verwijderVan(local, id) {
  const per = {};
  for (const s of ['films_v3', 'logs', 'lists', 'prefs']) per[s] = (await local.alleRecords(s)).filter(r => r.user_id === id).map(r => r.id);
  await local.verwijder(per);
}
