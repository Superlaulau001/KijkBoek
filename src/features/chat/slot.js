// De quizgroep gaat op een vast moment dicht (donderdag 23.59). Dat moment staat in de lijst met gesprekken, dus de app haalt hem er zelf uit: ook zonder
// internet, en zonder dat 250 telefoons het op dezelfde tel aan de server vragen. Vanaf dan haalt en stuurt de app daar ook niets meer op eigen houtje:
// de server zegt toch alleen nog 'niet-gevonden'.
import { nu, stand } from '../quiz/echt.js';

/** Is dit de groep van de quiz waar je aan meedoet? De quiz weet dat al voordat de groep opengaat, dus ook als hij nog niet in je lijst staat. */
export const isQuizgroep = id => { const gesprek = stand().quiz?.gesprek; return !!gesprek && gesprek === id };

/** Zo lang na sluitOp kan een antwoord dat al onderweg was de groep nog noemen. */
const ONDERWEG = 60_000;
/** Is hij van de server weg, en scheelde het volgens onze klok nog maar zo weinig? Dan ging hij dicht, en loopt dit toestel achter. */
export const BIJNA = 15 * 60_000;

/** Is deze quizgroep dicht? x = een rij uit de lijst, of wat we van het gesprek weten. eerder: zoveel ms ervoor telt ook al. */
export const isDicht = (x, eerder = 0) => !!x?.quiz?.sluitOp && x.quiz.sluitOp - eerder <= nu();

/** Een verse lijst: noemt de server een groep die volgens ons allang dicht is, dan loopt de klok van dit toestel voor. Dan geldt alleen wat de server zegt. */
export function geloofServer(lijst) { for (const x of lijst) if (isDicht(x, -ONDERWEG)) x.quiz = { ...x.quiz, sluitOp: null } }

let wekker = 0;
/** fn() op het moment dat een quizgroep uit deze lijst dichtgaat. */
export function wachtOpSlot(lijst, fn) {
  stopSlot(); const over = Math.min(...lijst.map(x => x.quiz?.sluitOp || Infinity).filter(ms => ms > nu())) - nu();
  if (over < Infinity) wekker = setTimeout(() => { fn(); wachtOpSlot(lijst, fn) }, over + 20);   // iets later: een wekker kan een tel te vroeg afgaan
}
export const stopSlot = () => clearTimeout(wekker);
