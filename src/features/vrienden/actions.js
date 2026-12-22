// Vrienden: van deel wisselen, een verzoek beantwoorden en iemand schrijven.
import { $, stopScroll } from '../../core/dom.js';
import { registerActions, registerAttrs } from '../../core/actions.js';
import { show } from '../../core/sheets.js';
import { S, buildTab, markStale } from '../../core/shell.js';
import { toast } from '../../core/toast.js';
import { feedback } from '../../core/feedback/index.js';
import { t } from '../../core/i18n/index.js';
import { registerVriendenVanFilm } from '../film/logic.js';
import { esc } from '../../core/format.js';
import { bron, opWijziging } from './bron.js';
import { EERSTE_DEEL } from './delen.js';

let plekken = {};   // per deel: hoe ver je was, zolang je op deze tab bent

export function kiesDeel(v) {
  if (S.soc === v) return;
  const sc = $('#scroller'); plekken[S.soc] = sc.scrollTop;
  S.soc = v; buildTab('sociaal'); stopScroll(sc, plekken[v] || 0);
}
/** Langer dan 2 minuten weg geweest: alles vanaf het begin. */
export function opnieuw() { plekken = {} }
/** Nog eens op de tab getikt: terug naar het eerste deel. */
export function thuis() { plekken = {}; if (S.soc === EERSTE_DEEL) return false; S.soc = EERSTE_DEEL; return true }

/** Een vriendverzoek in het voorbeeld accepteren of weigeren. */
export function verzoek(id, ja) {
  const p = bron().verzoeken().find(x => x.id === id); if (!p) return;
  const r = ja ? bron().accepteer(id) : bron().weiger(id);
  if (r.ok) { if (ja) feedback('gelukt'); toast(t(ja ? 'vrienden.nuVrienden' : 'vrienden.verzoekWeg', { naam: esc(p.naam) })) }
}

opWijziging(() => { if (S.tab === 'sociaal') buildTab('sociaal'); else markStale('sociaal') });
registerVriendenVanFilm(id => bron().overFilm(id).map(a => ({ id: a.wie.id, naam: a.wie.naam, r: a.r, rev: a.citaat, attr: `data-vriend="${esc(a.wie.id)}"` })));

registerAttrs({ schrijf: (b, e, v) => { const r = bron().openMet(v); if (r.ok) show({ k: 'gesprek', id: r.id }) } });
registerActions({ vrMeer: () => bron().meer() });
