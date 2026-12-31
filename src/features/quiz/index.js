// Feature quiz: de filmquiz van de week (docs/plan-quiz.md; hoe het in elkaar zit: docs/ontwerp/quiz/techniek.md). De kaart staat bij Vrienden, in het deel
// Groepen, en opent de quizpagina. Met flags.quiz de echte quiz, anders bij het voorbeeld van Vrienden de voorbeeldquiz (flags.quizDemo). Zie bron.js.
import { $ } from '../../core/dom.js';
import { genavigeerd, registerRoute, registerSheet } from '../../core/router.js';
import { registerActions, registerAttrs } from '../../core/actions.js';
import { keepTop, naar, registerSheetRefresh, topS } from '../../core/sheets.js';
import { bewaarBestand } from '../../core/share.js';
import { toast } from '../../core/toast.js';
import { feedback } from '../../core/feedback/index.js';
import { opOnline, opVoorgrond } from '../../core/levensloop.js';
import { opRustigMoment } from '../../core/rust.js';
import { isNative } from '../../core/platform.js';
import { bijUitloggen } from '../../core/sessie.js';
import { S } from '../../core/shell.js';
import { store } from '../../core/store/index.js';
import { addTexts, t } from '../../core/i18n/index.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { schakel } from '../../ui/beweeg/vak.js';
import { toonPagina } from '../account/screen.js';
import { opQuizSein } from '../chat/logic.js';
import { registerInstelling } from '../instellingen/lijst.js';
import { registerSettingsPart } from '../instellingen/logic.js';
import { inInstellingen } from '../instellingen/open.js';
import { afspraakVan, agendaTekst } from './agenda.js';
import { bron, opWijziging, quizAan, vergeet } from './bron.js';
import { herinner } from './herinner.js';
import { herinnerBlok } from './herinner-screen.js';
import { begin, zonderProfiel } from './leven.js';
import { beeldVan } from './logic.js';
import { drawQuiz } from './pagina-screen.js';
import './meedoen.js';
import { blijf, kies, oefenWeer, openSpel, sluitSpel, vraagSluiten } from './spelen.js';
import './style.css';
import './zaal.css';
import './pagina.css';
import './uitslag.css';
import './groot.css';
import './spel.css';
import './spel-groot.css';

addTexts('nl', nl, 'quiz'); addTexts('en', en, 'quiz');
bijUitloggen(() => { sluitSpel(); vergeet(); herinner.vergeet() });
registerSheet('quiz', drawQuiz, { account: 'vrienden', pad: 'quiz', van: () => (quizAan() ? { k: 'quiz' } : null), weg: () => !quizAan(), onder: ['sociaal', 'groepen'], titel: () => t('quiz.naam') });
registerSheetRefresh('quiz', keepTop);
function open() {
  if (!quizAan() || topS()?.k === 'quiz') return;
  // Zonder profiel zijn er nog geen delen. Maak je er op de quizpagina een, dan sta je daarna bij de kaart van de quiz, en niet bij Activiteiten
  if (S.tab === 'sociaal' && zonderProfiel()) { S.soc = 'groepen'; genavigeerd(); return queueMicrotask(() => naar({ k: 'quiz' })) }   // na elkaar: allebei een eigen adres
  naar({ k: 'quiz' });
}
registerRoute('quiz', open);   // een tik op een melding (main.js)

/** Wat er over de herinneringen in beeld staat opnieuw tekenen: de quizpagina of Instellingen. */
const tekenHerinner = () => { if (topS()?.k === 'quiz' || inInstellingen()) keepTop() };
async function zetHerinner(wat, wel) {
  const was = herinner.staat()[wat], r = await (wat === 'opgeven' ? herinner.zetOpgeven(wel) : herinner.zetMeedoen(wel));
  if (r === 'magNiet') { feedback('fout'); toast(t('quiz.herinner.magNiet')) } else if (wat === 'opgeven' && r === 'aan' && bron().voorbeeld) toast(t('quiz.herinner.voorbeeld'));
  tekenHerinner(); const nu = herinner.staat()[wat];
  if (nu !== was) schakel($(`#panel :is([data-quiz-meld="${wat}"], [data-act="quizHerinner"]) .qschuif`), nu);
}
registerActions({
  /** De quizpagina openen: van de kaart, uit de groepschat, of uit het voorbeeld. */
  quiz: open,
  quizOpnieuw() { bron().kijk({ opnieuw: true }) },
  /** Naar binnen, vanaf een kwartier voor de start. */
  quizSpeel() { const b = beeldVan(bron().stand(), bron().nu()); if (b.zaal) openSpel(b.q) },
  quizOefen: oefenWeer,
  quizSluit: vraagSluiten,
  quizBlijf: blijf,
  /** Van je punten naar het gesprek van de groep. */
  quizChat() { const b = beeldVan(bron().stand(), bron().nu()); sluitSpel(); if (b.q?.gesprek) naar({ k: 'gesprek', id: b.q.gesprek }) },
  quizRegels() { toonPagina('spelregels', t('quiz.regels')); genavigeerd() },
  /** 'Herinner me elke week' op de quizpagina, in de iOS-app. */
  quizHerinner: () => zetHerinner('opgeven', !herinner.staat().opgeven),
  /** In je agenda, op de website: de quiz als je meedoet, anders de volgende keer dat jij je kunt opgeven (agenda.js). */
  quizAgenda() {
    const a = afspraakVan(beeldVan(bron().stand(), bron().nu())); if (!a) return;
    const adres = location.protocol === 'https:' ? location.origin + '/quiz' : '';
    bewaarBestand(new Blob([agendaTekst(a, { adres })], { type: 'text/calendar;charset=utf-8' }), 'filmquiz.ics'); toast(t('quiz.agenda.klaar'));
  }
}, { account: 'vrienden' });
registerAttrs({ quizKies: (b, e, nr) => kies(+nr), quizMeld: (b, e, wat) => zetHerinner(wat, !herinner.staat()[wat]) }, { account: 'vrienden' });
registerSettingsPart('acties', herinnerBlok);
registerInstelling({
  id: 'meldingen', plek: 12, icoon: 'bel', account: 'vrienden', naam: () => t('quiz.herinner.regel'), teZien: () => !!herinnerBlok(), pagina: herinnerBlok,
  waarde() { const s = herinner.staat(); return t('quiz.herinner.' + ((s.opgeven || s.meedoen) && !s.magNiet ? 'aan' : 'uit')) }
});
begin();
opWijziging(herinner.bij);
if (isNative()) { const kijk = () => herinner.kijk().then(tekenHerinner); opRustigMoment(kijk, 3000); opVoorgrond(kijk); opOnline(kijk) }
opQuizSein(() => { if (quizAan()) bron().kijk({ opnieuw: true }) });   // verzet of afgezegd
// Snel raten en importeren vanaf de quizpagina: het aantal films dat je zag loopt meteen mee.
store.subscribe(e => { if ((e.type === 'films' || e.type === 'sync') && topS()?.k === 'quiz') keepTop() });
