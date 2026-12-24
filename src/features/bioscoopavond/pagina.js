// De losse pagina /bioscoopavond (bioscoopavond.html): een proef met onze eigen filmspeler. Op een tablet of laptop zit je in de bioscoopzaal (zaal/), op
// een telefoon is er alleen de speler. Zie docs/plan-bioscoopavond.md, stap 2.
// Deze map hoort niet bij de app: hij staat niet in features/index.js en heeft een eigen build, alleen voor test.fillem.nl
// (tools/website.mjs). In de iOS-app zit hij niet; tools/check-regels.mjs (regel 11) bewaakt dat.
import '../../styles/tokens.css';
import '../../styles/base.css';
import '../../ui/ui.css';
import '../../styles/groot.css';
import './style.css';
import '../../core/groot.js';   // zet 'groot' op <html>: op een tablet of laptop staat het menu links, zoals in de app
import { zaalOpen } from '../../core/bioscoop.js';
import { listen } from '../../core/actions.js';
import { addTexts, applyPageTexts, t } from '../../core/i18n/index.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { bedien } from './actions.js';
import { paginaHtml } from './screen.js';
import { TESTFILM } from './testfilm.js';

addTexts('nl', nl, 'bioscoopavond'); addTexts('en', en, 'bioscoopavond');

const TELEFOON = 600;   // is de korte kant van het scherm smaller dan dit, dan is het een telefoon
function gewoneSpeler() { document.body.innerHTML = paginaHtml(TESTFILM); bedien(TESTFILM) }

if (zaalOpen()) {
  applyPageTexts();
  document.title = t('tab.bioscoop');
  listen();
  if (Math.min(screen.width, screen.height) < TELEFOON) gewoneSpeler();
  else import('./zaal/actions.js').then(m => m.openZaal(TESTFILM)).catch(e => { console.warn('De zaal kan hier niet, dus alleen de speler:', e); gewoneSpeler() });
} else location.replace('/');
