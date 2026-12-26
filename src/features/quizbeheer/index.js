// Feature quizbeheer (flags.quizBeheer): Laurens zet hier elke week de filmquiz klaar, kijkt hem na en stuurt de kaartjes. Alleen voor een beheerder; de
// server controleert dat bij elk verzoek zelf. Hoe de quiz in elkaar zit: docs/ontwerp/quiz/techniek.md. Vragen laten maken: docs/quizvragen-maken.md.
// Het is veel code, en bijna niemand heeft hem nodig. Daarom staat hier alleen het begin: de rest (alles.js) komt erbij als een beheerder Instellingen opent,
// of als hier nog vragen of films staan die naar de server moeten (toestel.js).
import { flags } from '../../flags.js';
import { opOnline, opVoorgrond } from '../../core/levensloop.js';
import { opRustigMoment } from '../../core/rust.js';
import { bijWachten } from '../../core/wachten.js';
import { keepTop, topS } from '../../core/sheets.js';
import { zodraLos } from '../../core/vinger.js';
import { isBeheerder } from '../beheer/logic.js';
import { registerSettingsPart } from '../instellingen/logic.js';
import { nogHier } from './toestel.js';

let alles = null, laadt = null;
const teken = () => { if (topS()?.k === 'settings') keepTop() };
/** Zodra er geen vinger op het scherm ligt: anders verdwijnt de knop die je net indrukt. */
const herteken = () => zodraLos(teken);
/** Lukt het niet (geen internet), dan opnieuw bij de volgende keer dat Instellingen tekent. */
const haal = () => laadt ||= import('./alles.js').then(m => { alles = m; herteken() }, e => console.warn('Het quizbeheer laden mislukt:', e))
  .finally(() => { laadt = null });
registerSettingsPart('acties', () => {
  if (alles) return alles.quizBlok();
  if (!laadt && flags.quizBeheer && isBeheerder(herteken)) haal();
  return '';
});

/** Staat er nog iets alleen op dit toestel, dan gaat dat vanzelf: kort na het openen van de app, zodra er weer internet is, na het inloggen en voordat je
 *  uitlogt. */
async function alsnog() { if (!flags.quizBeheer || !nogHier()) return; if (!alles) await haal(); await alles?.allesAlsnog() }
opRustigMoment(alsnog, 3000);
for (const op of [opOnline, opVoorgrond]) op(() => { if (!alles) alsnog() });   // daarna let alles.js daar zelf op
bijWachten({ tel: () => (flags.quizBeheer ? nogHier() : 0), stuur: alsnog, waarom: () => alles?.waaromHier() });
