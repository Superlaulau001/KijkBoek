// Een teken wordt een ander teken (een plus wordt een vinkje), en een getal draait door naar het volgende. Hoe het gaat: zie basis.js.
import { DUUR, VAART, VEER, veerStappen } from './stappen.js';
import { getalIn, rolCijfers, waarde } from './verschil.js';
import { haalEraf, legErop } from '../../core/dom.js';
import { an, anker, daarna, laag, mag, niets } from './basis.js';

const WEG = { opacity: 0, transform: 'scale(.55)', filter: 'blur(5px)' }, HIER = { opacity: 1, transform: 'scale(1)', filter: 'blur(0px)' };
const teken = knop => knop?.querySelector('svg:not(.bw-oud)');
/** Een stuk van een knop zoals het er nu uitziet, met waar het in de knop staat. */
function stukVan(el, knop) {
  const r = el.getBoundingClientRect(), k = knop.getBoundingClientRect(), s = getComputedStyle(el), b = parseFloat(s.width) || r.width, h = parseFloat(s.height) || r.height;   // iets dat draait lijkt groter
  return { vorm: el.innerHTML, kopie: el.cloneNode(true), kleur: s.color, x: r.left + (r.width - b) / 2 - k.left, y: r.top + (r.height - h) / 2 - k.top, b, h };
}
/** Het oude stuk lost op waar het stond. Het ligt achteraan in het vak: dan klopt :first-child bij het echte teken nog. */
function lostOp({ kopie, kleur, x, y, b, h }, knop, vak, duur, wacht) {
  anker(vak); const k = knop.getBoundingClientRect(), v = vak.getBoundingClientRect(); kopie.classList.add('bw-oud'); legErop(vak, kopie);
  kopie.style.cssText = `position:absolute;margin:0;left:${k.left + x - v.left - vak.clientLeft}px;top:${k.top + y - v.top - vak.clientTop}px;width:${b}px;height:${h}px;color:${kleur}`;
  daarna(an(kopie, [HIER, WEG], duur * .55, { vaart: 'ease-in', wacht, blijf: true }), () => haalEraf(kopie));
}
const verschijnt = (el, duur, wacht = 0) => an(el, [WEG, HIER], duur, { wacht: wacht + duur * .22 });

/** Iets dat er net bij gekomen is, komt tevoorschijn als een teken. wacht = zo lang (ms) zie je het nog niet: de pagina schuift eerst nog in beeld. */
export const verschijn = (el, wacht = 0) => { if (el && mag()) verschijnt(el, DUUR.teken, wacht) };

/** Vóór het tekenen: const erna = onthoudTeken(knop). Erna: erna(knop, wacht), dezelfde knop of de nieuwe op die plek. Bleef het teken gelijk, dan gebeurt er niets.
 *  vak = de plek voor het teken (selector), als er ook wel eens geen teken staat. wacht = zo lang (ms) zie je eerst het oude nog. */
export function onthoudTeken(knop, { duur = DUUR.teken, vak } = {}) {
  if (!mag() || !knop) return niets; const el = teken(knop), gemeten = el && stukVan(el, knop), oud = gemeten?.b ? gemeten : null; if (!oud && !vak) return niets;
  return (nieuw, wacht) => {
    const svg = teken(nieuw), plek = vak ? nieuw?.querySelector(vak) : svg?.parentElement; if (!plek || svg?.innerHTML === oud?.vorm) return;
    if (oud) lostOp(oud, nieuw, plek, duur, wacht); if (svg) verschijnt(svg, duur, wacht);
  };
}
/** Vóór het tekenen van een knop die van kleur verandert: de oude kleur vloeit weg. De knop heeft isolation: isolate. */
export function onthoudKleur(knop) {
  const kleur = mag() && knop?.offsetWidth ? getComputedStyle(knop).backgroundColor : null; if (!kleur) return () => false;
  return (nieuw, wacht) => {
    if (!nieuw || kleur === getComputedStyle(nieuw).backgroundColor) return false;
    const was = laag('bw-kleur'); was.style.background = kleur; anker(nieuw); legErop(nieuw, was);
    daarna(an(was, [{ opacity: 1 }, { opacity: 0 }], DUUR.kleur, { vaart: 'linear', wacht, blijf: true }), () => haalEraf(was)); return true;
  };
}
/** Voor een knop die helemaal verandert, ook van kleur (de ronde knop bij een film): de stukken wisselen, de oude kleur vloeit weg en de knop veert even.
 *  Erna: erna(nieuwe knop, wacht). wacht = zo lang (ms) zie je eerst de oude nog. */
export function onthoudGezicht(knop, { duur = DUUR.tekenKnop } = {}) {
  if (!mag() || !knop?.offsetWidth) return niets;
  const oud = [...knop.children].map(el => stukVan(el, knop)), kleur = onthoudKleur(knop);
  return (nieuw, wacht) => {
    if (!nieuw || nieuw === knop) return; const nu = [...nieuw.children], zelfde = (el, i) => el && oud[i] && el.innerHTML === oud[i].vorm;
    if (nu.length === oud.length && nu.every(zelfde)) return;
    if (kleur(nieuw, wacht)) an(nieuw, [{ transform: 'scale(.94)' }, { transform: 'scale(1.03)', offset: .55 }, { transform: 'scale(1)' }], 280, { wacht });
    oud.forEach((s, i) => { if (!zelfde(nu[i], i)) lostOp(s, nieuw, nieuw, duur, wacht) }); nu.forEach((el, i) => { if (!zelfde(el, i)) verschijnt(el, duur, wacht) });
  };
}

/** Gaat het nog over hetzelfde? '9 films' en '10 films' wel, 'Vanavond: 9 Songs' en 'Vanavond: 12 Angry Men' niet. */
const zelfdeZin = (a, b) => a.voor === b.voor && a.na.slice(0, 4) === b.na.slice(0, 4);
const regelVan = el => (el?.firstChild?.nodeType === 3 ? el.firstChild.data : null);
/**
 * Het getal in een regel ('9 films' wordt '10 films'): alleen de cijfers die veranderen draaien door, omhoog als het er meer worden. Vóór het tekenen:
 * const erna = onthoudGetal(regel). Erna: erna(regel). In de regel staat alleen tekst.
 */
export function onthoudGetal(el, { duur = DUUR.getal } = {}) {
  const was = mag() ? regelVan(el) : null; if (!was) return niets;
  return nieuw => {
    const nu = regelVan(nieuw), a = getalIn(was), b = nu && getalIn(nu); if (!a || !b || a.getal === b.getal || !zelfdeZin(a, b)) return;
    const vorig = nieuw.querySelector('.bw-regel'); if (vorig) haalEraf(vorig);
    const op = waarde(b.getal) > waarde(a.getal) ? 1 : -1, over = laag('bw-regel', 'span'), acties = [], erbij = b.getal.length - a.getal.length;
    const stuk = (naam, tekst) => { const s = laag(naam, 'span'); s.textContent = tekst; return s };
    over.append(b.voor); anker(nieuw);
    rolCijfers(a.getal, b.getal).forEach(({ nu: c, was: o }, i, { length }) => {
      if (o === null) return over.append(c);
      const vak = laag('bw-cijfer', 'span'), komt = stuk('bw-komt', c), gaat = stuk('bw-gaat', o); vak.append(komt, gaat); over.append(vak);
      gaat.style.left = `${Math.max(0, i - length + a.getal.length) - Math.max(0, i - length + b.getal.length)}ch`;   // het oude cijfer verdwijnt waar het stond
      acties.push([gaat, [{ transform: 'translateY(0%)', opacity: 1, filter: 'blur(0px)' }, { transform: `translateY(${-42 * op}%)`, opacity: 0, filter: 'blur(3px)' }], duur * .4, { vaart: 'ease-in', blijf: true }],
        [komt, veerStappen(VEER.zacht, p => ({ transform: `translateY(${46 * op * (1 - p)}%)`, opacity: Math.min(1, p / .9), filter: `blur(${Math.max(0, 3 * (1 - p / .9))}px)` })), duur, { wacht: duur * .14 }]);
    });
    const rest = stuk('bw-rest', b.na); over.append(erbij && !/\S\s+\S/.test(b.na) ? rest : b.na);   // een cijfer meer of minder: het woord erachter schuift op
    if (rest.parentElement) acties.push([rest, [{ transform: `translateX(${-erbij}ch)` }, { transform: 'translateX(0ch)' }], duur, { vaart: VAART.sterk }]);
    legErop(nieuw, over); nieuw.classList.add('bw-stil');
    daarna(acties.map(x => an(...x)), () => { haalEraf(over); if (!nieuw.querySelector('.bw-regel')) nieuw.classList.remove('bw-stil') });
  };
}
