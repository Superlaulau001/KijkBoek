// De gebouwde app zoals hij in de iOS-app draait: op capacitor://localhost, in WebKit (docs/plan-website.md, stap 2 en 3). Bewaakt dat wat voor de
// website is gemaakt, de iOS-app met rust laat: vaste opening, geen adressen, niet inzoomen, geen service worker, geen welkomstpagina. En de noodknop
// van de iOS-app (core/dicht.js).
// npm run build && node tools/rooktest/webkit/app.mjs     duurt ongeveer 20 seconden; heeft Xcode nodig (swiftc). Exit 1 als er iets mis is.
// De native kant is nagebootst en antwoordt niet: trillen, statusbalk en de opstartspoel test je op een echte iPhone.
import { maakProef } from './draai.mjs';

const { s, draai } = maakProef('capacitor://localhost/', {
  map: new URL('../../../dist', import.meta.url).pathname,
  extra: `;window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'ios'};new MutationObserver((_,o)=>{const i=document.querySelector('#intro');if(i&&i.classList.contains('weg')){window.__weg=[performance.now(),i.classList.contains('kort')];o.disconnect()}}).observe(document,{subtree:true,childList:true,attributes:true});
/* de vlaggen op afstand: wat er in proef-vlaggen staat; en tellen of de eigen opslag open is gegaan */
{const haal=window.fetch;window.fetch=(v,...r)=>{const l=localStorage.getItem('proef-vlaggen');return l&&String(v?.url||v).includes('/app_vlaggen')?Promise.resolve(new Response(l,{headers:{'Content-Type':'application/json'}})):haal(v,...r)}}
window.__open=0;{const was=IDBFactory.prototype.open;IDBFactory.prototype.open=function(...x){window.__open++;return was.apply(this,x)}}`
}), A = (naam, code, uitkomst) => s('A', naam, code, uitkomst);

A('de app start', `return [location.href,document.title,$('#tabs').children.length>0,!$('#v-zoek').hidden,getComputedStyle(document.body).fontFamily.startsWith('system-ui')&&document.fonts.size===0]`, ['capacitor://localhost/', 'Fillem', true, true, true]);
A('de spoel blijft even staan', `return [__weg[0]>1550&&__weg[0]<2600,__weg[1]]`, [true, false]);
// dat doen de viewport en touch-action (base.css) samen; luisteraars die het ook doen, laten elke scroll wachten tot de app klaar is (core/viewport.js)
A('niet inzoomen, zonder luisteraars', `const e=new Event('gesturestart',{bubbles:true,cancelable:true});document.dispatchEvent(e);return [$('meta[name=viewport]').content.includes('user-scalable=no'),e.defaultPrevented,document.documentElement.classList.contains('web'),getComputedStyle(document.documentElement).touchAction]`, [true, false, false, 'pan-x pan-y']);
A('', `click('#tabs [data-tab="profiel"]');await w(300);click('#tabs [data-tab="browse"]');await w(300)`);
A('geen adressen: tabs', `return [location.pathname,history.length,history.state,document.title,$('#v-browse').hidden]`, ['/', 1, null, 'Fillem', false]);
// het zoekveld en het toetsenbord bewegen samen; de blauwe rand staat er al bij je tik (features/zoeken/veld.js)
A('zoeken: meteen de rand, dan het toetsenbord, en daarmee het veld', `const q=$('#q'),k=$('.zkop'),nu=()=>['typt','open'].map(x=>k.classList.contains(x)).concat(document.activeElement===q),e=new MouseEvent('mousedown',{bubbles:true,cancelable:true});q.dispatchEvent(e);const uit=[e.defaultPrevented,nu()];await tot(()=>nu()[2]);uit.push(nu());await tot(()=>nu()[1]);uit.push(nu());click('.zstop');uit.push(nu());await tot(()=>!nu()[1]);uit.push(nu());return uit`, [true, [true, false, false], [true, false, true], [true, true, true], [false, true, true], [false, false, false]]);
A('', `click('#tabs [data-tab="profiel"]');await w(200);click('.ptabs [data-cv="lijsten"]');await w(200);click('[data-act="lmake"]');await w(500)`);
A('een venster opent en sluit', `const was=!$('#sheet').hidden;click('#sheet .scrim');await w(600);return [was,$('#sheet').hidden,location.pathname,history.length]`, [true, true, '/', 1]);
// het toetsenbord (core/toetsenbord.js), op een lijst, met het veld onderaan. De schil kondigt het aan en zegt daarna hoe laat het echt vertrok (ios/App/App/CapacitorView.swift);
// dat bootsen we hier na. __was = waar de kop en het veld staan zonder toetsenbord
const SCHIL = `const schil=(hoog,begin=0)=>dispatchEvent(new CustomEvent('toetsenbord',{detail:{hoog,duur:.38,begin}})),waar=s=>{const r=$(s).getBoundingClientRect();return [r.top,r.bottom].map(Math.round)},kop=()=>waar('#panel .kopbalk'),veld=()=>waar('#lerbij'),zelfde=(a,b)=>a.every((x,i)=>Math.abs(x-b[i])<2);`;
A('', `${SCHIL}click('[data-act="lmake"]');await tot(()=>$('#ln'));$('#ln').value='Proef';$('#ln').dispatchEvent(new Event('input',{bubbles:true}));click('[data-act="lsave"]');await tot(()=>$('#sheet').hidden&&$('#v-profiel [data-list]'));click('#v-profiel [data-list]');await tot(()=>$('#panel .lvoet #lerbij'));await w(600);$('#lerbij').focus({preventScroll:true});window.__was=[kop(),veld()]`);
A('het toetsenbord komt eraan: er verandert nog niets, tot het vertrekt', `${SCHIL}schil(336);const meteen=veld();await w(250);return [__was[1][1]>innerHeight-336,zelfde(__was[1],meteen),zelfde(__was[1],veld())]`, [true, true, true]);
A('dan gaat je veld mee tot er net boven, en de kop blijft staan', `${SCHIL}schil(336,Date.now());await w(100);const half=veld()[0];await w(500);const nu=veld();return [half<__was[1][0]&&half>nu[0],innerHeight-336-nu[1]>=0&&innerHeight-336-nu[1]<40,zelfde(__was[0],kop()),scrollY]`, [true, true, true, 0]);
A('het gaat weg: alles zakt terug naar waar het stond', `${SCHIL}document.activeElement.blur();schil(0);const vast=veld();schil(0,Date.now());await w(620);return [vast[1]<=innerHeight-336,zelfde(__was[0],kop()),zelfde(__was[1],veld())]`, [true, true, true]);
A('', `click('#panel .kopbalk button');await w(600)`);
A('geen service worker', `return navigator.serviceWorker?(await navigator.serviceWorker.getRegistrations().catch(()=>[])).length:0`, 0);
const FOUTEN = `return __fout.filter(x=>!/not implemented|niet beschikbaar|TMDB|Load failed|access control/i.test(x)).slice(0,5)`;
A('geen fouten', FOUTEN, []);
// alle proeven hierboven draaien zonder accounts; nu met, en er is nog niemand ingelogd
A('', `localStorage.setItem('kb-vlaggen',JSON.stringify({at:0,rijen:[]}))`); A('', 'herlaad');
A('niet ingelogd: meteen het inlogscherm, geen welkomstpagina', `await tot(()=>!$('#poort').hidden&&$('#poort h1'));return [!!$('#p-form'),!!$('#p-wachtwoord'),!!$('#poort .welkom'),!!$('#poort [data-poort="welkom"]')]`, [true, true, false, false]);
A('geen fouten bij het inloggen', FOUTEN, []);
// De noodknop appDicht, voor apps ouder dan 999.0. De eerste keer weet de app het nog niet: hij gaat gewoon open, ziet de rij, en begint opnieuw.
const vlag = (...rijen) => `localStorage.setItem('proef-vlaggen',${JSON.stringify(JSON.stringify(rijen))})`, terugKomen = `for(const s of ['hidden','visible']){Object.defineProperty(document,'visibilityState',{value:s,configurable:true});document.dispatchEvent(new Event('visibilitychange'))}`;
const BLAD = `await tot(()=>$('#poort .welkom')&&!$('#intro'));return [$('#poort h1').textContent,$('#poort .wtekst p').textContent.includes('App Store'),!!$('#poort .btn'),$('#tabs').inert,__open]`;
A('', vlag({ naam: 'appDicht', aan: true, waarde: '999.0' })); A('', 'herlaad'); A('', 'wacht');
A('een te oude app gaat vanzelf dicht, met uitleg, en de eigen opslag blijft dicht', BLAD, ['Fillem is closed for a moment', true, false, true, 0]);
A('', 'herlaad'); A('ook als je hem opnieuw opent', BLAD, ['Fillem is closed for a moment', true, false, true, 0]);
A('', vlag({ naam: 'appDicht', aan: true, waarde: '1.0' }) + ';' + terugKomen); A('', 'wacht');
A('is deze versie wel goed, dan gaat hij vanzelf weer open', `await tot(()=>$('#p-form'));return [!!$('#poort .welkom'),__open>0]`, [false, true]);
A('geen fouten bij de noodknop', FOUTEN, []);
// Een te oude app (min_versie): wie nog moet inloggen, moet het ook zien, en lang genoeg om het te lezen
A('', vlag({ naam: 'min_versie', aan: true, waarde: '999.0' })); A('', 'herlaad');
A('een te oude app: de balk staat over het inlogscherm heen en blijft staan', `await tot(()=>$('.update')&&$('#p-form')&&!$('#intro'));await w(4500);const k=$('.usluit'),r=k.getBoundingClientRect();return [$('.update span').textContent,k.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))]`, ['A new version is available. Please update the app to keep using everything.', true]);
A('wegklikken kan, en dan blijft hij weg, ook als je later terugkomt', `click('.usluit');const t=Date.now;Date.now=()=>t()+11*60e3;${terugKomen};await w(700);return !!$('.update')`, false);
draai();
