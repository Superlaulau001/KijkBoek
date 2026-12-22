// Balk 'Op je kijklijst gezet' met knop naar lijsten.
import { $ } from './dom.js';
import { esc } from './format.js';
import { svg } from '../ui/icon.js';
import { t } from './i18n/index.js';

export let sbT=0;
export function saveBar(id){
  const el=$('#savebar');$('#toast').classList.remove('show');
  const s=$('#sheet').classList;el.classList.toggle('insheet',s.contains('open')&&!s.contains('met-tabs'));
  el.innerHTML=`<span class="ok">${svg('check',3.2)}</span><span>${t('ui.opKijklijstGezet')}</span><button data-lpick="${esc(id)}">${t('ui.aanLijstToevoegen')}${svg('chev',2.4)}</button>`;
  el.classList.remove('show');void el.offsetWidth;el.classList.add('show');
  clearTimeout(sbT);sbT=setTimeout(hideSaveBar,5000);
}
export function hideSaveBar(){clearTimeout(sbT);const el=$('#savebar');if(el)el.classList.remove('show')}
