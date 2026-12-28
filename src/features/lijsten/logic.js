// Lijsten: eigen verzamelingen naast de kijklijst.
// Elke lijst is {id, name, items:[{id, t, at}], at, upd}, nieuwste film vooraan; bewaard via store.lists. Wat je zelf koos staat er ook in:
// beeld (de film waarvan het beeld op het affiche staat), kleur (1–8) en volg (de volgorde, zie volgorde.js). Zonder zo'n veld kiest de app.
import { store } from '../../core/store/index.js';
import { S, built, render } from '../../core/shell.js';
import { T, isTmdb } from '../../core/tmdb/client.js';
import { META, want, hasFailed, onMetaVers, onBewaarRonde } from '../../core/tmdb/meta.js';
import { alsItem, heleKijklijst, kijkVolg } from '../kijklijst/logic.js';
import { lijstTitels } from './titels.js';
import { beeldVan, kleurenVan, kleurUitId, KIJKKLEUR, KLEUREN } from './affiche-logic.js';
import { metErbij, opVolgorde, volgVan, volgVeld, VOLGORDES } from './volgorde.js';
import { keyOf, filmOf, titelVan, onFilmWeg } from '../../core/films.js';
import { maskeer } from '../../core/moderatie/woordfilter.js';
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
export const afficheKijklijst = () => affiche({ name: t('ui.kijklijst'), items: heleKijklijst().map(alsItem) }, KIJKKLEUR);
/** De affiches van je lijsten, nieuwste eerst: {lid, naam, aantal, kleur, beeld} (affiche.js). Koos je zelf geen beeld, dan krijgt elke lijst zo mogelijk een ander. */
export function affichesVan() {
  const ls = lists(), k = kleurenVan(ls), al = new Set(), uit = new Map(), erbij = L => { const a = affiche(L, k.get(L.id), al); if (a.beeld.breed) al.add(String(a.beeld.breed.id)); uit.set(L.id, a) };
  for (const L of ls) if (L.beeld != null) erbij(L);
  for (const L of [...ls].reverse()) if (!uit.has(L.id)) erbij(L);
  return ls.map(L => uit.get(L.id));
}
export const afficheVan = L => affichesVan().find(a => a.lid === L.id);
/** De beelden die al op je andere lijsten staan (voor een nieuwe lijst: lid weglaten). */
export const beeldenElders = lid => new Set(affichesVan().filter(a => a.lid !== lid && a.beeld.breed).map(a => String(a.beeld.breed.id)));
/** Het affiche van een lijst waar je mee bezig bent (maak-screen.js). m = {naam, items, kleur, beeld} */
export const afficheBij = (m, lid) => ({ naam: m.naam, aantal: m.items.length, kleur: m.kleur, beeld: beeldVan(m.items, m.beeld, weet, beeldenElders(lid)) });
export const weetBeeld = weet;
/** Een lijst zoals hij op Profiel staat (overzicht.js): films(max) geeft de eerste, in de volgorde van de lijst zelf. */
const overzicht = (lid, naam, items, volg) => ({ lid, naam, aantal: items.length, films: max => gesorteerd(items, volg).slice(0, max).map(alsFilm) });
export const overzichtLijsten = () => lists().map(L => overzicht(L.id, L.name, L.items, volgVan(L)));
export const overzichtKijklijst = () => overzicht('', t('ui.kijklijst'), heleKijklijst().map(alsItem), kijkVolg());
/** Het affiche van de lijst van een vriend. Welke kleur en welk beeld die zelf koos geeft de server niet, dus kiest de app: de kleur volgt uit het id, het beeld komt uit de films die
 *  vooraan staan. Meer films kent Activiteiten niet, en zo ziet een lijst er overal hetzelfde uit. l = Lijst (features/vrienden/echt-vormen.js); zijn naam gaat door het woordfilter. */
export const afficheVanAnder = l => ({ naam: maskeer(l.naam), aantal: l.aantal, kleur: kleurUitId(l.id), beeld: beeldVan(l.films.map(id => ({ id })), null, weet) });

const mijn = id => S.docs.get(keyOf(id));
/** Wat er van een film nodig is om hem op volgorde te zetten. */
const weetVolg = it => { if (isTmdb(it.id)) want(it.id, false); const d = mijn(it.id); return { cijfer: d?.logs.length ? d.rating : null, jaar: META.get(it.id)?.y, titel: itemTitle(it) } };
/** De films in de volgorde die je koos. */
export const gesorteerd = (items, volg) => opVolgorde(items, volg, weetVolg);
export const filmsVan = L => gesorteerd(L.items, volgVan(L));
export const gezien = id => !!mijn(id)?.logs.length;
/** Zo tekent lijstPagina() een film. */
export const alsFilm = it => ({ id: it.id, t: itemTitle(it), custom: !!mijn(it.id)?.custom || !isTmdb(it.id) });

const nieuwItem = id => ({ id, t: filmOf(id).t, at: Date.now() });
/** Op welke plek deze film staat in de lijst (vanaf 1), of waar hij komt als je hem er nu in zet. */
export const plekVan = (L, id) => gesorteerd(inList(L, id) ? L.items : metErbij(L.items, volgVan(L), nieuwItem(id)), volgVan(L)).findIndex(x => String(x.id) === String(id)) + 1;

/** Film in of uit de lijst. Geeft true (mislukt bewaren, dan volgt een melding). */
export function listToggle(L, id) {
  if (inList(L, id)) L.items = L.items.filter(x => String(x.id) !== String(id));
  else L.items = metErbij(L.items, volgVan(L), nieuwItem(id));
  L.upd = Date.now(); bewaar(store.lists.put(L)); touchLists(); return true;
}
/** Een nieuwe lijst. m = {name, items, kleur, beeld}. → L */
export function createList({ name, items = [], kleur, beeld }) {
  const nu = Date.now(), L = { id: crypto.randomUUID(), name, items, at: nu, upd: nu, ...(kleur ? { kleur } : {}), ...(beeld != null ? { beeld } : {}) };
  bewaar(store.lists.put(L)); touchLists(); return L;
}
/** Iets aan een lijst wijzigen: {name, kleur, beeld, volg, items}. undefined = weer aan de app. */
export function wijzigLijst(L, velden) {
  for (const [k, v] of Object.entries(velden)) if (v === undefined) delete L[k]; else L[k] = v;
  L.upd = Date.now(); bewaar(store.lists.put(L)); touchLists();
}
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
  return { id: String(L.id), name: String(L.name).slice(0, 60), items, at: L.at || Date.now(), upd: L.upd || Date.now(), ...eigenKeus(L, items) };
}
/** Je eigen beeld, kleur en volgorde, als ze kloppen. */
const eigenKeus = (L, items) => ({ ...(Number.isInteger(L.kleur) && L.kleur >= 1 && L.kleur <= KLEUREN ? { kleur: L.kleur } : {}),
  ...(L.beeld != null && items.some(x => String(x.id) === String(L.beeld)) ? { beeld: L.beeld } : {}), ...(VOLGORDES.includes(L.volg) && volgVeld(L.volg) ? { volg: L.volg } : {}) });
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
