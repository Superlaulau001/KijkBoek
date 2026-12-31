// De pas klapt open (ui/pas.js): als je account klaar is, en in Instellingen als je hem voor het eerst ziet. De pas zelf staat er meteen helemaal; eroverheen ligt
// een laagje met zijn onderrand, en dat schuift naar beneden. Zo beweegt er alleen iets dat de telefoon zelf kan schuiven, ook als de app intussen je films ophaalt.
// Stond hij net nog ergens anders (het scherm ervóór was gerold, of op een laptop staat er nu een menu naast), dan schuift de hele pas tegelijk naar zijn plek.
import { haalEraf, legErop } from '../../core/dom.js';
import { DUUR, VAART } from './stappen.js';
import { an, daarna, laag, mag, naElkaar, niets } from './basis.js';

const FILM = [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'translateY(0)' }];
/** Vóór het tekenen: const erna = onthoudPas(pas). Erna: erna(de pas zoals hij nu is). Is hij niet langer geworden, dan klapt er niets open. */
export function onthoudPas(pas) {
  const was = mag() ? pas?.offsetHeight : 0, van = was && pas.getBoundingClientRect(); if (!was) return niets;
  return nieuw => {
    if (!nieuw) return; const naar = nieuw.getBoundingClientRect(), dx = van.left - naar.left, dy = van.top - naar.top;
    if (Math.hypot(dx, dy) > 1) an(nieuw, [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0px, 0px)' }], DUUR.pas, { vaart: VAART.sterk });
    const voet = nieuw.querySelector('.pasvoet'), hoog = nieuw.offsetHeight, erbij = hoog - was; if (erbij < 1) return;
    const top = voet.offsetTop, [dek, leeg, rand] = ['bw-pas', 'bw-pasleeg', 'bw-pasrand'].map(naam => laag(naam, 'div')); rand.style.height = `${hoog - top}px`; rand.append(voet.cloneNode(true), nieuw.querySelector('.pasgat.onder').cloneNode(true));
    dek.style.top = `${top}px`; dek.style.height = `${hoog - top + erbij}px`; leeg.style.height = `calc(${erbij}px + var(--radius-pas))`; dek.append(leeg, rand); legErop(nieuw, dek);
    daarna(an(dek, [{ transform: `translateY(${-erbij}px)` }, { transform: 'translateY(0px)' }], DUUR.pas, { vaart: VAART.sterk }), () => haalEraf(dek));
    naElkaar(nieuw.querySelectorAll('.pasfilm'), FILM, { stap: DUUR.pasStap, duur: DUUR.film, wacht: 120 });
  };
}
