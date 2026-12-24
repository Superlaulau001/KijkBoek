// Wat er voor een week van de filmquiz nog moet gebeuren, en wat er nu nog kan. Alleen rekenwerk: q is een week uit core/gedeeld/quizbeheer.js, d de hele
// week ({week, vragen, spelers, prijzen}), nu de klok van de server. De server heeft het laatste woord (migratie 40 en 41); dit scherm zegt het van tevoren.
import { VRAGEN, eindVan } from '../quiz/klok.js';
import { nieuweTijden, tijdstip } from './tijd.js';

/** Het maximum bewaakt de server ook. Het minimum staat in de spelregels, en daar let alleen dit scherm op. */
export const MIN_FILMS = 5, MAX_FILMS = 8;
const UUR = 3_600_000, DAG = 24 * UUR;
/** Dan moeten de 15 vragen er staan. Zo niet, dan zegt de server de quiz zelf af. */
export const vragenVoor = q => q.startOp - UUR;

/** Een maand na de quiz haalt de server weg wie er meedeed (migratie 40). Dan weten we ook niet meer of er een winnaar was. */
export const isGewist = (q, nu) => nu >= q.sluitOp + 30 * DAG;

/** De week die bovenaan hoort: de eerste die nog niet voorbij is. Een overgeslagen week telt niet. */
export const weekVanNu = (weken, nu) => weken.find(q => nu < q.sluitOp && q.afgezegd !== 'overslaan') || null;

// ---------- de prijs ----------
export const huidigePrijs = d => d?.prijzen[0] || null;   // de nieuwste staat vooraan; de andere zijn doorgegeven
/** Is de winnaar daarna uitgesloten of geschorst? Dan hoeft er niet gewacht te worden. */
export const winnaarEruit = d => d.spelers.some(s => s.gebruikersnaam === huidigePrijs(d)?.gebruikersnaam && (s.uitgesloten || s.geschorst));
/** Naar wie de kaartjes gaan als je ze doorgeeft, of null als er niemand meer is. */
export function volgendeWinnaar(d) {
  const al = new Set(d.prijzen.map(p => p.gebruikersnaam));
  return d.spelers.filter(s => s.plek && s.punten > 0 && !s.uitgesloten && !s.geschorst && !al.has(s.gebruikersnaam)).sort((a, b) => a.plek - b.plek)[0] || null;
}
/** Kunnen de kaartjes nu naar de volgende? 'ja', of waarom niet: 'gestuurd', 'niemand', 'ingevuld' of 'wacht' (de winnaar heeft nog tijd). */
export function doorgeven(d) {
  const p = huidigePrijs(d);
  if (p?.stand === 'gestuurd') return 'gestuurd';
  if (!volgendeWinnaar(d)) return 'niemand';
  return !p || winnaarEruit(d) || p.stand === 'voorbij' ? 'ja' : p.stand === 'ingevuld' ? 'ingevuld' : 'wacht';
}

// ---------- nog te doen ----------
/** De taken na de uitslag. Zonder d (de hele week) weten we alleen het grove: dan staat er geen dag bij. */
function prijsTaken(q, d, nu) {
  const p = huidigePrijs(d), uit = q.prijs?.wacht ? [{ wat: 'antwoorden', voor: null }] : [];
  if (d ? doorgeven(d) === 'ja' : q.prijs?.stand === 'voorbij') return [...uit, { wat: 'doorgeven', voor: null }];
  if (q.prijs?.stand !== 'ingevuld' || (d && winnaarEruit(d))) return uit;
  const voor = p?.dag ? tijdstip(p.dag, '00:00') : null; return [...uit, { wat: 'kopen', voor, dag: p?.dag || null, laat: voor !== null && nu >= voor }];
}
/**
 * Wat er voor deze week nog moet, het eerste vooraan: [{wat, voor, laat?, dag?}]. voor = wanneer het klaar moet zijn (null: zo snel mogelijk).
 * laat: dat moment is al geweest, maar het kan nog. wat: films, vragen, nakijken, antwoorden, doorgeven of kopen.
 */
export function takenVan(q, nu, d = null) {
  if (q.afgezegd) return [];
  if (q.uitslag) return prijsTaken(q, d, nu);
  if (nu >= q.startOp) return nu >= eindVan(q) && nu < q.uitslagOp ? [{ wat: 'nakijken', voor: q.uitslagOp }] : [];
  return [
    ...(q.films.length < MIN_FILMS ? [{ wat: 'films', voor: q.filmsOp, laat: nu >= q.filmsOp }] : []),
    ...(q.vragen < VRAGEN ? [{ wat: 'vragen', voor: vragenVoor(q), laat: nu >= vragenVoor(q) }] : [])
  ];
}
/** Alles over alle weken, het dringendste vooraan: [{q, wat, voor, …}]. Staat de quiz uit, dan telt een week waar niemand aan meedoet niet. */
export function alleTaken({ weken, aan }, nu, details = new Map()) {
  const telt = q => aan || q.uitslag || (nu >= q.openOp && q.bezet > 0);
  const rang = t => (t.voor === null || t.laat ? nu : t.wat === 'kopen' ? t.voor - 2 * DAG : t.voor);   // kaartjes koop je niet op de dag zelf
  return weken.filter(telt).flatMap(q => takenVan(q, nu, details.get(q.id)).map(t => ({ q, ...t }))).sort((a, b) => rang(a) - rang(b));
}

// ---------- wat kan er nu? ----------
export const magGenre = (q, nu) => nu < q.openOp;
export const magKlaarzetten = (q, nu) => nu < q.startOp;
/** In het laatste uur moeten er altijd precies 15 vragen staan: een halve lijst neemt de server dan niet aan. */
export const laatsteUur = (q, nu) => nu >= vragenVoor(q) && nu < q.startOp;
export const magSchrappen = (q, nu) => nu >= q.startOp && !q.uitslag;
export const magAfzeggen = (q, nu) => !q.afgezegd && !q.uitslag && nu < q.uitslagOp;
export const magVerzetten = (q, nu) => !q.uitslag && !q.afgezegd && nu < q.uitslagOp;
/** Tot wanneer je een week die je nu afzegt nog gewoon kunt laten doorgaan. Zijn er te weinig aanmeldingen, dan tot het aanmelden dichtgaat: daarna komt er
 *  niemand meer bij. */
export const terugTot = (q, minimum) => (q.bezet >= minimum ? q.startOp : q.dichtOp);
/** Een afgezegde week toch laten doorgaan: 'door' (kan meteen), 'verzet' of 'vragen' (moet eerst), of null (kan niet meer). minimum = zoveel mensen
 *  moeten er meedoen (een instelling van de server). */
export function terugWeg(q, nu, minimum) {
  if (!q.afgezegd || q.afgezegd === 'te-weinig' || q.uitslag || nu >= q.sluitOp) return null;
  if (nu >= q.dichtOp && q.bezet < minimum) return null;   // aanmelden kan niet meer, dus de server zegt hem meteen weer af
  if (nu >= q.startOp) return 'verzet';
  return laatsteUur(q, nu) && q.vragen < VRAGEN ? 'vragen' : 'door';
}

// ---------- verzetten ----------
const andere = (q, weken) => weken.filter(x => x.id !== q.id && !x.afgezegd);
/** De week die in de weg zit als de quiz op startOp begint, of null: er kan maar één groep tegelijk open zijn. */
export function botstMet(q, startOp, weken) {
  const { sluitOp } = tijdenBij(q, startOp, weken); return andere(q, weken).find(x => x.openOp < sluitOp && q.openOp < x.sluitOp) || null;
}
/** De tijden die de server krijgt als de quiz op startOp begint. */
export const tijdenBij = (q, startOp, weken) => nieuweTijden(startOp, Math.min(...andere(q, weken).map(x => x.openOp).filter(ms => ms > q.openOp), Infinity));
/** Kan de quiz op dit moment beginnen? '' = ja. Anders: leeg, zelfde, voorbij, dicht (aanmelden kan dan nog), films, vragen of botst. */
export function keurStart(q, startOp, { nu, weken }) {
  if (!Number.isFinite(startOp)) return 'leeg';
  if (startOp === q.startOp && nu < startOp) return 'zelfde';
  if (startOp <= nu) return 'voorbij';
  if (startOp <= q.dichtOp) return 'dicht';
  if (startOp < q.filmsOp) return 'films';
  if (q.vragen < VRAGEN && startOp - UUR <= nu) return 'vragen';
  return botstMet(q, startOp, weken) ? 'botst' : '';
}
