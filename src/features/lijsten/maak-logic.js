// Een nieuwe lijst maken (maak-screen.js), en de naam van een lijst wijzigen: wat er nu in staat, wat je kunt kiezen en wat er bewaard wordt.
// Een nieuwe lijst bestaat pas na 'Maken'; tot dan staat hij in desc.m = {naam, items}, met de films zoals je ze ziet.
import { fmtDag, today } from '../../core/format.js';
import { filmOf, docOf } from '../../core/films.js';
import { isTmdb } from '../../core/tmdb/client.js';
import { t } from '../../core/i18n/index.js';
import { laatstGezien } from '../dagboek/logic.js';
import { heleKijklijst } from '../kijklijst/logic.js';
import { cleanName, createList, listOf, sameName, wijzigLijst } from './logic.js';

const zelfde = (a, b) => String(a) === String(b);
const item = id => ({ id, t: filmOf(id).t });

/** Een nieuwe lijst waar je aan begon en die je nog niet maakte: hij staat er nog als je terugkomt. Alleen zolang de app open is. van = de film waar je vandaan kwam. */
let concept = null;
export const vergeetConcept = () => { concept = null };
/** Zet klaar wat het scherm nodig heeft. desc.id = de film waar je vandaan kwam: die staat er dan al in. */
export function begin(d) {
  if (d.m) return; const van = d.id ?? null;
  if (!concept || concept.van !== van) concept = { van, m: { naam: '', items: van == null ? [] : [item(van)] } }; d.m = concept.m; zonderVerwijderde(d);
}
/** Een film die je zelf toevoegde en die je intussen verwijderde (hier of op een ander toestel), gaat er ook hier uit. */
export function zonderVerwijderde(d) { if (d.m.items.some(it => !bestaat(it.id))) d.m.items = d.m.items.filter(it => bestaat(it.id)) }
const bestaat = id => isTmdb(id) || !!docOf(id);
export const erbij = (d, id) => { if (!d.m.items.some(it => zelfde(it.id, id))) d.m.items = [...d.m.items, item(id)] };
export const eraf = (d, id) => { d.m.items = d.m.items.filter(it => !zelfde(it.id, id)) };

const AANTAL = 5;
/** Zolang je niets typt: films van je kijklijst, en is die leeg wat je het laatst zag. → {zin: sleutel van wat erboven staat, ids} */
export function aanbod(d) {
  const al = new Set(d.m.items.map(it => String(it.id))), kort = ds => ds.filter(x => !al.has(String(x.id))).slice(0, AANTAL).map(x => x.id), kijk = kort(heleKijklijst());
  return kijk.length ? { zin: 'lijsten.vanKijklijst', ids: kijk } : { zin: 'lijsten.vanLaatst', ids: kort(laatstGezien(AANTAL + al.size).map(x => x.d)) };
}

/** Zonder naam heet een lijst naar de dag: 'Lijst van 28 december', en de tweede van die dag krijgt een nummer. */
function vanzelfNaam() { const basis = t('lijsten.lijstVan', { datum: fmtDag(today()) }); let uit = basis; for (let i = 2; sameName(uit); i++) uit = `${basis} (${i})`; return uit }
/** 'Maken'. → {L}, of {mis: 'leeg' (geen naam en geen films) of 'bestaat' (je hebt al een lijst die zo heet)} */
export function maak(d) {
  zonderVerwijderde(d); const { items } = d.m, naam = cleanName(d.m.naam); if (!naam && !items.length) return { mis: 'leeg' };
  if (naam && sameName(naam)) return { mis: 'bestaat' };
  const eerste = Date.now() - items.length;   // elke film een eigen tijd, en de laatste vooraan in items: dan staan ze in de lijst net zo als hier (volgorde.js)
  const L = createList({ name: naam || vanzelfNaam(), items: items.map((it, i) => ({ ...it, at: eerste + i })).reverse() }); vergeetConcept(); return { L };
}
/** De nieuwe naam van een lijst die er al is. desc: {lid, naam, eerst, hier}. → false als je al een andere lijst hebt die zo heet. Kan de naam niet, of staat er niets, dan
 *  heet de lijst weer zoals toen je begon (eerst): terwijl je typt bewaren we al, en anders heette 'Zomer' ineens 'Kerst' omdat je 'Kerstfilms' al had. Behalve als
 *  de lijst intussen op een ander toestel een andere naam kreeg dan dit venster wist (hier): die blijft. */
export function bewaarNaam(d) {
  const L = listOf(d.lid), naam = cleanName(d.naam); if (!L) return true;
  const dubbel = !!naam && !!sameName(naam, L), wordt = naam && !dubbel ? naam : L.name === d.hier ? d.eerst : L.name;
  if (wordt !== L.name) { wijzigLijst(L, { name: wordt }); d.hier = wordt } return !dubbel;
}
