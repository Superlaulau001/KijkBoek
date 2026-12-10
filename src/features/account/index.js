// Feature account (fase 1, flags.accounts): de inlogpoort (#poort) en het stuk 'Account' in Instellingen.
// De sessie zelf (inloggen, sync, uitloggen) staat in core/sessie.js; deze feature is alleen het gezicht ervan.
import './style.css';
import { flags } from '../../flags.js';
import { $ } from '../../core/dom.js';
import { registerActions, registerAttrs } from '../../core/actions.js';
import { addTexts, t } from '../../core/i18n/index.js';
import { opPoort } from '../../core/sessie.js';
import { topS, drawTop, closeSheet } from '../../core/sheets.js';
import { feedback } from '../../core/feedback/index.js';
import { registerSettingsPart } from '../instellingen/logic.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { P, SCHERMEN, verstuur, stuurOpnieuw, uitloggen } from './logic.js';
import { tekenPoort, sluitPoort, formulier, zetFout, zetMelding, zetBezig, accountBlok, toonPrivacy, sluitPrivacy } from './screen.js';

addTexts('nl', nl, 'account'); addTexts('en', en, 'account');

let bezigUit = false;
function naarScherm(s) { if (SCHERMEN.includes(s)) { P.scherm = s; tekenPoort() } }

async function opVersturen(e) {
  e.preventDefault();
  if (P.bezig) return;
  zetFout(null); zetBezig(true);
  let r;
  try { r = await verstuur(P.scherm, formulier()) } catch (err) { console.error(err); r = { fout: 'onbekend' } }
  zetBezig(false);
  if (r.herteken) tekenPoort();
  if (r.fout) { feedback('fout'); return zetFout(r.fout) }
  if (r.naar) return naarScherm(r.naar);
  if (r.klaar) { feedback('ingelogd'); P.scherm = 'inloggen'; sluitPoort() }
}

if (flags.accounts) {
  opPoort(() => { closeSheet(); P.scherm = 'inloggen'; tekenPoort() });
  // Enter/Ga op het toetsenbord en de hoofdknop: allebei een 'submit' van het formulier
  $('#poort').addEventListener('submit', opVersturen);
  registerAttrs({ poort: (b, e, v) => naarScherm(v) });
  registerActions({
    async poortOpnieuw() {
      const r = await stuurOpnieuw(P.scherm);
      if (r.fout) zetFout(r.fout); else zetMelding(t('account.opnieuwGestuurd'));
    },
    poortPrivacy: toonPrivacy,
    poortPrivacyDicht: sluitPrivacy,
    async uitloggen() {
      if (bezigUit) return;   // twee keer tikken: één keer uitloggen
      const desc = topS(), toch = !!(desc && desc.uitWaarschuwing);
      bezigUit = true;
      try {
        P.email = '';   // gedeelde telefoon: het adres niet laten staan in de poort
        const r = await uitloggen({ toch });
        if (r.nietVerstuurd) { desc.uitWaarschuwing = r.nietVerstuurd; drawTop(); return }
        if (desc) desc.uitWaarschuwing = 0;
      } finally { bezigUit = false }
    }
  });
  registerSettingsPart('acties', accountBlok);
}
