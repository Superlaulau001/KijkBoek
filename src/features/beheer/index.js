// Feature beheer (fase 2, blok S6c, flags.melden): meldingen afhandelen, alleen voor beheerders. Het blok 'Beheer' in
// Instellingen en de sheet 'beheer'. Elke keuze is één tik (schorsen vraagt nog één keer 'zeker?'). De server
// controleert bij elke aanroep of je beheerder bent. Rekenen en ophalen: logic.js; tekenen: screen.js.
import { registerSheet } from '../../core/router.js';
import { registerActions, registerAttrs } from '../../core/actions.js';
import { show, topS, keepTop } from '../../core/sheets.js';
import { addTexts, t } from '../../core/i18n/index.js';
import { feedback } from '../../core/feedback/index.js';
import { toast } from '../../core/toast.js';
import { registerSettingsPart } from '../instellingen/logic.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { besluit, besluitOverzicht, laadMeldingen, laadOverzicht, vergeetBeheer } from './logic.js';
import { bijUitloggen } from '../../core/sessie.js';
import { beheerBlok, drawBeheer, hertekenBeheer, foutTekst } from './screen.js';
import './style.css';

addTexts('nl', nl, 'beheer'); addTexts('en', en, 'beheer');
bijUitloggen(vergeetBeheer);
registerSheet('beheer', drawBeheer);
registerSettingsPart('acties', beheerBlok);

registerActions({
  beheerOpen: () => show({ k: 'beheer' }),
  beheerVernieuw() { laadMeldingen(hertekenBeheer); laadOverzicht(hertekenBeheer); keepTop() },
  beheerAnnuleer() { const d = topS(); if (d && d.k === 'beheer') { d.zeker = null; keepTop() } }
}, { account: 'profiel' });

registerAttrs({
  async beheer(b, e, wat) {
    const d = topS(); if (!d || d.k !== 'beheer') return;
    const k = b.dataset.beheerK;
    if (wat === 'schorsen' && d.zeker !== k) { d.zeker = k; keepTop(); return }   // eerst 'zeker?'
    d.zeker = null;
    const r = await besluit(k, wat, hertekenBeheer);
    if (r.fout) { feedback('fout'); toast(foutTekst(r.fout)); return }
    feedback('beheer-besluit'); toast(t('beheer.klaar'));
  },
  // uit het overzicht 'Geschorst en verborgen': opheffen of terugzetten (één tik: het maakt iets weer zichtbaar)
  async beheerO(b, e, wat) {
    const d = topS(); if (!d || d.k !== 'beheer') return;
    const r = await besluitOverzicht(b.dataset.beheerK, wat, hertekenBeheer);
    if (r.fout) { feedback('fout'); toast(foutTekst(r.fout)); return }
    feedback('beheer-besluit'); toast(t('beheer.klaar'));
  }
}, { account: 'profiel' });
