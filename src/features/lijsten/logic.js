// Lijsten: eigen verzamelingen naast de kijklijst.
// Elke lijst is {id, name, items:[{id, t, at}], at, upd}, nieuwste film bovenaan; bewaard via store.lists.
import { store } from '../../core/store/index.js';
import { cacheGet, cacheDel } from '../../core/cache.js';
import { S, built, render } from '../../core/shell.js';
import { T, isTmdb } from '../../core/tmdb/client.js';
import { META, want, onMetaVers, onBewaarRonde } from '../../core/tmdb/meta.js';
import { lijstTitels } from './titels.js';
import { keyOf, filmOf } from '../../core/films.js';
import { toast } from '../../core/toast.js';
import { t } from '../../core/i18n/index.js';

/** Bewaren gaat op de achtergrond; mislukt het, dan volgt een melding. */
const bewaar = p => { p.catch(() => toast(t('lijsten.bewarenMislukt'))) };
/** Na elke wijziging: Kijklijst en Cijfers (waar de lijsten staan) opnieuw opbouwen. */
function touchLists() { built.kijk = -1; built.cijfers = -1; if (S.tab === 'kijk' || S.tab === 'cijfers') render(false) }

/** Je lijsten, nieuwste eerst. */
export const lists = () => store.lists.all();
export const listOf = lid => store.lists.get(lid);
export const inList = (L, id) => L.items.some(x => String(x.id) === String(id));
export const listsWith = id => lists().filter(L => inList(L, id));
export const sameName = (name, not) => lists().find(x => x !== not && x.name.toLowerCase() === name.toLowerCase());
export const cleanName = v => String(v || '').replace(/\s+/g, ' ').trim().slice(0, 60);

export function itemTitle(it) { const d = S.docs.get(keyOf(it.id)), m = META.get(it.id); return d ? d.t : m && m.t ? m.t : it.t || filmOf(it.id).t }
/** Wat er in een omslagvakje komt: {p} (poster), {laden} of {titel}. Vraagt zo nodig de TMDB-gegevens op. */
export function coverOf(it) {
  const m = META.get(it.id);
  if (T.key && m && m.p) return { p: m.p };
  if (T.key && isTmdb(it.id) && !m) { want(it.id, false); return { laden: true } }
  return { titel: itemTitle(it) };
}

/** Film in of uit de lijst. Geeft true (mislukt bewaren, dan volgt een melding). */
export function listToggle(L, id) {
  if (inList(L, id)) L.items = L.items.filter(x => String(x.id) !== String(id));
  else L.items.unshift({ id, t: filmOf(id).t, at: Date.now() });
  L.upd = Date.now(); bewaar(store.lists.put(L)); touchLists(); return true;
}
/** Nieuwe lijst, eventueel meteen met film filmId. → L */
export function createList(name, filmId) {
  const L = { id: crypto.randomUUID(), name, items: [], at: Date.now(), upd: Date.now() };
  if (filmId != null) L.items.push({ id: filmId, t: filmOf(filmId).t, at: Date.now() });
  bewaar(store.lists.put(L)); touchLists(); return L;
}
export function renameList(L, name) { L.name = name; L.upd = Date.now(); bewaar(store.lists.put(L)); touchLists() }
export function deleteList(L) { bewaar(store.lists.remove(L.id)); touchLists() }

/* lijsten uit een backup of uit de oude opslag terugzetten */
function normList(L) {
  const items = [], seen = new Set();
  for (const raw of Array.isArray(L.items) ? L.items : []) {
    const r = raw && typeof raw === 'object' ? raw.id : raw; const id = typeof r === 'string' && /^\d+$/.test(r) ? +r : r;
    if (id == null || seen.has(String(id))) continue; seen.add(String(id));
    const ti = (raw && typeof raw === 'object' && raw.t) || (L.titles && L.titles[r]) || filmOf(id).t;
    items.push({ id, t: String(ti).slice(0, 300), at: (raw && raw.at) || L.at || Date.now() });
  }
  return { id: String(L.id), name: String(L.name).slice(0, 60), items, at: L.at || Date.now(), upd: L.upd || Date.now() };
}
/** Lijsten samenvoegen (zelfde id of naam: films erbij). Geeft het aantal verwerkte lijsten. */
export function mergeLists(ls) {
  let n = 0; const changed = new Set();
  for (const raw of ls || []) {
    if (!raw || !raw.id || !raw.name || !Array.isArray(raw.items)) continue;
    const L = normList(raw), zelfde = x => x.id === L.id || x.name.toLowerCase() === L.name.toLowerCase();
    const ex = listOf(L.id) || sameName(L.name) || [...changed].find(zelfde);
    if (ex) { for (const it of L.items) if (!inList(ex, it.id)) ex.items.push(it); changed.add(ex) } else changed.add(L); n++;
  }
  if (n) { bewaar(store.lists.putMany([...changed])); touchLists() }
  return n;
}
/** Eenmalig: lijsten uit de allereerste opslagplek (kb-lists) overnemen. */
export function oldListsOnce() {
  const old = cacheGet('kb-lists', null); if (old === null) return 0;
  const n = mergeLists(Array.isArray(old) ? old : []);
  cacheDel('kb-lists'); return n;
}

/* --- 6-maandenregel (core/tmdb/bewaar.js): de titels in je lijsten komen van TMDB --- */
onMetaVers(l => { const ch = lijstTitels(lists(), new Map(l.map(m => [String(m.id), m]))); if (ch.length) bewaar(store.lists.putMany(ch)) });
// bewaarronde: films uit je lijsten op tijd verversen (want() kijkt zelf of het nodig is)
onBewaarRonde(() => { for (const L of lists()) for (const it of L.items) if (isTmdb(it.id)) want(it.id, false) });
