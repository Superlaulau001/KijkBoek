// Een woord wordt een ander woord: letters die in allebei staan schuiven naar hun nieuwe plek, de rest lost op en verschijnt (zelfdeLetters in verschil.js).
import { DUUR, VAART } from './stappen.js';
import { zelfdeLetters } from './verschil.js';
import { haalEraf, legErop } from '../../core/dom.js';
import { an, anker, daarna, laag, mag } from './basis.js';
import { onthoudKleur } from './teken.js';

const KLEIN = { opacity: 0, transform: 'scale(.86)', filter: 'blur(4px)' }, GEWOON = { opacity: 1, transform: 'scale(1)', filter: 'blur(0px)' };

/** Waar elke letter staat, zonder iets aan de tekst te veranderen. x = in het scherm, y = binnen het element (dan maakt het niet uit of er gerold is). */
function letters(el) {
  const n = el?.firstChild; if (n?.nodeType !== 3) return [];
  const r = document.createRange(), boven = el.getBoundingClientRect().top, uit = []; let i = 0;
  for (const c of n.data) { r.setStart(n, i); i += c.length; r.setEnd(n, i); const b = r.getBoundingClientRect(); uit.push({ c, x: b.left, y: b.top - boven, h: b.height }) }
  return uit;
}

/** Vóór het tekenen: const erna = onthoudWoord(el). Erna: erna(el), hetzelfde element of het nieuwe op die plek. In het element staat alleen die tekst. Met
 *  erna(el, wacht) zie je eerst nog zo lang (ms) het oude woord; wat er echt staat is dan al het nieuwe. → een belofte: klaar */
export function onthoudWoord(el, { duur = DUUR.woord } = {}) {
  const oud = mag() ? letters(el) : [], was = oud.map(l => l.c).join(''); if (!was.trim()) return () => Promise.resolve();
  const kleur = getComputedStyle(el).color;
  return (nieuw, wacht = 0) => {
    const na = letters(nieuw); if (!na.length || na.map(l => l.c).join('') === was) return Promise.resolve();
    const vorig = nieuw.querySelector('.bw-letters'); if (vorig) haalEraf(vorig); anker(nieuw);
    const hier = nieuw.getBoundingClientRect(), paar = zelfdeLetters(oud.map(l => l.c), na.map(l => l.c)), blijft = new Set(paar.values()), over = laag('bw-letters', 'span'), acties = []; let weg = 0, erbij = 0;
    const anders = getComputedStyle(nieuw).color !== kleur;   // ook een andere kleur: dan schuift een letter in de oude kleur mee, en lost onderweg op in de nieuwe
    const zet = (l, was) => { const s = laag('bw-letter', 'span'); s.textContent = l.c; s.style.cssText = `left:${l.x - hier.left - nieuw.clientLeft}px;top:${l.y - nieuw.clientTop}px;line-height:${l.h}px${was ? `;-webkit-text-fill-color:${kleur}` : ''}`; over.append(s); return s };
    const schuif = (s, x, y, u, v) => acties.push([s, [{ transform: `translate(${x}px, ${y}px)`, opacity: u }, { transform: 'translate(0, 0)', opacity: v }], duur, { vaart: VAART.sterk, wacht, blijf: !v }]);
    oud.forEach((l, i) => { if (!blijft.has(i) && l.c.trim()) acties.push([zet(l, anders), [GEWOON, KLEIN], duur * .42, { vaart: 'ease-out', wacht: wacht + Math.min(40, 5 * weg++), blijf: true }]) });
    na.forEach((l, j) => {
      if (!l.c.trim()) return; const s = zet(l), o = oud[paar.get(j)];
      if (o) { schuif(s, o.x - l.x, o.y - l.y, anders ? 0 : 1, 1); if (anders) schuif(zet(l, true), o.x - l.x, o.y - l.y, 1, 0) }
      else acties.push([s, [KLEIN, GEWOON], duur * .62, { vaart: 'ease-out', wacht: wacht + duur * .24 + Math.min(90, 11 * erbij++) }]);
    });
    legErop(nieuw, over); nieuw.classList.add('bw-stil');
    return daarna(acties.map(x => an(...x)), () => { haalEraf(over); if (!nieuw.querySelector('.bw-letters')) nieuw.classList.remove('bw-stil') });
  };
}

/** Het nieuwe woord staat er al, en je weet nog wat er stond (was): laat zien hoe het ene het andere wordt. wacht: zie onthoudWoord. Past het oude er niet
 *  helemaal in (een lang mailadres), dan gebeurt er niets. */
export function wordtWoord(el, was, { wacht = 0, duur } = {}) {
  const nu = el?.textContent; if (!mag() || !nu || !was || nu === was) return Promise.resolve();
  el.textContent = was; const past = el.scrollWidth <= el.clientWidth, erna = past && onthoudWoord(el, { duur }); el.textContent = nu;
  return past && el.scrollWidth <= el.clientWidth ? erna(el, wacht) : Promise.resolve();
}

/** Opnieuw tekenen, en wat er op deze plekken stond gaat over in wat er nu staat. zoek() → [element of niets, …], elke keer in dezelfde volgorde. */
export function tekenWoorden(zoek, teken) { const erna = zoek().map(el => onthoudKnop(el)); teken(); zoek().forEach((el, i) => el && erna[i]?.(el)) }

/** Een knop met alleen een woord erin, die ook van kleur verandert ('Vraag' wordt 'Intrekken'). Gebruik hem als onthoudWoord. */
export function onthoudKnop(knop) { const woord = onthoudWoord(knop), kleur = onthoudKleur(knop); return nieuw => { kleur(nieuw); return woord(nieuw) } }
