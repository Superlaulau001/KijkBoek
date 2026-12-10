// Feature mascotte: het maatje van de app (klapper of spoel). Staat uit met flags.mascotte.
// De motor zelf staat in src/ui/mascotte/ (laadt pas als er een poppetje op het scherm komt); schermen zetten
// hem neer met mascotte() uit ui/mascotte.js. Hier: de keuze in Instellingen, de bewaarde voorkeur en de trilmomenten.
import './style.css';
import { flags } from '../../flags.js';
import { registerAttrs } from '../../core/actions.js';
import { addTexts } from '../../core/i18n/index.js';
import { feedback } from '../../core/feedback/index.js';
import { registerSettingsPart } from '../instellingen/logic.js';
import { startMascottes, speel } from '../../ui/mascotte.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { kiesMaatje, volgKeuze } from './logic.js';
import { maatjeKiezer } from './screen.js';

addTexts('nl', nl, 'mascotte'); addTexts('en', en, 'mascotte');

if (flags.mascotte) {
  volgKeuze();
  startMascottes();
  registerSettingsPart('acties', maatjeKiezer);
  // trillen op het moment dat het gebeurt (de klep slaat dicht, landing na een sprong), niet aan het begin van de actie
  const MOMENTEN = { klap: () => feedback('mascotte-klap'), landing: () => feedback('mascotte-landing'), klapje: () => feedback('mascotte-klapje') };
  document.addEventListener('mascotte:moment', e => MOMENTEN[e.detail.naam]?.());
  registerAttrs({
    maatje(b, e, v) {
      if (!kiesMaatje(v)) return;
      b.parentElement.querySelectorAll('[data-maatje]').forEach(x => { const aan = x === b; x.classList.toggle('on', aan); x.setAttribute('aria-pressed', aan) });
      feedback('maatje-gekozen');
      speel(b.querySelector('[data-mascotte]'), 'hallo');
    }
  });
}
