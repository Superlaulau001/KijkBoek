// Een film uit het Letterboxd-bestand bij je eigen film zetten (logic.js), ook als je hetzelfde of een nieuwer bestand nog eens importeert. Je eigen films gaan
// voor: niets raakt kwijt, niets komt dubbel, en wat je in Fillem hebt verbeterd blijft zo.
import { byDate, latest, recompute } from '../../core/films.js';
import { iso } from '../../core/format.js';

/** Tot 13.57 las de app een CSV die Excel op Windows bewaarde verkeerd: 'Amélie' werd 'Am\uFFFDlie'. Dit is een tekst zoals hij er toen uitzag (een rijtje kapotte tekens
 *  telt als één), en of t zo'n kapotte versie is van de goede tekst. */
export const zoalsToen = s => s.replace(/[\u0080-\uFFFF]+/g, '\uFFFD');
export const isKapot = (t, goed) => !!t?.includes('\uFFFD') && zoalsToen(t) === zoalsToen(goed);

/** (Bijna) hetzelfde moment? Haalde je op Letterboxd iets weg, dan is in een nieuwer bestand het rijnummer van alles erna iets verschoven. */
export const zelfdeMoment = (a, b) => Math.abs((a || 0) - b) < 36e5;
/** Is kijkbeurt o in Fillem dezelfde als l uit het bestand? De zekerste manier eerst. `at` is het moment van invoeren: op Letterboxd die dag plus het rijnummer.
 *  Dat blijft gelijk als je in Fillem de datum verbetert. */
const ZELFDE = [(o, l) => o.d === l.d && o.at === l.at, (o, l) => o.at === l.at, (o, l) => o.d === l.d, (o, l) => zelfdeMoment(o.at, l.at)];
/** Elke kijkbeurt uit het bestand bij hooguit één in Fillem → Map(l → o). Blijft er een over terwijl er met schuiven nog plek is, dan schuiven: gaf je er een
 *  de datum van een andere, dan kwam er anders een kijkbeurt bij. */
function koppel(logs, oude) {
  const bij = new Map(), van = o => logs.find(l => bij.get(l) === o);
  // Eerst wat zeker bij elkaar hoort: even vaak op dezelfde dag gezien én op dezelfde dag ingevuld. Dan op volgorde: schoven de rijen op, dan heeft de tweede in het
  // nieuwe bestand het rijnummer dat de eerste eerst had, en kwam zijn cijfer daar terecht.
  for (const l of logs) {
    if (bij.has(l)) continue;
    const zelfde = rij => rij.filter(x => x.d === l.d && zelfdeMoment(x.at, l.at)).sort((a, b) => a.at - b.at), nu = zelfde(logs), toen = zelfde(oude);
    if (nu.length === toen.length) nu.forEach((x, i) => bij.set(x, toen[i]));
  }
  const plek = (l, gezien) => ZELFDE.some(z => oude.some(o => z(o, l) && !gezien.has(o) && gezien.add(o) && (!van(o) || plek(van(o), gezien)) && bij.set(l, o)));
  for (const z of ZELFDE) for (const l of logs) if (!bij.has(l)) { const o = oude.find(x => z(x, l) && !van(x)); if (o) bij.set(l, o) }
  for (const l of logs) if (!bij.has(l)) plek(l, new Set());
  return bij;
}

/**
 * Film x uit het bestand bij document d zetten. Wat er al stond blijft staan: een cijfer of review uit het bestand komt alleen waar nog niets
 * stond (nog eens importeren zou anders je eigen aanpassingen terugzetten). Elke kijkbeurt die er al was telt hooguit één keer mee: twee keer
 * dezelfde film op één dag blijven er twee. Een cijfer zonder datum (Start, Snel raten) krijgt de laatste kijkdatum die nog nergens bij hoort.
 * Niet in het dagboek van Letterboxd ('gezien', of een review zonder datum) is geen extra kijkbeurt als je hem in Fillem al gezien had.
 * Had de film al een cijfer en zag je hem volgens het bestand later nog eens zonder cijfer, dan krijgt die laatste kijkbeurt het cijfer dat er al was: een
 * film heeft het cijfer van de laatste kijkbeurt, en was het jouwe anders kwijt.
 */
export function voegToe(d, x) {
  const had = d.rating; for (const l of x.logs) for (const o of d.logs) if (isKapot(o.rev, l.rev)) o.rev = l.rev;   // eerst herstellen: dan herkennen we hem hieronder
  const was = new Map(d.logs.map(o => [o, o.d])), hadden = new Set(d.logs.map(o => o.rev)), logs = [...x.logs].sort(byDate);
  const bij = koppel(logs, d.logs), vrij = new Set(d.logs.filter(o => ![...bij.values()].includes(o)));
  const laatste = (l, f) => { const o = [...vrij].filter(f).sort(byDate).at(-1); if (o) { vrij.delete(o); bij.set(l, o) } };
  // Niet als je al eens importeerde: dan hoort een nieuwe kijkbeurt uit het bestand niet bij dat oude cijfer.
  if (![...bij].some(([l, o]) => zelfdeMoment(o.at, l.at))) for (const l of [...logs].reverse()) if (!bij.has(l)) laatste(l, o => !o.d && !o.rev);
  for (const l of logs) {
    const staatEr = hadden.has(l.rev);   // de review: in een nieuwer bestand kan hij bij een andere kijkbeurt horen
    if (!bij.has(l) && l.geenDagboek) { if (l.rev && staatEr) continue; laatste(l, o => !l.rev || (!o.rev && (!l.d || o.d <= l.d))) }
    let o = bij.get(l);
    if (!o) { d.logs.push(o = { d: l.d, r: l.r, rev: l.los && staatEr ? '' : l.rev, at: l.at }); bij.set(l, o) }
    o.d = o.d || l.d;
    if (l.r && !o.r) o.r = l.r;
    if (l.rev && !o.rev && !staatEr) { o.rev = l.rev; o.openbaar = false }   // een review uit de import is altijd eerst privé (fase 2, S4)
    // Zelf ingevuld en nu gekoppeld: hij krijgt het moment uit het bestand. Zo herkent een volgende import hem ook als je hier de datum of de tekst verandert.
    // Niet als hij daardoor voor of achter een andere van dezelfde dag komt: het moment bepaalt welke de laatste is, en dus het cijfer van de film.
    const blijft = d.logs.every(z => z === o || z.d !== o.d || (z.at || 0) < (o.at || 0) === (z.at || 0) < l.at);
    if ((l.rev || !l.geenDagboek) && blijft && !zelfdeMoment(o.at, l.at)) o.at = l.at;
  }
  // Kijklijst: zoals op Letterboxd, ook een film die je nog eens wilt zien. Niet als je hem daarna in Fillem al zag.
  const uitBestand = new Set(bij.values()), alGezien = d.logs.some(o => !uitBestand.has(o) && (o.d ? Date.parse(o.d) : o.at || 0) >= x.wl);
  if (x.wl && !alGezien) { d.watchAt = (d.watch && d.watchAt) || x.wl; d.watch = true }
  // Stond hij in Fillem op je kijklijst, dan gaat hij er alleen af als het bestand vertelt dat je hem daarna zag. Zag je hem jaren geleden al, dan wil je hem
  // nog eens zien.
  else if (d.watch && d.watchAt && d.logs.some(o => o.d && was.get(o) !== o.d && o.d >= iso(new Date(d.watchAt)))) { d.watch = false; delete d.watchAt }
  if (d.logs.length) recompute(d);
  if (had && !d.rating && d.logs.length) { latest(d).r = had; recompute(d) }
}
