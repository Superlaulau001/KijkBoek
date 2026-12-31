// Een pil met een paar keuzes naast elkaar: de vraag erboven, en eronder wat je keuze betekent (docs/stijl.md). Het lichte vak schuift naar de knop die je kiest:
// kiesKnop(knop) uit beweeg/vak.js. Alleen tekenen; wat een keuze doet staat in zijn attr. Opmaak: pil.css.
import { $ } from '../core/dom.js';
import { esc } from '../core/format.js';
import { tekenWoorden } from './beweeg/woord.js';

/** id = van de vraag; de uitleg heet dan id + 'uit'. keuzes = [{tekst, attr, aan}]. Alles gewone tekst: hier wordt het ge-escaped. */
export const pilKeuze = ({ id, vraag, keuzes, uitleg }) => `<div class="pilkeuze"><span id="${id}">${esc(vraag)}</span><div class="pil keuzerij" role="group" aria-labelledby="${id}">${keuzes.map(k =>
  `<button type="button" class="${k.aan ? 'on' : ''}" ${k.attr} aria-pressed="${!!k.aan}"><span class="ktekst">${esc(k.tekst)}</span></button>`).join('')}</div><p id="${id}uit">${esc(uitleg)}</p></div>`;
/** De uitleg gaat over in die van je nieuwe keuze. */
export function zetPilUitleg(id, uitleg) { const p = $(`#${id}uit`); if (p) tekenWoorden(() => [p], () => { p.textContent = uitleg }) }
