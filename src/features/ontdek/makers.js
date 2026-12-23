// De andere makers onder de maker van de week, elk met hun film. Staat er zolang de filmhuizen uit zijn (flags.filmhuizen);
// staan die aan, dan komt hier de filmstraat (straat-screen.js).
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { sectieKop } from '../../ui/balk.js';
import { bezit } from './agenda.js';
import { knoppen, filmBeeld } from './delen.js';

const maker = m => `<li><div class="mkfilm">${filmBeeld(m.film)}<img src="${m.foto}" alt="" loading="lazy"></div>
  <h3>${esc(m.film.titel)}</h3><p class="mkvan">${t('ontdek.van', { naam: esc([m.naam, m.oud, m.plaats].filter(Boolean).join(', ')) })}</p>
  ${m.zegt ? `<p class="citaat">${esc(m.zegt)}</p>` : ''}
  ${knoppen(m.film, t('ontdek.site', { wie: bezit(m.voornaam) }), m.link || m.film.link, { rustig: true })}</li>`;
/** De maker van de week staat al op de foto, dus die niet nog eens. */
export function meerMakers({ makers, week }) {
  const lijst = makers.filter(m => m.id !== week.maker.id);
  return !lijst.length ? '' : `<section class="mkmeer">${sectieKop(t('ontdek.meerMakers'))}<ul>${lijst.map(maker).join('')}</ul></section>`;
}
