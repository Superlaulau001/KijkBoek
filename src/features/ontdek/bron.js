// Waar de inhoud van Ontdek vandaan komt: echte makers (flags.ontdekNieuw) zodra er genoeg zijn. Zijn die er niet, dan een voorbeeld: bekende regisseurs
// (flags.ontdekBekend) of verzonnen makers (flags.ontdekDemo). Filmhuizen staan er alleen bij met flags.filmhuizen. Zonder bron: wacht.js of insturen.js.
import { flags } from '../../flags.js';
import * as demo from './demo/bron.js';
import * as echt from './echt-bron.js';
import * as bekend from './bekend/bron.js';

/** Met ontdekBekend zie je nooit de verzonnen makers, ook niet terwijl de regisseurs nog onderweg zijn: dan is er even geen bron. */
export const bron = () => (echt.klaar() ? echt : flags.ontdekBekend ? (bekend.klaar() ? bekend : null) : flags.ontdekDemo ? demo : null);
/** Komt er nog iets van internet? Dan staat er zolang wacht.js, en niet dat er nog niets is. */
export const onderweg = () => !bron() && bekend.komtNog();

const OPHALEN = [echt, bekend];
export const vanInternet = () => echt.echtAan() || bekend.bekendAan();
/** Ophalen als er nog niets is of als het te oud is: eerst de echte makers, en alleen als dat er niet genoeg zijn de regisseurs. */
export async function laad(anders) { await echt.laadAlsNodig(anders); if (!echt.klaar()) await bekend.laadAlsNodig(anders) }
/** Over zoveel ms mag het nog eens (nooit binnen een seconde), of 0: er ging niets mis. */
export const opnieuwOver = () => { const mis = OPHALEN.filter(b => b.misGing()); return mis.length && Math.max(1000, Math.min(...mis.map(b => b.nogWachten())) + 100) };
export const probeerWeer = () => OPHALEN.forEach(b => b.probeerWeer());
