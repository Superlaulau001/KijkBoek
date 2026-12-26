// Het beheer van de filmquiz (flags.quizBeheer): wat er van de server kwam, per account en alleen in het geheugen, en de ene plek waar iets op de server
// verandert. De server controleert bij elk verzoek zelf of je beheerder bent. Vragen waar je nog mee bezig bent staan in vragen.js.
import { flags } from '../../flags.js';
import { onthoudenAccount } from '../../core/auth/index.js';
import { bezigMet } from '../../core/rust.js';
import { maakServerklok } from '../../core/serverklok.js';
import { haalBeheer, haalWeek, zetWeek } from '../../core/gedeeld/quizbeheer.js';
import { volgendeWissel } from '../quiz/klok.js';
import { isBeheerder } from '../beheer/logic.js';
import { alleTaken, isGewist, isVerzet, schreef, vragenVoor, zendStand } from './taken.js';
import { isStil, zetStil } from './stil.js';

/** Mag je hier zijn? De vlag, en de server zegt dat je beheerder bent. herteken() als het ja blijkt te zijn. */
export const magHier = herteken => !!flags.quizBeheer && isBeheerder(herteken);

/** beheer: {aan, minimum, genres, weken, …} van quiz_beheer. heel: week → {week, vragen, spelers, prijzen}. mis: week → waarom hij niet te halen was.
 *  haalt: week → de vraag die onderweg is. keer: week → hoe vaak er antwoord op zo'n vraag kwam. tekst: prijs → wat je die winnaar aan het schrijven bent. */
const leeg = () => ({ beheer: null, fout: null, heel: new Map(), mis: new Map(), haalt: new Map(), keer: new Map(), tekst: {} });
const account = () => onthoudenAccount()?.id ?? null;
let s = leeg(), wie = null, klok = maakServerklok(), haalt = null;
let onderweg = 0, stap = 0;   // stap telt elke wijziging: een antwoord van ervoor telt dan niet meer
let gevraagd = -Infinity;     // wanneer het overzicht voor het laatst is opgevraagd (klok van het toestel)
let rij = Promise.resolve();  // wat iets verandert gaat na elkaar: het antwoord dat het laatst komt, is dan ook echt de laatste stand
const bijWeek = [];
/** Zo lang (ms) blijft het blok in Instellingen staan zonder opnieuw te vragen. */
const VERS = 60_000;

/** fn(d, was) bij elke hele week die binnenkomt. was = zoals we hem al hadden, of undefined. vragen.js legt hem naast waar je mee bezig bent, en
 *  prijs-actions.js neemt mee wat er nog onderweg is. */
export const opWeek = fn => { bijWeek.push(fn) };
export function vergeetBeheer(id = null) { s = leeg(); klok = maakServerklok(); haalt = null; gevraagd = -Infinity; rij = Promise.resolve(); wie = id; stap++ }
/** Alles van wie er nu is ingelogd. */
export function stand() { const id = account(); if (id !== wie) vergeetBeheer(id); return s }
bezigMet(() => onderweg > 0);

export const nu = () => klok.nu();
export const weken = () => stand().beheer?.weken || [];
export const weekVan = id => weken().find(q => q.id === id) || null;
export const heleWeek = id => stand().heel.get(id) || null;
/** Alles wat er nog in het geheugen staat, ook als er al iemand anders is ingelogd: om op te ruimen. */
export const heleWeken = () => [...s.heel.values()];
export const taken = (hier, films) => { const { beheer, heel } = stand(); return beheer ? alleTaken(beheer, nu(), heel, hier, films) : [] };

/** Op dit bericht hoeft geen antwoord: dan staat het nergens meer als iets wat nog moet. Is het van Fillem, dan ging het vanaf dit toestel, en is het geen
 *  antwoord op alles wat ervoor kwam (openBerichten in taken.js). */
export const nietsTerug = b => { b.stil = true; zetStil(b.id) };
/** Een hele week die binnenkwam, ook in de lijst. */
function neem(d) {
  const was = s.heel.get(d.week.id); for (const p of d.prijzen) for (const b of p.berichten) if (isStil(b.id)) b.stil = true;
  s.heel.set(d.week.id, d); s.mis.delete(d.week.id);
  if (s.beheer) s.beheer.weken = s.beheer.weken.map(q => (q.id === d.week.id ? d.week : q));
  for (const f of bijWeek) f(d, was);
}
/** Van deze weken heeft het overzicht alles nodig: moeten er na het verzetten nieuwe vragen komen, welke winnaar schreef er, op welke dag wil hij gaan, is er
 *  nog iemand die de kaartjes kan krijgen, en waarom is er geen winnaar? */
function moetHeel(q) {
  const d = s.heel.get(q.id), stand = q.prijs?.stand; if (!q.uitslag) return nu() < q.startOp && isVerzet(q);
  // elke keer weer: er kan een bericht bij zijn gekomen, je antwoordde op een ander toestel, of de kaartjes kwamen toch aan
  if (q.prijs?.wacht || schreef(d) || zendStand(d)) return true;
  if (!stand) return q.kaartjes && !isGewist(q, nu()) && (!d || !!d.week.prijs);
  // één keer: voor de server is er geantwoord, maar er kan net nog een bericht tussen zijn gekomen (openBerichten in taken.js)
  return (stand !== 'gestuurd' || !isGewist(q, nu())) && d?.week.prijs?.stand !== stand;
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
/** Een week zoals hij nu op de server staat. Veranderde er intussen iets, of kwam er al een ander antwoord over deze week, dan is dit misschien ouder: nog
 *  eens. gebruik(r) krijgt het goede antwoord meteen, zonder dat er iets tussen kan komen. */
export async function vraagWeek(id, gebruik = () => {}) {
  const van = stand(), bij = stap, n = van.keer.get(id), r = await haalWeek(id); if (van !== stand()) return { fout: 'weg' };
  if (!r.ok) return r; if (bij !== stap || n !== van.keer.get(id)) return vraagWeek(id, gebruik);
  van.keer.set(id, (n || 0) + 1); gebruik(r); return r;
}
/** Eén week (opnieuw) ophalen. Loopt dat al, dan wacht je daarop mee. */
export function laadWeek(id) {
  const van = stand(); if (van.haalt.has(id)) return van.haalt.get(id);
  const dit = vraagWeek(id, r => { van.haalt.delete(id); neem(r) }).then(r => { if (!r.ok) { van.haalt.delete(id); van.mis.set(id, r.fout) } });
  van.haalt.set(id, dit); return dit;
}
/** Iets veranderen op de server. werk() → {ok, week, …}, {ok, beheer} of {fout}. Het antwoord is meteen de nieuwe stand. vooraf() kan lang duren en verandert
 *  nog niets (plaatjes in de bak zetten): daar wacht de rest niet op. Is er intussen iemand anders ingelogd, dan gaat het niemand meer aan: {fout: 'weg'}. */
export async function verander(werk, vooraf = null) {
  stand(); const van = wie, weg = () => van !== account(); onderweg++;
  try {
    const v = vooraf && await vooraf(); if (weg()) return { fout: 'weg' }; if (v?.fout) return v;
    const beurt = rij.then(async () => {
      if (weg()) return { fout: 'weg' }; stap++; const r = await werk(); if (weg()) return { fout: 'weg' };
      stap++; if (r.beheer) Object.assign(s, { beheer: r.beheer, fout: null }); else if (r.week) neem(r);
      return r;
    });
    rij = beurt.catch(() => {}); return await beurt;
  } finally { onderweg-- }
}
/** Films of vragen klaarzetten: eerst kijken wat er nu op de server staat, en dan pas sturen. maak(er, zet) krijgt die week, en geeft het antwoord terug.
 *  zet({films}) of zet({vragen}) stuurt. Bewaarde een ander toestel er net tussendoor iets, dan neemt de server het niet aan en kijken we opnieuw: zo gaat er
 *  nooit stil iets overheen. */
export const kijkEnZet = (quiz, maak) => verander(async () => {
  for (let keer = 1; ; keer++) {
    const er = await vraagWeek(quiz); if (!er.ok) return er;
    const r = await maak(er, wat => zetWeek(quiz, { ...wat, versie: er.week.versie })); if (r.fout !== 'tussendoor' || keer === 3) return r;
  }
});

/** Het eerstvolgende moment (ms) waarop er iets verandert: dan halen we alles opnieuw op. */
export const volgendMoment = () => Math.min(...weken().flatMap(q => [volgendeWissel(q, nu()), vragenVoor(q)]).filter(ms => ms > nu()), Infinity);
