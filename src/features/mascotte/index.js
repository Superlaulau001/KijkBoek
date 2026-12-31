// Feature mascotte: het maatje van de app (klapper of spoel). Staat uit met flags.mascotte.
// De motor zelf staat in src/ui/mascotte/ (laadt pas als er een poppetje op het scherm komt); schermen zetten
// hem neer met mascotte() uit ui/mascotte.js. Hier: de keuze in Instellingen, het keuzescherm bij de eerste start,
// de bewaarde voorkeur, de trilmomenten en (flags.mascottePlekken) de testplekken op Start en Profiel.
import './style.css';
import { flags } from '../../flags.js';
import { registerAttrs, registerActions } from '../../core/actions.js';
import { registerSheet } from '../../core/router.js';
import { show, closeSheet, stackSize } from '../../core/sheets.js';
import { store } from '../../core/store/index.js';
import { addTexts, t } from '../../core/i18n/index.js';
import { feedback } from '../../core/feedback/index.js';
import { registerInstelling } from '../instellingen/lijst.js';
import { registerSettingsPart } from '../instellingen/logic.js';
import { startMascottes, speel } from '../../ui/mascotte.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { kiesMaatje, volgKeuze, welkomNodig, welkomGezien, welkomKlaar } from './logic.js';
import { maatjeKiezer, drawKies, reageerOpCijfer, tikMaatje } from './screen.js';
import { bijZetten } from '../film/stars.js';
import { startDagGroet } from './groet.js';

addTexts('nl', nl, 'mascotte'); addTexts('en', en, 'mascotte');

/** Keuzescherm na het openingsscherm (dat staat ±2 s), alleen als er nog niets open is. */
function welkomNaIntro() {
  if (!welkomNodig()) return;
  setTimeout(() => { if (!stackSize()) { welkomGezien(); show({ k: 'maatje-kies' }, { fresh: true }) } },
    Math.max(0, 2500 - performance.now()));
}

if (flags.mascotte) {
  volgKeuze();
  startMascottes();
  registerSettingsPart('acties', maatjeKiezer);
  registerInstelling({ id: 'maatje', plek: 15, icoon: 'klapper', naam: () => t('mascotte.kop'), pagina: maatjeKiezer });
  registerSheet('maatje-kies', drawKies);
  bijZetten(reageerOpCijfer);          // filmscherm: het maatje naast de sterren leeft mee
  startDagGroet();                     // hooguit 1× per dag een groet bij het openen (flags.maatjeGroet)
  const uit = store.subscribe(e => { if (e.type === 'init') { uit(); welkomNaIntro() } });
  // trillen op het moment dat het gebeurt (de klep slaat dicht, landing na een sprong), niet aan het begin van de actie
  const MOMENTEN = { klap: () => feedback('mascotte-klap'), landing: () => feedback('mascotte-landing'), klapje: () => feedback('mascotte-klapje') };
  document.addEventListener('mascotte:moment', e => MOMENTEN[e.detail.naam]?.());
  registerAttrs({
    maatje(b, e, v) {
      if (!kiesMaatje(v)) return;
      b.parentElement.querySelectorAll('[data-maatje]').forEach(x => { const aan = x === b; x.classList.toggle('on', aan); x.setAttribute('aria-pressed', aan) });
      feedback('maatje-gekozen');
      speel(b.querySelector('[data-mascotte]'), 'hallo');
    },
    maatjeTik: tikMaatje
  });
  registerActions({ maatjeKlaar: () => { welkomKlaar(); closeSheet() } });
}
