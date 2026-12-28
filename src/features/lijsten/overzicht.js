// Je lijsten onder elkaar op Profiel, zoals in een programmaboekje: de naam groot, rechts hoeveel films, en daaronder de posters in een rij die rechts van het
// scherm loopt. Een hele lijst is één knop. Ontwerp en foto's: docs/ontwerp/lijsten/programma/README.md. De lijsten van je vrienden zijn affiches (affiche.js).
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { isGroot } from '../../core/groot.js';
import { vensterHtml } from '../../core/venster.js';
import { phHtml, poster } from '../film/parts.js';
import { overzichtKijklijst, overzichtLijsten } from './logic.js';

/** Zoveel posters gaan er in de rij: een meer dan er op het breedste scherm van die soort past. De rest valt toch buiten beeld. */
const hoeveel = () => (isGroot() ? 24 : 13);
/** Een klein postertje. Heeft de film geen poster, of voegde je hem zelf toe: de eerste letter op een vlak. */
const klein = f => (!f.custom && poster(f.id, 'w154', f.t)) || phHtml(f.t, true);
/** l = {lid, naam, aantal, films}, uit logic.js. Zonder lid is het je kijklijst. */
function regel(l) {
  const films = t('lijsten.aantal', { n: l.aantal }), posters = l.films(hoeveel()).map(klein).join('');
  return `<button class="lprog" ${l.lid ? `data-list="${esc(l.lid)}"` : 'data-act="kijklijst"'} aria-label="${esc(l.naam)}, ${l.aantal ? films : t('lijsten.nogLeeg')}">
  <span class="lpkop"><b>${esc(l.naam)}</b><span>${l.aantal}</span></span>${posters ? `<span class="lprij">${posters}</span>` : `<span class="lpleeg">${t('lijsten.nogLeeg')}</span>`}</button>`;
}
/** Al je lijsten (Profiel, onderdeel Lijsten): je kijklijst staat altijd vooraan. Een nieuwe maak je met de plus rechtsboven (profiel/kop.js). */
export function lijstenOverzicht() {
  const eigen = overzichtLijsten();
  return vensterHtml('lijsten', [overzichtKijklijst(), ...eigen], regel, { cls: 'lprogs' }) + (eigen.length ? '' : `<p class="puitleg leerst">${t('lijsten.eersteLijst')}</p>`);
}
/** Je nieuwste lijsten, op het eerste onderdeel van Profiel. */
export function lijstenKort(max) {
  const eigen = overzichtLijsten().slice(0, max);
  return eigen.length ? `<div class="lprogs kort">${eigen.map(regel).join('')}</div>` : `<p class="puitleg">${t('lijsten.geen')}</p>`;
}
