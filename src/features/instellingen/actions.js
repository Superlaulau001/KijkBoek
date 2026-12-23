// Knoppen van Instellingen.
import { registerActions, registerAttrs } from '../../core/actions.js';
import { show, topS, drawTop } from '../../core/sheets.js';
import { render } from '../../core/shell.js';
import { toast } from '../../core/toast.js';
import { t } from '../../core/i18n/index.js';
import { wisAlles, kiesDienst, kiesTaal, kiesRegio } from './logic.js';

registerActions({
  settings: () => show({ k: 'settings' }, { fresh: true }),
  services: () => show({ k: 'services' }),
  async wipe() {
    const desc = topS();
    if (desc.confirm) {
      desc.confirm = false;
      const r = await wisAlles();
      render(); drawTop();
      toast(r.fout ? t(r.fout === 'offline' ? 'instellingen.wissenOffline' : 'instellingen.wissenMislukt') : t('instellingen.gewist'));
      return;
    }
    desc.confirm = true; drawTop();
  }
}, { account: { services: 'diensten', wipe: 'profiel' } });

registerAttrs({
  svc: (b, e, v) => { kiesDienst(+v); b.classList.toggle('on'); render(); },
  // andere taal: herladen, zodat echt alle teksten (ook wat al getekend was) in de nieuwe taal staan
  taal: (b, e, v) => { if (kiesTaal(v)) location.reload(); },
  // andere regio: herladen, zodat planken, bioscoop en streaming opnieuw worden opgebouwd
  regio: (b, e, v) => { if (kiesRegio(v)) location.reload(); }
}, { account: { svc: 'diensten' } });
