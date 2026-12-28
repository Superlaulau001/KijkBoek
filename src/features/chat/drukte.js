// Een grote groep rustig bijhouden (de quizgroep heeft tot 250 mensen). Bij elk bericht krijgt iedereen een seintje. Haalt elke telefoon dan meteen alles
// op, dan doen ze er samen honderden verzoeken per bericht. Daarom, vanaf DRUK.vanaf mensen (logic.js):
// - wacht een open gesprek 1 tot 3 seconden, bij iedereen anders, en haalt het in één keer op wat er intussen bij kwam;
// - komen de lijst en 'gelezen' samen, eens per 10 tot 15 seconden. Wie het gesprek niet open heeft, haalt alleen die lijst op.
// Je eigen bericht staat er meteen. In een kleine groep en bij een vriend verandert er niets.
import { isGroep } from '../../core/gedeeld/chat.js';

/** vanaf: met meer mensen dan dit is een groep groot. De rest is in ms, van–tot. berichten: zo lang wachten. lijst: zo lang tussen twee keer ophalen. terug: zo lang
 *  wachten als live na een storing weer staat, in elk gesprek. */
export const DRUK = { vanaf: 30, berichten: [1000, 3000], lijst: [10_000, 15_000], terug: [0, 5000] };
/** Zo oud mag de lijst zijn als er een groot gesprek open staat. Kwam het laatste seintje niet aan, dan staat het bericht er dus toch binnen een minuut. */
export const KIJK_MS = 45_000;
/** Zo lang doet een open gesprek het met alleen de nieuwe berichten. Daarna begint het ongemerkt opnieuw bij de nieuwste pagina, want ook het seintje dat iemand
 *  iets weghaalde kan wegraken. Dat kost geen verzoek extra. */
export const OPNIEUW_MS = 60_000;

/** Elke telefoon een ander moment. */
export const toeval = ([van, tot]) => van + Math.random() * (tot - van);
const wekkers = new Map();
/** fn() over 1 tot 3 seconden (keer: zoveel keer zo lang). Wordt er intussen nog eens om gevraagd, dan blijft het bij die ene keer. */
export function straks(naam, fn, keer = 1, tussen = DRUK.berichten) { if (!wekkers.has(naam)) wekkers.set(naam, setTimeout(() => { wekkers.delete(naam); fn() }, toeval(tussen) * keer)) }
export const stopStraks = () => { wekkers.forEach(w => clearTimeout(w)); wekkers.clear() };
/** info: wat we van een gesprek weten (soort, leden). */
export const isDruk = info => isGroep(info?.soort) && info.leden > DRUK.vanaf;

/** Van het open gesprek weten we al meer dan de lijst, want die komt pas straks weer: zet het nieuwste bericht dat we hebben in zijn rij. */
export function zetInRij(s, g) {
  const x = s.lijst?.find(r => r.id === g.id); let b = null;
  for (const m of g.berichten) if (m.volgnr != null) b = m;   // ze staan op volgorde; wat nog niet verstuurd is, staat onderaan
  if (!x || !b || b.volgnr <= (x.laatste?.volgnr || 0)) return;
  x.laatste = { ...b }; x.moment = b.moment; s.lijst.sort((a, c) => c.moment - a.moment);
}
