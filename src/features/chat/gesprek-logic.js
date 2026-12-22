// Een gesprek in regels: dagen, de streep 'nieuw' en reeksen berichten van dezelfde persoon. Puur rekenwerk.
import { norm } from '../../core/format.js';

export const REEKS_MS = 5 * 60e3;   // berichten van dezelfde persoon binnen vijf minuten horen bij elkaar
/** Wie er bij dit zoekwoord hoort: op naam of gebruikersnaam (met of zonder @). */
export function zoekMensen(lijst, q) {
  const w = norm(q || '').replace(/^@/, ''); if (!w) return lijst;
  return lijst.filter(p => norm(p.naam).includes(w) || norm(p.gebruikersnaam || '').includes(w));
}
const dag = ms => new Date(ms).toDateString();

/** Bij welk bericht de streep komt als er n ongelezen zijn: het eerste van de laatste n van anderen. → {id, n} of null. */
export function streepBij(berichten, n) {
  if (!n) return null;
  const van = berichten.filter(b => !b.van.jij).slice(-n);
  return van.length ? { id: van[0].id, n } : null;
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
