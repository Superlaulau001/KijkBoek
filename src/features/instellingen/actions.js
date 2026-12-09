// Knoppen van Instellingen.
import { registerActions, registerAttrs } from '../../core/actions.js';
import { show, topS, drawTop } from '../../core/sheets.js';
import { render } from '../../core/shell.js';
import { toast } from '../../core/toast.js';
import { t } from '../../core/i18n/index.js';
import { wisAlles, kiesDienst } from './logic.js';

registerActions({
  settings: () => show({ k: 'settings' }, { fresh: true }),
  services: () => show({ k: 'services' }),
  async wipe() {
    const desc = topS();
    if (desc.confirm) { await wisAlles(); render(); desc.confirm = false; drawTop(); toast(t('instellingen.gewist')); return }
    desc.confirm = true; drawTop();
  }
});

registerAttrs({
  svc: (b, e, v) => { kiesDienst(+v); b.classList.toggle('on'); render(); }
});
