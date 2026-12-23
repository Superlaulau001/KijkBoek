// De gebouwde app zoals hij in de iOS-app draait: op capacitor://localhost, in WebKit (docs/plan-website.md, stap 2 en 3). Bewaakt dat wat voor de
// website is gemaakt, de iOS-app met rust laat: vaste opening, geen adressen, niet inzoomen, geen service worker, geen welkomstpagina.
// npm run build && node tools/rooktest/webkit/app.mjs     duurt ongeveer 10 seconden; heeft Xcode nodig (swiftc). Exit 1 als er iets mis is.
// De native kant is nagebootst en antwoordt niet: trillen, statusbalk en de opstartspoel test je op een echte iPhone.
import { maakProef } from './draai.mjs';

const { s, draai } = maakProef('capacitor://localhost/', {
  map: new URL('../../../dist', import.meta.url).pathname,
  extra: `;window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'ios'};new MutationObserver((_,o)=>{const i=document.querySelector('#intro');if(i&&i.classList.contains('weg')){window.__weg=[performance.now(),i.classList.contains('kort')];o.disconnect()}}).observe(document,{subtree:true,childList:true,attributes:true});`
}), A = (naam, code, uitkomst) => s('A', naam, code, uitkomst);

A('de app start', `return [location.href,document.title,$('#tabs').children.length>0,!$('#v-zoek').hidden,document.fonts.check('16px Jost')]`, ['capacitor://localhost/', 'Fillem', true, true, true]);
A('de spoel blijft even staan', `return [__weg[0]>1550&&__weg[0]<2600,__weg[1]]`, [true, false]);
// dat doen de viewport en touch-action (base.css) samen; luisteraars die het ook doen, laten elke scroll wachten tot de app klaar is (core/viewport.js)
A('niet inzoomen, zonder luisteraars', `const e=new Event('gesturestart',{bubbles:true,cancelable:true});document.dispatchEvent(e);return [$('meta[name=viewport]').content.includes('user-scalable=no'),e.defaultPrevented,document.documentElement.classList.contains('web'),getComputedStyle(document.documentElement).touchAction]`, [true, false, false, 'pan-x pan-y']);
A('', `click('#tabs [data-tab="profiel"]');await w(300);click('#tabs [data-tab="browse"]');await w(300)`);
A('geen adressen: tabs', `return [location.pathname,history.length,history.state,document.title,$('#v-browse').hidden]`, ['/', 1, null, 'Fillem', false]);
A('', `click('#tabs [data-tab="profiel"]');await w(200);click('.ptabs [data-cv="lijsten"]');await w(200);click('[data-act="lmake"]');await w(500)`);
A('een venster opent en sluit', `const was=!$('#sheet').hidden;click('#sheet .scrim');await w(600);return [was,$('#sheet').hidden,location.pathname,history.length]`, [true, true, '/', 1]);
A('geen service worker', `return navigator.serviceWorker?(await navigator.serviceWorker.getRegistrations().catch(()=>[])).length:0`, 0);
const FOUTEN = `return __fout.filter(x=>!/not implemented|niet beschikbaar|TMDB|Load failed|access control/i.test(x)).slice(0,5)`;
A('geen fouten', FOUTEN, []);
// alle proeven hierboven draaien zonder accounts; nu met, en er is nog niemand ingelogd
A('', `localStorage.setItem('kb-vlaggen',JSON.stringify({at:0,rijen:[]}))`); A('', 'herlaad');
A('niet ingelogd: meteen het inlogscherm, geen welkomstpagina', `await tot(()=>!$('#poort').hidden&&$('#poort h1'));return [!!$('#p-form'),!!$('#p-wachtwoord'),!!$('#poort .welkom'),!!$('#poort [data-poort="welkom"]')]`, [true, true, false, false]);
A('geen fouten bij het inloggen', FOUTEN, []);
draai();
