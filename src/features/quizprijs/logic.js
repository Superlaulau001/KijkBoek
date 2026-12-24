// De twee kaartjes van wie de filmquiz won, bij het gesprek met Fillem: hoe het ervoor staat, en op tijd opnieuw vragen. De gegevens zelf staan in
// quiz/bron.js (echt of het voorbeeld). Alles alleen in het geheugen en per account.
import { onthoudenAccount } from '../../core/auth/index.js';
import { titelVan } from '../../core/films.js';
import { fmtDatum } from '../../core/i18n/index.js';
import { refreshSheet, topS } from '../../core/sheets.js';
import { want } from '../../core/tmdb/meta.js';
import { zodraLos } from '../../core/vinger.js';
import { bron } from '../quiz/bron.js';
import { bron as vrienden } from '../vrienden/bron.js';

/** Zo lang geldt wat we ophaalden (ms). Kwam er intussen een bericht van Fillem bij, dan vragen we het meteen opnieuw. */
export const GELDIG = 60_000;

/** Iets dat bij één account hoort: met een ander account begint het weer leeg. → functie die het geeft; .weg() vergeet het. */
export function perAccount(leeg) {
  let van = '', st = null;
  const geef = () => { const wie = onthoudenAccount()?.id || ''; if (!st || van !== wie) { van = wie; st = leeg() } return st };
  geef.weg = () => { st = null };
  return geef;
}
const gehaald = perAccount(() => new Map());   // gesprek → {op, bericht, loopt, getikt}

const SCHERMEN = ['gesprek', 'quizKaartje'];
/** Het gesprek of het formulier bijwerken, als dat nu openstaat. */
const teken = () => { if (SCHERMEN.includes(topS()?.k)) refreshSheet() };
/** Idem, maar niet onder een vinger. */
export const hertekenen = () => zodraLos(teken);

/** Het nieuwste bericht van Fillem. Komt er een bij, dan kan er iets veranderd zijn: de kaartjes zijn er, of je mag opnieuw invullen. */
const nieuwste = gesprek => vrienden().gesprek(gesprek).berichten.filter(b => !b.van.jij).pop()?.id;

/** Ophalen als we nog niets hebben, of als het oud kan zijn. Mag bij elke keer tekenen: er loopt er hooguit één, en na een fout wacht hij ook. */
export function houdBij(gesprek, { getikt = false } = {}) {
  const lijst = gehaald(), h = lijst.get(gesprek), bericht = nieuwste(gesprek);
  if (h?.loopt || (h && !getikt && h.bericht === bericht && Date.now() - h.op < GELDIG)) return;
  const nu = { op: Date.now(), bericht, loopt: true, getikt }; lijst.set(gesprek, nu);
  bron().laadPrijs(gesprek).catch(e => console.error('Kaartje ophalen:', e)).then(() => { nu.loopt = false; hertekenen() });
}
/** Weer internet, of terug in de app: alles wat nu in beeld is opnieuw vragen. */
export function weer() { for (const h of gehaald().values()) h.op = 0; hertekenen() }

/**
 * Hoe het met de kaartjes van dit gesprek staat. → {stand, prijs, fout}
 * stand: 'laden', 'fout', 'weg' (er is geen prijs meer: een maand na de film ruimt de server hem op), en verder die van de server:
 * 'invullen', 'ingevuld', 'gestuurd' en 'voorbij'. Of de tijd om is beslist dus de server: de klok van een telefoon kan verkeerd staan.
 */
export function kaartStand(gesprek) {
  const { stand, prijs, fout } = bron().prijs(gesprek), h = gehaald().get(gesprek);
  if (prijs) return { stand: prijs.stand, prijs };
  if (stand !== 'fout' || (h?.loopt && h.getikt)) return { stand: 'laden' };
  return fout === 'niet-gevonden' ? { stand: 'weg' } : { stand: 'fout', fout };
}
/** Voorbij: was de tijd om in te vullen om? Zo niet, dan gingen de kaartjes naar iemand anders, of de beheerder sloot de winnaar uit. */
export const isTeLaat = p => !p.ingevuldOp && p.tot < bron().nu();
/** Is dit het nieuwste bericht met kaartjes? Stuurt de beheerder ze nog eens, dan gelden alleen de laatste. */
export const isNieuwste = (b, gesprek) => vrienden().gesprek(gesprek).berichten.filter(x => x.kaart === 'kaartjes').pop()?.id === b.id;
/** Staan de echte kaartjes al in dit gesprek? Dan weten we al vóór het laden hoe het kaartje eruit gaat zien. */
export const heeftKaartjes = gesprek => vrienden().gesprek(gesprek).berichten.some(x => x.kaart === 'kaartjes');

/** De titel van een film, of '' zolang we hem niet weten (dan wordt hij opgehaald, en tekent het scherm daarna opnieuw). */
export const filmTitel = id => { if (!id) return ''; want(id, false); return titelVan({ id }) };
const VOLUIT = { weekday: 'long', day: 'numeric', month: 'long' };
/** '2027-01-23' → 'zaterdag 23 januari' */
export const dagVoluit = dag => fmtDatum(Date.parse(dag), { ...VOLUIT, timeZone: 'UTC' });
/** De laatste dag om in te vullen: 'donderdag 21 januari'. De server rekent in Nederlandse tijd. */
export const totDag = ms => fmtDatum(ms, { ...VOLUIT, timeZone: 'Europe/Amsterdam' });

/** Bij uitloggen, en in de tests. */
export const vergeetStand = () => gehaald.weg();
