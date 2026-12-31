// Profiel (tab 'profiel'): wat de onderdelen laten zien. Het rekenwerk staat in reken.js (puur); hier met je eigen films.
// Het profiel van een ander rekent met hetzelfde.
import { S } from '../../core/shell.js';
import { T } from '../../core/tmdb/client.js';
import { META, want, hasFailed } from '../../core/tmdb/meta.js';
import { search } from '../../core/eigenzoeken.js';
import { favs, milestones, saveDoc, titelVan } from '../../core/films.js';
import { bekendProfiel, mijnWeergavenaam } from '../../core/gedeeld/profiel.js';
import { flags } from '../../flags.js';
import { aan as profielAan, laadAlsNodig as laadProfielAlsNodig } from '../mijnprofiel/logic.js';
import { echtAan, laadAlsNodig } from '../vrienden/echt-logic.js';
import { ververs } from '../vrienden/kijkt.js';
import { statsVan, gesorteerd, jarenVan, verdeling } from './reken.js';
import { likes } from '../persoon/logic.js';
import { mijnNaam } from './mij-logic.js';

export const DELEN = ['profiel', 'dagboek', 'films', 'lijsten'];
/** Begin-stand van de tab (ook na 2 minuten weg, zie core/tabstand.js). */
export function beginStand() {
  S.sort = 'datum';    // sortering van je films: datum | cijfer | titel
  S.cv = 'profiel';    // onderdeel, een uit DELEN
}
beginStand();

const eigen = () => [...S.docs.values()];
/** Je 4 favorieten (vraagt de posters op). */
export function favFilms() { const f = favs(); f.forEach(d => { if (!d.custom) want(d.id, false) }); return f }
/** Aantal gezien, gemiddeld cijfer, aantal kijkbeurten dit jaar, kijklijst. */
export const profileStats = (docs = eigen(), nu) => statsVan(docs, nu);
/** Hoe je sterren geeft: per halve ster het aantal films. */
export const mijnVerdeling = () => verdeling(eigen());
/** Favoriete makers met foto-pad (alleen als TMDB werkt) en initialen. */
export const makers = () => likes().map(p => ({ ...p, foto: T.key && p.ph ? p.ph : '', init: String(p.name || '').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase() }));

/** Je gekeken films in de gekozen sortering. */
export const myFilms = (docs = eigen(), sort = S.sort) => gesorteerd(docs, sort);
/** Dezelfde films, maar alleen wat bij q past: de beste eerst, en bij gelijke stand in de gekozen sortering. */
export const zoekMijnFilms = (q, films = myFilms()) => (q ? search(q, films, titelVan) : films);
/** Jaren met kijkbeurten, nieuwste eerst: [{y, n}] */
export const years = (docs = eigen()) => jarenVan(docs);
export const recentMilestones = () => milestones().slice(0, 5);

/** Heb je een profiel (een filmpas), dan komt je naam daarvandaan: zo zien anderen je ook. Anders vul je hem hier zelf in (mij-logic.js). */
export const vriendenNaam = () => (profielAan() && mijnWeergavenaam()) || '';
/** Vul je je naam hier in? Niet als je een profiel hebt, en met vrienden ook niet zolang we dat nog niet weten (aan het laden, of een storing): misschien heb je er al
 *  een. Zonder vrienden alleen als je er de vorige keer een had: een account van vóór de filmpas houdt zijn eigen naam, ook zonder internet. */
export const naamHier = () => !profielAan() || bekendProfiel() === null || (!flags.vrienden && bekendProfiel() === undefined && !mijnWeergavenaam());
/** Hoe je heet, of ''. klaar() als er later iets binnenkomt. */
export function wieBenIk(klaar) {
  if (echtAan()) laadAlsNodig(klaar, ververs()); else if (profielAan()) laadProfielAlsNodig(klaar);
  return vriendenNaam() || mijnNaam();
}

/* --- het beeld bovenaan --- */
/** De film die je zelf koos: die met de nieuwste `kop`. */
export const gekozenKop = (docs = eigen()) => docs.filter(d => d.kop).sort((a, b) => b.kop - a.kop)[0] || null;
/** Het eerste brede beeld uit een rijtje films. → {id, b}, {laden: true} zolang de gegevens nog komen, of null. */
function eersteBeeld(docs) {
  for (const d of docs) {
    if (d.custom) continue;
    want(d.id, false); const m = META.get(d.id);
    if (m?.b) return { id: d.id, b: m.b };
    if (!m && !hasFailed(d.id) && !T.bad && navigator.onLine) return { laden: true };
  }
  return null;
}
/** Je eigen keuze; anders je eerste favoriet, je hoogst beoordeelde film of je laatst geziene film. */
export function kopBeeld() {
  if (!T.key) return null;
  const g = gekozenKop();
  return eersteBeeld(g ? [g] : []) || eersteBeeld(favs()) || eersteBeeld(gesorteerd(eigen(), 'cijfer').filter(d => d.rating).slice(0, 3)) || eersteBeeld(gesorteerd(eigen(), 'datum').slice(0, 3));
}
const KEUZES = 40;
/** Films om uit te kiezen: je favorieten en alles vanaf 4 sterren, voor zover ze een breed beeld hebben. */
export function kopKeuzes() {
  const uit = [], ids = new Set();
  for (const d of [...favs(), ...gesorteerd(eigen(), 'cijfer').filter(x => x.rating >= 80)]) {
    if (d.custom || ids.has(d.id)) continue; ids.add(d.id);
    want(d.id, false); const m = META.get(d.id);
    if (m && !m.b) continue;
    uit.push({ id: d.id, t: titelVan(d), b: m?.b || '' }); if (uit.length === KEUZES) break;
  }
  return uit;
}
/** Kies je beeld (id), of laat het weer vanzelf gaan (null). Staat op de film zelf en gaat dus mee in de sync. */
export async function zetKop(id) {
  for (const d of eigen()) if (d.kop && d.id !== id) { delete d.kop; await saveDoc(d) }
  const d = id != null && eigen().find(x => x.id === id);
  if (d) { d.kop = Date.now(); await saveDoc(d) }
}
