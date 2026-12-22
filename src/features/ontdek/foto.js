// De foto van de maker van de week. Eén bron voor de tab Ontdek (dan is de hele foto een knop) en de makerpagina.
import { esc, today } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { dagenOver } from './agenda.js';

export const nogTekst = () => { const n = dagenOver(today()); return n ? t('ontdek.nogDagen', { n }) : t('ontdek.laatsteDag') };

/** pagina: op de makerpagina staat links een terugknop, dus de kop schuift op en krijgt geen pijltje. */
export function fotoHtml({ maker: m, omslag }, { pagina = false } = {}) {
  // een lange naam wordt kleiner, zodat hij altijd op het scherm past
  const letters = Math.max(m.voornaam.length, m.achternaam.length);
  const kop = pagina ? `<h1>${t('ontdek.weekMaker')}</h1>` : `<b>${t('ontdek.weekMaker')}${svg('chev', 2.8)}</b>`;
  return `<img src="${omslag}" alt="${esc(t('ontdek.portret', { naam: m.naam }))}"><span class="fotokop${pagina ? ' pagina' : ''}">${kop}<span>${nogTekst()}</span></span>
  <span class="fotonaam" style="--n:${letters}">${esc(m.voornaam)}<br>${esc(m.achternaam)}</span>`;
}
