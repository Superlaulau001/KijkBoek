// Startpagina (tab 'zoek'): een smalle balk met de naam, de Top 10 van deze week, en het vel postzegels van Fillem favorites (vel.js).
// Andere features kunnen kaarten toevoegen met registerHomeCard (nu gebruikt niemand dat).
import { APP_NAME } from '../../app.config.js';
import { flags } from '../../flags.js';
import { isBezoeker } from '../../core/bezoek.js';
import { $, zetRijen } from '../../core/dom.js';
import { t } from '../../core/i18n/index.js';
import { kalenderWeek, weekNr } from '../../core/tijd.js';
import { ietsGezien, recentFilms } from './logic.js';
import { velNu } from './vellen.js';
import { topTienHtml } from './top10.js';
import { velHtml, zetZegels } from './vel.js';
import { zegelBij } from './zegel.js';
import { onderwegHtml } from '../../core/onderweg.js';
import { mascotte } from '../../ui/mascotte.js';
import { naamBalk, sectieKop } from '../../ui/balk.js';
import { svg } from '../../ui/icon.js';
import { filmRow } from '../film/parts.js';

const cards = [];
/** Kaart op de startpagina, onder de naam. order: laag = hoger op de pagina. fn() → html of ''. */
export const registerHomeCard = (fn, order = 50) => { cards.push({ fn, order }); cards.sort((a, b) => a.order - b.order) };

const welkom = () => `<div class="empty">${mascotte({ staat: 'rust', ...(flags.maatjeGroet ? {} : { actie: 'hallo', eenKeer: 'welkom' }) })}<b>${t('start.welkom', { app: APP_NAME })}</b>${t('start.welkomUitleg')}</div>`;
/** Zonder TMDB of zonder internet met niets bewaard: een gewone lijst met wat je laatst zag. */
const laatstLijst = () => sectieKop(t('start.laatstGezien')) + `<ul class="list">${recentFilms(6).map(d => filmRow({ id: d.id, t: d.t, custom: d.custom })).join('')}</ul>`;
/** Rondkijken zonder account (website): op een telefoon staat 'Inloggen' in de balk, op een groot scherm in het menu (ui/tabbar.js). */
const inlogKnop = () => `<button data-naar-poort="inloggen">${t('ui.inloggen')}</button>`;
/** Instellingen, rechtsboven (sinds 27 december 2026; daarvoor op Profiel). */
const instelKnop = () => `<button class="binst" id="tset" data-act="settings" aria-label="${t('profiel.instellingen')}">${svg('gear', 1.9)}</button>`;
/** Het vel van deze week. Zonder verbinding kan het een ouder vel zijn: dan alleen zijn weeknummer. */
const favorieten = ({ week }) => velHtml(t('start.favorites'), `<h2>${t('start.favorites')}</h2><span>${t('start.kleinGoed')}</span>`,
  `<span>${t('start.week', { n: kalenderWeek(week) })}</span>${week === weekNr() ? `<span>${t('start.nieuwVel')}</span>` : ''}`)
  + `<div class="velonder"><button data-act="vorigeVellen">${t('start.vorige')}</button></div>`;

export function viewHome(m) {
  const kaarten = cards.map(c => c.fn()).join(''), { html: top, rij: top10 } = topTienHtml(), vel = velNu();
  const gast = isBezoeker(), midden = gast ? (top || vel ? '' : `<p class="empty">${t('ui.tmdbFout')}</p>`) : !ietsGezien() ? onderwegHtml() || welkom() : top || vel ? '' : laatstLijst();
  zetRijen(m, naamBalk(APP_NAME, gast ? inlogKnop() : instelKnop()) + kaarten + top + midden + (vel ? favorieten(vel) : ''), { top10 });
  if (vel) zetZegels($('.velrij', m), vel);
  zegelBij();
}
