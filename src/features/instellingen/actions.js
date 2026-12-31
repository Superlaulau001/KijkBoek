// Knoppen van Instellingen.
import { registerActions, registerAttrs, zeker } from '../../core/actions.js';
import { $, vergeetHtml } from '../../core/dom.js';
import { back, show, topS, keepTop } from '../../core/sheets.js';
import { render } from '../../core/shell.js';
import { toast } from '../../core/toast.js';
import { t } from '../../core/i18n/index.js';
import { kiesKnop } from '../../ui/beweeg/vak.js';
import { kiesRij, zetVink } from '../../ui/instelrij.js';
import { kiesDienst, kiesTaal, kiesRegio, metBezig, watLoopt, wisAlles } from './logic.js';
import { dienstenScherm, hertekenMet } from './open.js';
import { beginOpnieuw } from './opnieuw.js';

/** De regel of de knop die je kiest krijgt zijn vinkje (de lijst) of het vak (het oude scherm). → een belofte: de beweging is klaar */
const kies = b => (b.matches('[role="radio"]') ? kiesRij(b).klaar : kiesKnop(b));

registerActions({
  settings: () => show({ k: 'settings' }, { fresh: true }),
  services: () => show(dienstenScherm()),
  dienstenOpnieuw() { const d = topS(); if (d?.k === 'services' || d?.id === 'diensten') { d.fout = false; keepTop() } },
  opnieuwBeginnen: () => show({ k: 'opnieuwBeginnen', over: true }),
  async wipe() {
    const desc = topS(), teken = () => hertekenMet('wipe'); if (watLoopt()) return;
    if (!zeker(desc, 'confirm')) return teken();
    desc.confirm = false;
    const venster = desc.k === 'opnieuwBeginnen', r = await metBezig('wissen', teken, venster ? beginOpnieuw : wisAlles);
    if (r.ok && venster && topS() === desc) back();
    render();
    toast(r.fout ? t({ offline: 'instellingen.wissenOffline', onzeker: 'instellingen.wissenOnzeker' }[r.fout] || 'instellingen.wissenMislukt') : t('instellingen.gewist'));
  }
}, { account: { services: 'diensten', dienstenOpnieuw: 'diensten', opnieuwBeginnen: 'profiel', wipe: 'profiel' } });

registerAttrs({
  /** De pagina achter een regel. Is er een account voor nodig, dan zegt het scherm dat zelf (index.js). */
  instel: (b, e, id) => show({ k: 'instelling', id }),
  /** Alleen deze knop verandert, dus een volgende keer tekenen vervangt alles: zet je andere toestel hem terug, dan bleef hij anders zo staan. */
  svc: (b, e, v) => { kiesDienst(+v); if (b.matches('[role="checkbox"]')) zetVink(b); else b.setAttribute('aria-pressed', b.classList.toggle('on')); vergeetHtml($('#panel')); render(); },
  // andere taal: herladen, zodat echt alle teksten (ook wat al getekend was) in de nieuwe taal staan. Eerst zie je je keuze nog (nog geen halve seconde)
  taal: async (b, e, v) => { if (kiesTaal(v)) { await kies(b); location.reload() } },
  // andere regio: herladen, zodat planken, bioscoop en streaming opnieuw worden opgebouwd
  regio: async (b, e, v) => { if (kiesRegio(v)) { await kies(b); location.reload() } }
}, { account: { svc: 'diensten' } });
