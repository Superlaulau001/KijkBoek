// Omzetten tussen wat de schermen gebruiken en wat er wordt bewaard (records). Pure functies, zonder opslag.
//
// Schermen gebruiken een filmdocument: {key, id (TMDB-id), t, rating, watch, logs: [{id, d, r, rev, at}], ...}.
// Bewaard worden losse records:
//   film:      {id (uuid), user_id, key, film_id (TMDB-id), t, rating, watch, ..., + metavelden}
//   kijkbeurt: {id (uuid), user_id, film_key, d, r, rev, at, + metavelden}
//   lijst:     {id (uuid), user_id, name, items, at, upd, + metavelden}
//   voorkeur:  {id (uuid), user_id, name, value, + metavelden}
// Metavelden: created_at, updated_at, deleted_at (null of ISO-tijd), dirty (0/1). Bij een kijkbeurt ook keuze (metKeuze).

import { naarServer } from './servervorm.js';

const META = ['user_id', 'created_at', 'updated_at', 'deleted_at', 'dirty', 'keuze'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isUuid = v => typeof v === 'string' && UUID.test(v);
export const nieuwId = () => crypto.randomUUID();
export const nu = () => new Date().toISOString();

/** Tijd in ms (zoals 'at') naar ISO-tijd, of null als hij ontbreekt of niet klopt. */
export function isoVan(ms) {
  const n = typeof ms === 'string' && /^\d+$/.test(ms) ? +ms : ms;
  if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) return null;
  const d = new Date(n); return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** created_at: de oorspronkelijke datum als die bestaat, anders `ts`. */
export function aangemaaktFilm(doc, ts) {
  const ats = (doc.logs || []).map(l => isoVan(l.at)).filter(Boolean).sort();
  return ats[0] || isoVan(doc.watchAt) || ts;
}
export const aangemaaktLog = (l, ts) => isoVan(l.at) || ts;
export const aangemaaktLijst = (L, ts) => isoVan(L.at) || ts;

/** Diepe kopie van een waarde (gewone gegevens, zoals ook in IndexedDB passen). */
export const kopie = v => (v && typeof v === 'object' ? structuredClone(v) : v);

/** Kopie zonder de genoemde velden en zonder velden die undefined zijn. Lijsten en objecten erin worden ook gekopieerd:
 *  past een scherm een document ter plekke aan (lijst.items.push), dan verandert het bewaarde record niet mee. Anders zag
 *  het vergelijken vóór het bewaren geen verschil, en bleef de wijziging alleen in het geheugen staan. */
function zonder(o, velden) {
  const out = {};
  for (const [k, v] of Object.entries(o)) if (v !== undefined && !velden.includes(k)) out[k] = kopie(v);
  return out;
}

const NIET_INHOUD = new Set(['updated_at', 'dirty', 'keuze']);
/** Vergelijkt de inhoud van twee records (zonder updated_at, dirty en keuze), ongeacht de volgorde van velden. */
export function zelfdeInhoud(a, b) {
  const norm = o => JSON.stringify(Object.keys(o).filter(k => !NIET_INHOUD.has(k) && o[k] !== undefined).sort().map(k => [k, o[k]]));
  return norm(a) === norm(b);
}

/** Verandert er alleen iets dat niet naar de server gaat (titels, namen en foto's van TMDB: servervorm.js)? Dan wel bewaren, maar niet als
 *  wijziging. Anders ging de hele lijst opnieuw omhoog, over iets heen wat je intussen op een ander toestel veranderde. */
export const alsWijziging = (store, vorig, rec) =>
  (vorig && zelfdeInhoud(naarServer(store, vorig), naarServer(store, rec)) ? { ...rec, updated_at: vorig.updated_at, dirty: vorig.dirty } : rec);

/** Metavelden van een nieuw of gewijzigd record. */
export const meta = (user_id, created_at, ts) => ({ user_id, created_at, updated_at: ts, deleted_at: null, dirty: 1 });

// ---------- films en kijkbeurten ----------
export const filmRecord = (doc, id, m) => ({ ...zonder(doc, ['logs', 'id']), film_id: doc.id, id, ...m });
export const logRecord = (l, film_key, m) => ({ ...zonder(l, ['id']), id: l.id, film_key, ...m });

/** Openbaar of privé, koos je dat hier zelf? keuze 1 = ja, dan gaat hij mee (servervorm.js). Ook als je hier iets schreef terwijl er 'Privé' stond: misschien staat er
 *  op je telefoon al een openbare review, en dan werd dit openbaar. 0 = nee, dan weet de server het beter. Zette je een review op je telefoon privé, dan maakte een
 *  nieuw cijfer op je tablet, die dat nog niet wist, hem anders weer openbaar. Geen keuze = een wijziging die nog wachtte van vóór versie 13.57. p = hoe hij hier stond. */
function metKeuze(p, rec) {
  const zelf = !p || p.openbaar !== rec.openbaar || (!rec.openbaar && !!rec.rev && rec.rev !== p.rev), keuze = zelf ? 1 : p.dirty ? p.keuze : 0;
  return keuze === undefined ? rec : { ...rec, keuze };
}

/** Kijkbeurt-record → kijkbeurt zoals de schermen hem kennen ({id, d, r, rev, at}). */
export const logVan = rec => zonder(rec, [...META, 'film_key']);

const vgl = (a, b) => (a < b ? -1 : a > b ? 1 : 0);   // veel sneller dan localeCompare, en voor datums en id's hetzelfde
/** Sorteervolgorde van kijkbeurten: op datum, daarna op moment van invoeren. */
export const byDate = (a, b) => vgl(a.d || '', b.d || '') || (a.at || 0) - (b.at || 0);
/** De laatste kijkbeurt van een record, of null. */
export const latest = d => (d.logs.length ? [...d.logs].sort(byDate)[d.logs.length - 1] : null);
/** Het cijfer van een film is het cijfer van de laatste kijkbeurt. */
export const cijferVan = logs => { const l = latest({ logs }); return l ? l.r || null : null };
/** Een record waar niets meer in staat: geen cijfer, kijkbeurt, kijklijst of favoriet (een eigen film telt altijd). */
export const isLeeg = d => !d.custom && !d.watch && !d.fav && !(d.logs || []).length && !d.rating;

/** Volgorde van kijkbeurten in een document: op moment van invoeren, daarna op datum. */
const opInvoer = (a, b) => (a.at || 0) - (b.at || 0) || vgl(a.d || '', b.d || '') || vgl(a.id, b.id);

/** Film-record + kijkbeurt-records → filmdocument. Verwijderde kijkbeurten tellen niet mee. Het cijfer op het film-record is een kopie van dat van
 *  de laatste kijkbeurt, en kan achterlopen als twee toestellen de film tegelijk veranderden: dan telt de kijkbeurt (zie ook teHerstellen). Zijn ze
 *  allemaal weggehaald, dan is er geen cijfer meer. Zonder één record van een kijkbeurt weten we het niet: dan blijft staan wat er staat. */
export function docVan(rec, logRecs) {
  const logs = (logRecs || []).filter(l => !l.deleted_at).map(logVan).sort(opInvoer);
  const doc = { ...zonder(rec, [...META, 'id', 'film_id']), id: rec.film_id, logs };
  if ((logRecs || []).length && (doc.rating ?? null) !== cijferVan(logs)) doc.rating = cijferVan(logs);
  return doc;
}

/** Het filmdocument, of null als de film weg is. Staat er bij een weggehaalde film nog een kijkbeurt, dan is de film er toch, met die kijkbeurt. Wie een film
 *  weghaalt, haalt ook alle kijkbeurten weg die hij kent. Deze kwam dus net van een ander toestel: je logde de film op je telefoon, en haalde hem op je
 *  laptop, die dat nog niet wist, van je kijklijst. Anders was die kijkbeurt nergens meer te zien. Andersom: zijn al zijn kijkbeurten weg en staat er verder
 *  niets in, dan is de film ook weg. */
export function levendDoc(rec, logRecs) {
  if (!rec) return null;
  if (!rec.deleted_at) { const d = docVan(rec, logRecs); return (logRecs || []).length && isLeeg(d) ? null : d }
  return logRecs.some(l => !l.deleted_at) ? docVan({ ...rec, watch: false, watchAt: undefined, fav: undefined }, logRecs) : null;
}

/** Kijkbeurten zonder (geldig) id krijgen er een, in `doc` zelf, zodat het volgende vergelijk klopt. */
export function geefIds(doc) {
  const gezien = new Set();
  for (const l of doc.logs || []) { if (!isUuid(l.id) || gezien.has(l.id)) l.id = nieuwId(); gezien.add(l.id) }
  return gezien;
}

/**
 * Wat moet er bewaard worden als filmdocument `doc` wordt opgeslagen?
 * `vorig` = {film: record of undefined (ook als hij zacht verwijderd is), logs: Map id → record}.
 * Kijkbeurten zonder id krijgen er een (geefIds). Kijkbeurten die uit `doc` verdwenen zijn, worden zacht verwijderd.
 * → {film: record of null (ongewijzigd), logs: [records die veranderd zijn]}
 */
export function filmWijzigingen(doc, vorig, user_id, ts) {
  const pf = vorig.film, logs = [], gezien = geefIds(doc);
  const film = filmRecord(doc, pf ? pf.id : nieuwId(), meta(user_id, pf ? pf.created_at : aangemaaktFilm(doc, ts), ts));
  for (const l of doc.logs || []) {
    const p = vorig.logs.get(l.id);
    const rec = logRecord(l, doc.key, meta(user_id, p ? p.created_at : aangemaaktLog(l, ts), ts));
    if (!p || !zelfdeInhoud(p, rec)) logs.push(metKeuze(p, rec));
  }
  for (const [id, p] of vorig.logs) if (!gezien.has(id) && !p.deleted_at) logs.push(zachtWeg(p, ts));
  if (pf && zelfdeInhoud(pf, film)) return { film: null, logs };
  // Alleen de titel van een TMDB-film anders (bijv. vers van TMDB, of in een andere taal): die gaat niet naar de server
  // (servervorm.js), dus wel hier bewaren maar niet opnieuw versturen. Anders ging na een import elke film twee keer omhoog.
  if (pf && !doc.custom && zelfdeInhoud({ ...pf, t: undefined }, { ...film, t: undefined })) return { film: { ...film, updated_at: pf.updated_at, dirty: pf.dirty }, logs };
  return { film, logs };
}

/** Zacht verwijderen: het record blijft bestaan, met deleted_at. */
export const zachtWeg = (rec, ts) => ({ ...rec, deleted_at: ts, updated_at: ts, dirty: 1 });
/** Een film weghalen, met alles wat eraan vastzit: hij en zijn kijkbeurten krijgen deleted_at. Zelfde vorm als filmWijzigingen. */
export const filmWeg = ({ film, logs }, ts) =>
  ({ film: film && !film.deleted_at ? zachtWeg(film, ts) : null, logs: [...logs.values()].filter(l => !l.deleted_at).map(l => zachtWeg(l, ts)) });

// ---------- lijsten en voorkeuren ----------
/** Lijst → record. Een lijst zonder geldige uuid (oude id's) krijgt er een, in `L` zelf. */
export function lijstRecord(L, vorig, user_id, ts) {
  if (!isUuid(L.id)) L.id = nieuwId();
  return { ...zonder(L, ['id']), id: L.id, ...meta(user_id, vorig ? vorig.created_at : aangemaaktLijst(L, ts), ts) };
}
export const lijstVan = rec => zonder(rec, META);
/**
 * Op een ander toestel is alles gewist (op: servertijd). Wat blijft er hier staan? Alleen wat je hier daarná nog maakte (of alweer weghaalde) en wat nog
 * niet verstuurd is, met de film die bij zo'n kijkbeurt hoort: dat kan niemand bedoeld hebben met dat wissen. alles: records per store. → {schrijf, weg} voor local.js wissel()
 * eerste = dit toestel wist nog van geen enkel wissen. Dan gaat alleen weg wat zeker van ervoor is: verstuurd, met een servertijd tot en met `op`.
 * Blijft een film staan (je tikte net op het hartje) terwijl al zijn kijkbeurten gewist zijn, dan is er ook geen cijfer meer. Blijft er zo niets over, dan gaat hij ook.
 */
export function naWissen(alles, op, { eerste = false } = {}) {
  const later = eerste ? r => !!r.dirty || r.updated_at > op : r => !!r.dirty && r.created_at > op;
  const gelogd = l => new Set(l.map(x => x.film_key)), had = gelogd(alles.logs), heeft = gelogd(alles.logs.filter(l => later(l) && !l.deleted_at));
  const cijferloos = new Map(alles.films_v3.filter(r => later(r) && !r.deleted_at && r.rating && had.has(r.key) && !heeft.has(r.key)).map(r => [r.id, { ...r, rating: null, dirty: 1 }]));
  const blijft = (s, r) => (later(r) && !(cijferloos.has(r.id) && isLeeg(cijferloos.get(r.id)))) || (s === 'films_v3' && heeft.has(r.key));
  const weg = Object.fromEntries(Object.entries(alles).map(([s, rijen]) => [s, rijen.filter(r => !blijft(s, r)).map(r => r.id)]));
  const opnieuw = alles.films_v3.filter(r => !later(r) && !r.dirty && heeft.has(r.key)).map(r => ({ ...r, dirty: 1 }));
  return { weg, schrijf: { films_v3: [...opnieuw, ...[...cijferloos.values()].filter(r => blijft('films_v3', r))] } };
}

/** Nieuwste lijst eerst (op created_at). */
export const opAangemaakt = (a, b) => vgl(b.created_at || '', a.created_at || '');

export const voorkeurRecord = (name, value, vorig, user_id, ts) =>
  ({ id: vorig ? vorig.id : nieuwId(), name, value: kopie(value), ...meta(user_id, vorig ? vorig.created_at : ts, ts) });
