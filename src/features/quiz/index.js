// Feature quiz: de filmquiz van de week (docs/plan-quiz.md; hoe het in elkaar zit: docs/ontwerp/quiz/techniek.md). De kaart staat bij Vrienden, in het deel
// Groepen, en opent de quizpagina. Met flags.quiz de echte quiz, anders bij het voorbeeld van Vrienden de voorbeeldquiz (flags.quizDemo). Zie bron.js.
import { registerSheet } from '../../core/router.js';
import { registerActions } from '../../core/actions.js';
import { keepTop, registerSheetRefresh, show, topS } from '../../core/sheets.js';
import { bijUitloggen } from '../../core/sessie.js';
import { store } from '../../core/store/index.js';
import { addTexts, t } from '../../core/i18n/index.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { opQuizSein } from '../chat/logic.js';
import { bron, quizAan, vergeet } from './bron.js';
import { begin } from './leven.js';
import { drawQuiz } from './pagina-screen.js';
import './style.css';

addTexts('nl', nl, 'quiz'); addTexts('en', en, 'quiz');
bijUitloggen(vergeet);
registerSheet('quiz', drawQuiz, { account: 'vrienden', pad: 'quiz', van: () => (quizAan() ? { k: 'quiz' } : null), weg: () => !quizAan(), onder: ['sociaal', 'groepen'], titel: () => t('quiz.naam') });
registerSheetRefresh('quiz', keepTop);
registerActions({
  /** De quizpagina openen: van de kaart, uit de groepschat, of uit het voorbeeld. */
  quiz() { if (quizAan() && topS()?.k !== 'quiz') show({ k: 'quiz' }) },
  quizOpnieuw() { bron().kijk({ opnieuw: true }) }
}, { account: 'vrienden' });
begin();
opQuizSein(() => { if (quizAan()) bron().kijk({ opnieuw: true }) });   // verzet of afgezegd
// Snel raten en importeren vanaf de quizpagina: het aantal films dat je zag loopt meteen mee.
store.subscribe(e => { if ((e.type === 'films' || e.type === 'sync') && topS()?.k === 'quiz') keepTop() });
