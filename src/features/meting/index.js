// Feature meting (alleen met flags.meten, om te testen): de opstartmeting bekijken en delen, via Instellingen.
// Het meten zelf zit in core/meting en start in main.js.
import './style.css';
import { flags } from '../../flags.js';
import { addTexts, t } from '../../core/i18n/index.js';
import { registerSheet } from '../../core/router.js';
import { show } from '../../core/sheets.js';
import { registerActions } from '../../core/actions.js';
import { toast } from '../../core/toast.js';
import { registerSettingsPart } from '../instellingen/logic.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { metingBlok, drawMeting } from './screen.js';
import { deelMetingen } from './logic.js';

addTexts('nl', nl, 'meting'); addTexts('en', en, 'meting');
if (flags.meten) {
  registerSettingsPart('acties', metingBlok);
  registerSheet('meting', drawMeting);
  registerActions({
    meting: () => show({ k: 'meting' }),
    async metingDelen() {
      const r = await deelMetingen();
      if (r === 'gekopieerd') toast(t('meting.gekopieerd')); else if (r === 'mislukt') toast(t('meting.delenMislukt'));
    }
  });
}
