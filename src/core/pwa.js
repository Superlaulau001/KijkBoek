// Service worker (alleen webversie): offline werken en melding bij een nieuwe versie.
import { APP_NAME } from '../app.config.js';
import { t } from './i18n/index.js';
import { isNative } from './platform.js';
import { opVoorgrond } from './levensloop.js';
import { haalNieuwste } from './herlaad.js';
import { toonNieuweVersie } from './nieuweversie.js';
import { zodraVrij } from './rust.js';

let zelf=false;   // je klikte hier op Bijwerken
/** Zo lang (ms) mag de nieuwe service worker erover doen om het over te nemen. Loopt er nog iets via de oude, zoals een poster op traag internet, dan wacht hij daar
 *  minutenlang op en leek de knop niets te doen (nagemeten in Chrome, 23 december 2026). Dan halen we de nieuwe versie rechtstreeks op. */
export const OVERNEMEN_MS=3000;
export function werkBij(reg,haal=haalNieuwste){
  zelf=true;if(!reg.waiting)return location.reload();
  reg.waiting.postMessage('SKIP_WAITING');setTimeout(haal,OVERNEMEN_MS);
}
const showUpdate=reg=>toonNieuweVersie(t('ui.nieuweVersie',{app:APP_NAME}),()=>werkBij(reg));

/**
 * De testversie zit achter een slot (docs/plan-website.md, stap 4). Is dat verlopen, dan opent de bewaarde app nog gewoon, maar kan er geen nieuwe
 * versie meer bij. Dan halen we de service worker weg en verversen we: je ziet het slot, en daarna de nieuwste versie. Je films blijven staan.
 */
async function langsHetSlot(reg){
  if(!/^test\./.test(location.hostname)||!navigator.serviceWorker.controller)return;
  const r=await fetch('/',{method:'HEAD',redirect:'manual',cache:'no-store'});   // HEAD: gaat langs de service worker
  if(r.type==='opaqueredirect'&&await reg.unregister())location.reload();
}

/**
 * Er neemt een andere service worker over. Klikte je hier op Bijwerken, dan meteen opnieuw laden. Klikte je in een ander tabblad, dan ook, zodra je hier even
 * niets doet: de bestanden van deze versie zijn net weggegooid, en 'Delen' of importeren zou hier dan niets meer doen. Bij je allereerste bezoek komt
 * hetzelfde seintje, maar dan is er niets veranderd.
 */
export function volgAnderTabblad(sw=navigator.serviceWorker,herlaad=()=>location.reload()){
  let hadEr=!!sw.controller;
  sw.addEventListener('controllerchange',()=>{if(zelf)herlaad();else if(hadEr)zodraVrij(herlaad);hadEr=true});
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
  volgAnderTabblad();
}
