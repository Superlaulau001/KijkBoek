// Wat jij typte en nog niet op de server staat. Dat hoort ook in de lijst met gesprekken, en het telt mee als je uitlogt: anders denk je dat het verstuurd is.
// Versturen zelf: versturen.js. Bewaren op het toestel: core/gedeeld/bewaard.js.
import { NETWERK, stand } from './geheugen.js';
import { isDicht } from './slot.js';

/** Vanzelf gaat zo'n bericht niet meer, met 'Opnieuw sturen' wel. De andere fouten van de server gaan nooit meer over: daar hoeft niemand voor gewaarschuwd te worden. */
const ZELF = new Set(['te-oud', 'te-snel', 'te-veel-vandaag']);
/** De gesprekken waar nog iets te halen of te brengen valt: een quizgroep die dicht is niet meer. Wat je daar nog verstuurde, blijft dan liggen. */
export const inGebruik = () => [...stand().g.values()].filter(g => !isDicht(g.info));
/** Nieuwste eerst. Wat nog niet verstuurd is, staat altijd achteraan (geheugen.js, opVolgorde). */
function eigen(g) { const uit = []; for (let i = g.berichten.length; i-- && g.berichten[i].volgnr == null;) uit.push(g.berichten[i]); return uit }

/**
 * De lijst met gesprekken, met erbij wat niet aankwam: mislukt = je laatste bericht dat niet verstuurd is. Kwam er van een nieuw gesprek nog niets aan, dan kent de
 * server het niet en staat het alleen hier. Die rij blijft tot de server hem zelf noemt.
 */
export function metNietVerstuurd(s) {
  const mis = new Map(), erbij = [];
  for (const g of s.g.values()) {
    const l = eigen(g), b = l.find(x => x.status === 'mislukt'), laatste = l[0] || ((!s.op || s.fout) && g.berichten.at(-1)); if (b) mis.set(g.id, b);
    if (laatste?.vanMij && g.info?.gebruikersnaam && !s.lijst.some(x => x.id === g.id)) erbij.push({ ...g.info, id: g.id, soort: g.info.soort || 'twee', ongelezen: 0, gelezenTot: 0, gedempt: false, moment: laatste.moment, laatste: b ? null : laatste });
  }
  if (!mis.size && !erbij.length) return s.lijst;
  return [...s.lijst, ...erbij].map(x => { const b = mis.get(x.id); return b ? { ...x, mislukt: b, moment: Math.max(x.moment, b.moment) } : x }).sort((a, c) => c.moment - a.moment);
}

const vanzelf = g => eigen(g).filter(b => b.status === 'bezig' || NETWERK.has(b.fout)).length + [...g.weg.values()].filter(Boolean).length;   // ook wat je weghaalde en daar nog weg moet
const zelf = g => eigen(g).filter(b => ZELF.has(b.fout)).length;
/** Zoveel van jou staat nog niet op de server. Log je uit, dan is het kwijt: dat zegt de app eerst (index.js). */
export const telNiet = () => inGebruik().reduce((n, g) => n + vanzelf(g) + zelf(g), 0);
/** Helpt wachten op internet niet, omdat je zelf op 'Opnieuw sturen' moet tikken? */
export const moetZelf = () => { const l = inGebruik(); return l.some(zelf) && !l.some(vanzelf) };
