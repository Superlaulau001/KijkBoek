// Samen en wat erachter zit: iemand anders kiezen, meevragen, alles bekijken, en het menu van een persoon.
import { registerSheet } from '../../core/router.js';
import { registerActions, registerAttrs, zeker } from '../../core/actions.js';
import { show, closeSheet, topS, keepTop, registerSheetRefresh, stapel, zetStapel } from '../../core/sheets.js';
import { toast } from '../../core/toast.js';
import { feedback } from '../../core/feedback/index.js';
import { t } from '../../core/i18n/index.js';
import { bron } from './bron.js';
import { samenStand } from './samen-data.js';
import { titelBij, drawVanVriend } from './alles-screen.js';
import { drawPersoonMenu } from './menu-screen.js';
import { openGesprek } from '../chat/gesprek-actions.js';

registerSheet('vanVriend', drawVanVriend); registerSheet('persoonMenu', drawPersoonMenu);
registerSheetRefresh('vanVriend', keepTop);

const open = k => { const d = topS(); return d && d.k === k ? d : null };
/** Gaat dit venster over deze persoon? Een gesprek met een groep niet: daar zitten nog anderen in. */
const over = (d, id) => (d.k === 'gesprek' ? bron().gesprek(d.id).info?.met?.id === id : d.naam === id && ['persoonMenu', 'vriend', 'vanVriend', 'lijstVan'].includes(d.k));
/** Eerste tik: uitleg en 'Ja, …'; tweede tik: echt doen. Daarna is deze persoon weg, dus wat over hem ging gaat dicht. Je komt terug waar je was: bij de reviews
 *  van een film, of in jullie groep. Is er niets anders, dan alles dicht. Ben je intussen ergens anders, dan blijf je daar. */
async function zekerEnDoe(soort, doe, klaarTekst) {
  const d = open('persoonMenu'); if (!d || d.bezig) return;
  if (!zeker(d, 'bevestig', soort)) { keepTop(); return }
  const naam = bron().persoon(d.naam)?.naam || d.naam;
  const weg = stapel().filter(x => over(x, d.naam));   // vooraf: straks weet de app van jullie gesprek misschien niet meer met wie het was
  d.bezig = true; const r = await doe(d.naam); d.bezig = false;
  if (r.fout) { d.bevestig = null; feedback('fout'); toast(t('vrienden.echt.fout.' + r.fout)); if (topS() === d) keepTop(); return }
  toast(t('vrienden.echt.klaar.' + klaarTekst, { naam }));
  if (weg.includes(topS())) { const rest = stapel().filter(x => !weg.includes(x)); if (rest.length) zetStapel(rest); else closeSheet() }
}

registerAttrs({
  samenMet(b, e, v) { const d = open('vriend'); if (d && d.naam !== v) show({ k: 'vriend', naam: v, rij: d.rij }, { replace: true }) },
  persoonMenu: (b, e, v) => show({ k: 'persoonMenu', naam: v }),
  alles(b, e, v) { const [soort, naam] = v.split('|'); show({ k: 'vanVriend', soort, naam }) },
  vlijst: (b, e, v) => show({ k: 'lijstVan', naam: b.dataset.van, id: v })
}, { account: 'vrienden' });
registerActions({
  /** Er gaat niets vanzelf weg: de vraag staat klaar in het tekstvak. */
  samenVraag() {
    const d = open('vriend'), id = d && samenStand(d.naam).som?.kijken[0]; if (!id) return;
    return openGesprek(d.naam, { tekst: t('vrienden.sam.vraagTekst', { t: titelBij({ id }) }) });
  },
  persoonOntvriend: () => zekerEnDoe('ontvrienden', id => bron().ontvriend(id), 'ontvriend'),
  persoonBlokkeer: () => zekerEnDoe('blokkeren', id => bron().blokkeer(id), 'geblokkeerd')
}, { account: 'vrienden', wacht: ['samenVraag', 'persoonOntvriend', 'persoonBlokkeer'] });
