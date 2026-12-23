// De losse pagina /bioscoopavond (bioscoopavond.html): een proef met onze eigen filmspeler. Zie docs/plan-bioscoopavond.md, stap 2.
// Deze map hoort niet bij de app: hij staat niet in features/index.js en komt in geen enkele build. tools/check-regels.mjs (regel 11) bewaakt dat.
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

if (zaalOpen()) {
  applyPageTexts();
  document.title = t('tab.bioscoop');
  document.body.innerHTML = paginaHtml(TESTFILM);
  listen();
  bedien(TESTFILM);
} else location.replace('/');
