// Een ring die een vinkje wordt. Hij draait zolang iets loopt, of loopt vol met hoe ver iets is, en vult zich als het gelukt is. De kleur in het midden is die van
// wat erachter ligt (--bw-gat). Zonder beweging staat hij meteen goed.
import { DUUR } from './stappen.js';
import { an, mag } from './basis.js';

/** maat in px, dik = hoe dik de lijn is (de ring zelf is 28 breed). Alleen beeld: wat er gebeurt staat er ook in tekst. */
export const ringHtml = ({ maat, dik = 2.4, af = false }) => `<svg class="bw-ring${af ? ' af' : ''}" viewBox="0 0 28 28" style="width:${maat}px;height:${maat}px;--dik:${dik}" aria-hidden="true"><circle class="rpuls" cx="14" cy="14" r="13"/><circle class="rspoor" cx="14" cy="14" r="${13 - dik / 2}"/><g class="rdraai"><circle class="rboog" cx="14" cy="14" r="${13 - dik / 2}" pathLength="100"/></g><circle class="rvol" cx="14" cy="14" r="13"/><circle class="rgat" cx="14" cy="14" r="${13.15 - dik}"/><path class="rvink" d="M8.7 14.5l3.7 3.7 7.2-7.7" pathLength="1"/></svg>`;

const rondes = new WeakMap(), deel = (svg, naam) => svg.querySelector('.' + naam);
/** Hij draait, zolang je niet weet hoe lang het duurt. */
export function draaiRing(svg) {
  svg.classList.add('bezig'); deel(svg, 'rboog').style.strokeDasharray = '26 100'; if (!mag()) return;
  rondes.set(svg, an(deel(svg, 'rdraai'), [{ transform: 'rotate(-90deg)' }, { transform: 'rotate(270deg)' }], DUUR.ronde, { vaart: 'linear', rondes: Infinity }));
  an(deel(svg, 'rboog'), [{ opacity: 0 }, { opacity: 1 }], 160, { vaart: 'linear' });
}
/** Hoe ver iets is (0 tot 1). */
export function vulRing(svg, p) {
  const boog = deel(svg, 'rboog'), was = svg.classList.contains('bezig') ? getComputedStyle(boog).strokeDasharray : '0, 100', nu = `${(Math.max(0, Math.min(1, p)) * 100).toFixed(1)}, 100`;
  svg.classList.add('bezig'); boog.style.strokeDasharray = nu; if (mag()) an(boog, [{ strokeDasharray: was }, { strokeDasharray: nu }], 300, { vaart: 'ease-out' });
}
/** De ring loopt vol en krijgt een vinkje. kort = zonder pauze ervoor, voor iets dat je zelf aanvinkt. → een belofte: klaar */
export function afRing(svg, { kort = false } = {}) {
  svg.classList.add('af'); if (!mag()) return Promise.resolve();
  const w = kort ? 0 : 150;
  an(deel(svg, 'rvol'), [{ opacity: 0 }, { opacity: 1 }], kort ? 60 : 150, { vaart: 'linear' });
  an(deel(svg, 'rgat'), [{ transform: 'scale(1)' }, { transform: 'scale(0)' }], kort ? 200 : 260, { vaart: 'cubic-bezier(.4,0,.3,1)', wacht: w });
  an(deel(svg, 'rvink'), [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], kort ? 210 : 320, { vaart: 'cubic-bezier(.3,.1,.3,1)', wacht: w + (kort ? 80 : 190) });
  return an(deel(svg, 'rpuls'), [{ transform: 'scale(1)', opacity: 0 }, { opacity: .55, offset: .1 }, { transform: 'scale(1.6)', opacity: 0 }], kort ? 360 : 560, { vaart: 'ease-out', wacht: w + (kort ? 60 : 170) }).finished.catch(() => {});
}
/** Van draaien naar klaar: de boog maakt de ring eerst rond. */
export async function sluitRing(svg) {
  const boog = deel(svg, 'rboog');
  if (mag()) await an(boog, [{ strokeDasharray: '26, 100' }, { strokeDasharray: '100, 100' }], 280, { vaart: 'cubic-bezier(.4,0,.3,1)', blijf: true }).finished.catch(() => {});
  boog.style.strokeDasharray = '100, 100'; rondes.get(svg)?.cancel(); rondes.delete(svg); return afRing(svg);
}
/** Weer uit: het vinkje lost op. */
export function openRing(svg) {
  svg.classList.remove('af', 'bezig'); rondes.get(svg)?.cancel(); rondes.delete(svg); if (!mag()) return;
  an(deel(svg, 'rvol'), [{ opacity: 1 }, { opacity: 0 }], 160, { vaart: 'ease-out' }); an(deel(svg, 'rvink'), [{ opacity: 1 }, { opacity: 0 }], 110, { vaart: 'ease-out' });
}
