// De foto van de maker van de week. Eén bron voor de tab Ontdek (dan is de hele foto een knop) en de makerpagina.
// Op een telefoon een staande foto, op een breed scherm een titelbeeld over de volle breedte (groot.css).
import { esc } from '../../core/format.js';
import { appDay } from '../../core/tijd.js';
import { isGroot } from '../../core/groot.js';
import { t } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { dagenOver, naamBreed, heeftStaart, kortCitaat, bijElkaar } from './agenda.js';
import { plaatje } from './delen.js';

/** 'nog 5 dagen'. Is er deze week geen nieuwe maker, dan blijft de vorige staan, zonder aftellen. */
export const nogTekst = w => { if (w.loopt === false) return ''; const n = dagenOver(appDay()); return n ? t('ontdek.nogDagen', { n }) : t('ontdek.laatsteDag') };

/** De maten van de naam voor de opmaak. --n = het aantal letters van het langste deel (telefoon: twee regels), --m = de breedte in em (breed scherm: één regel). */
const naamMaten = (m, groot) => `--n:${Math.max(m.voornaam.length, m.achternaam.length)}` + (groot ? `;--m:${naamBreed(m.naam)};--staart:${+heeftStaart(m.naam)}` : '');

/** pagina: op de makerpagina staat links een terugknop, dus de kop schuift op en krijgt geen pijltje. Het citaat staat daar onder de foto. */
export function fotoHtml(w, { pagina = false } = {}) {
  const { maker: m } = w, groot = isGroot(), beeld = (groot && w.omslagGroot) || w.omslag;
  const kop = pagina ? `<h1>${t('ontdek.weekMaker')}</h1>` : `<b>${t('ontdek.weekMaker')}${svg('chev', 2.8)}</b>`;
  // een echte foto heeft een eigen achtergrond: op een breed scherm vult hij ook wazig de rest van het titelbeeld
  const groots = { maat: 'original', lui: false }, waas = groot && w.echt ? plaatje(beeld, { ...groots, klasse: 'fotowaas' }) : '';
  const citaat = groot && !pagina && m.zegt ? `<span class="fotozegt citaat">${esc(bijElkaar(kortCitaat(m.zegt)))}</span>` : '';
  return `${waas}${plaatje(beeld, { ...groots, alt: t('ontdek.portret', { naam: m.naam }) })}<span class="fotokop${pagina ? ' pagina' : ''}${w.echt ? ' wit' : ''}">${kop}<span>${nogTekst(w)}</span></span>${citaat}
  <span class="fotonaam" style="${naamMaten(m, groot)}">${esc(m.voornaam)} <br>${esc(m.achternaam)}</span>`;
}
