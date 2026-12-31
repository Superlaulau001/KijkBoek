// 'Gezien' in het menu van een film. Eén tik zet een kijkbeurt van vandaag in je dagboek; daarna komen de sterren in beeld, en die horen bij die
// kijkbeurt. Nog een tik haalt hem weer weg. Hier staat wat er gebeurt; tekenen doet menu.js.
import { today, geldigeDag, toStep } from '../../core/format.js';
import { BEDENKTIJD } from '../../core/actions.js';
import { werkkopie, filmOf, recompute, saveDoc, latest, milestones } from '../../core/films.js';
import { openInvoer, deleteLog, haalBij } from './logic.js';

/** Staat voor een open menu. Het werkt met een eigen kopie van het record: wat je op de pagina eronder half invulde, blijft daar gewoon staan. */
export function menuStaat(id) {
  const f = filmOf(id), c = { f, d: werkkopie(f), menu: true, invoer: null, log: null, rt: null, date: '', rev: '', confirm: null, gemaakt: null };
  naarLaatste(c); return c;
}
/** De sterren horen bij je laatste kijkbeurt (logic.js bewaart ze vanzelf). Nog niet gezien: geen sterren. */
function naarLaatste(c) { const l = latest(c.d); if (l) openInvoer(c, l); else Object.assign(c, { invoer: null, log: null, rt: null, confirm: null }) }
/** Veranderde de film intussen ergens anders (ander toestel, ander tabblad), dan gaat het menu over wat er nu staat. */
export function menuBij(c) { haalBij(c); if (!c.log) naarLaatste(c) }

/** Wat je op de pagina zelf al koos voor een nieuwe kijkbeurt (c = die pagina): sterren en datum. De sterren en de dag die er vanzelf stonden (begin) koos je niet. */
export const gekozen = ({ rt, date, begin }) => ({ ...(rt !== begin.rt && { r: toStep(rt) }), ...(date !== begin.date && geldigeDag(date) && { d: date }) });

/**
 * Een kijkbeurt erbij: van vandaag, of met wat je op de pagina al koos (keuze). Zag je de film al eens, dan begint hij met je vorige cijfer: anders verloor de film
 * zijn cijfer tot je opnieuw koos. Geeft null als bewaren mislukte, anders {mijlpaal?}.
 */
export async function zetGezien(c, keuze = {}) {
  const { d } = c, { watch, watchAt } = d, log = { d: today(), r: d.rating || null, ...keuze, rev: '', at: Date.now() }, had = new Set(milestones().map(m => m.lbl));
  d.logs.push(log); d.watch = false; recompute(d);
  if (!await saveDoc(d)) { d.logs.splice(d.logs.indexOf(log), 1); Object.assign(d, { watch, watchAt }); recompute(d); return null }
  c.gemaakt = { id: log.id, watch, watchAt, om: performance.now() }; openInvoer(c, log);
  return { mijlpaal: milestones().find(m => !had.has(m.lbl)) };
}

/** Wat een tik doet als 'Gezien' al aan staat: 'weg' = deze kijkbeurt zette je net pas neer; 'vraag' = eerst zeker weten, hij staat al langer in je
 *  dagboek; 'meer' = je zag de film vaker, dus kies op de pagina zelf welke kijkbeurt weg mag; 'niets' = een snelle dubbeltik. */
export function wegSoort(c) {
  if (c.gemaakt && c.log.id === c.gemaakt.id && !c.log.rev) return performance.now() - c.gemaakt.om < BEDENKTIJD ? 'niets' : 'weg';
  return c.d.logs.length > 1 ? 'meer' : 'vraag';
}

/** De kijkbeurt van de sterren weghalen. Zette je hem net neer, dan staat de film daarna ook weer op je kijklijst als hij daar stond. → true als het lukte */
export async function haalGezienWeg(c) {
  const { d, gemaakt } = c, { watch, watchAt } = d, i = d.logs.findIndex(l => l.id === c.log?.id); if (i < 0) return false;
  if (gemaakt?.id === c.log.id && gemaakt.watch) Object.assign(d, { watch: true, watchAt: gemaakt.watchAt });
  if (!await deleteLog(c, i)) { Object.assign(d, { watch, watchAt }); return false }
  c.gemaakt = null; naarLaatste(c); return true;
}

/** Zag je hem al eens, maar vandaag nog niet? Dan kun je hem nog een keer op gezien zetten. */
export const kanWeer = c => c.d.logs.length > 0 && latest(c.d).d !== today();
