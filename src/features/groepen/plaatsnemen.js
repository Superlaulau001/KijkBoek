// Nieuwe groep: wie je kiest vliegt van de lijst naar zijn stoel in de zaal, en de anderen schuiven op. Alleen beeld: de zaal klopt al vanaf je tik, en wie nog
// onderweg is heeft er een lege stoel (.komt in zaal.css).
import { $ } from '../../core/dom.js';
import { an, mag, niets } from '../../ui/beweeg/basis.js';
import { inBeeld, vlieg } from '../../ui/beweeg/boog.js';
import { DUUR } from '../../ui/beweeg/stappen.js';

const onderweg = new Map();   // wie → de vlucht waarmee hij komt
let vluchten = 0;
const stoelVan = id => [...document.querySelectorAll('#g-nieuwzaal [data-nst]')].find(s => s.dataset.nst === id);
/** Hij zit: de stoel veert even mee. */
function zit(id) {
  const s = stoelVan(id); if (!s) return; s.classList.remove('komt');
  an(s, [{ transform: 'scale(1.08, .86)' }, { transform: 'scale(.98, 1.05)', offset: .5 }, { transform: 'none' }], 260, { vaart: 'ease-out' });
}

/** Vlak voor de zaal verandert: wie zit waar? → erna(id): iedereen schuift naar zijn nieuwe plek, en id (als er iemand bij kwam) vliegt naar de zijne. */
export function onthoudZaal() {
  const zaal = $('#g-nieuwzaal'); if (!zaal || !mag()) return niets;
  const stoelen = () => new Map([...zaal.querySelectorAll('[data-nst]')].map(s => [s.dataset.nst, { s, r: inBeeld(s) }])), was = stoelen();
  return id => {
    const nu = stoelen(), gezicht = id && document.querySelector(`#panel [data-lid="${CSS.escape(id)}"] .av`), plek = id && nu.get(id), kop = $('#panel .kopbalk')?.getBoundingClientRect().bottom ?? 0;
    if (!id) for (const wie of onderweg.keys()) if (!nu.has(wie)) onderweg.delete(wie);
    const vliegt = gezicht && plek && plek.r.y >= kop, naar = vliegt && inBeeld($('.av', plek.s));   // rolde je de zaal uit beeld, dan zit hij er meteen
    for (const [wie, { s, r }] of nu) {
      const v = was.get(wie); if (v && (v.r.x !== r.x || v.r.y !== r.y)) an(s, [{ transform: `translate(${v.r.x - r.x}px, ${v.r.y - r.y}px)` }, { transform: 'none' }], DUUR.vak);
      s.classList.toggle('komt', onderweg.has(wie) || (vliegt && wie === id));
    }
    if (!vliegt) return; an(plek.s, [{ opacity: 0 }, { opacity: 0, offset: .3 }, { opacity: 1 }], DUUR.vak, { vaart: 'linear' });   // de lege stoel, zodra er plek voor is
    const vlucht = ++vluchten, van = inBeeld(gezicht); onderweg.set(id, vlucht);
    vlieg(gezicht.cloneNode(true), van, naar, { duur: DUUR.stoel, omhoog: true, eind: naar.b / van.b }).then(() => { if (onderweg.get(id) === vlucht) { onderweg.delete(id); zit(id) } });
  };
}
