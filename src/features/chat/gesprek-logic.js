// Een gesprek in regels: dagen, de streep 'nieuw' en reeksen berichten van dezelfde persoon. Puur rekenwerk.
import { norm } from '../../core/format.js';

export const REEKS_MS = 5 * 60e3;   // berichten van dezelfde persoon binnen vijf minuten horen bij elkaar
/** Wie er bij dit zoekwoord hoort: op naam of gebruikersnaam (met of zonder @). */
export function zoekMensen(lijst, q) {
  const w = norm(q || '').replace(/^@/, ''); if (!w) return lijst;
  return lijst.filter(p => norm(p.naam).includes(w) || norm(p.gebruikersnaam || '').includes(w));
}
/** Gesprekken op naam: eerst van wie of welke groep het is, dan de groepen waar iemand met die naam in zit. naam(gesprek) = hoe het in de lijst heet. */
export function zoekGesprekken(lijst, q, naam) {
  const w = norm(q || ''); if (!w) return lijst;
  const heet = lijst.filter(l => norm(naam(l)).includes(w)), erin = l => l.groep?.leden?.some(p => !p.jij && norm(p.naam).includes(w));
  return [...heet, ...lijst.filter(l => !heet.includes(l) && erin(l))];
}
/** Woorden die in hun eentje niets zeggen: 'De Filmkijker' is niet 'De', en 'J. Jansen' niet 'J.'. */
const LOS = /^(?:de|den|der|het|een|van|von|the|la|le|el|mr|mrs|dr|dj|.|[^\p{L}\p{N}]+)\.?$/iu;
/** Hoe je iemand kort noemt als er weinig plek is: zijn eerste woord. */
export function roepnaam(naam) {
  const delen = naam.trim().split(/\s+/), i = delen.findIndex(w => !LOS.test(w));
  return i < 0 ? delen.join(' ') : delen.slice(0, i + 1).join(' ');
}
const dag = ms => new Date(ms).toDateString();

/**
 * De streep 'nieuw' staat boven het eerste bericht van een ander na nummer las: tot daar las je. tot = het nieuwste nummer toen je het gesprek opende, want wat
 * daarna binnenkomt zie je komen. meer = er is nog ouder. → {id, n}, null (er was niets nieuws), of undefined: dat bericht is nog niet geladen, dus geen streep op
 * een plek die niet klopt.
 */
export function streepBij(berichten, las, tot, meer) {
  if (tot <= las) return null;
  if (meer && !(berichten[0]?.nr <= las)) return undefined;
  const van = berichten.filter(b => b.nr > las && b.nr <= tot && !b.van.jij && !b.verwijderd && !b.verborgen);
  return van.length ? { id: van[0].id, n: van.length } : null;
}

/** → [{soort: 'dag', ms} | {soort: 'nieuw', n} | {soort: 'bericht', b, eerste, laatste}] (eerste en laatste van een reeks). */
export function regels(berichten, streep = null) {
  const uit = [];
  let vorige = null;
  for (const b of berichten) {
    const nieuweDag = !vorige || dag(vorige.b.moment) !== dag(b.moment), nieuw = streep?.id === b.id;
    if (nieuweDag) uit.push({ soort: 'dag', ms: b.moment });
    if (nieuw) uit.push({ soort: 'nieuw', n: streep.n });
    const samen = vorige && !nieuweDag && !nieuw && vorige.b.van.id === b.van.id && b.moment - vorige.b.moment <= REEKS_MS;
    if (samen) vorige.laatste = false;
    uit.push(vorige = { soort: 'bericht', b, eerste: !samen, laatste: true });
  }
  return uit;
}

/** Onder welk bericht 'Gelezen' staat: jouw laatste gelezen bericht, zolang de ander daarna niets schreef. → id of null. */
export function gelezenBij(berichten, tot) {
  const l = berichten[berichten.length - 1]; if (!l || !l.van.jij || !tot) return null;
  for (let i = berichten.length - 1; i >= 0 && berichten[i].van.jij; i--) if (berichten[i].moment <= tot && berichten[i].status === 'ok') return berichten[i].id;
  return null;
}
