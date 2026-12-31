// Wat er voor een week van de filmquiz nog moet gebeuren, en wat er nu nog kan. Alleen rekenwerk: q is een week uit core/gedeeld/quizbeheer.js, d de hele
// week ({week, vragen, spelers, prijzen}), nu de klok van de server. De server heeft het laatste woord (migratie 40 en 41); dit scherm zegt het van tevoren.
import { VRAGEN, eindVan } from '../quiz/klok.js';
import { inNederland, nieuweTijden, plusDagen, tijdstip } from './tijd.js';

/** Het maximum bewaakt de server ook. Het minimum staat in de spelregels, en daar let alleen dit scherm op. */
export const MIN_FILMS = 5, MAX_FILMS = 8;
const UUR = 3_600_000, DAG = 24 * UUR;
/** Dan moeten de 15 vragen er staan. Zo niet, dan zegt de server de quiz zelf af. */
export const vragenVoor = q => q.startOp - UUR;

/** Een maand na de quiz haalt de server weg wie er meedeed (migratie 41). Dan weten we ook niet meer of er een winnaar was. */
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
/** Hoeveel vragen de spelers al zagen als de quiz loopt of net klaar is: die vallen af als je hem nu verzet. null = dat weten we nog niet. */
export const valtAf = (q, nu, d) => (nu < q.startOp ? 0 : d ? d.vragen.filter(v => v.gezien).length : null);
/** Telt er nog een vraag mee als je de quiz nu verzet? Zo niet, dan zegt de server hem meteen weer af als hij binnen een uur begint. */
const blijftEr = (q, nu, d) => !d || d.vragen.some(v => !v.geschrapt && !(nu >= q.startOp && v.gezien));
/** Tot wanneer dat er 15 moeten zijn. Zagen de spelers er een paar, dan gaat de quiz met de rest gewoon door, en kunnen er tot de start nieuwe bij. Telt er
 *  geen enkele meer mee, dan zegt de server hem een uur ervoor af, net als wanneer er vragen ontbreken. */
export const vragenTot = (q, nu, d) => (alGezien(q, nu, d) && vragenKlaar(q, nu, d) ? q.startOp : vragenVoor(q));

// ---------- de prijs ----------
export const huidigePrijs = d => d?.prijzen[0] || null;   // de nieuwste staat vooraan; de andere zijn doorgegeven
/** Is de winnaar daarna uitgesloten of geschorst? Dan hoeft er niet gewacht te worden. */
export const winnaarEruit = d => d.spelers.some(s => s.gebruikersnaam === huidigePrijs(d)?.gebruikersnaam && (s.uitgesloten || s.geschorst));
/** Mogen er kaartjes naar de winnaar? Wie uitgesloten is krijgt er geen meer. Had die ze al, dan mogen er nog wel andere voor in de plaats komen. Vervallen =
 *  ze gingen al naar de volgende, en die heeft geen account meer: naar de eerste terug kan niet. */
export function magSturen(d) { const p = huidigePrijs(d); return p?.stand === 'gestuurd' || (!p?.vervallen && !winnaarEruit(d)) }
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
/** Gingen de kaartjes vanaf een ander toestel, dan kan een bericht van zo kort ervoor er ongezien tussen zijn gekomen: het sturen was dan al begonnen. */
const NET_ERVOOR = 10 * 60_000;
/** De berichten van een winnaar die nog op antwoord wachten, het oudste vooraan. stil: daar hoef je niets op te antwoorden (stil.js). Kaartjes zijn een
 *  antwoord op wat je las, want dat staat bij de knop (metBericht in prijs-screen.js). Gingen ze vanaf dit toestel, dan weten we precies wat dat was
 *  (aangekomen in prijs-actions.js), en blijft al het andere wachten. Anders is het wat er al stond, op het laatste moment na. Ook een bericht van Fillem
 *  kan stil zijn: je stuurde het van hier terwijl er net iets binnenkwam wat je nog niet zag (praten.js). */
export function openBerichten(p) {
  const uit = []; let vanaf = -Infinity;
  for (const b of [...p.berichten].reverse()) {
    if (b.vanFillem && b.stil) continue; if (b.kaart === 'kaartjes') { vanaf = Math.max(vanaf, b.moment - NET_ERVOOR); continue }
    if (b.vanFillem || b.stil || b.moment < vanaf) break;
    uit.unshift(b);
  }
  return uit;
}
/** De prijs van een winnaar die schreef en nog wacht op antwoord, of null. Dat kan ook iemand zijn van wie de kaartjes al naar de volgende gingen. */
export const schreef = d => d?.prijzen.find(p => openBerichten(p).length) || null;
/** De kaartjes die je net verstuurde (p.zending, zie prijs-actions.js) zijn nog 'onderweg', of het is 'mislukt'. null: er gaat niets. */
export const zendStand = d => { const z = huidigePrijs(d)?.zending; return !z ? null : z.bezig === 'zekerStuur' ? 'onderweg' : 'mislukt' };

// ---------- nog te doen ----------
/** De taken na de uitslag. Eerst hoe het gaat met de kaartjes die je net verstuurde, en wat een winnaar schreef: misschien wil hij iets anders. Wat er daarna
 *  nog moet (erna) staat er dan niet als taak bij, maar maakt die twee wel dringender. Zonder d (de hele week) weten we alleen het grove: dan staat er geen
 *  dag bij. */
function prijsTaken(q, d, nu) {
  const stand = prijsStand(q, nu, d), dag = huidigePrijs(d)?.dag || null, voor = dag ? tijdstip(dag, '00:00') : null;
  const taak = stand === 'door' ? { wat: 'doorgeven', voor: null } : stand === 'ingevuld' ? { wat: 'kopen', voor, dag, laat: voor !== null && nu >= voor } : null;
  const hoe = zendStand(d), eerst = [hoe && { wat: 'sturen', hoe }, (d ? schreef(d) : q.prijs?.wacht) && { wat: 'antwoorden' }].filter(Boolean);
  return eerst.length ? eerst.map(t => ({ ...t, voor: null, erna: taak })) : taak ? [taak] : [];
}
/**
 * Wat er voor deze week nog moet, het eerste vooraan: [{wat, voor, laat?, dag?, redden?, alles?}]. voor = wanneer het klaar moet zijn (null: zo snel mogelijk).
 * laat: dat moment is al geweest, maar het kan nog. redden: de server zegde de quiz af omdat de vragen er niet stonden, en tot de start kan hij nog doorgaan.
 * wat: films, vragen, nieuw (n vragen vervangen die de spelers al zagen; alles: dat zijn ze allemaal), hier en keuze (de vragen of de films staan er, maar op
 * dit toestel zijn ze anders), door (toch laten doorgaan), nakijken, sturen (kaartjes die je net verstuurde; hoe: zie zendStand), antwoorden, doorgeven of
 * kopen. hier en films = wat er van de vragen en de films alleen op dit toestel staat (alleenHier in vragen.js, filmsHier in films.js); een taak die
 * daarover gaat krijgt dat mee als hier.
 */
export function takenVan(q, nu, d = null, hier = null, films = null) {
  const n = alGezien(q, nu, d), alles = n > 0 && !vragenKlaar(q, nu, d);
  const vragen = { ...(q.vragen < VRAGEN ? { wat: 'vragen' } : { wat: 'nieuw', n, ...(alles && { alles }) }), ...(hier && { hier }) };
  const door = { wat: 'door', ...(hier && { hier }) };
  if (q.afgezegd === 'geen-vragen' && nu < q.startOp) return [{ ...(q.vragen < VRAGEN || alles ? vragen : door), voor: q.startOp, redden: true }];
  if (q.afgezegd) return [];
  if (q.uitslag) return prijsTaken(q, d, nu);
  if (nu >= q.startOp) return nu >= eindVan(q) && nu < q.uitslagOp ? [{ wat: 'nakijken', voor: q.uitslagOp }] : [];
  const tot = vragenTot(q, nu, d), laat = nu >= q.filmsOp, weinig = q.films.length < MIN_FILMS;
  const film = weinig ? { wat: 'films', voor: q.filmsOp, laat, ...(films && { hier: films }) }
    : films && { wat: 'keuze', voor: laat ? q.startOp : q.filmsOp, hier: films };
  const vraag = q.vragen < VRAGEN || n ? { ...vragen, voor: tot, laat: nu >= tot } : hier && { wat: 'hier', voor: q.startOp, hier };
  return [vraag, film].filter(Boolean).sort((a, b) => a.voor - b.voor);   // evenveel haast? Dan de vragen: de films zien de spelers dan al
}
/** Alles over alle weken, het dringendste vooraan: [{q, wat, voor, …}]. Staat de quiz uit, dan telt een week waar niemand aan meedoet niet. hier(week) en
 *  films(week) geven wat er van die week alleen op dit toestel staat (zie takenVan). */
export function alleTaken({ weken, aan }, nu, details = new Map(), hier = () => null, films = () => null) {
  const telt = q => aan || q.uitslag || (nu >= q.openOp && q.bezet > 0), overmorgen = tijdstip(plusDagen(inNederland(nu).dag, 2), '00:00');
  // Wat de winnaar wil gaat snel, maar wat vandaag of morgen klaar moet zijn gaat voor: anders gaat de quiz niet door omdat er een 'dank je wel' binnenkwam
  const rang = t => {
    if (t.redden) return nu - 1; if (t.laat) return nu;
    if (t.voor === null) return Math.min(overmorgen, t.erna ? rang(t.erna) : Infinity);
    return t.wat === 'kopen' ? Math.max(t.voor - 2 * DAG, Math.min(t.voor, overmorgen)) : t.voor;   // kaartjes koop je liefst twee dagen van tevoren
  };
  const van = q => takenVan(q, nu, details.get(q.id), hier(q.id), films(q.id)).map(t => ({ q, ...t }));
  return weken.filter(telt).flatMap(van).sort((a, b) => rang(a) - rang(b));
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
/** Is er al gekeken of er genoeg aanmeldingen zijn? Dat doet de server één keer, als het aanmelden dichtgaat; wie zich daarna afmeldt, verandert daar niets meer
 *  aan. Laat je een overgeslagen week toch doorgaan, dan telt hij opnieuw. */
const isGeteld = q => q.geteld && q.afgezegd !== 'overslaan';
/** Tot wanneer een afgezegde week, of een die je nu afzegt, nog gewoon kan doorgaan. Moet er nog geteld worden en zijn het er te weinig, dan tot het aanmelden
 *  dichtgaat: daarna komt er niemand meer bij. */
export const terugTot = (q, minimum) => (isGeteld(q) || q.bezet >= minimum ? q.startOp : q.dichtOp);
/** Een afgezegde week toch laten doorgaan: 'door' (kan meteen), 'verzet', 'vragen' of 'nieuw' (moet eerst; nieuw: de spelers zagen de oude vragen al), 'botst'
 *  (een andere week zit in de weg), of null (kan niet meer). minimum = zoveel mensen moeten er meedoen (een instelling van de server). */
export function terugWeg(q, nu, minimum, weken = [], d = null) {
  if (!q.afgezegd || q.afgezegd === 'te-weinig' || q.uitslag || nu >= q.sluitOp) return null;
  if (nu >= q.dichtOp && q.bezet < minimum && !isGeteld(q)) return null;   // aanmelden kan niet meer, dus de server zegt hem meteen weer af
  if (nu >= q.startOp) return 'verzet';
  if (inDeWeg(q, q.sluitOp, weken, nu)) return 'botst';
  return !laatsteUur(q, nu) ? 'door' : q.vragen < VRAGEN ? 'vragen' : vragenKlaar(q, nu, d) ? 'door' : 'nieuw';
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
/** Kan de quiz op dit moment beginnen? '' = ja. Anders: leeg, zelfde, voorbij, dicht (aanmelden kan dan nog), films, vragen, gezien (de spelers zagen ze
 *  allemaal al, en voor nieuwe is het dan te laat) of botst. d = de hele week. */
export function keurStart(q, startOp, { nu, weken, d = null }) {
  if (!Number.isFinite(startOp)) return 'leeg';
  if (startOp === q.startOp && nu < startOp) return 'zelfde';
  if (startOp <= nu) return 'voorbij';
  if (startOp <= q.dichtOp) return 'dicht';
  if (startOp < q.filmsOp) return 'films';
  if (startOp - UUR <= nu) { if (q.vragen < VRAGEN) return 'vragen'; if (!blijftEr(q, nu, d)) return 'gezien' }
  return botstMet(q, startOp, weken, nu) ? 'botst' : '';
}
