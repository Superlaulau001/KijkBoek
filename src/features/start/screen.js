// Startpagina (tab 'zoek'): drie dingen, zonder dubbele films: wat nu populair is, wat je zelf het laatst zag, en wat er
// straks in de bioscoop komt. Alles wat op jou is afgestemd ('Voor jou vandaag', je diensten) staat op Ontdek (planken.js).
// Andere features voegen kaarten toe met registerHomeCard (backup-herinnering).
import { APP_NAME } from '../../app.config.js';
import { flags } from '../../flags.js';
import { fmtShort } from '../../core/format.js';
import { zetHtml } from '../../core/dom.js';
import { META } from '../../core/tmdb/meta.js';
import { t } from '../../core/i18n/index.js';
import { balk, balkKnop } from '../../ui/balk.js';
import { filmRow, afficheKnop } from '../film/parts.js';
import { tmdbOn, startFilms } from './logic.js';
import { mascotte } from '../../ui/mascotte.js';

const cards = [];
/** Kaart op de startpagina, onder de balk. order: laag = hoger op de pagina. fn() → html of ''. */
export const registerHomeCard = (fn, order = 50) => { cards.push({ fn, order }); cards.sort((a, b) => a.order - b.order) };

/** Populaire films: één grote, vier kleine ernaast en een rij van drie. De kop is er alleen voor VoiceOver. */
function populairDeel(films) {
  if (films.length < 8) return '';
  const k = (x, maat) => afficheKnop(x.id, x.t, { maat });
  return `<h2 class="vo">${t('start.populair')}</h2><div class="etalage">${films.slice(0, 5).map((x, i) => k(x, i ? 'w185' : 'w342')).join('')}</div><div class="drie">${films.slice(5, 8).map(x => k(x, 'w185')).join('')}</div>`;
}
function laatstDeel(docs) {
  if (!docs.length) return `<div class="empty">${mascotte({ staat: 'rust', ...(flags.maatjeGroet ? {} : { actie: 'hallo', eenKeer: 'welkom' }) })}<b>${t('start.welkom', { app: APP_NAME })}</b>${t('start.welkomUitleg')}</div>`;
  return `<h2 class="sec">${t('start.laatstGezien')}</h2>` + (tmdbOn() ? `<div class="drie">${docs.map(d => afficheKnop(d.id, d.t, { custom: d.custom })).join('')}</div>`
    : `<ul class="list">${docs.map(d => filmRow({ id: d.id, t: d.t, custom: d.custom })).join('')}</ul>`);
}
const straksDeel = films => (films.length ? `<h2 class="sec">${t('start.straks')}</h2><div class="drie">${films.map(x => afficheKnop(x.id, x.t, { bericht: t('start.vanaf', { datum: fmtShort(x.d) }) })).join('')}</div>` : '');

export function viewHome(m) {
  const { populair, laatst, straks } = startFilms();
  for (const x of [...populair, ...straks]) if (!META.has(x.id)) META.set(x.id, { id: x.id, t: x.t, ot: '', y: x.y, p: x.p });
  zetHtml(m, balk(balkKnop('browse', 'data-act="zoekfilm"', t('start.zoekFilm'))) + cards.map(c => c.fn()).join('') + populairDeel(populair) + laatstDeel(laatst) + straksDeel(straks));
}
