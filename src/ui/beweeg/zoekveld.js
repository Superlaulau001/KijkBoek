// Een loep wordt een zoekveld, en weer een loep (ui/loep.js). Het vlak is meteen zo breed als het veld en schuift vanaf de loep naar links open, achter een rand
// vandaan. Er wordt dus niets breder: alleen dan loopt het op een iPhone soepel. De loep zit aan de voorkant, en daarna komen de tekst en het kruisje.
import { $ } from '../../core/dom.js';
import { an, daarna, mag, niets } from './basis.js';
import { DUUR, VAART } from './stappen.js';

const lopend = new WeakMap();   // vak → de bewegingen die nog bezig zijn
const HOEK = 70;                // zo lang (ms) gaan de hoeken aan het eind van die van het veld naar rond (de loep)

/** vak = .loep, op = gaat hij open? Speel dit af vlak nadat hij in de pagina open (of dicht) staat. → belofte: klaar. Tik je halverwege weer, dan gaat het verder vanaf waar het was. */
export function beweegVeld(vak, op) {
  const oud = lopend.get(vak), vlak = $('.loep-vlak', vak), teken = $('.loep-teken', vak); if (!mag()) { oud?.forEach(a => a.cancel()); return Promise.resolve() }
  const ver = $('.loep-veld', vak).offsetWidth - vlak.offsetHeight, van = oud ? +(getComputedStyle(vlak).transform.split(',')[4] || 0) : op ? ver : 0;
  oud?.forEach(a => a.cancel());
  const tekst = [$('.loep-leeg', vak), $('input', vak)], kruis = $('.loep-kruis', vak), schuif = [{ transform: `translateX(${van}px)` }, { transform: `translateX(${op ? 0 : ver}px)` }];
  const duur = op ? DUUR.veld : DUUR.veld * .92, vaart = op ? VAART.sterk : VAART.inuit, blijf = !op;
  const nu = [an(vlak, schuif, duur, { vaart, blijf }), an(teken, schuif, duur, { vaart, blijf })];
  if (op) {
    nu.push(an(tekst[0], [{ opacity: 0, filter: 'blur(5px)', transform: 'translateX(10px)' }, { opacity: 1, filter: 'blur(0)', transform: 'none' }], duur * .6, { vaart: 'ease-out', wacht: duur * .34 }),
      an(kruis, [{ opacity: 0, filter: 'blur(4px)', transform: 'scale(.6)' }, { opacity: 1, filter: 'blur(0)', transform: 'none' }], DUUR.kleur, { vaart: 'ease-out', wacht: duur * .5 }),
      an($('.loep-rand', vak), [{ opacity: 0 }, { opacity: 1 }], DUUR.kleur, { vaart: 'linear', wacht: duur * .6 }));
  } else {
    nu.push(an(vlak, [{ opacity: 1 }, { opacity: 1, offset: 1 - HOEK / duur }, { opacity: 0 }], duur, { vaart: 'linear', blijf }),
      ...tekst.map(x => an(x, [{ opacity: 1 }, { opacity: 0 }], 90, { vaart: 'ease-out', blijf })), an(kruis, [{ opacity: 1 }, { opacity: 0 }], 80, { vaart: 'ease-out', blijf }));
  }
  lopend.set(vak, nu);
  return daarna(nu, niets).then(() => { if (lopend.get(vak) !== nu) return false; lopend.delete(vak); return true });
}
/** Er staat iets anders in de lijst. Niet vanaf niets, anders knippert hij bij elke letter. */
export const verschijnt = el => { if (el && mag()) an(el, [{ opacity: .3 }, { opacity: 1 }], DUUR.vond, { vaart: 'linear' }) };
/** Het veld is weg: wat nog op zijn laatste stap stond, laat los. */
export const laatLos = vak => { for (const x of vak.querySelectorAll('.loep-veld *')) x.getAnimations?.().forEach(a => a.cancel()) };
