// Samenvoegen van records: bij het ophalen van de server (sync) en bij het overzetten naar een account (adopt).
// Puur: geen opslag, geen netwerk. Zie docs/plan-fase1.md ('Sync', punt 4–6, en 'Overzetten', punt 3).

import { SLEUTEL } from './servervorm.js';

const kaart = (arr, f) => new Map((arr || []).map(x => [f(x), x]));

/**
 * TMDB-velden die de server niet bewaart (titel, titels in lijsten, naam en foto van makers) terugzetten uit de
 * lokale versie. Zonder lokale versie blijven ze leeg; de app vult ze dan aan uit de TMDB-cache.
 */
export function vulTmdbAan(store, binnen, lokaal) {
  if (!lokaal) return binnen;
  if (store === 'films_v3' && !binnen.custom && !binnen.t && lokaal.t) return { ...binnen, t: lokaal.t };
  if (store === 'lists' && Array.isArray(binnen.items)) {
    const oud = kaart(lokaal.items, x => String(x.id));
    return { ...binnen, items: binnen.items.map(x => (x.t == null && oud.get(String(x.id))?.t) ? { ...x, t: oud.get(String(x.id)).t } : x) };
  }
  if (store === 'prefs' && binnen.name === 'mensen' && Array.isArray(binnen.value)) {
    const oud = kaart(Array.isArray(lokaal.value) ? lokaal.value : [], p => p.id);
    return { ...binnen, value: binnen.value.map(p => ({ ...(oud.get(p.id) || {}), ...p })) };
  }
  return binnen;
}

/**
 * Eén record van de server tegenover het lokale (gezocht op id, en anders op de natuurlijke sleutel: film-key of
 * voorkeurnaam). → {record, weg}
 *   record: wat lokaal bewaard moet worden (null = niets doen);
 *   weg: id van een lokaal record dat moet verdwijnen (zelfde film met een ander id; de server-id wint).
 * Regel: de server wint, behalve als het lokale record nog niet verstuurd is (dirty): dat gaat bij de volgende push
 * omhoog. Krijgt het dan wel het id van de server, zodat er geen dubbele film ontstaat.
 */
export function bijOphalen(store, lokaal, binnen) {
  if (!lokaal) return { record: binnen.deleted_at ? null : binnen, weg: null };   // verwijderd en hier nooit gehad: niets te doen
  const ander = lokaal.id !== binnen.id ? lokaal.id : null;
  if (lokaal.dirty) return ander ? { record: { ...lokaal, id: binnen.id, created_at: binnen.created_at }, weg: ander } : { record: null, weg: null };
  return { record: vulTmdbAan(store, binnen, lokaal), weg: ander };
}

/** Zoekt het lokale record dat bij een binnenkomend record hoort: eerst op id, dan op de natuurlijke sleutel. */
export function zoekLokaal(store, binnen, opId, opSleutel) {
  return opId.get(binnen.id) || (SLEUTEL[store] && opSleutel ? opSleutel.get(binnen[SLEUTEL[store]]) : undefined);
}

// ---------- overzetten (adopt): lokaal en server allebei houden ----------

/** Films met dezelfde key: de nieuwste `upd` bepaalt cijfer, kijklijst, favoriet en titel. Het id van de server blijft. */
export function filmSamen(lokaal, server) {
  const nieuwste = (lokaal.upd || 0) > (server.upd || 0) ? lokaal : server;
  return { ...vulTmdbAan('films_v3', nieuwste, lokaal), id: server.id, created_at: [lokaal.created_at, server.created_at].filter(Boolean).sort()[0] };
}

const logSleutel = l => [l.film_key, l.d || '', l.r ?? '', l.at ?? ''].join('|');
/** Kijkbeurten: allemaal houden, behalve echte dubbelen (zelfde film, datum, cijfer en moment), dan de eerste. */
export function logsSamen(lokaal, server) {
  const uit = new Map(), ids = new Set();
  for (const l of [...server, ...lokaal]) {
    if (l.deleted_at || ids.has(l.id)) continue;
    const k = logSleutel(l); if (uit.has(k)) continue;
    uit.set(k, l); ids.add(l.id);
  }
  return [...uit.values()];
}

/** Lijsten met hetzelfde id: de nieuwste (`upd`). */
export const lijstSamen = (lokaal, server) => ((lokaal.upd || 0) > (server.upd || 0) ? { ...lokaal, id: server.id } : vulTmdbAan('lists', server, lokaal));

/** Voorkeuren met dezelfde naam: lijsten samenvoegen (niets kwijt), anders de nieuwste. */
export function voorkeurSamen(lokaal, server) {
  const a = lokaal.value, b = server.value;
  let value;
  if (lokaal.name === 'mensen' && Array.isArray(a) && Array.isArray(b)) {
    const m = kaart(b, p => p.id); for (const p of a) m.set(p.id, { ...(m.get(p.id) || {}), ...p });
    value = [...m.values()];
  } else if (Array.isArray(a) && Array.isArray(b)) value = [...new Set([...b, ...a])];
  else value = (lokaal.updated_at || '') > (server.updated_at || '') ? a : b;
  return { ...server, value };
}
