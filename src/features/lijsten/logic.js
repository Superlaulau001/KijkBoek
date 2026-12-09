// Lijsten: eigen verzamelingen naast de kijklijst.
// Bewaard als [{id, name, items:[{id, t, at}], at, upd}], nieuwste film bovenaan.
import { store } from '../../core/store/index.js';
import { cacheGet, cacheDel } from '../../core/cache.js';
import { S, built, render } from '../../core/shell.js';
import { T, isTmdb } from '../../core/tmdb/client.js';
import { META, want } from '../../core/tmdb/meta.js';
import { keyOf, filmOf } from '../../core/films.js';
import { toast } from '../../core/toast.js';
import { t } from '../../core/i18n/index.js';

let LISTS = store.prefs.get('lijsten', []); if (!Array.isArray(LISTS)) LISTS = [];
function saveLists() { try { store.prefs.setSync('lijsten', LISTS); return true } catch (e) { toast(t('lijsten.bewarenMislukt')); return false } }
/** Na elke wijziging: Kijklijst en Cijfers (waar de lijsten staan) opnieuw opbouwen. */
function touchLists() { built.kijk = -1; built.cijfers = -1; if (S.tab === 'kijk' || S.tab === 'cijfers') render(false) }

export const lists = () => LISTS;
export const listOf = lid => LISTS.find(l => l.id === lid);
export const inList = (L, id) => L.items.some(x => String(x.id) === String(id));
export const listsWith = id => LISTS.filter(L => inList(L, id));
export const sameName = (name, not) => LISTS.find(x => x !== not && x.name.toLowerCase() === name.toLowerCase());
export const cleanName = v => String(v || '').replace(/\s+/g, ' ').trim().slice(0, 60);

export function itemTitle(it) { const d = S.docs.get(keyOf(it.id)), m = META.get(it.id); return d ? d.t : m && m.t ? m.t : it.t || filmOf(it.id).t }
/** Wat er in een omslagvakje komt: {p} (poster), {laden} of {titel}. Vraagt zo nodig de TMDB-gegevens op. */
export function coverOf(it) {
  const m = META.get(it.id);
  if (T.key && m && m.p) return { p: m.p };
  if (T.key && isTmdb(it.id) && !m) { want(it.id, false); return { laden: true } }
  return { titel: itemTitle(it) };
}

/** Film in of uit de lijst. Geeft false als bewaren mislukte. */
export function listToggle(L, id) {
  if (inList(L, id)) L.items = L.items.filter(x => String(x.id) !== String(id));
  else L.items.unshift({ id, t: filmOf(id).t, at: Date.now() });
  L.upd = Date.now(); const ok = saveLists(); touchLists(); return ok;
}
/** Nieuwe lijst, eventueel meteen met film filmId. → L, of null als bewaren mislukte. */
export function createList(name, filmId) {
  const L = { id: crypto.randomUUID(), name, items: [], at: Date.now(), upd: Date.now() };
  if (filmId != null) L.items.push({ id: filmId, t: filmOf(filmId).t, at: Date.now() });
  LISTS.unshift(L); if (!saveLists()) { LISTS.shift(); return null }
  touchLists(); return L;
}
export function renameList(L, name) { L.name = name; L.upd = Date.now(); saveLists(); touchLists() }
export function deleteList(L) { LISTS = LISTS.filter(x => x !== L); saveLists(); touchLists() }
export function wipeLists() { LISTS = []; saveLists() }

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
  let n = 0;
  for (const raw of ls || []) {
    if (!raw || !raw.id || !raw.name || !Array.isArray(raw.items)) continue;
    const L = normList(raw), ex = listOf(L.id) || sameName(L.name);
    if (ex) { for (const it of L.items) if (!inList(ex, it.id)) ex.items.push(it) } else LISTS.push(L); n++;
  }
  if (n) { saveLists(); touchLists() }
  return n;
}
/** Eenmalig: lijsten uit de allereerste opslagplek (kb-lists) overnemen. */
export function oldListsOnce() {
  const old = cacheGet('kb-lists', null); if (old === null) return 0;
  const n = mergeLists(Array.isArray(old) ? old : []);
  cacheDel('kb-lists'); return n;
}
