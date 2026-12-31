// Vrienden: van deel wisselen, iemand schrijven, en opnieuw tekenen als er iets verandert. Een verzoek beantwoorden: verzoek.js.
import { $, stopScroll } from '../../core/dom.js';
import { registerActions, registerAttrs } from '../../core/actions.js';
import { refreshSheet, closeSheet, isNaast } from '../../core/sheets.js';
import { S, buildTab, markStale } from '../../core/shell.js';
import { genavigeerd } from '../../core/router.js';
import { isBezoeker } from '../../core/bezoek.js';
import { registerVriendenVanFilm } from '../film/logic.js';
import { esc } from '../../core/format.js';
import { openGesprek } from '../chat/gesprek-actions.js';
import { maakLoep, sluitLoep } from '../../ui/loep.js';
import { DUUR } from '../../ui/beweeg/stappen.js';
import { onthoudVak } from '../../ui/beweeg/vak.js';
import { onthoudWoord } from '../../ui/beweeg/woord.js';
import { bron, opWijziging } from './bron.js';
import { EERSTE_DEEL } from './delen.js';
import { maakLos } from './naast.js';
import { naVerzoek, verzoek } from './verzoek.js';

const GEKOZEN = '#v-sociaal .vdelen [aria-selected="true"]', TITEL = '#v-sociaal .pagtitel h1';
/** Een ander deel tekenen: het vak gaat naar de nieuwe knop, en de titel wordt het nieuwe woord. */
function wissel(v) { const vak = onthoudVak($(GEKOZEN)), titel = onthoudWoord($(TITEL), { duur: DUUR.zin }); sluitLoep('gesprekken', { stil: true }); S.soc = v; buildTab('sociaal'); vak($(GEKOZEN)); titel($(TITEL)) }
let plekken = {};   // per deel: hoe ver je was, zolang je op deze tab bent

export function kiesDeel(v) {
  if (S.soc === v) return;
  const sc = $('#scroller'); plekken[S.soc] = sc.scrollTop;
  maakLos(); if (isNaast()) closeSheet();   // wat ernaast stond hoorde bij het vorige deel
  wissel(v); stopScroll(sc, plekken[v] || 0); genavigeerd();
}
/** Langer dan 2 minuten weg geweest: alles vanaf het begin. */
export function opnieuw() { plekken = {}; maakLos(); sluitLoep('gesprekken', { stil: true }) }
/** Nog eens op de tab getikt: terug naar het eerste deel. */
export function thuis() { opnieuw(); if (S.soc !== EERSTE_DEEL) wissel(EERSTE_DEEL); return false }

maakLoep('gesprekken', { lijst: '#v-sociaal .vdeel', teken() { buildTab('sociaal'); $('#scroller').scrollTop = 0 } });

const bij = () => { if (S.tab === 'sociaal') buildTab('sociaal'); else markStale('sociaal') };
/** Opnieuw tekenen na nieuwe gegevens. Accepteerde je net iemand, dan zie je eerst dat het gelukt is. */
export const ververs = () => naVerzoek(bij);
opWijziging(wat => {
  if (wat === 'film') return refreshSheet();   // wat je vrienden van de open film vonden
  if (wat === 'zoek') return;                  // alleen Nieuw gesprek (chat/gesprek-actions.js)
  ververs();
});
registerVriendenVanFilm(id => (isBezoeker() ? [] : bron().overFilm(id)).map(a => ({ id: a.wie.id, naam: a.wie.naam, r: a.r, rev: a.citaat, attr: `data-vriend="${esc(a.wie.id)}"` })));

registerAttrs({ schrijf: (b, e, v) => openGesprek(v), soc: (b, e, v) => kiesDeel(v), vrJa: (b, e, v) => verzoek(v, true, b), vrNee: (b, e, v) => verzoek(v, false) }, { account: 'vrienden', perStuk: ['vrJa', 'vrNee'], wacht: ['schrijf', 'vrJa', 'vrNee'] });
registerActions({ vrMeer: () => bron().meer() }, { account: 'vrienden' });
