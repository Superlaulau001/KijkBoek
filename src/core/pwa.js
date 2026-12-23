// Service worker (alleen webversie): offline werken en melding bij een nieuwe versie.
import { $ } from './dom.js';
import { APP_NAME } from '../app.config.js';
import { t } from './i18n/index.js';
import { isNative } from './platform.js';
import { opVoorgrond } from './levensloop.js';

function showUpdate(reg){
  if($('.update'))return;
  const u=document.createElement('div');u.className='update';
  u.innerHTML='<span></span><button></button>';
  u.querySelector('span').textContent=t('ui.nieuweVersie',{app:APP_NAME});u.querySelector('button').textContent=t('ui.bijwerken');
  u.querySelector('button').onclick=()=>{window.__upd=true;if(reg.waiting)reg.waiting.postMessage('SKIP_WAITING');else location.reload()};
  document.body.appendChild(u);
}

/**
 * De testversie zit achter een slot (docs/plan-website.md, stap 4). Is dat verlopen, dan opent de bewaarde app nog gewoon, maar kan er geen nieuwe
 * versie meer bij. Dan halen we de service worker weg en verversen we: je ziet het slot, en daarna de nieuwste versie. Je films blijven staan.
 */
async function langsHetSlot(reg){
  if(!/^test\./.test(location.hostname)||!navigator.serviceWorker.controller)return;
  const r=await fetch('/',{method:'HEAD',redirect:'manual',cache:'no-store'});   // HEAD: gaat langs de service worker
  if(r.type==='opaqueredirect'&&await reg.unregister())location.reload();
}

/** Start de service worker. Alleen in de gebouwde webversie, niet tijdens `npm run dev` en niet in de iOS-app. */
export function startPwa(){
  if(isNative())return;
  if(!(import.meta.env.PROD&&'serviceWorker' in navigator&&location.protocol!=='file:'))return;
  navigator.serviceWorker.register('/sw.js').then(reg=>{
    if(reg.waiting&&navigator.serviceWorker.controller)showUpdate(reg);
    reg.addEventListener('updatefound',()=>{const w=reg.installing;if(!w)return;
      w.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)showUpdate(reg)})});
    opVoorgrond(()=>reg.update().catch(()=>{}));
    langsHetSlot(reg).catch(()=>{});
  }).catch(()=>{});
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(window.__upd)location.reload()});
}
