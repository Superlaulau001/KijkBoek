// Feature reviews (fase 2, blok S4, flags.reviews samen met flags.vrienden): openbare reviews.
// - De keuze 'Openbare review' / 'Alleen voor mij' staat onder het reviewveld van het filmscherm (features/film).
// - Reviews van anderen staan in de sheet 'reviews' van de film, na je eigen (features/film/reviews.js).
// - De eenmalige vraag over je bestaande reviews staat bovenaan de Vrienden-tab (features/vrienden/screen.js).
// Hier: teksten, stijl en de knoppen van de vraag. Rekenen en ophalen: logic.js; tekenen: screen.js.
import { registerActions } from '../../core/actions.js';
import { addTexts, t } from '../../core/i18n/index.js';
import { feedback } from '../../core/feedback/index.js';
import { toast } from '../../core/toast.js';
import { render } from '../../core/shell.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { beantwoordVraag, vraagBezig, vergeetAlles } from './logic.js';
import { bijUitloggen } from '../../core/sessie.js';
import './style.css';

addTexts('nl', nl, 'reviews'); addTexts('en', en, 'reviews');
bijUitloggen(vergeetAlles);

async function antwoord(ja) {
  if (vraagBezig()) return;
  const bezig = beantwoordVraag(ja); render();   // de kaart toont de knoppen nu uit
  const r = await bezig; render();
  if (r.fout) { feedback('fout'); toast(t('reviews.vraag.fout')); return }
  toast(ja ? t('reviews.vraag.klaarJa', { n: r.n }) : t('reviews.vraag.klaarNee'));
}

registerActions({ rvVraagJa: () => antwoord(true), rvVraagNee: () => antwoord(false) }, { account: 'vrienden' });
