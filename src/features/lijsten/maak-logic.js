// Een lijst maken of aanpassen (maak-screen.js): wat er nu op het affiche staat, uit welke films je kiest en wat er bewaard wordt.
// Een nieuwe lijst bestaat pas na 'Lijst maken'; tot dan staat hij in desc.m. Bij een lijst die er al is, wordt elke wijziging meteen bewaard.
import { S } from '../../core/shell.js';
import { fmtDag, norm, today } from '../../core/format.js';
import { filmOf, titelVan } from '../../core/films.js';
import { t } from '../../core/i18n/index.js';
import { laatstGezien } from '../dagboek/logic.js';
import { heleKijklijst } from '../kijklijst/logic.js';
import { anderBeeld, kleurenVan, kleurErna } from './affiche-logic.js';
import { afficheBij, cleanName, createList, listOf, listToggle, lists, sameName, weetBeeld, wijzigLijst } from './logic.js';

const zelfde = (a, b) => String(a) === String(b);
const item = id => ({ id, t: filmOf(id).t, at: Date.now() });

/** Een nieuwe lijst waar je aan begon en die je nog niet maakte: hij staat er nog als je terugkomt. Alleen zolang de app open is. van = de film waar je vandaan kwam. */
let concept = null;
export const vergeetConcept = () => { concept = null };

const LAATST = 12, KIJKLIJST = 12, BEST = 24, NOG = 24;
/** Films om uit te kiezen: wat je het laatst zag, je kijklijst en je hoogste cijfers. Zonder wat er al op staat. → [id] */
export function aanbod(erop) {
  const uit = [], al = new Set(erop.map(it => String(it.id))), erbij = ds => { for (const d of ds) if (!al.has(String(d.id))) { al.add(String(d.id)); uit.push(d.id) } };
  const laatst = laatstGezien(LAATST + NOG).map(x => x.d), best = [...S.docs.values()].filter(d => d.logs.length && d.rating).sort((a, b) => b.rating - a.rating || (b.upd || 0) - (a.upd || 0));
  erbij(laatst.slice(0, LAATST)); erbij(heleKijklijst().slice(0, KIJKLIJST)); erbij(best.slice(0, BEST)); erbij(laatst.slice(LAATST)); return uit;
}
/** Zet klaar wat het scherm nodig heeft. desc: {lid: een lijst die er al is, id: de film waar je vandaan kwam} */
export function begin(d) {
  if (d.rij) return;
  if (d.lid) { d.rij = aanbod(listOf(d.lid).items); return }
  const van = d.id ?? null; if (!concept || concept.van !== van) concept = { van, m: { naam: '', items: van == null ? [] : [item(van)] } };
  d.m = concept.m; d.rij = [...d.m.items.map(it => it.id), ...aanbod(d.m.items)]; if (!d.rij.length) d.zoekt = true;
}
/** Hoe de lijst er nu uitziet: {naam, items, kleur, beeld}. null = hij bestaat niet meer. */
export function stand(d) {
  if (!d.lid) return { ...d.m, kleur: d.m.kleur ?? kleurErna(lists()) };
  const L = listOf(d.lid); return L ? { naam: d.naam ?? L.name, items: L.items, kleur: kleurenVan(lists()).get(L.id), beeld: L.beeld } : null;
}
export const affiche = d => afficheBij(stand(d), d.lid);
const zet = (d, velden) => { if (d.lid) wijzigLijst(listOf(d.lid), velden); else Object.assign(d.m, velden) };

/** Een film erop, of er weer af. Koos je hem na het zoeken, dan staat hij daarna vooraan in de rij. */
export function filmErop(d, id) {
  if (d.lid) listToggle(listOf(d.lid), id);
  else { const al = d.m.items.some(it => zelfde(it.id, id)); d.m.items = al ? d.m.items.filter(it => !zelfde(it.id, id)) : [item(id), ...d.m.items] }
  if (!d.rij.some(x => zelfde(x, id))) d.rij.unshift(id);
}
export const kiesKleur = (d, kleur) => zet(d, { kleur });
/** De film met het volgende brede beeld, of null als er maar één is. */
export const volgendBeeld = d => anderBeeld(stand(d).items, affiche(d).beeld.breed?.id, weetBeeld);
export const kiesBeeld = (d, beeld) => zet(d, { beeld });

/** Zonder naam heet een lijst naar de dag: 'Lijst van 28 december', en de tweede van die dag krijgt een nummer. */
function vanzelfNaam() { const basis = t('lijsten.lijstVan', { datum: fmtDag(today()) }); let uit = basis; for (let i = 2; sameName(uit); i++) uit = `${basis} (${i})`; return uit }
/** 'Lijst maken'. → {L}, of {mis: 'leeg' (geen naam en geen films) of 'bestaat' (je hebt al een lijst die zo heet)} */
export function maak(d) {
  const s = stand(d), naam = cleanName(s.naam); if (!naam && !s.items.length) return { mis: 'leeg' };
  if (naam && sameName(naam)) return { mis: 'bestaat' };
  const L = createList({ name: naam || vanzelfNaam(), items: s.items, kleur: s.kleur, beeld: affiche(d).beeld.breed?.id }); vergeetConcept(); return { L };
}
/** De nieuwe naam van een lijst die er al is. → false als je al een andere lijst hebt die zo heet. Leeg: dan blijft de oude naam. */
export function bewaarNaam(d) {
  const L = listOf(d.lid), naam = cleanName(d.naam); if (!L || !naam || naam === L.name) return true;
  if (sameName(naam, L)) return false;
  wijzigLijst(L, { name: naam }); return true;
}
/** Treffers bij q: wat TMDB vond, en dan je eigen films met die letters in de titel (ook zelf toegevoegde; dat werkt ook zonder internet). → [id] */
export function treffers(q, gevonden) {
  const w = norm(q), al = new Set(gevonden.map(f => String(f.id)));
  return [...gevonden.map(f => f.id), ...[...S.docs.values()].filter(d => !al.has(String(d.id)) && norm(titelVan(d)).includes(w)).map(d => d.id)].slice(0, 24);
}
