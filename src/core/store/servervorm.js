// Vertaling tussen lokale records (core/store) en rijen op de server (Supabase). Puur: geen opslag, geen netwerk.
// Eén plek, zodat de lokale namen (films_v3, logs, lists, prefs) en veldnamen (watchAt) kunnen blijven zoals ze zijn.
// Zie docs/plan-fase1.md ('Tabellen' en 'TMDB-gegevens in eigen records').
//
// - De server zet updated_at zelf (trigger) en user_id zelf (default auth.uid(), RLS controleert): die sturen we niet mee.
// - dirty bestaat alleen op het toestel.
// - Velden die deze versie niet kent, gaan in `extra` (jsonb) én onder hun eigen naam mee. Wordt zo'n veld later een kolom, dan maakt een oude app die
//   kolom niet leeg zodra hij iets aan de film verandert. De database slaat een naam over die hij niet kent. Regels: docs/nieuwe-functie.md, stap 5.
// - TMDB-gegevens gaan niet naar de server (6-maandenregel): geen titel bij TMDB-films en in lijsten alleen bij eigen
//   films, bij favoriete makers alleen het id. Na het ophalen vult samenvoegen.js ze aan uit de lokale versie.

import { flags } from '../../flags.js';

/** Lokale store → tabel op de server. */
export const TABELLEN = { films_v3: 'films', logs: 'kijkbeurten', lists: 'lijsten', prefs: 'voorkeuren' };
/** Volgorde bij versturen: films eerst (kijkbeurten verwijzen ernaar via film_key). */
export const VOLGORDE = ['films_v3', 'logs', 'lists', 'prefs'];

const VAST = ['id', 'created_at', 'deleted_at'];
const NIET_STUREN = ['user_id', 'updated_at', 'dirty', 'extra', 'keuze'];
/** Per store: lokaal veld → kolom op de server. */
const KOLOMMEN = {
  films_v3: { key: 'key', film_id: 'film_id', custom: 'custom', t: 't', rating: 'rating', watch: 'watch', watchAt: 'watch_at', upd: 'upd', fav: 'fav' },
  logs: { film_key: 'film_key', d: 'd', r: 'r', rev: 'rev', at: 'at', openbaar: 'openbaar' },   // openbaar: fase 2, S4 (migratie 11)
  lists: { name: 'name', items: 'items', at: 'at', upd: 'upd' },
  prefs: { name: 'name', value: 'value' }
};
/** Je foto, je naam en je zin bovenaan je profiel (features/profiel/mij-logic.js). Elk een eigen voorkeur: zo raakt een nieuwe zin je foto niet. */
const PROFIEL = ['profielfoto', 'profielnaam', 'profielzin'];
/** Voorkeuren die naar de server mogen (zelfde lijst als de check in de database). paskleur = de kleur van je filmpas (ui/pas.js), een nummer. */
export const SERVER_VOORKEUREN = ['diensten', 'mensen', 'swipeNee', 'mascotte', 'import', ...PROFIEL, 'paskleur'];
/** Zoveel tekens mogen je naam en je zin hooguit zijn, en je foto als tekst (voorkeuren_profiel, migratie 44). */
export const PROFIEL_MAX = 40, FOTO_MAX = 200000;
/** Het hoogste nummer dat de server voor een kleur aanneemt (voorkeuren_paskleur, migratie 50). De app heeft er nu minder: zo vraagt een nieuwe kleur geen migratie. */
export const PASKLEUR_MAX = 99;
/** Kent de server dit nog niet (migratie 44 en flags.profielSync, of migratie 50 en flags.pasSync)? Dan blijft het nog even alleen op dit toestel. Het blijft wel
 *  als gewijzigd staan, dus het gaat vanzelf mee zodra het kan. */
export const wachtOpServer = (store, rec) => store === 'prefs' && ((!flags.profielSync && PROFIEL.includes(rec.name)) || (!flags.pasSync && rec.name === 'paskleur'));
/** Eigen films hebben als id een tijdstempel in ms (film/add.js, import); TMDB-id's zijn veel kleiner. */
export const EIGEN_ID_VANAF = 1e11;

/** Natuurlijke sleutel naast het id (uniek per account op de server): films op key, voorkeuren op name. */
export const SLEUTEL = { films_v3: 'key', prefs: 'name' };
/** Kolommen van het type bigint (tijdstempels in ms): alleen hele getallen. */
const HELE_GETALLEN = { films_v3: ['watch_at', 'upd', 'fav'], logs: ['at'], lists: ['at', 'upd'] };

const isEigenId = (id, eigenIds) => (eigenIds && eigenIds.has(Number(id))) || Number(id) >= EIGEN_ID_VANAF;

/** Wat van een film in een lijst of van een favoriete maker mee mag. `eigen` is het vak voor latere eigen velden (een notitie, een vinkje): zo haalt
 *  een app die ze nog niet kent ze niet weg bij de hele lijst. */
const kaal = x => ({ id: x.id, at: x.at, ...(x.eigen && { eigen: x.eigen }) });
/** TMDB-velden weghalen vóór het versturen. eigenIds = Set met id's van eigen films (voor lijsten). */
function zonderTmdb(store, rec, eigenIds) {
  if (store === 'films_v3' && !rec.custom) { const { t, ...rest } = rec; void t; return rest }
  if (store === 'lists' && Array.isArray(rec.items)) {
    return { ...rec, items: rec.items.map(x => (isEigenId(x.id, eigenIds) ? { ...kaal(x), t: x.t } : kaal(x))) };
  }
  if (store === 'prefs' && rec.name === 'mensen' && Array.isArray(rec.value)) {
    return { ...rec, value: rec.value.map(kaal) };
  }
  return rec;
}

/** Lokaal record → rij voor de server. */
export function naarServer(store, rec, { eigenIds } = {}) {
  const kol = KOLOMMEN[store]; if (!kol) throw new Error('Onbekende store: ' + store);
  const r = zonderTmdb(store, rec, eigenIds), rij = { extra: {} };
  for (const [k, v] of Object.entries(r)) {
    if (v === undefined || NIET_STUREN.includes(k)) continue;
    if (VAST.includes(k)) rij[k] = v;
    else if (k in kol) rij[kol[k]] = v;
    else rij.extra[k] = rij[k] = v;
  }
  if (store === 'logs') {
    rij.d = rij.d || null;   // date-kolom: geen lege tekst
    // Openbaar of privé gaat alleen mee als je dat hier zelf koos (records.js, metKeuze), en dan met openbaar_zelf erbij. Weten we dat niet, dan stuurde een oudere app
    // wat hij toevallig wist. Dat gaat mee zonder openbaar_zelf: de server mag hem dan wel privé maken, maar nooit openbaar.
    if (rec.keuze === 0) delete rij.openbaar; else if (rec.keuze && typeof rij.openbaar === 'boolean') rij.openbaar_zelf = true;
  }
  // bigint: een tijdstempel met een fractie (oude of geïmporteerde gegevens) afronden, anders weigert de database hem
  for (const k of HELE_GETALLEN[store] || []) if (typeof rij[k] === 'number' && Number.isFinite(rij[k])) rij[k] = Math.round(rij[k]);
  if (!('deleted_at' in rij)) rij.deleted_at = null;
  return rij;
}

/** Rij van de server → lokaal record (dirty = 0, want hij komt van de server). */
export function vanServer(store, rij) {
  const kol = KOLOMMEN[store]; if (!kol) throw new Error('Onbekende store: ' + store);
  const terug = Object.fromEntries(Object.entries(kol).map(([lok, srv]) => [srv, lok]));
  const rec = { ...(rij.extra || {}) };
  for (const [k, v] of Object.entries(rij)) {
    if (k === 'extra' || v === undefined) continue;
    if (k in terug) { if (v !== null || k === 'rating' || k === 'r') rec[terug[k]] = v }
    else rec[k] = v;   // id, user_id, created_at, updated_at, deleted_at
  }
  if (store === 'logs') { rec.d = rec.d || ''; rec.rev = rec.rev || '' }
  if (store === 'films_v3') { rec.custom = !!rec.custom; rec.watch = !!rec.watch; if (!rec.custom && !('t' in rec)) rec.t = '' }
  rec.deleted_at = rec.deleted_at || null;
  rec.dirty = 0;
  return rec;
}

const cijferOk = v => v === null || v === undefined || (Number.isInteger(v) && v >= 10 && v <= 100 && v % 2 === 0);
const lengte = v => (v == null ? 0 : JSON.stringify(v).length);
const FILM_KEY = /^m[0-9]+$/;   // zelfde als films_key_vorm en kijkbeurten_key_vorm
/** Bestaat de datum echt? (JavaScript maakt van 30 februari stilletjes 2 maart; de database weigert hem.) */
const echteDatum = d => { const t = Date.parse(d + 'T00:00:00Z'); return /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(t) && new Date(t).toISOString().slice(0, 10) === d };
/** Langste review die de database aanneemt (kijkbeurten_rev, migratie 1). Import en backup houden zich hieraan. */
export const REVIEW_MAX = 20000;
/** Zoveel mag er hooguit in `extra` (…_extra, migratie 28). De app zet er zelf een paar woorden in. */
const EXTRA_MAX = 2000;
/** Zelfde grenzen als de checks in de database. Geeft een lijst met problemen (leeg = goed). */
export function controleer(store, rij) {
  const f = [];
  if (!rij.id || !/^[0-9a-f-]{36}$/i.test(rij.id)) f.push('id');
  if (store === 'films_v3') {
    if (!FILM_KEY.test(rij.key || '')) f.push('key');
    if (!/^[0-9]+$/.test(String(rij.film_id ?? '')) || !Number.isSafeInteger(Number(rij.film_id))) f.push('film_id');
    if (!cijferOk(rij.rating)) f.push('rating');
    if (rij.t != null && String(rij.t).length > 300) f.push('t');
  }
  if (store === 'logs') {
    if (!FILM_KEY.test(rij.film_key || '')) f.push('film_key');
    if (!cijferOk(rij.r)) f.push('r');
    if (rij.rev != null && String(rij.rev).length > REVIEW_MAX) f.push('rev');
    if (rij.d != null && !echteDatum(rij.d)) f.push('d');
    if (rij.openbaar != null && typeof rij.openbaar !== 'boolean') f.push('openbaar');
  }
  if (store === 'lists') {
    if (!rij.name || String(rij.name).length > 200) f.push('name');
    if (!Array.isArray(rij.items) || lengte(rij.items) > 1e6) f.push('items');
  }
  if (store === 'prefs') {
    if (!SERVER_VOORKEUREN.includes(rij.name)) f.push('name');
    if (rij.name === 'mensen' && rij.value != null && !Array.isArray(rij.value)) f.push('value');
    if (rij.name === 'import' && rij.value != null && !(Number.isSafeInteger(rij.value.films) && rij.value.films >= 0)) f.push('value');   // {films, op}: de server telt ermee
    if (PROFIEL.includes(rij.name) && rij.value != null && !(typeof rij.value === 'string' && rij.value.length <= (rij.name === 'profielfoto' ? FOTO_MAX : PROFIEL_MAX))) f.push('value');
    if (rij.name === 'paskleur' && rij.value != null && !(Number.isInteger(rij.value) && rij.value >= 1 && rij.value <= PASKLEUR_MAX)) f.push('value');
    if (lengte(rij.value) > 1e6) f.push('value');
  }
  for (const k of HELE_GETALLEN[store] || []) if (rij[k] != null && !Number.isSafeInteger(rij[k])) f.push(k);
  if (lengte(rij.extra) > EXTRA_MAX) f.push('extra');
  return f;
}
