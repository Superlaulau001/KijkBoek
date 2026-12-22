// Startpagina (tab 'zoek'): de Top 10 van deze week, daaronder rijen om opzij te schuiven (planken.js): favorites, nieuw op je
// diensten, de bioscoop, binnenkort, 'Lijkt op …', 'Voor jou vandaag' en je maand.
// Andere features kunnen kaarten toevoegen met registerHomeCard (nu gebruikt niemand dat).
import { APP_NAME } from '../../app.config.js';
import { flags } from '../../flags.js';
import { zetRijen } from '../../core/dom.js';
import { t } from '../../core/i18n/index.js';
import { recentFilms, zonderTmdb } from './logic.js';
import { startPlanken, laatstLijst } from './planken.js';
import { topTienHtml } from './top10.js';
import { mascotte } from '../../ui/mascotte.js';

const cards = [];
/** Kaart op de startpagina, bovenaan. order: laag = hoger op de pagina. fn() → html of ''. */
export const registerHomeCard = (fn, order = 50) => { cards.push({ fn, order }); cards.sort((a, b) => a.order - b.order) };

const welkom = () => `<div class="empty">${mascotte({ staat: 'rust', ...(flags.maatjeGroet ? {} : { actie: 'hallo', eenKeer: 'welkom' }) })}<b>${t('start.welkom', { app: APP_NAME })}</b>${t('start.welkomUitleg')}</div>`;

export function viewHome(m) {
  const kaarten = cards.map(c => c.fn()).join(''), nieuw = !recentFilms(1).length;
  if (zonderTmdb()) return zetRijen(m, kaarten + (nieuw ? welkom() : laatstLijst()), {});
  const planken = startPlanken();
  zetRijen(m, kaarten + topTienHtml() + (nieuw ? welkom() : '') + planken.html, planken.rijen);
}
