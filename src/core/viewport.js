// iOS-schermfixes: niet inzoomen, schermhoogte, toetsenbord, alleen staand, en herstel na het toetsenbord.
// Op de website mag je wel inzoomen en draait de pagina gewoon mee met je telefoon of tablet.
import { $, rolNodig } from './dom.js';
import { opVoorgrond } from './levensloop.js';
import { werk } from './meting/index.js';
import { topS } from './sheets.js';
import { isNative } from './platform.js';

const app = isNative(), telefoon = Math.min(screen.width, screen.height) < 600;
/** Een app die iOS zelf een vast scherm geeft: de iOS-app, of de website op het beginscherm van een iPhone. Op een laptop, een tablet en Android
 *  is een geïnstalleerde website gewoon zo groot als zijn venster. */
const vastScherm = () => (app ? matchMedia('(display-mode: standalone)').matches || navigator.standalone === true : telefoon && navigator.standalone === true);

/** f, maar gemeten als werk (opstartmeting, alleen met flags.meten). */
const gemeten = (naam, f) => (...a) => { const klaar = werk(naam); try { return f(...a) } finally { klaar() } };

const orientHooks = [];
/** Laat een functie meelopen als de app zichzelf draait (bijv. Clips). */
export const onOrient = f => { orientHooks.push(f); };
/** Hoe ver de telefoon gedraaid is: 0, 90 of -90. */
export const getDev = () => DEV;

/* ============ inzoomen: in de iOS-app niet, op de website wel ============ */
// In de iOS-app houdt de viewport in index.html inzoomen al tegen. Luisteraars die hetzelfde doen, zoals hier eerst, laten elke scroll wachten
// tot de app klaar is met wat hij aan het doen is (22 dec 2026 gemeten in de simulator: app 0,7 s bezig = scrollen begint 0,7 s later).
if(!app){
  document.documentElement.classList.add('web');   // voor de opmaak: dit is de website, niet de iOS-app (base.css)
  document.querySelector('meta[name=viewport]')?.setAttribute('content','width=device-width, initial-scale=1, viewport-fit=cover');
}
/* ============ schermhoogte: iOS rekent die in beginscherm-apps soms te kort ============ */
/* ============ toetsenbord: iOS schuift de app niet mee, dus meten we zelf hoe hoog het toetsenbord is ============ */
/** Wat zelf rolt als je erin typt: een venster, of een account maken met je filmpas (features/account/maken.css). */
const ROLT='#panel,.pmrol';
/** Hoe het nu is, als je daarin typt: {kbd: zoveel ligt er achter het toetsenbord, top: zo ver schoof iOS het scherm omhoog}. Anders null. */
function kbNu(){
  const vv=window.visualViewport,veld=document.activeElement;
  if(!vv||DEV||!veld||!/^(INPUT|TEXTAREA)$/.test(veld.tagName)||!veld.closest(ROLT))return null;
  const bord=document.body.getBoundingClientRect().height-vv.height*(vv.scale||1);   // zo hoog is het toetsenbord (ingezoomd telt niet mee)
  return bord>=40?{kbd:Math.max(0,Math.round(bord-vv.offsetTop)),top:Math.max(0,Math.round(vv.offsetTop))}:null;
}
let kbWas=null;
const kbFit=gemeten('toetsenbord',function(){
  const vv=window.visualViewport;if(!vv)return;
  const html=document.documentElement,open=kbWas=kbNu();
  // een gesprek (desc.onder) dat onderaan stond, blijft onderaan: anders verdwijnen de laatste berichten achter het toetsenbord
  const p=document.querySelector('#panel'),volg=!!topS()?.onder&&p.scrollHeight-p.scrollTop-p.clientHeight<40;
  html.style.setProperty('--kbd',(open?open.kbd:0)+'px');html.classList.toggle('kbd',!!open);
  // iOS schuift bij het openen het hele scherm omhoog. Terugzetten; lukt dat niet, dan begint het venster lager (.sheet), zodat de kop in beeld blijft.
  html.style.setProperty('--kbtop',(open?open.top:0)+'px');
  if(volg)p.scrollTop=p.scrollHeight;
  if(open){if(window.scrollY||vv.offsetTop>0)window.scrollTo(0,0);
    clearTimeout(kbFitT);kbFitT=setTimeout(toonVak,60)}
});
let kbFitT=0;
/** Het vak waarin je typt boven het toetsenbord. We rollen alleen het venster zelf: scrollIntoView kent het toetsenbord niet, en schoof daarom de hele app
 *  omhoog. Dat zetten wij terug, en zo sprong het venster op en neer zolang het toetsenbord open was (27 dec 2026 gezien in de simulator). */
function toonVak(){
  const a=document.activeElement,p=a?.closest?.(ROLT),vv=window.visualViewport;if(!p)return;
  const r=a.getBoundingClientRect(),v=p.getBoundingClientRect(),nog=v.top-p.parentElement.getBoundingClientRect().top-p.offsetTop;   // nog: het venster schuift misschien nog open
  p.scrollTop+=rolNodig({top:r.top-nog,bottom:r.bottom-nog},v.top-nog,Math.min(v.bottom-nog,vv.offsetTop+vv.height));
}
if(window.visualViewport){visualViewport.addEventListener('resize',kbFit);visualViewport.addEventListener('scroll',kbFit)}
/** iOS meldt niet altijd dat er iets veranderde. Kwam de balk met de pijltjes en het vinkje er later bij, dan lag het schrijfvak daarachter tot je het toetsenbord dichtdeed
 *  (29 dec 2026, één keer gezien in de simulator). Daarom kijken we na het openen nog een paar keer, en bij elke letter. Klopt het al, dan verandert er niets: anders
 *  sprong het venster terug naar je schrijfvak terwijl je erdoor rolt. */
const NOG_EENS=[300,700,1500];
const kbNog=()=>{const nu=kbNu();if(nu?.kbd!==kbWas?.kbd||nu?.top!==kbWas?.top)kbFit()};
document.addEventListener('focusin',()=>{setTimeout(kbFit,50);NOG_EENS.forEach(ms=>setTimeout(kbNog,ms))});
document.addEventListener('input',kbNog);
document.addEventListener('focusout',()=>setTimeout(kbFit,80));
function fitApp(){
  if(!vastScherm())return;
  const land=matchMedia('(orientation: landscape)').matches;
  const h=land?Math.min(screen.width,screen.height):Math.max(screen.width,screen.height);
  document.documentElement.style.setProperty('--apph',h+'px');
}
/* ============ alleen staand: draait de telefoon, dan draait de app terug en blijft hij rechtop ============ */
// Een beginscherm-app op de iPhone kan de schermstand niet vastzetten. Daarom draait de app zichzelf een kwartslag
// terug als de telefoon liggend gaat: alles blijft rechtop ten opzichte van de telefoon, ook als je op je zij ligt.
let DEV=0;   // hoe ver de telefoon gedraaid is: 0, 90 of -90
function devAngle(){
  if(!(app&&telefoon&&innerWidth>innerHeight))return 0;   // alleen de iOS-app, op een telefoon die echt ligt
  let a=typeof window.orientation==='number'?window.orientation:screen.orientation?screen.orientation.angle:90;
  if(a===270)a=-90;return a===-90?-90:90;
}
export function orient(){
  const a=devAngle(),h=document.documentElement,b=document.body;DEV=a;
  h.classList.toggle('land90',a===90);h.classList.toggle('land-90',a===-90);
  if(a){const W=innerWidth,H=innerHeight;
    Object.assign(b.style,{width:H+'px',height:W+'px',left:(W-H)/2+'px',top:(H-W)/2+'px',right:'auto',transform:`rotate(${-a}deg)`})}
  else['width','height','left','top','right','transform'].forEach(k=>b.style.removeProperty(k));
  orientHooks.forEach(f=>f());
}
addEventListener('resize',()=>setTimeout(orient,60));addEventListener('orientationchange',()=>setTimeout(orient,250));
if(screen.orientation&&screen.orientation.addEventListener)screen.orientation.addEventListener('change',()=>setTimeout(orient,60));
fitApp();addEventListener('resize',fitApp);addEventListener('orientationchange',()=>setTimeout(fitApp,250));

/* ============ iOS-fout: na het toetsenbord blijft een beginscherm-app ~60 punten te kort ============ */
// In een app op het beginscherm krimpt iOS het scherm zodra het toetsenbord één keer open is geweest, en het groeit
// daarna niet meer terug: de balk onderin staat dan te hoog en onderin blijft een lege band. Door de app heel even te
// verbergen en meteen weer te tonen, meet iOS het scherm opnieuw en klopt alles weer.
let fullIH=innerHeight;
const typingNow=()=>{const a=document.activeElement;return !!(a&&/^(INPUT|TEXTAREA)$/.test(a.tagName))};
function expectedIH(){
  if(vastScherm()&&!DEV&&innerHeight>=innerWidth)return Math.max(fullIH,screen.height);
  return fullIH;
}
addEventListener('resize',()=>{if(!typingNow())fullIH=Math.max(fullIH,innerHeight)});
addEventListener('scroll',()=>{if(!typingNow()&&(scrollY||scrollX))scrollTo(0,0)},{passive:true});
export function screenInfo(){
  const vv=window.visualViewport,b=document.body.getBoundingClientRect();
  const st=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  return [`${innerHeight}/${screen.height}`,vv?Math.round(vv.height)+'+'+Math.round(vv.offsetTop):'-',Math.round(b.height),
    'balk '+getComputedStyle($('#tabs')).paddingBottom+' tot '+Math.round($('#tabs').getBoundingClientRect().bottom),app?'iOS-app':st?'app':'web'].join(' · ');
}
const healViewport=gemeten('scherm herstellen',function(){
  if(!telefoon||typingNow()||DEV)return;   // op een laptop of tablet is een kleiner venster gewoon een kleiner venster
  if(innerHeight>=expectedIH()-4)return;
  const sc=$('#scroller'),p=$('#panel'),y1=sc?sc.scrollTop:0,y2=p?p.scrollTop:0,b=document.body;
  b.style.display='none';void b.offsetHeight;b.style.display='';
  if(sc)sc.scrollTop=y1;if(p)p.scrollTop=y2;
  fullIH=Math.max(fullIH,innerHeight);
});
document.addEventListener('focusout',e=>{if(e.target&&/^(INPUT|TEXTAREA)$/.test(e.target.tagName))setTimeout(healViewport,140)});
opVoorgrond(()=>setTimeout(healViewport,120));   // ook terug uit de paginacache (pageshow): zie core/levensloop.js
setTimeout(healViewport,600);
