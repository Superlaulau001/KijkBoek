// Knoppen die alleen bij echte vrienden bestaan: iemand vragen, een verzoek intrekken, een code invullen, deblokkeren.
import { registerSheet } from '../../core/router.js';
import { registerActions, registerAttrs, eenKeer } from '../../core/actions.js';
import { show, back, topS, keepTop } from '../../core/sheets.js';
import { toast } from '../../core/toast.js';
import { feedback } from '../../core/feedback/index.js';
import { t } from '../../core/i18n/index.js';
import { onthoudKnop } from '../../ui/beweeg/woord.js';
import { registerSettingsPart } from '../instellingen/logic.js';
import { bron, opWijziging } from './bron.js';
import { echtAan } from './echt-logic.js';
import { drawVriendCode, codeWaarde, zetCode, drawGeblokkeerden, blokInstellingen } from './mensen-screen.js';

const klaar = (k, naam) => toast(t('vrienden.echt.klaar.' + k, { naam }));
const mis = f => { feedback('fout'); toast(t('vrienden.echt.fout.' + f)) };
/** r = het antwoord op een verzoek; vroeg de ander jou al, dan zijn jullie meteen vrienden. */
const gevraagd = r => { feedback('gelukt'); klaar(r.persoon.status === 'vrienden' ? 'vrienden' : 'verstuurd', r.persoon.weergavenaam) };
const herteken = d => { if (topS() === d) keepTop() };

registerSheet('vriendCode', drawVriendCode);
registerSheet('geblokkeerden', d => drawGeblokkeerden(d, () => herteken(d)));
for (const vak of ['acties', 'zichtbaar']) registerSettingsPart(vak, () => (echtAan() ? blokInstellingen() : ''));
// Iemands profiel of jullie relatie veranderde: wat daarover openstaat opnieuw tekenen, op dezelfde plek.
const OVER_IEMAND = ['vriend', 'vanVriend', 'lijstVan', 'persoonMenu', 'geblokkeerden', 'settings', 'instelling'];
opWijziging(wat => { if (wat === 'persoon' && OVER_IEMAND.includes(topS()?.k)) keepTop() });

/** Eén ding tegelijk met dezelfde persoon: een dubbeltik gaf 'Verzoek gestuurd' met daarna een fout. */
const met = (id, werk) => eenKeer('persoon:' + id, async () => { const naam = bron().persoon(id).naam, r = await werk(); return { naam, r } });
async function doe(id, werk, tekst) { const uit = await met(id, werk); if (uit) { if (uit.r.fout) mis(uit.r.fout); else klaar(tekst, uit.naam) } return !!uit?.r && !uit.r.fout }
/** De knop bij iemand wordt na het antwoord een andere: 'Vraag' wordt 'Intrekken', en andersom. De lijst is dan al opnieuw getekend. */
function wordt(knop, wat, id) { const vak = knop.closest('#panel, section'), erna = onthoudKnop(knop); return () => erna(vak?.querySelector(`[data-vr-${wat}="${CSS.escape(id)}"]`)) }
registerAttrs({
  async vrVraag(b, e, v) { const erna = wordt(b, 'in', v), uit = await met(v, () => bron().vraag(v)); if (uit) { if (uit.r.fout) mis(uit.r.fout); else { erna(); gevraagd(uit.r) } } },
  async vrIn(b, e, v) { const erna = wordt(b, 'vraag', v); if (await doe(v, () => bron().intrekken(v), 'ingetrokken')) erna() },
  vrDeblok: (b, e, v) => doe(v, () => bron().deblokkeer(v), 'gedeblokkeerd')
}, { account: 'vrienden', perStuk: ['vrVraag', 'vrIn', 'vrDeblok'], wacht: ['vrVraag', 'vrIn', 'vrDeblok'] });
registerActions({
  vriendenOpnieuw: () => bron().opnieuw?.(),
  chatsOpnieuw: () => bron().chatsOpnieuw?.(),
  groepenOpnieuw: () => bron().groepenOpnieuw?.(),
  samenOpnieuw() { const d = topS(); if (d) { bron().laadSamen?.(d.naam, { opnieuw: true }); keepTop() } },
  vriendCode: () => show({ k: 'vriendCode' }),
  geblokkeerden: () => show({ k: 'geblokkeerden' }),
  blokOpnieuw() { const d = topS(); if (d?.k === 'geblokkeerden') { d.geladen = false; keepTop() } },
  async vriendCodeStuur() {
    const d = topS(); if (!d || d.k !== 'vriendCode' || d.bezig) return;
    Object.assign(d, { code: codeWaarde(), fout: null, bezig: true }); keepTop();
    const r = await bron().vraagMetCode(d.code);
    d.bezig = false;
    if (topS() !== d) { if (r.fout) mis(r.fout); else gevraagd(r); return }   // weggeveegd: hoe het afliep moet je wel weten
    if (r.fout) { d.fout = r.fout; feedback('fout'); keepTop(); return }
    gevraagd(r); back();
  }
}, { account: 'vrienden', wacht: ['vriendCodeStuur'] });
document.addEventListener('input', e => { if (e.target?.id === 'vr-code') zetCode(e.target) });
