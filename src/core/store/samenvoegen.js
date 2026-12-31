// Samenvoegen van records: bij het ophalen van de server (sync) en bij het overzetten naar een account (adopt).
// Puur: geen opslag, geen netwerk. Zie docs/plan-fase1.md ('Sync', punt 4–6, en 'Overzetten', punt 3).

import { SLEUTEL } from './servervorm.js';
import { filmDrieweg, waardeDrieweg } from './drieweg.js';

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
 * Dezelfde film of voorkeur, hier en op de server los van elkaar gemaakt (ze hebben een ander id): dit toestel kende die van de server nog niet. Bijvoorbeeld op een
 * nieuwe telefoon, waar het ophalen eerst niet lukte. Wat je hier koos gaat voor, de rest blijft zoals het op de server staat. Anders haalde één hartje hier al je
 * andere favoriete makers weg, en was een favoriete film die je hier op je kijklijst zette geen favoriet meer.
 * gelogd = er staat hier een kijkbeurt bij die film: dan is hij van je kijklijst af, zoals altijd na het loggen.
 */
function losGemaakt(store, lokaal, binnen, gelogd) {
  const kop = { id: binnen.id, created_at: binnen.created_at };
  if (binnen.deleted_at) return { ...lokaal, ...kop };               // daar weggehaald, en hier opnieuw gekozen
  if (lokaal.deleted_at) return vulTmdbAan(store, binnen, lokaal);   // hier alweer weg: aan die van de server verandert niets
  const nogWeg = { ...kop, updated_at: lokaal.updated_at, dirty: 1 };
  if (store === 'prefs') return { ...binnen, value: waardeDrieweg(undefined, lokaal.value, binnen.value), ...nogWeg };
  const film = { ...filmDrieweg(null, { ...lokaal, logs: [] }, { ...binnen, logs: [] }), ...nogWeg }; delete film.logs;   // kijkbeurten zijn eigen records
  if (gelogd && !lokaal.watch) { film.watch = false; delete film.watchAt }
  return film;
}

/**
 * Eén record van de server tegenover het lokale (gezocht op id, en anders op de natuurlijke sleutel: film-key of
 * voorkeurnaam). → {record, weg}
 *   record: wat lokaal bewaard moet worden (null = niets doen);
 *   weg: id van een lokaal record dat moet verdwijnen (zelfde film met een ander id; de server-id wint).
 * Regel: de server wint, behalve als het lokale record nog niet verstuurd is (dirty): dat gaat bij de volgende push
 * omhoog. Heeft het een ander id, dan worden de twee eerst één (losGemaakt), met het id van de server: zo ontstaat er geen dubbele film.
 */
export function bijOphalen(store, lokaal, binnen, gelogd = false) {
  if (!lokaal) return { record: binnen.deleted_at ? null : binnen, weg: null };   // verwijderd en hier nooit gehad: niets te doen
  const ander = lokaal.id !== binnen.id ? lokaal.id : null;
  if (lokaal.dirty) return ander ? { record: losGemaakt(store, lokaal, binnen, gelogd), weg: ander } : { record: null, weg: null };
  return { record: vulTmdbAan(store, binnen, lokaal), weg: ander };
}

/** Een record dat net verstuurd is, met wat de server teruggaf: zijn id, en of je review openbaar of privé is als je dat hier niet zelf veranderde (records.js,
 *  metKeuze). Zo zie je ook hier dat je hem op een ander toestel privé zette. intussen = je veranderde hier alweer iets, dus hij moet nog een keer mee. */
export function naVersturen(store, cur, s, intussen) {
  const uit = { ...cur, id: s.id, created_at: s.created_at || cur.created_at };
  if (!intussen) { Object.assign(uit, { updated_at: s.updated_at, dirty: 0 }); delete uit.keuze }
  if (store === 'logs' && !!s.openbaar !== !!cur.openbaar && (!cur.keuze || !intussen)) uit.openbaar = !!s.openbaar;
  return uit;
}

/** Overzetten terwijl er van dit account hier al iets staat (het lukte eerder niet): de rijen van de server, met wat hier nieuwer is of nog niet verstuurd.
 *  gelogd: de films waar hier een kijkbeurt bij staat. → {rijen, weg}   (weg: id's die hier verdwijnen, zie bijOphalen) */
export function metHier(store, server, hier, gelogd) {
  const sl = SLEUTEL[store], opId = kaart(server, r => r.id), opSleutel = sl ? kaart(server, r => r[sl]) : null, uit = new Map(opId), weg = [];
  for (const h of hier) {
    const s = zoekLokaal(store, h, opId, opSleutel);
    if (!s || (s.id === h.id && !h.dirty && h.updated_at > s.updated_at)) { uit.set(h.id, h); continue }
    const { record, weg: w } = bijOphalen(store, h, s, gelogd.has(h.key)); uit.set(s.id, record || h); if (w) weg.push(w);
  }
  return { rijen: [...uit.values()], weg };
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
/** Kijkbeurten: allemaal houden, behalve echte dubbelen (zelfde film, datum, cijfer en moment), dan de eerste. Een review gaat nooit verloren: staat hij alleen
 *  op het toestel, dan komt hij bij de kijkbeurt van de server (en is niet vanzelf openbaar). Zijn het twee verschillende reviews, dan blijven ze allebei. */
export function logsSamen(lokaal, server) {
  const uit = new Map(), opSleutel = new Map();   // op id
  const erbij = l => { uit.set(l.id, l); if (!opSleutel.has(logSleutel(l))) opSleutel.set(logSleutel(l), l.id) };
  for (const l of server) if (!l.deleted_at && !uit.has(l.id) && !opSleutel.has(logSleutel(l))) erbij(l);
  for (const l of lokaal) {
    if (l.deleted_at) continue;
    const s = uit.get(l.id) || uit.get(opSleutel.get(logSleutel(l)));
    if (!s) erbij(l);
    else if (!l.rev || l.rev === s.rev) continue;
    else if (!s.rev) uit.set(s.id, { ...s, rev: l.rev, openbaar: !!l.openbaar, dirty: 1 });
    else if (s.id !== l.id) erbij(l);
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
