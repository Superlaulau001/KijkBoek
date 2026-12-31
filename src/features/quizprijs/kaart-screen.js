// Berichten van Fillem met een kaart: de uitslag in de quizgroep, het kaartje dat de winnaar invult, en de echte bioscoopkaartjes. De chat vraagt om de html
// (chat/bericht-screen.js) en zet die in de lijst met berichten. Die lijst wordt bij elke verandering opnieuw getekend: invullen gebeurt daarom in een eigen
// venster (formulier-screen.js).
// soort (b.kaart): 'uitslag' in de quizgroep; 'gewonnen', 'doorgegeven' en 'kaartjes' in het gesprek met Fillem.
import { cap, esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { META } from '../../core/tmdb/meta.js';
import { breedte } from '../../ui/breedte.js';
import { svg } from '../../ui/icon.js';
import { bigPoster, laadtNog, phHtml } from '../film/parts.js';
import { quizAan } from '../quiz/bron.js';
import { conceptVan, isBegonnen, verzending } from './concept.js';
import { foutTekst } from './fouten.js';
import { dagVoluit, filmTitel, heeftKaartjes, houdBij, isNieuwste, isTeLaat, kaartStand, totDag } from './logic.js';

const tp = (k, v) => t('quizprijs.' + k, v);
const SOORTEN = ['uitslag', 'gewonnen', 'doorgegeven', 'kaartjes'];
/** Dit stuurt de server als de beheerder zelf niets schreef (quiz_stuur, migratie 40). Dan staat er onze eigen tekst, in de taal van de app. */
const STANDAARD = { 'Hier zijn je kaartjes. Veel plezier bij de film!': 'kaartjes', 'Hier zijn je nieuwe kaartjes. Gebruik deze, en niet de vorige.': 'kaartjesNieuw' };

const bel = html => `<div class="gbub">${html}</div>`;
export const lijn = '<i class="qplijn" aria-hidden="true"></i>';
const klein = tekst => (tekst ? `<small>${tekst}</small>` : '');
/** Een filmtitel. De css kiest er de grootte bij: het langste woord (--b: hoe breed dat is, in keer de lettergrootte) past op één regel. */
export const titel = s => `<b style="--b:${Math.max(...s.split(/[\s-]+/).map(breedte)).toFixed(1)}"${s.length > 32 ? ' class="qplang"' : ''}>${esc(s)}</b>`;
/** De affiche. Heeft de film er geen, dan zijn eerste letter: de titel staat er al naast. */
export const affiche = id => { const m = META.get(id); return m?.p || laadtNog(id, m) ? bigPoster(id, '') : phHtml(filmTitel(id), true) };
/** De afscheurstrook: een knop (attr = wat hij doet), of een regel tekst. */
const strook = (tekst, { attr = '', uitleg = '' } = {}) => (attr ? `<button class="qpstrook qpknop" ${attr}><b>${tekst}</b>${klein(uitleg)}</button>` : `<div class="qpstrook">${tekst ? `<span>${tekst}</span>` : ''}${klein(uitleg)}</div>`);

const VRAGEN = ['film', 'bioscoop', 'dag', 'dagdeel'];
/** Wat er op de vier regels staat; '' = nog niet ingevuld. */
const antwoorden = (c, tweede = filmTitel(c.film2Id)) => ({
  film: c.filmId ? `${titel(filmTitel(c.filmId))}${klein(tweede && esc(tp('ofAnders', { t: tweede })))}` : '',
  bioscoop: esc(c.bioscoop.trim()), dag: c.dag ? cap(dagVoluit(c.dag)) : '', dagdeel: c.dagdeel ? tp('opKaartje.' + c.dagdeel) : ''
});
/** Het kaartje. c = wat erop staat (de prijs, of je concept), of null voor een leeg vel zonder vragen. soort: 'qptwee' = er ligt er nog een achter, 'qpaf' = de
 *  strook is eraf, 'qpuit' = het geldt niet meer. Is de strook een knop, dan doet een tik op het kaartje hetzelfde. Voor wie luistert blijft het één knop. */
function kaartje(c, onder, soort = 'qptwee') {
  const a = c && antwoorden(c), beeld = c?.filmId ? affiche(c.filmId) : `<span class="po qpleeg">${c ? svg('plus', 2.2) : ''}</span>`;
  const regels = VRAGEN.map(v => `<li${a?.[v] ? '' : ' class="qpnog"'}>${a ? a[v] || tp('vraag.' + v) : ''}</li>`).join('');
  return `<div class="qpk ${soort}"><div class="qpboven"${onder.startsWith('<button') ? ' data-act="qpKaart"' : ''}${c && Object.values(a).some(Boolean) ? '' : ' aria-hidden="true"'}>${beeld}<ul>${regels}</ul></div>${lijn}${onder}</div>`;
}

const STANDEN = {
  laden: (p, g) => (heeftKaartjes(g) ? kaartje(null, '', 'qpaf') : kaartje(null, strook('') + `<span class="vo">${t('ui.laden')}</span>`)),
  fout: (p, g, fout) => kaartje(null, strook(tp('opnieuw'), { attr: `data-qp-opnieuw="${esc(g)}"`, uitleg: tp('laadfout.' + (fout === 'offline' ? 'offline' : 'anders')) })),
  invullen(p, g) {
    const c = conceptVan(g), { bezig, fout } = verzending(g); if (bezig) return kaartje(c, strook(tp('bezig')));
    return kaartje(c, strook(tp(isBegonnen(c) ? 'verder' : 'vul'), { attr: `data-qp-vul="${esc(g)}"`, uitleg: fout ? foutTekst(fout) : tp('tot', { d: totDag(p.tot) }) }));
  },
  ingevuld: p => kaartje(p, strook(tp('kopen'), { uitleg: tp('hier') })),
  gestuurd: p => (p.filmId ? kaartje(p, '', 'qpaf') : ''),   // regelden ze het in het gesprek zelf, dan is er niets ingevuld
  voorbij: p => kaartje(p.filmId ? p : null, strook(tp(isTeLaat(p) ? 'telaat' : 'vervallen')), 'qpuit'),
  weg: () => kaartje(null, strook(tp('vervallen')), 'qpuit')
};
function winst(b, gesprek) {
  if (!verzending(gesprek).bezig) houdBij(gesprek);   // tijdens het versturen niet: dat antwoord kan al oud zijn als het komt
  const { stand, prijs, fout } = kaartStand(gesprek);
  return bel(tp(b.kaart)) + (STANDEN[stand]?.(prijs, gesprek, fout) ?? '');
}
function kaartjes(b, gesprek) {
  houdBij(gesprek); const eigen = b.tekst ? STANDAARD[b.tekst] : 'kaartjes', tekst = eigen ? tp(eigen) : esc(b.tekst), weg = kaartStand(gesprek).stand === 'weg';
  const onder = weg ? strook(tp('laadfout.weg')) : strook(tp('bekijk'), { attr: `data-qp-bekijk="${esc(gesprek)}"`, uitleg: tp('bewaarOok') });
  return bel(tekst) + (isNieuwste(b, gesprek) ? `<div class="qpk qpaf${weg ? ' qpuit' : ''}">${lijn}${onder}</div>` : '');
}
/** De top 5 staat op de quizpagina, dus zonder quiz is er geen knop. */
const uitslag = () => bel(tp('uitslag') + (quizAan() ? `<button class="qptop" data-act="quiz">${tp('topVijf')}</button>` : ''));

/** b = het bericht, gesprek = het id van het gesprek. → HTML, of '' voor een soort die deze versie van de app niet kent */
export function kaartHtml(b, gesprek) {
  if (!SOORTEN.includes(b.kaart)) return '';
  return `<div class="qpkaart ${b.kaart}">${b.kaart === 'uitslag' ? uitslag() : b.kaart === 'kaartjes' ? kaartjes(b, gesprek) : winst(b, gesprek)}</div>`;
}
/** Eén regel in de lijst met gesprekken. */
export const kaartRegel = b => (SOORTEN.includes(b.kaart) ? tp('lijst.' + b.kaart) : '');
