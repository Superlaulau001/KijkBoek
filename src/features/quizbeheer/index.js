// Feature quizbeheer (flags.quizBeheer): Laurens zet hier elke week de filmquiz klaar, kijkt hem na en stuurt de kaartjes. Alleen voor een beheerder; de
// server controleert dat bij elk verzoek zelf. Hoe de quiz in elkaar zit: docs/ontwerp/quiz/techniek.md. Vragen laten maken: docs/quizvragen-maken.md.
// Het is veel code, en bijna niemand heeft hem nodig. Daarom staat hier alleen het begin: de rest (alles.js) komt erbij als een beheerder Instellingen opent.
import { flags } from '../../flags.js';
import { keepTop, topS } from '../../core/sheets.js';
import { zodraLos } from '../../core/vinger.js';
import { isBeheerder } from '../beheer/logic.js';
import { registerSettingsPart } from '../instellingen/logic.js';

let blok = null, laadt = false;
const teken = () => { if (topS()?.k === 'settings') keepTop() };
/** Zodra er geen vinger op het scherm ligt: anders verdwijnt de knop die je net indrukt. */
const herteken = () => zodraLos(teken);
/** Lukt het niet (geen internet), dan opnieuw bij de volgende keer dat Instellingen tekent. */
async function haal() {
  laadt = true;
  try { blok = (await import('./alles.js')).quizBlok } catch (e) { console.warn('Het quizbeheer laden mislukt:', e); return } finally { laadt = false }
  herteken();
}
registerSettingsPart('acties', () => {
  if (blok) return blok();
  if (!laadt && flags.quizBeheer && isBeheerder(herteken)) haal();
  return '';
});
