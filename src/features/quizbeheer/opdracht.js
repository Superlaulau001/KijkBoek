// De opdracht waarmee Claude de vragen maakt. Laurens kopieert hem bij 'Plak 15 vragen'. Het zijn de afspraken uit docs/quizvragen-maken.md in het kort, met
// de maten uit keuring.js. Er gaat nooit iets van TMDB in (CLAUDE.md, 'Wat niet mag'): de titels van de films typt hij er zelf bij.
import { lijstTekst } from '../../core/i18n/index.js';
import { VRAGEN } from '../quiz/klok.js';
import { MAX, NIVEAUS, verdeling } from './keuring.js';
import { tk } from './woorden.js';

/** genre = hoe het genre heet. er = de vragen die er al staan: [{nr, …vraag}]. Is een deel nog leeg, dan vraagt hij alleen om die nummers. */
export function opdracht(genre, er = []) {
  const leeg = Array.from({ length: VRAGEN }, (_, i) => i + 1).filter(n => !er.some(v => v.nr === n)), deel = er.length > 0 && leeg.length > 0;
  const n = deel ? leeg.length : VRAGEN, heeft = verdeling(deel ? er : []);
  const nog = Object.fromEntries(Object.entries(NIVEAUS).map(([k, hoort]) => [k, hoort - heeft[k]])), aantallen = Object.values(nog);
  const past = aantallen.every(x => x >= 0) && aantallen.reduce((a, b) => a + b) === n;   // staan er al te veel makkelijke, dan komt het toch niet meer uit
  return [
    deel ? tk('opdracht.nieuw', { n, nrs: lijstTekst(leeg.map(String)) }) : tk('opdracht.alle', { n }), tk('opdracht.films', { genre }),
    tk('opdracht.vorm', { nr: deel ? leeg[0] : 1 }), tk('opdracht.regels', { ...MAX, niveaus: tk(past ? 'opdracht.niveaus' : 'opdracht.verdeel', nog) }),
    tk('opdracht.slot')
  ].join('\n\n').replace('\n\n', '\n');
}
