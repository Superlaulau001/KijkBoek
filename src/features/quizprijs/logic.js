// De twee kaartjes van wie de filmquiz won, bij het gesprek met Fillem: hoe het ervoor staat, en op tijd opnieuw vragen. De gegevens zelf staan in
// quiz/bron.js (echt of het voorbeeld) en blijven er ook als de quiz zelf uit staat. Alles alleen in het geheugen en per account.
import { onthoudenAccount } from '../../core/auth/index.js';
import { titelVan } from '../../core/films.js';
import { fmtDatum } from '../../core/i18n/index.js';
import { refreshSheet, topS } from '../../core/sheets.js';
import { want } from '../../core/tmdb/meta.js';
import { zodraLos } from '../../core/vinger.js';
import { prijsBron as bron } from '../quiz/bron.js';
import { bron as vrienden } from '../vrienden/bron.js';

/** Zo lang geldt wat we ophaalden (ms), en zo lang wachten we na een fout. Kwam er intussen een bericht van Fillem bij, dan vragen we het meteen opnieuw. */
export const GELDIG = 60_000, NA_FOUT = 10_000;

/** Zo lang (ms) telt een tik nog niet nadat iets in beeld kwam: het is dan de tweede van een dubbele tik, voor wat er eerst stond. */
export const TE_VROEG = 300;

/** Iets dat bij één account hoort: met een ander account begint het weer leeg. → functie die het geeft; .weg() vergeet het. */
export function perAccount(leeg) {
  let van = '', st = null;
  const geef = () => { const wie = onthoudenAccount()?.id || ''; if (!st || van !== wie) { van = wie; st = leeg() } return st };
  geef.weg = () => { st = null };
  return geef;
}
/** gesprek → {vanaf: dan mag het weer (ms), bericht: het nieuwste van Fillem toen we het vroegen, bij: het nieuwste bericht met kaartjes dat zeker verwerkt is,
 *  loopt: het verzoek dat nu onderweg is, nog: vraag het daarna nog eens, getikt: je vroeg er zelf om, weg: de server heeft deze prijs niet meer} */
const gehaald = perAccount(() => new Map());

const SCHERMEN = ['gesprek', 'quizKaartje'];
/** Het gesprek of het formulier bijwerken, als dat nu openstaat. */
const teken = () => { if (SCHERMEN.includes(topS()?.k)) refreshSheet() };
/** Idem, maar niet onder een vinger. */
export const hertekenen = () => zodraLos(teken);

const laatste = (gesprek, telt) => vrienden().gesprek(gesprek).berichten.filter(telt).pop()?.id;
/** Het nieuwste bericht van Fillem. Komt er een bij, dan kan er iets veranderd zijn: de kaartjes zijn er, of je mag opnieuw invullen. */
const nieuwste = gesprek => laatste(gesprek, b => !b.van.jij);
const metKaartjes = gesprek => laatste(gesprek, b => b.kaart === 'kaartjes');

/** Nu vragen hoe het staat. Loopt er al een, dan is het die. → {ok, prijs} of {fout} */
function vraag(gesprek, getikt) {
  const lijst = gehaald(), h = lijst.get(gesprek); if (h?.loopt) { h.getikt ||= getikt; return h.loopt }
  const nu = { ...h, bericht: nieuwste(gesprek), nog: false, getikt }, kaartjes = metKaartjes(gesprek); lijst.set(gesprek, nu);
  nu.loopt = bron().laadPrijs(gesprek).catch(e => { console.error('Kaartje ophalen:', e); return { fout: 'onbekend' } }).then(r => {
    const weg = r.fout === 'niet-gevonden';
    nu.loopt = null; nu.vanaf = nu.nog ? 0 : Date.now() + (r.fout && !weg ? NA_FOUT : GELDIG);
    if (!r.fout) { nu.bij = kaartjes; nu.weg = false } else if (weg) nu.weg = true;
    hertekenen(); return r;
  });
  return nu.loopt;
}
/** Ophalen als we nog niets hebben, of als het oud kan zijn. Mag bij elke keer tekenen: er loopt er hooguit één, en na een fout wacht hij ook. */
export function houdBij(gesprek, { getikt = false } = {}) {
  const h = gehaald().get(gesprek); if (getikt || !h || (!h.loopt && (h.bericht !== nieuwste(gesprek) || Date.now() >= h.vanaf))) vraag(gesprek, getikt);
}
const verouder = h => { h.vanaf = 0; h.nog = true };
/** Weer internet, of terug in de app: alles wat nu in beeld is opnieuw vragen. */
export function weer() { for (const h of gehaald().values()) verouder(h); hertekenen() }
/** Je kaartje is verstuurd. Was er nog een vraag onderweg, dan kan dat antwoord van ervoor zijn: vraag het daarna nog eens. */
export function naVersturen(gesprek) { const h = gehaald().get(gesprek); if (h?.loopt) verouder(h) }

/**
 * De prijs, zeker met de kaartjes van het nieuwste bericht erin. Weten we dat nog niet (het ophalen loopt nog, of het mislukte), dan vragen we het eerst. De
 * beheerder kan andere kaartjes hebben gestuurd, en met de oude sta je voor niets bij de deur. opnieuw: hoe dan ook vragen. → {prijs} of {fout}
 */
export async function prijsBij(gesprek, { opnieuw = false } = {}) {
  const lijst = gehaald(), bij = () => (lijst.get(gesprek)?.bij === metKaartjes(gesprek) ? bron().prijs(gesprek).prijs : null);
  if (!opnieuw && bij()) return { prijs: bij() };
  for (let keer = 0; keer < 2; keer++) {   // het eerste antwoord kan op een vraag zijn van vóór dat bericht
    const r = await vraag(gesprek, true); if (r.fout) return { fout: r.fout };
    if (bij()) return { prijs: bij() };
  }
  return { fout: 'onbekend' };
}

/**
 * Hoe het met de kaartjes van dit gesprek staat. → {stand, prijs, fout}
 * stand: 'laden', 'fout', 'weg' (er is geen prijs meer: een maand na de film ruimt de server hem op), en verder die van de server:
 * 'invullen', 'ingevuld', 'gestuurd' en 'voorbij'. Of de tijd om is beslist dus de server: de klok van een telefoon kan verkeerd staan.
 */
export function kaartStand(gesprek) {
  const { stand, prijs, fout } = bron().prijs(gesprek), h = gehaald().get(gesprek);
  if (h?.weg) return { stand: 'weg' };
  if (prijs) return { stand: prijs.stand, prijs };
  return stand !== 'fout' || (h?.loopt && h.getikt) ? { stand: 'laden' } : { stand: 'fout', fout };
}
/** Voorbij: was de tijd om in te vullen om? Zo niet, dan gingen de kaartjes naar iemand anders, of de beheerder sloot de winnaar uit. */
export const isTeLaat = p => !p.ingevuldOp && p.tot < bron().nu();
/** Is dit het nieuwste bericht met kaartjes? Stuurt de beheerder ze nog eens, dan gelden alleen de laatste. */
export const isNieuwste = (b, gesprek) => metKaartjes(gesprek) === b.id;
/** Staan de echte kaartjes al in dit gesprek? Dan weten we al vóór het laden hoe het kaartje eruit gaat zien. */
export const heeftKaartjes = gesprek => !!metKaartjes(gesprek);

/** De titel van een film, of '' zolang we hem niet weten (dan wordt hij opgehaald, en tekent het scherm daarna opnieuw). */
export const filmTitel = id => { if (!id) return ''; want(id, false); return titelVan({ id }) };
const VOLUIT = { weekday: 'long', day: 'numeric', month: 'long' };
/** '2027-01-23' → 'zaterdag 23 januari' */
export const dagVoluit = dag => fmtDatum(Date.parse(dag), { ...VOLUIT, timeZone: 'UTC' });
/** De laatste dag om in te vullen: 'donderdag 21 januari'. De server rekent in Nederlandse tijd. */
export const totDag = ms => fmtDatum(ms, { ...VOLUIT, timeZone: 'Europe/Amsterdam' });

/** Bij uitloggen, en in de tests. */
export const vergeetStand = () => gehaald.weg();
