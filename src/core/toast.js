// Korte melding onderin (of bovenin als er een sheet open is).
import { $ } from './dom.js';
import { hideSaveBar } from './savebar.js';

export let tt=0;
export function toast(msg){const t=$('#toast');t.classList.toggle('attop',$('#sheet').classList.contains('open'));if(!t.classList.contains('attop'))hideSaveBar();t.textContent=msg;t.classList.add('show');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('show'),2600)}
