// De klok van de filmquiz: rekenwerk zonder scherm en zonder server. Alles hangt aan de tijden van een week (docs/ontwerp/quiz/techniek.md); wat je
// ziet volgt daaruit, dus niemand hoeft ergens op tijd iets aan of uit te zetten.
// De vaste maten staan ook in de database (migratie 38); test/quiz-klok.test.js bewaakt dat ze gelijk zijn. Verander je er een, dan gaat REGELS ook omhoog. Wie de
// app nog niet bijwerkte kan zich daarna niet meer opgeven ('oude-app'). Wie dat al deed, speelt nog wel met de oude maten: wanneer het dus mag, en in welke
// volgorde, staat in docs/quiz-live.md, 'Als er iets misgaat'.
/** Zoveel vragen, elke STAP ms een nieuwe. Je hebt TIJD ms om te antwoorden; de server rekent nog MARGE ms voor het internet. */
export const VRAGEN = 15, STAP = 15_000, TIJD = 10_000, MARGE = 1_000;
/** De versie van de spelregels. Veranderen die echt, dan gaat dit getal omhoog (ook in de database) en vraagt de app iedereen opnieuw om akkoord. */
export const REGELS = 1;
/** Zo lang voor de start kun je de zaal al in. */
export const ZAAL_OPEN = 15 * 60_000;

export const aantalVan = q => q.aantal ?? VRAGEN;
export const beginVan = (q, nr) => q.startOp + (nr - 1) * STAP;
/** Het einde van de laatste vraag: vanaf dan zie je je punten en kan de groep chatten. */
export const eindVan = q => beginVan(q, aantalVan(q) + 1);

/** Wat een goed antwoord na zoveel ms waard is: 150 als je er meteen bij bent, 100 op het laatste moment. */
export const puntenVoor = ms => 100 + Math.round(50 * (TIJD - Math.min(Math.max(ms, 0), TIJD)) / TIJD);

/** Waar een week is: straks, open, wacht, bezig, nakijken, uitslag, voorbij of afgezegd. */
export function faseVan(q, nu) {
  if (nu >= q.sluitOp) return 'voorbij';
  if (q.afgezegd) return 'afgezegd';
  if (nu < q.openOp) return 'straks';
  if (nu < q.dichtOp) return 'open';
  if (nu < q.startOp) return 'wacht';
  if (nu < eindVan(q)) return 'bezig';
  return nu < q.uitslagOp ? 'nakijken' : 'uitslag';
}

/**
 * Waar we in de quiz zijn: {deel, nr, over}. over = ms tot het volgende deel.
 * voor: nog niet begonnen. vraag: vraag nr staat open. uitkomst: de tijd is om, tot de volgende vraag. na: klaar.
 */
export function momentVan(q, nu) {
  if (nu < q.startOp) return { deel: 'voor', nr: 1, over: q.startOp - nu };
  const nr = Math.floor((nu - q.startOp) / STAP) + 1, aantal = aantalVan(q);
  if (nr > aantal) return { deel: 'na', nr: aantal, over: 0 };
  const verstreken = nu - beginVan(q, nr);
  return verstreken < TIJD ? { deel: 'vraag', nr, over: TIJD - verstreken } : { deel: 'uitkomst', nr, over: STAP - verstreken };
}

/** De eerstvolgende keer dat er in deze week iets verandert, of null als alles voorbij is. */
export function volgendeWissel(q, nu) {
  const tijden = q.afgezegd ? [q.sluitOp] : [q.openOp, q.dichtOp, q.filmsOp, q.startOp - ZAAL_OPEN, q.startOp, eindVan(q), q.uitslagOp, q.sluitOp];
  return tijden.filter(x => x > nu).sort((a, b) => a - b)[0] ?? null;
}

/** Ms → '2:41', of met uren '1:05:09'. Altijd naar boven afgerond, dus pas bij nul staat er 0:00. */
export function aftelTekst(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000)), twee = n => String(n).padStart(2, '0');
  const uren = Math.floor(s / 3600), min = Math.floor(s / 60) % 60;
  return uren ? `${uren}:${twee(min)}:${twee(s % 60)}` : `${min}:${twee(s % 60)}`;
}
