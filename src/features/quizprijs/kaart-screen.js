// Berichten van Fillem met een kaart: de uitslag in de quizgroep, het kaartje dat de winnaar invult, en de echte bioscoopkaartjes. De chat vraagt om de html
// (chat/bericht-screen.js) en zet die in de lijst met berichten. Die lijst wordt bij elke verandering opnieuw getekend: invullen gebeurt daarom in een eigen
// venster (formulier-screen.js).
// soort (b.kaart): 'uitslag' in de quizgroep; 'gewonnen', 'doorgegeven' en 'kaartjes' in het gesprek met Fillem.
import { cap, esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { bigPoster } from '../film/parts.js';
import { conceptVan, isBegonnen } from './concept.js';
import { dagVoluit, filmTitel, heeftKaartjes, houdBij, isNieuwste, isTeLaat, kaartStand, totDag } from './logic.js';

const tp = (k, v) => t('quizprijs.' + k, v);
const SOORTEN = ['uitslag', 'gewonnen', 'doorgegeven', 'kaartjes'];
/** Dit stuurt de server als de beheerder zelf niets schreef (quiz_stuur, migratie 40). Dan staat er onze eigen tekst, in de taal van de app. */
const STANDAARD = 'Hier zijn je kaartjes. Veel plezier bij de film!';

const bel = html => `<div class="gbub">${html}</div>`;
export const lijn = '<i class="qplijn" aria-hidden="true"></i>';
const klein = tekst => (tekst ? `<small>${tekst}</small>` : '');
/** De afscheurstrook: een knop (attr = wat hij doet), of een regel tekst. */
const strook = (tekst, { attr = '', uitleg = '' } = {}) => (attr ? `<button class="qpstrook qpknop" ${attr}><b>${tekst}</b>${klein(uitleg)}</button>` : `<div class="qpstrook">${tekst ? `<span>${tekst}</span>` : ''}</div>`);

const VRAGEN = ['film', 'bioscoop', 'dag', 'dagdeel'];
/** Wat er op de vier regels staat; '' = nog niet ingevuld. */
const antwoorden = (c, tweede = filmTitel(c.film2Id)) => ({
  film: c.filmId ? `<b>${esc(filmTitel(c.filmId))}</b>${klein(tweede && esc(tp('ofAnders', { t: tweede })))}` : '',
  bioscoop: esc(c.bioscoop.trim()), dag: c.dag ? cap(dagVoluit(c.dag)) : '', dagdeel: c.dagdeel ? tp('opKaartje.' + c.dagdeel) : ''
});
/** Het kaartje. c = wat erop staat (de prijs, of je concept), of null voor een leeg vel zonder vragen. soort: 'qptwee' = er ligt er nog een achter, 'qpaf' = de
 *  strook is eraf, 'qpuit' = het geldt niet meer. */
function kaartje(c, onder, soort = 'qptwee') {
  const a = c && antwoorden(c), beeld = c?.filmId ? bigPoster(c.filmId, filmTitel(c.filmId)) : `<span class="po qpleeg">${c ? svg('plus', 2.2) : ''}</span>`;
  const regels = VRAGEN.map(v => `<li${a?.[v] ? '' : ' class="qpnog"'}>${a ? a[v] || tp('vraag.' + v) : ''}</li>`).join('');
  return `<div class="qpk ${soort}"><div class="qpboven"${c && Object.values(a).some(Boolean) ? '' : ' aria-hidden="true"'}>${beeld}<ul>${regels}</ul></div>${lijn}${onder}</div>`;
}

const STANDEN = {
  laden: (p, g) => (heeftKaartjes(g) ? kaartje(null, '', 'qpaf') : kaartje(null, strook('') + `<span class="vo">${t('ui.laden')}</span>`)),
  fout: (p, g, fout) => kaartje(null, strook(tp('opnieuw'), { attr: `data-qp-opnieuw="${esc(g)}"`, uitleg: tp('laadfout.' + (fout === 'offline' ? 'offline' : 'anders')) })),
  invullen(p, g) { const c = conceptVan(g); return kaartje(c, strook(tp(isBegonnen(c) ? 'verder' : 'vul'), { attr: `data-qp-vul="${esc(g)}"`, uitleg: tp('tot', { d: totDag(p.tot) }) })) },
  ingevuld: p => kaartje(p, strook(tp('kopen'))),
  gestuurd: p => (p.filmId ? kaartje(p, '', 'qpaf') : ''),   // regelden ze het in het gesprek zelf, dan is er niets ingevuld
  voorbij: p => kaartje(p.filmId ? p : null, strook(tp(isTeLaat(p) ? 'telaat' : 'vervallen')), 'qpuit'),
  weg: () => ''
};
function winst(b, gesprek) {
  houdBij(gesprek); const { stand, prijs, fout } = kaartStand(gesprek);
  return bel(tp(b.kaart)) + (STANDEN[stand] || STANDEN.weg)(prijs, gesprek, fout);
}
function kaartjes(b, gesprek) {
  houdBij(gesprek); const tekst = b.tekst && b.tekst !== STANDAARD ? esc(b.tekst) : tp('kaartjes');
  return bel(tekst) + (isNieuwste(b, gesprek) && kaartStand(gesprek).stand !== 'weg' ? `<div class="qpk qpaf">${lijn}${strook(tp('bekijk'), { attr: `data-qp-bekijk="${esc(gesprek)}"` })}</div>` : '');
}
const uitslag = () => bel(`${tp('uitslag')}<button class="qptop" data-act="quiz">${tp('topVijf')}</button>`);

/** b = het bericht, gesprek = het id van het gesprek. → HTML, of '' voor een soort die deze versie van de app niet kent */
export function kaartHtml(b, gesprek) {
  if (!SOORTEN.includes(b.kaart)) return '';
  return `<div class="qpkaart ${b.kaart}">${b.kaart === 'uitslag' ? uitslag() : b.kaart === 'kaartjes' ? kaartjes(b, gesprek) : winst(b, gesprek)}</div>`;
}
/** Eén regel in de lijst met gesprekken. */
export const kaartRegel = b => (SOORTEN.includes(b.kaart) ? tp('lijst.' + b.kaart) : '');
