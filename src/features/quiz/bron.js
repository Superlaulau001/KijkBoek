// Waar de filmquiz zijn gegevens vandaan haalt. Een scherm vraagt alles aan bron() en weet niet of dat het voorbeeld is of het echte.
// De vormen staan in docs/ontwerp/quiz/techniek.md.
import { flags } from '../../flags.js';
import { bron as vrienden } from '../vrienden/bron.js';
import * as demo from './demo/bron.js';
import * as echt from './echt.js';

/** De echte quiz draait op de echte Vrienden, chat en groepen. Zolang die nog het voorbeeld zijn, is er alleen de voorbeeldquiz. */
export const echtAan = () => { const v = vrienden(); return !!flags.quiz && !v.voorbeeld && v.kan().chat && v.kan().groepen };
export const demoAan = () => !!flags.quizDemo && !!vrienden().voorbeeld;
/** Is er een quiz in deze versie van de app? */
export const quizAan = () => echtAan() || demoAan();

export const bron = () => (echtAan() ? echt : demo);
/** Waar de kaartjes van een winnaar vandaan komen. Los van de vlag quiz: gaat de quiz met de noodrem uit, dan houdt wie al won zijn prijs. */
export const prijsBron = () => (vrienden().voorbeeld ? demo : echt);
/** fn() na elke verandering: teken dan je eigen stuk opnieuw. */
export const opWijziging = fn => { demo.opWijziging(fn); echt.opWijziging(fn) };
export const zetWaar = fn => echt.zetWaar(fn);
/** Alles vergeten bij uitloggen. */
export function vergeet() { demo.vergeet(); echt.vergeet() }
