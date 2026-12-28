// Lijsten: eigen verzamelingen naast de kijklijst.
// Elke lijst is {id, name, items:[{id, t, at}], at, upd}, nieuwste film bovenaan; bewaard via store.lists.
import { store } from '../../core/store/index.js';
import { S, built, render } from '../../core/shell.js';
import { T, isTmdb } from '../../core/tmdb/client.js';
import { META, want, hasFailed, onMetaVers, onBewaarRonde } from '../../core/tmdb/meta.js';
import { heleKijklijst } from '../kijklijst/logic.js';
import { lijstTitels } from './titels.js';
import { beeldVan, kleurenVan, KIJKKLEUR } from './affiche-logic.js';
import { keyOf, filmOf, titelVan, onFilmWeg } from '../../core/films.js';
import { toast } from '../../core/toast.js';
import { t } from '../../core/i18n/index.js';
import { feedback } from '../../core/feedback/index.js';

/** Bewaren gaat op de achtergrond; mislukt het, dan volgt een melding. */
const bewaar = p => { p.catch(() => { feedback('fout'); toast(t('lijsten.bewarenMislukt')) }) };
/** Na elke wijziging: Profiel (waar de lijsten staan) opnieuw opbouwen. */
function touchLists() { built.profiel = -1; if (S.tab === 'profiel') render(false) }

/** Je lijsten, nieuwste eerst. */
export const lists = () => store.lists.all();
export const listOf = lid => store.lists.get(lid);
export const inList = (L, id) => L.items.some(x => String(x.id) === String(id));
export const sameName = (name, not) => lists().find(x => x !== not && x.name.toLowerCase() === name.toLowerCase());
export const cleanName = v => String(v || '').replace(/\s+/g, ' ').trim().slice(0, 60);

export function itemTitle(it) { const d = S.docs.get(keyOf(it.id)), m = META.get(it.id); return d ? titelVan(d) : m && m.t ? m.t : it.t || filmOf(it.id).t }
/** Wat we van een film weten voor het affiche: zijn beelden, 'laadt', of null. Vraagt zo nodig de TMDB-gegevens op. */
function weet(id) {
  if (!T.key) return null;
  const m = META.get(id); if (m) return m;
  if (!isTmdb(id) || hasFailed(id)) return null;   // zelf toegevoegd, of TMDB kent hem niet (meer)
  want(id, false); return 'laadt';
}
const affiche = (L, kleur, al) => ({ lid: L.id, naam: L.name, aantal: L.items.length, kleur, beeld: beeldVan(L.items, L.beeld, weet, al) });
/** Het affiche van je kijklijst: altijd dezelfde kleur, met het beeld van de film die er het langst op staat. */
export const afficheKijklijst = () => affiche({ name: t('ui.kijklijst'), items: heleKijklijst().map(d => ({ id: d.id, at: d.watchAt || d.upd })) }, KIJKKLEUR);
/** De affiches van je lijsten, nieuwste eerst: {lid, naam, aantal, kleur, beeld} (affiche.js). Koos je zelf geen beeld, dan krijgt elke lijst zo mogelijk een ander. */
export function affichesVan() {
  const ls = lists(), k = kleurenVan(ls), al = new Set(), uit = new Map(), erbij = L => { const a = affiche(L, k.get(L.id), al); if (a.beeld.breed) al.add(String(a.beeld.breed.id)); uit.set(L.id, a) };
  for (const L of ls) if (L.beeld != null) erbij(L);
  for (const L of [...ls].reverse()) if (!uit.has(L.id)) erbij(L);
  return ls.map(L => uit.get(L.id));
}
export const afficheVan = L => affichesVan().find(a => a.lid === L.id);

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
/** Een eigen film die je verwijdert, gaat ook uit je lijsten: anders blijft hij daar staan als 'Onbekende film'. */
onFilmWeg(id => {
  const ls = lists().filter(L => inList(L, id)); if (!ls.length) return;
  for (const L of ls) { L.items = L.items.filter(x => String(x.id) !== String(id)); L.upd = Date.now() }
  bewaar(store.lists.putMany(ls)); touchLists();
});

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
/** Lijsten uit een backup erbij (zelfde id of naam: films erbij). Een lijst die dit account niet kent krijgt een nieuw id: het oude kan van een
 *  ander account zijn, en dat weigert de server (zie cleanDoc in features/dev). Geeft het aantal verwerkte lijsten. */
export function mergeLists(ls) {
  let n = 0; const changed = new Set();
  for (const raw of ls || []) {
    if (!raw || !raw.id || !raw.name || !Array.isArray(raw.items)) continue;
    const L = normList(raw), ex = listOf(L.id) || sameName(L.name) || [...changed].find(x => x.name.toLowerCase() === L.name.toLowerCase());
    if (ex) { for (const it of L.items) if (!inList(ex, it.id)) ex.items.push(it); changed.add(ex) } else { L.id = crypto.randomUUID(); changed.add(L) } n++;
  }
  if (n) { bewaar(store.lists.putMany([...changed])); touchLists() }
  return n;
}

/* --- 6-maandenregel (core/tmdb/bewaar.js): de titels in je lijsten komen van TMDB --- */
onMetaVers(l => { const ch = lijstTitels(lists(), new Map(l.map(m => [String(m.id), m]))); if (ch.length) bewaar(store.lists.putMany(ch)) });
// bewaarronde: films uit je lijsten op tijd verversen, op de achtergrond (want() kijkt zelf of het nodig is)
onBewaarRonde(() => { for (const L of lists()) for (const it of L.items) if (isTmdb(it.id)) want(it.id, false, false, false, true) });
