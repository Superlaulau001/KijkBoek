// Vrienden: van deel wisselen, een verzoek beantwoorden en iemand schrijven.
import { $, stopScroll } from '../../core/dom.js';
import { registerActions, registerAttrs, eenKeer } from '../../core/actions.js';
import { refreshSheet, closeSheet, isNaast } from '../../core/sheets.js';
import { S, buildTab, markStale } from '../../core/shell.js';
import { genavigeerd } from '../../core/router.js';
import { isBezoeker } from '../../core/bezoek.js';
import { toast } from '../../core/toast.js';
import { feedback } from '../../core/feedback/index.js';
import { t } from '../../core/i18n/index.js';
import { registerVriendenVanFilm } from '../film/logic.js';
import { esc } from '../../core/format.js';
import { openGesprek } from '../chat/gesprek-actions.js';
import { bron, opWijziging } from './bron.js';
import { EERSTE_DEEL } from './delen.js';
import { maakLos } from './naast.js';

let plekken = {};   // per deel: hoe ver je was, zolang je op deze tab bent

export function kiesDeel(v) {
  if (S.soc === v) return;
  const sc = $('#scroller'); plekken[S.soc] = sc.scrollTop;
  S.soc = v; maakLos(); if (isNaast()) closeSheet();   // wat ernaast stond hoorde bij het vorige deel
  buildTab('sociaal'); stopScroll(sc, plekken[v] || 0); genavigeerd();
}
/** Langer dan 2 minuten weg geweest: alles vanaf het begin. */
export function opnieuw() { plekken = {}; maakLos() }
/** Nog eens op de tab getikt: terug naar het eerste deel. */
export function thuis() { opnieuw(); if (S.soc === EERSTE_DEEL) return false; S.soc = EERSTE_DEEL; return true }

/** Een vriendverzoek accepteren of weigeren. Ook van iemand die nog niet in de lijst staat: zijn profiel wist het eerder. */
export const verzoek = (id, ja) => eenKeer('persoon:' + id, async () => {
  const naam = bron().persoon(id)?.naam || id, r = await (ja ? bron().accepteer(id) : bron().weiger(id));
  if (r.fout) { feedback('fout'); toast(t('vrienden.echt.fout.' + r.fout)) }
  else { if (ja) feedback('gelukt'); toast(t(ja ? 'vrienden.nuVrienden' : 'vrienden.verzoekWeg', { naam })) }
});

opWijziging(wat => {
  if (wat === 'film') return refreshSheet();   // wat je vrienden van de open film vonden
  if (wat === 'zoek') return;                  // alleen Nieuw gesprek (chat/gesprek-actions.js)
  if (S.tab === 'sociaal') buildTab('sociaal'); else markStale('sociaal');
});
registerVriendenVanFilm(id => (isBezoeker() ? [] : bron().overFilm(id)).map(a => ({ id: a.wie.id, naam: a.wie.naam, r: a.r, rev: a.citaat, attr: `data-vriend="${esc(a.wie.id)}"` })));

registerAttrs({ schrijf: (b, e, v) => openGesprek(v), soc: (b, e, v) => kiesDeel(v), vrJa: (b, e, v) => verzoek(v, true), vrNee: (b, e, v) => verzoek(v, false) }, { account: 'vrienden', perStuk: ['vrJa', 'vrNee'], wacht: ['schrijf', 'vrJa', 'vrNee'] });
registerActions({ vrMeer: () => bron().meer() }, { account: 'vrienden' });
