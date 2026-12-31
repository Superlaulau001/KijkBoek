// Knoppen van Instellingen.
import { registerActions, registerAttrs, zeker } from '../../core/actions.js';
import { show, topS, keepTop } from '../../core/sheets.js';
import { render } from '../../core/shell.js';
import { toast } from '../../core/toast.js';
import { t } from '../../core/i18n/index.js';
import { kiesKnop } from '../../ui/beweeg/vak.js';
import { kiesRij, zetVink } from '../../ui/instelrij.js';
import { wisAlles, kiesDienst, kiesTaal, kiesRegio, metBezig, watLoopt } from './logic.js';
import { dienstenScherm, hertekenInstellingen } from './open.js';

/** De regel of de knop die je kiest krijgt zijn vinkje (de lijst) of het vak (het oude scherm). → een belofte: de beweging is klaar */
const kies = b => (b.matches('[role="radio"]') ? kiesRij(b).klaar : kiesKnop(b));

registerActions({
  settings: () => show({ k: 'settings' }, { fresh: true }),
  services: () => show(dienstenScherm()),
  dienstenOpnieuw() { const d = topS(); if (d?.k === 'services' || d?.id === 'diensten') { d.fout = false; keepTop() } },
  async wipe() {
    const desc = topS(); if (watLoopt()) return;
    if (!zeker(desc, 'confirm')) { keepTop(); return }
    desc.confirm = false;
    const r = await metBezig('wissen', hertekenInstellingen, wisAlles);
    render();
    toast(r.fout ? t({ offline: 'instellingen.wissenOffline', onzeker: 'instellingen.wissenOnzeker' }[r.fout] || 'instellingen.wissenMislukt') : t('instellingen.gewist'));
  }
}, { account: { services: 'diensten', dienstenOpnieuw: 'diensten', wipe: 'profiel' } });

registerAttrs({
  /** De pagina achter een regel. Is er een account voor nodig, dan zegt het scherm dat zelf (index.js). */
  instel: (b, e, id) => show({ k: 'instelling', id }),
  svc: (b, e, v) => { kiesDienst(+v); if (b.matches('[role="checkbox"]')) zetVink(b); else b.setAttribute('aria-pressed', b.classList.toggle('on')); render(); },
  // andere taal: herladen, zodat echt alle teksten (ook wat al getekend was) in de nieuwe taal staan. Eerst zie je je keuze nog (nog geen halve seconde)
  taal: async (b, e, v) => { if (kiesTaal(v)) { await kies(b); location.reload() } },
  // andere regio: herladen, zodat planken, bioscoop en streaming opnieuw worden opgebouwd
  regio: async (b, e, v) => { if (kiesRegio(v)) { await kies(b); location.reload() } }
}, { account: { svc: 'diensten' } });
