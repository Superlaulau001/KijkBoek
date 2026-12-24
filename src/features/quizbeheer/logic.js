// Het beheer van de filmquiz (flags.quizBeheer): wat er van de server kwam, per account en alleen in het geheugen, en de ene plek waar iets op de server
// verandert. De server controleert bij elk verzoek zelf of je beheerder bent. Vragen waar je nog mee bezig bent staan in vragen.js.
import { flags } from '../../flags.js';
import { onthoudenAccount } from '../../core/auth/index.js';
import { bezigMet } from '../../core/rust.js';
import { maakServerklok } from '../../core/serverklok.js';
import { haalBeheer, haalWeek } from '../../core/gedeeld/quizbeheer.js';
import { volgendeWissel } from '../quiz/klok.js';
import { isBeheerder } from '../beheer/logic.js';
import { alleTaken, isGewist, isVerzet, vragenVoor } from './taken.js';

/** Mag je hier zijn? De vlag, en de server zegt dat je beheerder bent. herteken() als het ja blijkt te zijn. */
export const magHier = herteken => !!flags.quizBeheer && isBeheerder(herteken);

/** beheer: {aan, minimum, genres, weken, …} van quiz_beheer. heel: week → {week, vragen, spelers, prijzen}. mis: week → waarom hij niet te halen was. */
const leeg = () => ({ beheer: null, fout: null, heel: new Map(), mis: new Map() });
const account = () => onthoudenAccount()?.id ?? null;
let s = leeg(), wie = null, klok = maakServerklok(), haalt = null;
let onderweg = 0, stap = 0;   // stap telt elke wijziging: een antwoord van ervoor telt dan niet meer
let gevraagd = -Infinity;     // wanneer het overzicht voor het laatst is opgevraagd (klok van het toestel)
const bijWeek = [];
/** Zo lang (ms) blijft het blok in Instellingen staan zonder opnieuw te vragen. */
const VERS = 60_000;

/** fn(d) bij elke hele week die binnenkomt (vragen.js legt die naast waar je mee bezig bent). */
export const opWeek = fn => { bijWeek.push(fn) };
export function vergeetBeheer(id = null) { s = leeg(); klok = maakServerklok(); haalt = null; gevraagd = -Infinity; wie = id; stap++ }
/** Alles van wie er nu is ingelogd. */
export function stand() { const id = account(); if (id !== wie) vergeetBeheer(id); return s }
bezigMet(() => onderweg > 0);

export const nu = () => klok.nu();
export const weken = () => stand().beheer?.weken || [];
export const weekVan = id => weken().find(q => q.id === id) || null;
export const heleWeek = id => stand().heel.get(id) || null;
export const taken = () => { const { beheer, heel } = stand(); return beheer ? alleTaken(beheer, nu(), heel) : [] };

/** Een hele week die binnenkwam, ook in de lijst. */
function neem(d) {
  s.heel.set(d.week.id, d); s.mis.delete(d.week.id);
  if (s.beheer) s.beheer.weken = s.beheer.weken.map(q => (q.id === d.week.id ? d.week : q));
  for (const f of bijWeek) f(d);
}
/** Van deze weken heeft het overzicht alles nodig: moeten er na het verzetten nieuwe vragen komen, op welke dag wil de winnaar gaan, is er nog iemand die de
 *  kaartjes kan krijgen, en waarom is er geen winnaar? */
function moetHeel(q) {
  const d = s.heel.get(q.id), stand = q.prijs?.stand; if (!q.uitslag) return nu() < q.startOp && isVerzet(q);
  if (!stand) return q.kaartjes && !isGewist(q, nu()) && (!d || !!d.week.prijs);
  return ['ingevuld', 'voorbij'].includes(stand) && d?.week.prijs?.stand !== stand;
}
async function haal() {
  const van = wie, bij = stap, weg = Date.now(), r = await haalBeheer(); if (van !== account()) return;
  if (!r.ok) { s.fout = r.fout; return }
  klok.meet(r.beheer.nu, weg); if (bij !== stap) return haal();   // er veranderde intussen iets: dit kan nog van ervoor zijn
  Object.assign(s, { beheer: r.beheer, fout: null });
  await Promise.all(r.beheer.weken.filter(moetHeel).map(q => laadWeek(q.id)));
}
/** Moet het overzicht (weer eens) opgehaald worden? Ook na een fout wacht dat even, anders blijft het vragen. */
export const isOud = () => { stand(); return !haalt && Date.now() - gevraagd > VERS };
/** Het overzicht (opnieuw) ophalen. Loopt dat al, dan wacht je daarop mee. */
export function laad() { stand(); gevraagd = Date.now(); const dit = haalt || haal().finally(() => { if (haalt === dit) haalt = null }); haalt = dit; return dit }
/** Eén week (opnieuw) ophalen. */
export async function laadWeek(id) {
  stand(); const van = wie, bij = stap, r = await haalWeek(id); if (van !== account()) return;
  if (!r.ok) { s.mis.set(id, r.fout); return }
  if (bij !== stap) return laadWeek(id);
  neem(r);
}
/** Iets veranderen op de server. werk() → {ok, week, …}, {ok, beheer} of {fout}. Het antwoord is meteen de nieuwe stand. Is er intussen iemand anders
 *  ingelogd, dan gaat het niemand meer aan: {fout: 'weg'}. */
export async function verander(werk) {
  stand(); const van = wie; stap++; onderweg++;
  try {
    const r = await werk(); if (van !== account()) return { fout: 'weg' };
    stap++; if (r.beheer) Object.assign(s, { beheer: r.beheer, fout: null }); else if (r.week) neem(r);
    return r;
  } finally { onderweg-- }
}

/** Het eerstvolgende moment (ms) waarop er iets verandert: dan halen we alles opnieuw op. */
export const volgendMoment = () => Math.min(...weken().flatMap(q => [volgendeWissel(q, nu()), vragenVoor(q)]).filter(ms => ms > nu()), Infinity);
