// De klok van de server, geschat op dit toestel. Een telefoon loopt soms seconden voor of achter, en bij de filmquiz begint alles voor iedereen op
// hetzelfde moment. Bij elk antwoord met een tijd erin meten we het verschil. Hoe korter het verzoek onderweg was, hoe beter de meting: die telt dus.

/** Zoveel ms per seconde kan de klok van een toestel hooguit uit de pas lopen (in het echt veel minder). Zo wordt een goede meting langzaam minder waard: na tien
 *  minuten telt ook een die een kwart seconde langer onderweg was. Een echt trage bederft hem nooit. */
const VERLOOP = 0.2;

/** eigen(): de klok van het toestel. → {meet, nu, bekend} */
export function maakServerklok(eigen = Date.now) {
  let best = null;   // {verschil, reis, op}
  return {
    /** serverTijd: hoe laat het op de server was; van en tot: wanneer het verzoek wegging en terugkwam (klok van het toestel). */
    meet(serverTijd, van, tot = eigen()) {
      const reis = tot - van, verschil = serverTijd - (van + reis / 2);
      if (!Number.isFinite(verschil) || reis < 0) return;
      // Ligt hij verder van de vorige dan de reistijden kunnen verklaren, dan is de klok van het toestel zelf verzet: dan telt de oude meting niet meer.
      const verzet = best && Math.abs(verschil - best.verschil) > (reis + best.reis) / 2 + 50;
      // Een meting zit er hooguit een halve reis naast. Een nieuwe telt als hij minstens zo zeker is als de beste op dit moment nog is.
      if (!best || verzet || reis / 2 <= best.reis / 2 + VERLOOP * Math.max(0, tot - best.op) / 1000) best = { verschil, reis, op: tot };
    },
    /** Hoe laat het nu op de server is, in ms. Zonder meting: de klok van het toestel. */
    nu: () => eigen() + (best ? best.verschil : 0),
    bekend: () => !!best
  };
}
