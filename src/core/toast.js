// Korte melding onderin (of bovenin als er een sheet open is).
// toast(tekst) of toast(tekst, { voor: html }): html vóór de tekst, bijv. het maatje (ui/mascotte.js) dat klapt of juicht.
// Zie je op het scherm zelf al wat er gebeurde? Dan zeg(tekst): die is er alleen voor wie de app laat voorlezen.
import { $ } from './dom.js';
import { esc } from './format.js';
import { hideSaveBar } from './savebar.js';

export let tt=0;
let leeg=0;
export function toast(msg,{voor}={}){
  const t=$('#toast');
  t.classList.toggle('attop',$('#sheet').classList.contains('open'));
  if(!t.classList.contains('attop'))hideSaveBar();
  clearTimeout(leeg);
  t.classList.toggle('met-maatje',!!voor);
  if(voor)t.innerHTML=voor+`<span>${esc(msg)}</span>`;else t.textContent=msg;
  t.classList.add('show');clearTimeout(tt);
  // na het wegschuiven leegmaken: dan stopt een poppetje in de melding ook (anders beweegt hij onzichtbaar door)
  tt=setTimeout(()=>{t.classList.remove('show');leeg=setTimeout(()=>{t.textContent='';t.classList.remove('met-maatje')},400)},voor?3200:2600);
}

let hoor=0;
/** Alleen hardop. Eerst leeg en daarna pas de tekst: anders hoor je dezelfde zin een tweede keer niet. Daarna weer leeg: het is geen tekst om naartoe te vegen. */
export function zeg(msg){
  const p=$('#zeg');clearTimeout(hoor);p.textContent='';
  hoor=setTimeout(()=>{p.textContent=msg;hoor=setTimeout(()=>{p.textContent=''},2600)},100);
}
