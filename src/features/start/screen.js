// Startpagina (tab 'zoek'): bovenaan wat nu populair is (één grote en tien kleine affiches), daaronder planken om opzij te
// schuiven: laatst gezien, nieuw op je diensten, de bioscoop, 'Omdat je…' en je maand (planken.js).
// Andere features kunnen kaarten toevoegen met registerHomeCard (nu gebruikt niemand dat).
import { APP_NAME } from '../../app.config.js';
import { flags } from '../../flags.js';
import { zetRijen } from '../../core/dom.js';
import { META } from '../../core/tmdb/meta.js';
import { t } from '../../core/i18n/index.js';
import { balk, balkKnop } from '../../ui/balk.js';
import { afficheKnop } from '../film/parts.js';
import { startFilms } from './logic.js';
import { startPlanken } from './planken.js';
import { mascotte } from '../../ui/mascotte.js';

const cards = [];
/** Kaart op de startpagina, onder de balk. order: laag = hoger op de pagina. fn() → html of ''. */
export const registerHomeCard = (fn, order = 50) => { cards.push({ fn, order }); cards.sort((a, b) => a.order - b.order) };

/** Populaire films: één grote, vier kleine ernaast en twee rijen van drie (de tweede alleen als hij vol is). De kop is er alleen voor VoiceOver. */
function populairDeel(films) {
  if (films.length < 8) return '';
  const k = (x, maat) => afficheKnop(x.id, x.t, { maat });
  const drie = van => (films.length < van + 3 ? '' : `<div class="drie">${films.slice(van, van + 3).map(x => k(x, 'w185')).join('')}</div>`);
  return `<h2 class="vo">${t('start.populair')}</h2><div class="etalage">${films.slice(0, 5).map((x, i) => k(x, i ? 'w185' : 'w342')).join('')}</div>${drie(5)}${drie(8)}`;
}
const welkom = () => `<div class="empty">${mascotte({ staat: 'rust', ...(flags.maatjeGroet ? {} : { actie: 'hallo', eenKeer: 'welkom' }) })}<b>${t('start.welkom', { app: APP_NAME })}</b>${t('start.welkomUitleg')}</div>`;

export function viewHome(m) {
  const { populair, laatst } = startFilms();
  for (const x of populair) if (!META.has(x.id)) META.set(x.id, { id: x.id, t: x.t, ot: '', y: x.y, p: x.p });
  const planken = startPlanken(laatst, welkom);
  zetRijen(m, balk(balkKnop('browse', 'data-act="zoekfilm"', t('start.zoekFilm'))) + cards.map(c => c.fn()).join('') + populairDeel(populair) + planken.html, planken.rijen);
}
