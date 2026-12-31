// Een nieuw vel op maandag: de eerste keer dat je het ziet worden de negen zegels er één voor één op gelegd. Daarna ligt het vel er gewoon.
// Alleen het vel van deze week, en pas als het in beeld is en alle negen posters binnen zijn: tot dan staan er lege plekken, zoals altijd tijdens het laden.
// Welk vel je al zag weet alleen dit toestel ('kb-vel-gezien': het weeknummer, meer niet). Met 'Verminder beweging' gebeurt hier niets.
import { cacheGet, cacheSet } from '../../core/cache.js';
import { weekNr } from '../../core/tijd.js';
import { an, daarna, mag, vrij } from '../../ui/beweeg/basis.js';
import { DUUR } from '../../ui/beweeg/stappen.js';
import { OP_VEL } from './kies.js';

const KEY = 'kb-vel-gezien', SCHEEF = [-5, 4, -3, 6, -4, 3, -6, 5, -3], VAART = 'cubic-bezier(.3, .2, .4, 1)';
/** Hoe lang het vel leeg mag blijven (ms): tot alle films er zijn, en daarna tot hun posters er zijn. Duurt het langer, dan komt het gewoon in beeld. */
export const GEDULD = { films: 5000, posters: 2500 };
const KIJK = 150;   // zo vaak kijken of het al kan (ms), alleen zolang er een vel klaarligt dat je kunt zien

/** Is dit het vel van deze week, en zag je het nog niet? gezien = het weeknummer van het laatste vel dat hier is neergelegd. */
export const isNieuw = (week, gezien, nu) => week === nu && gezien !== nu;

let bezig = null;   // {rij, week, kijker, zien, tot: dan is het geduld op, klaar: alle films zijn er, sinds: hij ligt nu te leggen}
let genoeg = 0;     // het vel waar we niet langer op wachtten: dat blijft gewoon liggen, zolang de app open is

function stop() {
  if (!bezig) return;
  bezig.kijker?.disconnect(); clearTimeout(bezig.klok); bezig.rij.classList.remove('leeg', 'legt'); bezig = null;
}

/** Zijn alle posters binnen? Ook die onder de rand: die laadt de browser anders pas als je erheen rolt. */
function compleet(rij) {
  const l = [...rij.querySelectorAll('.po img')]; l.forEach(i => { if (i.loading === 'lazy') i.loading = 'eager' });
  return l.length === OP_VEL && l.every(i => i.classList.contains('ok'));
}

function kijk() {
  const b = bezig; if (!b || b.sinds) return;
  clearTimeout(b.klok); if (!b.zien) return;
  const laat = Date.now() > b.tot;
  if (laat && !b.klaar) { genoeg = b.week; return stop() }
  if (b.klaar && mag() && vrij() && (laat || compleet(b.rij))) { cacheSet(KEY, b.week); b.kijker.disconnect(); return leg(b.rij, b.week, performance.now()) }
  b.klok = setTimeout(kijk, KIJK);
}

/** De zegels vallen op hun plek, van linksboven naar rechtsonder; land en jaar komen er net achteraan. sinds = wanneer de eerste begon. */
function leg(rij, week, sinds) {
  bezig = { rij, week, sinds }; rij.classList.remove('leeg'); rij.classList.add('legt');
  const acties = [...rij.children].flatMap((z, i) => [...z.children].map((el, j) => {
    const dicht = getComputedStyle(el).opacity, wacht = DUUR.zegelStap * i;
    if (j) return an(el, [{ opacity: 0 }, { opacity: dicht }], 160, { vaart: 'linear', wacht: wacht + 180 });
    return an(el, [{ opacity: 0, transform: `translateY(-26px) scale(1.24) rotate(${SCHEEF[i]}deg)` }, { opacity: dicht, offset: .35 }, { transform: 'scale(.985)', offset: .78 }, { opacity: dicht, transform: 'none' }], DUUR.zegel, { vaart: VAART, wacht });
  }));
  const al = performance.now() - sinds; if (al > 20) acties.forEach(a => { a.currentTime = al });
  daarna(acties, () => { if (bezig?.rij === rij) stop() });
}

/** Na elke keer tekenen. rij = waar de zegels in staan, vel = velNu(). Is de pagina intussen vervangen, dan gaat het op de nieuwe verder waar het was. */
export function legNeer(rij, { week, films, laadt }) {
  const was = bezig;
  if (was && was.rij !== rij) { stop(); if (was.sinds && was.week === week) return leg(rij, week, was.sinds) }
  if (bezig?.sinds) return;
  const klaar = !laadt && films.length === OP_VEL;
  if (!(klaar || laadt) || genoeg === week || !mag() || typeof IntersectionObserver !== 'function' || !isNieuw(week, cacheGet(KEY), weekNr())) return stop();
  if (!bezig) {
    rij.classList.add('leeg', 'legt'); bezig = { rij, week, zien: false, tot: was?.tot || Date.now() + GEDULD.films, klaar: !!was?.klaar };
    bezig.kijker = new IntersectionObserver(l => { if (bezig?.rij === rij) { bezig.zien = l[l.length - 1].isIntersecting; kijk() } }, { rootMargin: '0px 0px -90px 0px' });
    bezig.kijker.observe(rij);
  }
  if (klaar && !bezig.klaar) { bezig.klaar = true; bezig.tot = Date.now() + GEDULD.posters }
  kijk();
}
