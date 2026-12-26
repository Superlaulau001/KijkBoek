// Op een laptop staat een gesprek of een groep naast de lijst waar je hem koos (core/sheets.js, registerNaast). Een film die je daar opent niet:
// die krijgt de hele pagina, en daarna sta je weer in het gesprek. In de lijst is te zien wat er open is, en een ongelezen gesprek blijft op zijn plek
// staan als je het opent: anders versprong (of verdween, bij Ongelezen) de rij waar je net op klikte.
import { $ } from '../../core/dom.js';
import { S } from '../../core/shell.js';
import { registerNaast } from '../../core/sheets.js';
import { bron } from './bron.js';
import { EERSTE_DEEL } from './delen.js';

const SOORTEN = ['gesprek', 'groep', 'vriend', 'vanVriend', 'lijstVan', 'nieuwGesprek', 'nieuweGroep', 'groepMenu', 'groepLeden', 'filmKies'];
let open = null, vast = new Set();

/** Hoort dit gesprek bovenaan, bij wat ongelezen is? Ook als het dat was toen je het hiernaast opende, zolang je in dit deel blijft. De quizgroep nooit. */
export const bovenaan = l => l.soort !== 'quiz' && (!!l.ongelezen || vast.has(l.id));
export const maakLos = () => { vast = new Set() };

/** De rij van wat er open is krijgt een andere kleur. Ook na opnieuw tekenen van de lijst. */
export function markeer() {
  $('#v-sociaal')?.querySelectorAll('[data-gesprek], [data-groep]').forEach(b => {
    const aan = (open?.k === 'gesprek' && b.dataset.gesprek === open.id) || (open?.k === 'groep' && b.dataset.groep === open.id);
    if (aan) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
  });
}
registerNaast(d => S.tab === 'sociaal' && S.soc !== EERSTE_DEEL && SOORTEN.includes(d.k), d => {
  if (d?.k === 'gesprek' && bron().gesprek(d.id).info?.ongelezen) vast.add(d.id);
  if (open !== d) { open = d; markeer() }
});
