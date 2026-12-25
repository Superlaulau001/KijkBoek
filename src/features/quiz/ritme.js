// Wanneer de app weer bij de server kijkt hoe de quiz ervoor staat: na elk moment van de week, en daartussen alleen zolang iemand ernaar kijkt.
// Altijd met wat toeval erbij: 250 telefoons mogen niet allemaal op dezelfde tel komen. Rekenwerk; het ophalen doet echt.js.
import { eindVan, faseVan } from './klok.js';

/** Om de hoeveel ms, zolang er iets kan veranderen terwijl je kijkt. pagina: de quizpagina. lijst: de kaart bij Groepen. zaal: wachten op de start. */
const TUSSEN = { open: { pagina: 20_000, lijst: 60_000 }, wacht: { zaal: 15_000 } };
/** Is wat we hebben ouder, dan halen we het bij het openen eerst opnieuw op. */
export const VERS_MS = 60_000;

/**
 * De momenten waarop er op de server iets verandert: [tijd, zo lang mag het daarna hooguit duren]. De uitslag rekent de server uit zodra de eerste erom
 * vraagt, dus die spreiden we het meest. Als de groep opengaat, telt juist elke seconde.
 */
function momenten(stand) {
  const q = stand.quiz, uit = stand.volgende.map(v => [v.openOp, 2000]);
  // een uur voor de start zegt de server hem af als de vragen er dan niet zijn
  if (q) uit.push([q.dichtOp, 15_000], [q.filmsOp, 20_000], [q.startOp - 60 * 60_000, 20_000], [eindVan(q), 5000], [q.uitslagOp, 20_000], [q.sluitOp, 30_000]);
  return uit;
}

/**
 * Over hoeveel ms halen we de stand weer op? null = niet vanzelf: er kijkt niemand, of er komt niets meer.
 * stand.nu = hoe laat het op de server was toen we hem ophaalden: wat daarna gebeurde, weten we nog niet.
 */
export function totKijk(stand, nu, waar, toeval = Math.random) {
  if (!waar) return null;
  const over = momenten(stand).filter(([op]) => op > stand.nu).map(([op, spreid]) => Math.max(0, op + toeval() * spreid - nu));
  const steeds = stand.quiz && TUSSEN[faseVan(stand.quiz, nu)]?.[waar];
  if (steeds) over.push(Math.max(0, stand.nu + steeds * (0.8 + 0.4 * toeval()) - nu));
  return over.length ? Math.min(...over) : null;
}

/** Klopt wat we hebben misschien niet meer? Dan eerst ophalen, bij het openen of als je terugkomt in de app. */
export const isOud = (stand, nu) => !stand || nu - stand.nu > VERS_MS || momenten(stand).some(([op]) => op > stand.nu && op <= nu);
