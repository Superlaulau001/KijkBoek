// Het vak achter wat je koos gaat naar je nieuwe keuze toe: uitgerekt onderweg, even plat als het aankomt, en dan terug in vorm (rekStappen in stappen.js).
// Het laagje zit in de knop waar het uitkomt. Zo blijft het staan als het scherm intussen nog eens met hetzelfde wordt getekend.
import { DUUR, pilStappen, rekStappen } from './stappen.js';
import { cssVar, haalEraf, legErop } from '../../core/dom.js';
import { an, anker, daarna, laag, mag, niets } from './basis.js';

const nummer = knop => [...knop.parentElement.children].indexOf(knop);
/** De tekst van een knop, en het gekleurde vak erachter: de knop zelf, of een stuk daarvan. */
const tekst = knop => knop?.querySelector('.ktekst'), vlak = knop => tekst(knop)?.parentElement;
/** De tekst waar het vak vertrekt en die waar het aankomt wisselen van kleur op het moment dat het vak daar is. */
function kleuren(oud, nieuw, duur) {
  const aan = nieuw && getComputedStyle(nieuw).color, uit = oud && getComputedStyle(oud).color; if (!uit || aan === uit) return;
  const wissel = (el, van, naar, om) => an(el, [{ color: van }, { color: van, offset: om }, { color: naar, offset: om + .14 }, { color: naar }], duur, { vaart: 'linear' });
  wissel(oud, aan, uit, .16); wissel(nieuw, uit, aan, .24);
}

/**
 * Vóór het tekenen: const erna = onthoudVak(gekozen knop). Erna: erna(de knop die nu gekozen is). De rij heeft de klasse 'keuzerij' en de tekst van een knop
 * staat in een <span class="ktekst"> (beweeg.css). Is een knop die je niet koos ook gekleurd, dan zet de rij --bw-rust op die kleur. → een belofte: het vak is er
 */
export function onthoudVak(knop, { duur = DUUR.vak } = {}) {
  const van = mag() && vlak(knop)?.getBoundingClientRect(), nr = van && nummer(knop); if (!van?.width) return () => Promise.resolve();
  return nieuw => {
    const v = vlak(nieuw); if (!v?.isConnected || nummer(nieuw) === nr) return Promise.resolve();
    const oud = nieuw.parentElement.children[nr], o = vlak(oud)?.getBoundingClientRect() || van, n = v.getBoundingClientRect();   // de rij kan net gerold zijn
    const vorm = getComputedStyle(v), rond = Math.min(parseFloat(vorm.borderTopLeftRadius) || 0, n.height / 2, n.width / 2), laagje = laag('bw-vak'), [links, midden, rechts] = [1, 2, 3].map(() => laag(''));
    laagje.append(links, midden, rechts); laagje.style.color = vorm.backgroundColor; laagje.style.setProperty('--bw-rond', rond + 'px'); kleuren(tekst(oud), tekst(nieuw), duur);
    anker(v); legErop(v, laagje); v.classList.add('bw-keuze');
    const s = pilStappen({ ver: o.left + o.width / 2 - n.left - n.width / 2, b: n.width, was: van.width / n.width, rond });
    return daarna([[laagje, s.geheel], [links, s.links], [midden, s.midden], [rechts, s.rechts]].map(([el, stappen]) => an(el, stappen, duur)), () => { haalEraf(laagje); if (!v.querySelector('.bw-vak')) v.classList.remove('bw-keuze') });
  };
}
/** Een andere knop kiezen in een rij waar de keuze aan de klasse 'on' te zien is, zonder iets opnieuw te tekenen. → een belofte: het vak is er */
export function kiesKnop(knop) {
  const rij = [...knop.parentElement.children], erna = onthoudVak(rij.find(b => b.classList.contains('on')));
  for (const b of rij) { b.classList.toggle('on', b === knop); b.setAttribute('aria-pressed', b === knop) }
  return erna(knop);
}

/** De streep bij de open tab (ui/tabbar.js): onder op een telefoon gaat hij opzij, in het menu links op en neer. Hoe verder, hoe langer hij wordt. */
export function onthoudStreep(knop) {
  if (!mag() || !knop) return niets;
  const r = knop.getBoundingClientRect(), nr = nummer(knop); if (!r.width) return niets;
  return nieuw => {
    if (!nieuw?.isConnected || nummer(nieuw) === nr) return;
    const n = nieuw.getBoundingClientRect(), staand = Math.abs(n.top - r.top) > Math.abs(n.left - r.left), b = staand ? n.height : n.width, ver = staand ? r.top - n.top : r.left - n.left;
    const streep = laag('bw-streep' + (staand ? ' staand' : '')); anker(nieuw); legErop(nieuw, streep); nieuw.classList.add('bw-tab');
    const klaar = an(streep, rekStappen({ ver, b, staand, lang: 1 + Math.abs(ver) / b * .34, plat: .72, deuk: .7 }), DUUR.streep);
    daarna(klaar, () => { haalEraf(streep); if (!nieuw.querySelector('.bw-streep')) nieuw.classList.remove('bw-tab') });
  };
}

/** Een schakelaar gaat om. el = de schakelaar; het bolletje is zijn ::after, b px breed, en staat aan ver px verder naar rechts. Aanroepen als hij al om staat. */
export function schakel(el, aan, { b = 22, ver = 18 } = {}) {
  if (!mag() || !el) return; const x = aan ? ver : 0;
  const kleur = (van, deel) => an(el, [{ backgroundColor: cssVar(van) }, { backgroundColor: getComputedStyle(el, deel).backgroundColor }], 120, { vaart: 'linear', deel });
  kleur(aan ? '--kleur-rand' : '--kleur-accent'); kleur(aan ? '--kleur-tekst' : '--kleur-op-accent', '::after');
  an(el, rekStappen({ ver: aan ? -ver : ver, b, lang: 1.36, plat: .84, deuk: .78 }).map(s => ({ ...s, transform: `translateX(${x}px) ${s.transform}` })), DUUR.schakelaar, { deel: '::after' });
}
