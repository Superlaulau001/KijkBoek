// De vakjes voor de code uit je mail (docs/stijl.md). Over de vakjes ligt één doorzichtig tekstveld: zo werkt plakken gewoon, en kan de telefoon de code in één keer
// invullen. Wat er met de code gebeurt weet het onderdeel zelf. Opmaak: invulveld.css.
import { esc } from '../core/format.js';
import { attrs as alsAttrs } from './button.js';

const MEEST = 10;   // langer is een code van Supabase nooit
const alsCode = tekst => tekst.replace(/[^0-9]/g, '').slice(0, MEEST);
const vakjes = (code, aantal) => Array.from({ length: Math.max(aantal, code.length) }, (_, i) => `<i${i === code.length ? ' class="nu"' : ''}>${code[i] || ''}</i>`).join('');

/** aantal = hoeveel cijfers de code heeft; attrs = {name: 'code', …}. */
export const codeVak = ({ id, naam, aantal, code = '', attrs = {} }) => `<div class="cvak" data-aantal="${aantal}"><div class="cvakjes" aria-hidden="true">${vakjes(code, aantal)}</div>
  <input id="${id}" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="one-time-code" aria-label="${esc(naam)}" value="${esc(code)}"${alsAttrs(attrs)}></div>`;

/** Je typte of plakte iets: de vakjes laten het zien. → {code, vol: alle cijfers staan er} */
export function zetCode(input) {
  const code = alsCode(input.value), vak = input.closest('.cvak'), aantal = +vak.dataset.aantal;
  if (input.value !== code) input.value = code;   // geplakt met een spatie of een streepje erin
  vak.querySelector('.cvakjes').innerHTML = vakjes(code, aantal); return { code, vol: code.length === aantal };
}
/** De code klopte niet: de vakjes weer leeg, voor de volgende poging. */
export function leegCode(input) { if (input) { input.value = ''; zetCode(input) } }
/** Tik je op de vakjes, dan typ je altijd achteraan verder: waar de cursor staat zie je niet. */
document.addEventListener('click', e => { if (e.target.matches?.('.cvak input')) try { e.target.setSelectionRange(MEEST, MEEST) } catch (f) {} });
