// Een gloed langs de rand van het scherm, zolang je wacht: een dunne lijn licht op en links en rechts loopt er een lichtvlek omlaag. Alles in beeld blijft gewoon
// leesbaar, en je kunt overal op tikken.
import { DUUR } from './stappen.js';
import { an, daarna, laag, mag, niets } from './basis.js';

let uit = niets;   // er is er nooit meer dan één
/** → een functie die hem laat uitgaan. kort = voor iets dat meestal binnen een paar tellen klaar is. */
export function gloed({ kort = false } = {}) {
  uit(); if (!mag()) return niets;
  const el = laag('bw-gloed', 'div'), h = innerHeight; el.innerHTML = '<i class="bw-rand"></i><i class="bw-licht"></i><i class="bw-licht rechts"></i>'; document.body.append(el);
  an(el, [{ opacity: 0 }, { opacity: 1 }], kort ? 220 : 350, { vaart: 'ease-out' });
  for (const l of el.querySelectorAll('.bw-licht')) {
    an(l, [{ transform: `translateY(${-.1 * h}px)`, opacity: 0, easing: 'cubic-bezier(.4,.1,.6,.9)' }, { opacity: 1, offset: .16 }, { opacity: 1, offset: .86 }, { transform: `translateY(${1.02 * h}px)`, opacity: 0 }], kort ? DUUR.gloedKort : DUUR.gloed, { vaart: 'linear', rondes: Infinity });
  }
  let klaar = false;
  const stop = () => {
    if (klaar) return; klaar = true; if (uit === stop) uit = niets;
    daarna(an(el, [{ opacity: getComputedStyle(el).opacity }, { opacity: 0 }], 420, { vaart: 'ease-in', blijf: true }), () => el.remove());
  };
  return uit = stop;
}
