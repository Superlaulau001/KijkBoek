// Wat er voor een week van de filmquiz nog moet gebeuren, en wat er nu nog kan. Alleen rekenwerk: q is een week uit core/gedeeld/quizbeheer.js, d de hele
// week ({week, vragen, spelers, prijzen}), nu de klok van de server. De server heeft het laatste woord (migratie 40 en 41); dit scherm zegt het van tevoren.
import { VRAGEN, eindVan } from '../quiz/klok.js';
import { nieuweTijden, plusDagen, tijdstip } from './tijd.js';

/** Het maximum bewaakt de server ook. Het minimum staat in de spelregels, en daar let alleen dit scherm op. */
export const MIN_FILMS = 5, MAX_FILMS = 8;
const UUR = 3_600_000, DAG = 24 * UUR;
/** Dan moeten de 15 vragen er staan. Zo niet, dan zegt de server de quiz zelf af. */
export const vragenVoor = q => q.startOp - UUR;

/** Een maand na de quiz haalt de server weg wie er meedeed (migratie 40). Dan weten we ook niet meer of er een winnaar was. */
export const isGewist = (q, nu) => nu >= q.sluitOp + 30 * DAG;

/** De week die bovenaan hoort: de eerste die nog niet voorbij is. Een overgeslagen week telt niet. */
export const weekVanNu = (weken, nu) => weken.find(q => nu < q.sluitOp && q.afgezegd !== 'overslaan') || null;

// ---------- na het verzetten ----------
/** Begint deze quiz op een ander moment dan woensdag om 20.00? */
export const isVerzet = q => q.startOp !== tijdstip(plusDagen(q.maandag, 2), '20:00');
/** Was een quiz al begonnen toen hij werd verzet, dan zagen de spelers een deel van de vragen al. Die tellen voor niemand mee, tot er nieuwe staan. → zoveel */
export const alGezien = (q, nu, d) => (d && nu < q.startOp ? d.vragen.filter(v => v.geschrapt).length : 0);
/** Zoveel vragen staan er echt klaar. */
export const vragenKlaar = (q, nu, d) => q.vragen - alGezien(q, nu, d);

// ---------- de prijs ----------
export const huidigePrijs = d => d?.prijzen[0] || null;   // de nieuwste staat vooraan; de andere zijn doorgegeven
/** Is de winnaar daarna uitgesloten of geschorst? Dan hoeft er niet gewacht te worden. */
export const winnaarEruit = d => d.spelers.some(s => s.gebruikersnaam === huidigePrijs(d)?.gebruikersnaam && (s.uitgesloten || s.geschorst));
/** Naar wie de kaartjes gaan als je ze doorgeeft, of null als er niemand meer is. */
export function volgendeWinnaar(d) {
  const al = new Set(d.prijzen.map(p => p.gebruikersnaam));
  return d.spelers.filter(s => s.plek && s.punten > 0 && !s.uitgesloten && !s.geschorst && !al.has(s.gebruikersnaam)).sort((a, b) => a.plek - b.plek)[0] || null;
}
/**
 * Hoe het na de uitslag met de kaartjes staat. zonder: er viel niets te winnen. invullen, ingevuld, gestuurd: zoals de server het zegt. door: ze kunnen naar
 * de volgende. stil en eruit: er is niemand meer om ze aan te geven, en de winnaar reageerde niet of doet niet meer mee. weg: ze zijn verstuurd, maar die
 * winnaar heeft geen account meer. geen: niemand won. gewist: te lang geleden om dat nog te weten. d = de hele week, als we die hebben.
 */
export function prijsStand(q, nu, d = null) {
  const stand = q.prijs?.stand; if (!q.kaartjes) return 'zonder';
  if (stand && stand !== 'voorbij') return stand;
  if (stand) return !d || volgendeWinnaar(d) ? 'door' : winnaarEruit(d) ? 'eruit' : 'stil';
  if (isGewist(q, nu)) return 'gewist';
  return d && volgendeWinnaar(d) ? 'weg' : 'geen';
}

// ---------- nog te doen ----------
/** De taken na de uitslag. Zonder d (de hele week) weten we alleen het grove: dan staat er geen dag bij. */
function prijsTaken(q, d, nu) {
  const stand = prijsStand(q, nu, d), dag = huidigePrijs(d)?.dag || null, uit = q.prijs?.wacht ? [{ wat: 'antwoorden', voor: null }] : [];
  if (stand === 'door') return [...uit, { wat: 'doorgeven', voor: null }];
  if (stand !== 'ingevuld') return uit;
  const voor = dag ? tijdstip(dag, '00:00') : null; return [...uit, { wat: 'kopen', voor, dag, laat: voor !== null && nu >= voor }];
}
/**
 * Wat er voor deze week nog moet, het eerste vooraan: [{wat, voor, laat?, dag?}]. voor = wanneer het klaar moet zijn (null: zo snel mogelijk).
 * laat: dat moment is al geweest, maar het kan nog. wat: films, vragen, nieuw (n vragen vervangen die de spelers al zagen), nakijken, antwoorden, doorgeven
 * of kopen.
 */
export function takenVan(q, nu, d = null) {
  if (q.afgezegd) return [];
  if (q.uitslag) return prijsTaken(q, d, nu);
  if (nu >= q.startOp) return nu >= eindVan(q) && nu < q.uitslagOp ? [{ wat: 'nakijken', voor: q.uitslagOp }] : [];
  const n = alGezien(q, nu, d);   // zonder nieuwe vragen gaat de quiz gewoon door, dus die kunnen tot de start
  return [
    ...(q.films.length < MIN_FILMS ? [{ wat: 'films', voor: q.filmsOp, laat: nu >= q.filmsOp }] : []),
    ...(q.vragen < VRAGEN ? [{ wat: 'vragen', voor: vragenVoor(q), laat: nu >= vragenVoor(q) }] : n ? [{ wat: 'nieuw', voor: q.startOp, n }] : [])
  ];
}
/** Alles over alle weken, het dringendste vooraan: [{q, wat, voor, …}]. Staat de quiz uit, dan telt een week waar niemand aan meedoet niet. */
export function alleTaken({ weken, aan }, nu, details = new Map()) {
  const telt = q => aan || q.uitslag || (nu >= q.openOp && q.bezet > 0);
  const rang = t => (t.voor === null || t.laat ? nu : t.wat === 'kopen' ? t.voor - 2 * DAG : t.voor);   // kaartjes koop je niet op de dag zelf
  return weken.filter(telt).flatMap(q => takenVan(q, nu, details.get(q.id)).map(t => ({ q, ...t }))).sort((a, b) => rang(a) - rang(b));
}

// ---------- wat kan er nu? ----------
/** Het genre, en of er iets te winnen valt: daar geven mensen zich voor op, dus daarna ligt het vast. */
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
/** Een afgezegde week toch laten doorgaan: 'door' (kan meteen), 'verzet' of 'vragen' (moet eerst), 'botst' (een andere week zit in de weg), of null (kan
 *  niet meer). minimum = zoveel mensen moeten er meedoen (een instelling van de server). */
export function terugWeg(q, nu, minimum, weken = []) {
  if (!q.afgezegd || q.afgezegd === 'te-weinig' || q.uitslag || nu >= q.sluitOp) return null;
  if (nu >= q.dichtOp && q.bezet < minimum) return null;   // aanmelden kan niet meer, dus de server zegt hem meteen weer af
  if (nu >= q.startOp) return 'verzet';
  if (inDeWeg(q, q.sluitOp, weken, nu)) return 'botst';
  return laatsteUur(q, nu) && q.vragen < VRAGEN ? 'vragen' : 'door';
}

// ---------- verzetten ----------
const andere = (q, weken) => weken.filter(x => x.id !== q.id && !x.afgezegd);
/** De week die in de weg zit als deze tot sluitOp loopt, of null (quiz_botst op de server). Er kan maar één groep tegelijk open zijn, en ging een latere week
 *  al open, dan komt een eerdere niet meer terug. */
export const inDeWeg = (q, sluitOp, weken, nu) => andere(q, weken).find(x => x.openOp < sluitOp && q.openOp < x.sluitOp)
  || weken.find(x => x.maandag > q.maandag && x.openOp <= nu && x.afgezegd !== 'overslaan') || null;
/** Hetzelfde, als de quiz op startOp begint. */
export const botstMet = (q, startOp, weken, nu) => inDeWeg(q, tijdenBij(q, startOp, weken).sluitOp, weken, nu);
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
  return botstMet(q, startOp, weken, nu) ? 'botst' : '';
}
