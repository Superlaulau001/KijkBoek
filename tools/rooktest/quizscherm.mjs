// Het spelscherm van de filmquiz nagemeten in een echte browser, op elf maten: van een iPhone SE met vergrote weergave tot een laptop, ook met de browser op een halve hoogte.
//   1. Er verspringt niets, en alles past: elke stand (quizstanden.mjs) met gewone en grote letters, in het Nederlands en het Engels, met de langste teksten.
//      En elke stand heeft voor VoiceOver precies één kop (en geen zolang de vraag er nog niet is).
//   2. Het gordijn en het cijfer lopen gelijk met de klok: tijdens echt spelen (de oefenvragen), na drie seconden weg, na een toestel dat bleef hangen, als je
//      later binnenkomt, en met 'Verminder beweging'.
//   3. Wat je aanraakt: het kruisje en de terugknop van de browser ('Blijf' en 'Toch weg' kunnen nooit per ongeluk een antwoord zijn, en andersom), echte vingers
//      op de antwoorden, en je telefoon draaien. Op een laptop: Enter ingedrukt houden, en in een ander venster bezig zijn als de vraag begint.
// node tools/rooktest/quizscherm.mjs <url van een dev-server> [--maat=telefoon,1366x768] [--alleen=maten|tijd|vingers,terugknop,…]      Duurt een minuut. Exit 1 als er iets niet klopt.
import { startChrome, sleep } from './tabbladen-chrome.mjs';
import { MATEN } from './breed-schermen.mjs';

const args = process.argv.slice(2), url = args.find(a => !a.startsWith('--')), alleen = (args.find(a => a.startsWith('--maat=')) || '').slice(7).split(',').filter(Boolean);
if (!url) { console.log('Gebruik: node tools/rooktest/quizscherm.mjs http://localhost:5173/'); process.exit(1) }
/** Elke maat met de ruimte voor de statusbalk en de thuisbalk (Chrome heeft die niet). */
const VEILIG = { 'telefoon-smal': [20, 0], 'telefoon-klein': [20, 0], telefoon: [47, 34], 'telefoon-groot': [59, 34], tablet: [24, 20], liggend: [24, 20], laptop: [0, 0], laag: [0, 0], '1280x560': [0, 0], '1728x450': [0, 0], '1100x400': [0, 0] };
const maten = alleen.length ? alleen : Object.keys(VEILIG), mis = [], deel = (args.find(a => a.startsWith('--alleen=')) || '').slice(9).split(',').filter(Boolean), wil = naam => !deel.length || deel.includes(naam);
/** Een naam uit MATEN, of een eigen maat: --maat=1366x768 */
const maatVan = m => MATEN[m] || m.split('x').map(Number);

/** In de pagina: alle standen na elkaar in dezelfde laag, en nameten. → wat er niet klopt */
const NAMETEN = `const Q=await import('/tools/rooktest/quizstanden.mjs'),fout=[],W=innerWidth,H=innerHeight,zeg=(naam,wat)=>fout.push(naam+': '+wat);
const plek=e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.width,r.height].map(x=>Math.round(x*100)/100).join(' ')};
const tekst=e=>{const r=document.createRange();r.selectNodeContents(e);return r.getBoundingClientRect()},maat=e=>parseFloat(getComputedStyle(e).fontSize);
/* zonder de lege ruimte die het lettertype boven en onder de letters zelf heeft */
const letters=e=>{const r=tekst(e),b=e.querySelector('b'),f=maat(b&&!e.matches('.qstraks')?b:e);return {left:r.left,right:r.right,width:r.width,top:r.top+.3*f,bottom:r.bottom-.15*f}};
const binnen=(a,b,m=1)=>a.left>=b.left-m&&a.right<=b.right+m&&a.top>=b.top-m&&a.bottom<=b.bottom+m;
const stil=document.createElement('style');stil.textContent='.qspel *,.qspel *::before,.qspel *::after{animation:none!important;transition:none!important}';document.head.append(stil);
await Q.toon('ophalen');const el=$('.qspel'),knoppen=[...el.querySelectorAll('.qantw')],vast={},px={};
const zelfde=(naam,wat,nu)=>{if(vast[wat]===undefined)vast[wat]=nu;else if(vast[wat]!==nu)zeg(naam,wat+' verspringt van '+vast[wat]+' naar '+nu)};
for(const naam of Object.keys(Q.STANDEN)){await Q.toon(naam,{zelfde:true});
  const doek=el.querySelector('.qscherm'),d=doek.getBoundingClientRect(),speelt=el.dataset.vak==='vraag',nu=[...el.querySelectorAll('.qantw')];
  zelfde(naam,'het doek',plek(doek));zelfde(naam,'het kruisje',plek(el.querySelector('.qsluit')));
  el.scrollTop=el.scrollLeft=40;if(el.scrollTop||el.scrollLeft)zeg(naam,'de laag rolt');
  const koppen=[...el.querySelectorAll('h1,h2,h3')].filter(e=>getComputedStyle(e).visibility==='visible').map(e=>e.textContent.trim());
  if(koppen.length!==(Q.STANDEN[naam].s.vraag===null?0:1)||koppen.includes(''))zeg(naam,'niet precies één kop: '+JSON.stringify(koppen));
  for(const e of el.querySelectorAll('.qtel,.qzin,.qstraks,.qhapert,.qscore,.qgeoefend,.qervoor p,.qstreep')){const r=e.matches('.qstreep')?e.getBoundingClientRect():letters(e);
    if(r.width&&!binnen(r,d))zeg(naam,e.className+' past niet op het doek ('+[r.left-d.left,r.top-d.top,d.right-r.right,d.bottom-r.bottom].map(Math.round)+')')}
  if(el.dataset.doek==='film'||el.dataset.doek==='zwart')for(const e of el.querySelectorAll('.qerbij,.qwas'))if(!binnen(letters(e),d))zeg(naam,e.className+' past niet op het doek');
  for(const k of ['.qnr','.qpunten']){const e=el.querySelector(k);if(!e.textContent||getComputedStyle(e).visibility!=='visible')continue;
    const r=tekst(e.firstChild);if(r.height>2*maat(e)||r.right>W-10)zeg(naam,k+' past niet in de kop')}
  if(speelt){
    if(nu.some((b,i)=>b!==knoppen[i]))zeg(naam,'een andere knop');
    const lijst=nu.map(x=>x.querySelector('span').textContent).join();
    nu.forEach((b,i)=>{const s=b.querySelector('span'),r=b.getBoundingClientRect(),c=getComputedStyle(b),t=tekst(s),rij='rij '+(i+1);
      const [teken,wie]=['.qteken','.qwie'].map(k=>b.querySelector(k).getBoundingClientRect()),naast=matchMedia('(max-width:1099px)').matches;
      zelfde(naam,'antwoord '+(i+1),plek(b));if(s.textContent)zelfde(naam,'de letter bij '+lijst.slice(0,24),c.fontSize+' '+c.fontWeight);px[naam+', de antwoorden']=maat(b);
      if(r.bottom>H||(r.top<d.bottom&&r.left<d.right)||r.height<44)zeg(naam,rij+' staat niet goed in beeld');
      if(s.textContent&&(t.height>2.3*parseFloat(c.lineHeight)||!binnen(t,r,0)))zeg(naam,rij+' past niet in twee regels');
      if((teken.width&&naast&&t.right>teken.left)||(wie.width&&teken.width&&teken.right>wie.left))zeg(naam,rij+' loopt over het teken of het hoofd heen')});
    const v=el.querySelector('.qvraag');if(v.textContent)px[naam+', de vraag']=maat(v.firstChild);if(v.scrollHeight>v.clientHeight+1)zeg(naam,'de vraag rolt ('+v.scrollHeight+' in '+v.clientHeight+')');
    const w=el.querySelector('.qweg');if(w.textContent){const r=w.getBoundingClientRect();if(nu.some(b=>!binnen(b.getBoundingClientRect(),r)))zeg(naam,'er steekt een rij onder het vlak uit');
      for(const e of w.querySelectorAll('p,button'))if(!binnen(tekst(e),r,0)||(e.matches('button')&&e.offsetHeight<44))zeg(naam,'het vlak is te klein')}
  }else{const z=el.querySelector('.qzaalvak'),r=z.getBoundingClientRect(),mag={left:-99,right:W+99,top:r.left<d.right?d.bottom:r.top,bottom:H};
    if(z.scrollHeight>z.clientHeight+1)zeg(naam,'de zaal past niet ('+z.scrollHeight+' in '+z.clientHeight+')');
    for(const e of z.querySelectorAll('.av,.btn,p')){const r=e.getBoundingClientRect();if(e.offsetParent&&!binnen(r,mag))zeg(naam,(e.className||'de zin')+' valt buiten beeld of over het doek ('+Math.round(r.top-d.bottom)+')')}
    for(const b of z.querySelectorAll('.btn'))if(b.offsetHeight<44||b.scrollWidth>b.clientWidth)zeg(naam,'een knop is te klein')}
}
stil.remove();Q.weg();return {fout:[...new Set(fout)],doek:vast['het doek'],rij:vast['antwoord 1'],px}`;

/** Een tabblad in een maat, met de ruimte voor de statusbalk en de thuisbalk. */
async function zetMaat(A, maat) {
  const [breed, hoog, vinger = breed < 1100] = maatVan(maat);
  await A.doe('Emulation.setDeviceMetricsOverride', { width: breed, height: hoog, deviceScaleFactor: vinger ? 2 : 1, mobile: vinger, screenWidth: breed, screenHeight: hoog });
  await A.doe('Emulation.setTouchEmulationEnabled', { enabled: vinger });
}
const veilig = maat => { const [boven, onder] = VEILIG[maat] || [0, 0]; return `for(const [k,v] of [['--veilig-boven','${boven}px'],['--veilig-onder','${onder}px']])document.documentElement.style.setProperty(k,v);` };

/**
 * In de pagina: window.__q. open(later) = de oefenvragen beginnen, alsof je `later` ms na het begin van het aftellen binnenkomt. meet(ms, naam) = zo lang bij elk
 * beeldje kijken: staat het gordijn waar de klok zegt, klopt het cijfer, en staan het doek, het kruisje en de vier knoppen nog waar ze stonden?
 */
const KLOK = `const S=await import('/src/features/quiz/spelen.js'),{dichtBij,NAAR_VRAAG,NAAR_FILM}=await import('/src/features/quiz/gordijn.js');
const {FEEDBACK}=await import('/src/core/feedback/config.js'),{onAnim}=await import('/src/core/feedback/index.js'),fout=[],voel={};
/* tel wat je telefoon laat voelen */
for(const k of Object.keys(FEEDBACK).filter(k=>k.startsWith('quiz-'))){voel[k]=0;FEEDBACK[k]={...FEEDBACK[k],anim:'tel-'+k};onAnim('tel-'+k,()=>voel[k]++)}
const plek=e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.width,r.height].map(x=>x.toFixed(2)).join(' ')},MAG=['offset','easing','composite','computedOffset','transform','opacity','visibility'];
const q=window.__q={fout,S,dichtBij,voel,scheef:0,hik:0,
  open(later=0){const echt=Date.now;let eerste=true;Date.now=()=>eerste?(eerste=false,echt()-later):echt();q.start=echt()-later+3000;S.openOefenen();Date.now=echt;q.vat()},
  /* de voorbeeldquiz in, zoveel ms voor de eerste vraag: daar vraagt het kruisje het eerst, bij het oefenen niet. Met de knop op de quizpagina (en de kaart in
     Groepen eronder), of zonder */
  async openQuiz({voor=500,knop=false}={}){const D=await import('/src/features/quiz/demo/bron.js');await D.doeMee(null,true);const naar=D.stand().quiz.startOp-D.nu()-voor,echt=Date.now;
    Date.now=()=>echt()+naar;q.start=echt()+naar+voor;if(knop){__kb.navigate('tab',{id:'sociaal'});(await tot(()=>$('[data-soc="groepen"]'))).click();await tot(()=>$('.qkaart'));__kb.navigate('quiz');q.van=await tot(()=>$('.btn[data-act="quizSpeel"]'));q.van.focus();q.van.click()}else S.openSpel(D.stand().quiz);q.vat()},
  /* wat er net openging. Het eerste beeldje klopt meteen: er dooft geen lege vraag uit, en er komt niets nog aangeschoven */
  vat(){q.telHik();q.el=$('.qspel');q.knoppen=[...q.el.querySelectorAll('.qantw')];q.vast=null;q.dicht0=q.dicht();const vak=q.el.dataset.vak;
    for(const [naam,hoort] of [['.qzaalvak','zaal'],['.qspeelvak','vraag']])q.eis('openen',(getComputedStyle(q.el.querySelector(naam)).visibility==='visible')===(vak===hoort),naam+' klopt niet in het eerste beeldje');
    q.eis('openen',!q.el.querySelector('.qvak').getAnimations({subtree:true}).some(a=>a.transitionProperty),'er schuift of dooft nog iets in het eerste beeldje')},
  /* de haperingen van de computer zelf, zolang het spel openstaat */
  telHik(vorig=performance.now()){requestAnimationFrame(()=>{const nu=performance.now();if(nu-vorig>50)q.hik++;if(q.el.isConnected)q.telHik(nu)})},
  /* welk antwoord je koos (0 = nog geen), en of 'Ga je nu weg …' er staat */
  mijn:()=>q.knoppen.findIndex(b=>b.classList.contains('mijn'))+1,vlak:()=>!!q.el.querySelector('.qweg').textContent,
  dicht:()=>new DOMMatrix(getComputedStyle(q.el.querySelector('.qscherm'),'::before').transform).a,
  /* de app uit, en er weer in */
  weg(){Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'))},
  terug(){delete document.visibilityState;document.dispatchEvent(new Event('visibilitychange'))},
  /* waar we zijn: over = ms tot de tijd om is, na = ms na het begin van deze vraag. Een beweging hoort bij het beeldje, niet bij het moment dat wij kijken */
  nu(){const t=Date.now()-(performance.now()-document.timeline.currentTime)-q.start,nr=Math.floor(t/15000)+1;return {t,nr,na:t-(nr-1)*15000,over:(nr-1)*15000+10000-t}},
  tot:async na=>{while(q.nu().t<na)await w(8)},
  /* de vraag staat er, en een tik telt: vlak nadat hij kwam nog niet (spel.js) */
  vraagEr:async()=>{await tot(()=>$('.qspel .qvraag h2')&&$('.qspel').dataset.deel==='vraag');await w(450)},
  zeg:(naam,wat)=>{const r=naam+': '+wat;if(fout.length<40&&!fout.includes(r))fout.push(r)},
  eis:(naam,ja,wat)=>{if(!ja)q.zeg(naam,wat)},
  meet:(ms,naam,{speling=.012,trap=false}={})=>new Promise(klaar=>{const tot=performance.now()+ms;let n=0,sinds=0;(function stap(){
    const {na,over,t}=q.nu(),d=q.dicht(),doek=q.el.dataset.doek,cijfer=q.el.querySelector('.qtel')?.textContent;n++;
    const plekken=[...q.knoppen,q.el.querySelector('.qscherm'),q.el.querySelector('.qsluit')].map(plek).join(' | ');q.vast??=plekken;
    if(plekken!==q.vast)q.zeg(naam,'er verspringt iets: '+plekken+' in plaats van '+q.vast);
    if([...q.el.querySelectorAll('.qantw')].some((b,i)=>b!==q.knoppen[i]))q.zeg(naam,'een andere knop');
    for(const a of q.el.getAnimations({subtree:true}))for(const k of a.effect.getKeyframes().flatMap(Object.keys))if(!MAG.includes(k))q.zeg(naam,'er beweegt iets dat haperen kan: '+k);
    if(doek==='klok'&&t>0){
      const s=Math.min(10,Math.max(1,Math.ceil(over/1000))),hoort=trap?dichtBij(s*1000):dichtBij(over),rand=Math.min(over%1000,1000-over%1000)<90,af=Math.abs(d-hoort);
      if((trap?!rand:na>NAAR_VRAAG+30)&&over>0){q.scheef=Math.max(q.scheef,af);
        if(af>speling)q.zeg(naam,'het gordijn staat op '+d.toFixed(3)+' en hoort op '+hoort.toFixed(3)+' ('+Math.round(over)+' ms te gaan)')}
      if(!rand&&over>0&&+cijfer!==s)q.zeg(naam,'het cijfer is '+cijfer+' en hoort '+s+' te zijn')}
    if(doek==='dicht'&&na>10060&&d<.999)q.zeg(naam,'de tijd is om en het gordijn is niet dicht: '+d.toFixed(3));
    sinds=doek==='film'||doek==='zwart'?sinds||performance.now():0;
    if(sinds&&performance.now()-sinds>NAAR_FILM+60&&na<14900&&d>.001)q.zeg(naam,'het gordijn gaat niet open op de film: '+d.toFixed(3));
    if(performance.now()<tot)requestAnimationFrame(stap);else klaar(n)})()})};`;
const UIT = `return {fout,scheef:+q.scheef.toFixed(4),hik:q.hik}`;
/** Elke proef: [naam, maat, wat hij met het tabblad doet]. */
const PROEVEN = [
  // twee vragen spelen: gekozen, tijd om, de uitkomst, en de volgende vraag. Op vier maten, want hier mag er ook echt niets verspringen. Je telefoon trilt bij
  // de vraag, je keuze en de uitkomst, en tikt niet mee als je al koos
  ...['telefoon-smal', 'telefoon', 'tablet', 'laptop'].map(maat => ['spelen', maat, A => A.ev(`${KLOK}q.open(2600);const n=q.meet(18200,'spelen');await q.tot(1500);S.kies(2);
    q.eis('spelen',q.el.querySelector('[data-quiz-kies="2"]').className==='qantw mijn','de keuze staat er niet');const aantal=await n,v=q.voel;
    q.eis('spelen',aantal>=400,'te weinig beeldjes om iets te zeggen: '+aantal);
    q.eis('spelen',!v['quiz-tik']&&v['quiz-gekozen']===1&&v['quiz-vraag']===2&&v['quiz-goed']+v['quiz-fout']===1,'je telefoon trilt niet zoals het hoort: '+JSON.stringify(v));${UIT}`)]),
  // drie seconden uit de app. Een iPhone zet dan alles stil: de code, en ook de beweging van het gordijn. Bij terugkomen klopt het vanaf het eerste beeldje
  ['even weg', 'telefoon', A => A.ev(`${KLOK}q.open(2600);await q.tot(700);S.kies(1);await q.meet(1200,'voor het weggaan');q.weg();
    document.getAnimations().forEach(a=>a.pause());const stond=q.dicht(),t=performance.now();while(performance.now()-t<3000);q.terug();
    q.eis('terug',q.dicht()-stond>=.2,'het gordijn stond niet stil, dus dit bewijst niets');q.scheef=0;await new Promise(requestAnimationFrame);q.hik=0;await q.meet(2500,'terug');${UIT}`)],
  // weg zonder dat je koos: het gordijn gaat dicht met de zin erop, en de rijen zijn uit
  ['vraag kwijt', 'telefoon', A => A.ev(`${KLOK}await q.openQuiz();await q.tot(900);q.weg();await w(200);q.terug();await w(700);const eis=(ja,wat)=>q.eis('vraag kwijt',ja,wat);
    eis(q.el.dataset.doek==='weg'&&q.dicht()>=.999&&q.el.querySelector('.qzin'),'het gordijn hangt niet dicht met de zin erop: '+q.el.dataset.doek+' '+q.dicht());
    eis(q.knoppen.every(b=>b.classList.contains('uit')),'een rij staat nog aan');q.knoppen[1].click();eis(!q.el.querySelector('.mijn'),'je kunt nog kiezen');${UIT}`)],
  // het toestel blijft anderhalve seconde hangen: het cijfer klopt meteen weer, het gordijn binnen een seconde
  ['hangen', 'telefoon', A => A.ev(`${KLOK}q.open(2600);await q.tot(3300);const t=performance.now();while(performance.now()-t<1500);await w(120);q.hik=0;
    await q.meet(1000,'net na het hangen',{speling:.15});q.scheef=0;await q.meet(2000,'een seconde na het hangen');${UIT}`)],
  // later binnen, midden in een vraag: meteen goed, vanaf het allereerste beeldje. En je koos nog niet, dus de laatste drie seconden tikt je telefoon mee
  ['later binnen', 'telefoon', A => A.ev(`${KLOK}q.open(3000+6300);const hoort=dichtBij(q.nu().over),cijfer=q.el.querySelector('.qtel')?.textContent,eis=(ja,wat)=>q.eis('later binnen',ja,wat);
    eis(Math.abs(q.dicht0-hoort)<=.01,'bij het openen staat het gordijn op '+q.dicht0.toFixed(3)+' en hoort op '+hoort.toFixed(3));eis(cijfer==='4','het cijfer is '+cijfer);
    await q.meet(4300,'later binnen');eis(q.voel['quiz-tik']===3,'de laatste drie seconden tikt je telefoon '+q.voel['quiz-tik']+' keer mee');${UIT}`)],
  // 'Verminder beweging': het gordijn verspringt elke seconde, en verder beweegt er niets
  ['verminder beweging', 'telefoon', async A => {
    await A.doe('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    return A.ev(`${KLOK}q.open(2600);const kijk=setInterval(()=>{const n=q.el.getAnimations({subtree:true}).length;q.eis('verminder beweging',!n,'er beweegt iets ('+n+')')},20);
      const n=q.meet(12500,'verminder beweging',{trap:true,speling:.001});await q.tot(1200);S.kies(3);await n;clearInterval(kijk);${UIT}`);
  }],
  // het kruisje: 'Ga je nu weg …' ligt precies over de rijen. Wat eronder ligt kun je niet raken, en vlak na 'Blijf' telt een tik nog niet
  ...['telefoon-smal', 'telefoon', 'laptop'].map(maat => ['het kruisje', maat, A => A.ev(`${KLOK}await q.openQuiz();await q.tot(900);
    const el=q.el,midden=q.knoppen.map(b=>{const r=b.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}),onder=([x,y])=>document.elementFromPoint(x,y);
    const {vlak,mijn}=q,isEr=()=>$('.qspel')===el,eis=(ja,wat)=>q.eis('het kruisje',ja,wat);
    click('.qsluit');eis(vlak()&&isEr(),'hij vraagt het niet eerst');eis(document.activeElement?.dataset.act==='quizBlijf','de focus staat niet op Blijf');
    click('.qsluit');eis(isEr(),'twee keer snel op het kruisje is weg');
    for(const m of midden)eis(onder(m).closest('.qweg'),'een antwoord steekt door het vlak heen');
    const b=el.querySelector('[data-act="quizBlijf"]').getBoundingClientRect(),op=[b.left+b.width/2,b.top+b.height/2];await w(450);
    q.knoppen[2].click();document.dispatchEvent(new KeyboardEvent('keydown',{key:'2',bubbles:true}));eis(!mijn(),'een antwoord telt terwijl het vlak er ligt');
    onder(op).closest('button').click();eis(!vlak(),'Blijf doet niets');eis(document.activeElement===el.querySelector('.qsluit'),'de focus is weg na Blijf');
    onder(op).closest('button')?.click();eis(!mijn(),'een tweede tik op Blijf koos een antwoord');await w(450);
    q.knoppen[3].click();eis(mijn()===4,'daarna kun je niet meer kiezen');q.knoppen[0].click();eis(mijn()===4,'je kunt je antwoord veranderen');
    click('.qsluit');eis(!$('.qspel'),'na je antwoord mag je zo weg');${UIT}`)]),
  // flink ingezoomd op een laptop of een iPad (300 en 400 procent, liggend en rechtop): de vraag rolt met de antwoorden mee. 'Ga je nu weg …' lees je vanaf het begin,
  // en alles is te bereiken. En een nieuwe vraag begint weer bovenaan, ook als je de vorige naar beneden had gerold. De laatste twee zijn met grote letters
  ...[['427x240'], ['360x225'], ['320x180'], ['320x256'], ['273x369'], ['411x451', 125], ['620x450', 125]].map(([maat, letters = 100]) => ['ingezoomd', maat, A => A.ev(`document.documentElement.style.fontSize='${letters}%';${KLOK}await q.openQuiz({voor:-5000});await q.vraagEr();const vak=q.el.querySelector('.qspeelvak'),eis=(ja,wat)=>q.eis('ingezoomd',ja,wat),hoog=()=>vak.getBoundingClientRect(),af=e=>Math.round(tekst(e).top-hoog().top);
    const tekst=e=>{const r=document.createRange();r.selectNodeContents(e);return r.getBoundingClientRect()};eis(vak.scrollHeight>vak.clientHeight,'er valt niets te rollen, dus dit bewijst niets');
    const vraag=q.el.querySelector('.qvraag');eis(vraag.clientHeight>=parseFloat(getComputedStyle(vraag.querySelector('h2')).lineHeight),'van de vraag is geen hele regel te lezen');vak.scrollTop=999;const naar=vak.scrollTop;eis(naar>0,'hij rolt niet');
    click('.qsluit');const zin=q.el.querySelector('#q-weg');eis(!vak.scrollTop&&af(zin)>=0,'het begin van de zin valt buiten beeld ('+af(zin)+')');
    for(const e of q.el.querySelectorAll('.qweg > *')){e.scrollIntoView({block:'nearest'});const r=tekst(e),h=hoog();eis(r.top>=h.top-1&&r.bottom<=h.bottom+1,(e.textContent.slice(0,20))+' is niet helemaal te zien te krijgen: '+[r.top-h.top,h.bottom-r.bottom].map(Math.round))}
    await w(450);click('[data-act="quizBlijf"]');vak.scrollTop=999;await q.tot(15000);await tot(()=>q.nu().nr===2&&q.el.dataset.deel==='vraag'&&$('.qspel .qvraag h2'));eis(!vak.scrollTop&&af($('.qspel .qvraag h2'))>=0,'de volgende vraag begint weggerold ('+vak.scrollTop+')');${UIT}`)]),
  // en met een vinger: veeg je over een antwoord, dan rolt het en kies je niets. Een duim die een stukje verschuift, is gewoon een tik. Op 683x328 (een laptop op 200
  // procent) past alles net: daar valt niets te rollen, en mag je duim net zo ver verschuiven als op een telefoon
  ...['360x225', '273x369', '683x328'].map(maat => ['ingezoomd, met een vinger', maat, async A => {
    const past = maat === '683x328';
    const veeg = async (eerst, af) => {
      const punt = await A.ev(`${eerst}__q.open(2600);await __q.vraagEr();const r=__q.knoppen[1].getBoundingClientRect();return {x:r.left+40,y:r.top+r.height/2}`), raak = (type, over) => A.doe('Input.dispatchTouchEvent', { type, touchPoints: over === undefined ? [] : [{ x: punt.x, y: punt.y - over }] });
      await raak('touchStart', 0); for (let i = 1; i <= 6; i++) { await raak('touchMove', af * i / 6); await sleep(16) } await raak('touchEnd'); await sleep(300);
      return A.ev(`return [__q.mijn(),Math.round(__q.el.querySelector('.qspeelvak').scrollTop)]`);
    };
    const [koos, rolde] = await veeg(KLOK, 80), [tik] = await veeg('__q.S.sluitSpel();', past ? 18 : 12);
    return A.ev(`const q=__q,{fout}=q;q.eis('met een vinger',!${koos}&&${past ? !rolde : rolde > 5},'vegen over een antwoord rolt ${rolde} pixels en kiest antwoord ${koos}');q.eis('met een vinger',${tik}===2,'een duim die een stukje verschuift kiest antwoord ${tik}');${UIT}`);
  }]),
  // de tijd is om terwijl dat vlak er nog staat: er valt niets meer te vragen, dus het gaat vanzelf weg. Maar pas als je vinger los is, want een knop verdwijnt nooit
  // onder je vinger. En het beeld van de film dat er dan staat, blijft: komt er een later binnen (of verdwijnt het), dan verandert het doek niet meer
  ['tijd om onder het vlak', 'telefoon', async A => {
    const punt = await A.ev(`${KLOK}await q.openQuiz({voor:-8500});await q.vraagEr();click('.qsluit');q.eis('tijd om',q.vlak(),'hij vraagt het niet eerst');await q.tot(9500);const r=$('#q-weg').getBoundingClientRect();return {x:r.left+9,y:r.top+9}`);
    await A.doe('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [punt] });
    await A.ev(`const q=__q,{META}=await import('/src/core/tmdb/meta.js'),D=await import('/src/features/quiz/demo/bron.js');q.doek=()=>q.el.dataset.doek;await q.tot(10300);q.eis('tijd om',q.vlak(),'het vlak verdween onder je vinger');await tot(()=>q.el.dataset.deel==='uitkomst'&&q.doek()!=='dicht');
      q.stond=q.doek();const b=[...META.values()].find(m=>m.b&&q.el.querySelector('.qbeelden img')?.src.endsWith(m.b))?.b;q.eis('tijd om',b,'er is geen enkel beeld, dus dit bewijst niets');for(const id of D.stand().quiz.films)META.set(id,{...META.get(id),b:q.stond==='film'?null:b})`);
    await A.doe('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    return A.ev(`const q=__q,{fout}=q,eis=(ja,wat)=>q.eis('tijd om',ja,wat);await w(400);eis(!q.vlak(),'het vlak staat er nog');eis(q.el.contains(document.activeElement),'de focus is uit het spel');eis(q.doek()===q.stond,'het doek wisselt nog van '+q.stond+' naar '+q.doek());${UIT}`);
  }],
  // de terugknop van de browser doet hetzelfde als het kruisje. Daarna sta je weer op de knop waar je vandaan kwam, ook als de pagina zich intussen opnieuw tekende
  ...['telefoon', 'laptop'].map(maat => ['de terugknop', maat, A => A.ev(`${KLOK}await q.openQuiz({voor:3000,knop:true});await q.tot(900);const eis=(ja,wat)=>q.eis('de terugknop',ja,wat),waar=()=>location.pathname+' '+history.length,adres=waar();
    history.back();await w(600);eis($('.qspel')===q.el&&q.vlak(),'hij vraagt het niet eerst');eis(document.activeElement?.dataset.act==='quizBlijf','de focus staat niet op Blijf');eis(waar()===adres,'het adres is '+waar()+' en was '+adres);
    if(q.van.isConnected)q.van.replaceWith(q.van.cloneNode(true));   /* alsof de pagina zich intussen opnieuw tekende */
    history.back();await w(600);eis(!$('.qspel'),'nog een keer terug, en het spel staat er nog');
    const nu=document.activeElement;eis(nu.dataset.act==='quizSpeel'&&!nu.closest('[inert]'),'de focus is weg: '+(nu.className||nu.tagName));${UIT}`)]),
  // echte vingers. Een antwoord telt zodra de vinger loslaat die erop neerkwam: ook na lang drukken, en ook als er al een andere vinger ligt. Van twee tegelijk telt
  // de eerste, en nooit wat ertussenin ligt (dat maakt een iPhone ervan). Lag een vinger er al toen de vraag kwam, dan telt hij niet
  ['vingers', 'telefoon', async A => {
    const plek = await A.ev(`${KLOK}q.open(4000);await q.vraagEr();return [q.el.querySelector('.qscherm'),...q.knoppen].map(b=>{const r=b.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]})`);
    const stuur = type => async (...wie) => { await A.doe('Input.dispatchTouchEvent', { type, touchPoints: wie.map(nr => ({ id: nr, x: plek[nr][0], y: plek[nr][1] })) }); await sleep(50) }, neer = stuur('touchStart'), los = stuur('touchEnd');
    const telt = (wat, nr) => A.ev(`const {eis,mijn}=__q;eis('vingers',mijn()===${nr},'${wat}: antwoord '+mijn()+' telt, en dat hoort ${nr} te zijn')`), vers = later => A.ev(`__q.S.sluitSpel();__q.open(${later})`), vraagEr = () => A.ev('await __q.vraagEr()');
    await neer(1, 3); await los(1); await los(3); await telt('twee tegelijk', 1);
    await vers(4000); await vraagEr(); await neer(0); await neer(2); await los(2); await telt('er ligt al een andere vinger', 2); await los(0);
    await vers(4000); await vraagEr(); await neer(4); await sleep(700); await telt('hij ligt er nog', 0); await los(4); await telt('lang drukken', 4);
    await vers(12000); await vraagEr(); await neer(3); await A.ev(`await tot(()=>__q.nu().nr===2,9000)`); await vraagEr(); await los(3); await telt('hij lag er al', 0); await neer(3); await los(3); await telt('daarna een gewone tik', 3);
    return A.ev(`const q=__q,{fout}=q;${UIT}`);
  }],
  // in een ander venster bezig als de vraag begint: hij komt niet, en er staat waarom (VoiceOver zegt het één keer). Terug, en de zin is meteen weg. Stond de vraag
  // er al, dan telt hij niet meer, en staat dat er. Bij een ander tabblad staat er niets: dat zie je toch niet
  ...['tablet', 'laptop'].map(maat => ['een ander venster', maat, A => A.ev(`${KLOK}const eis=(ja,wat)=>q.eis('een ander venster',ja,wat),zin=()=>q.el.querySelector('.qhapert').textContent,vraag=()=>q.el.querySelector('.qvraag').textContent,hoort=(await import('/src/core/i18n/index.js')).t('quiz.spel.elders');
    const ander=ja=>{document.hasFocus=()=>!ja;dispatchEvent(new Event(ja?'blur':'focus'))};
    q.open(2000);q.weg();await q.tot(700);eis(!vraag()&&!zin(),'in een ander tabblad staat er: '+vraag()+zin());q.terug();await q.vraagEr();S.sluitSpel();
    q.open(1300);const zegt=[],vo=q.el.querySelector(':scope>.vo');new MutationObserver(()=>zegt.push(vo.textContent)).observe(vo,{childList:true,characterData:true,subtree:true});
    ander(true);await q.tot(2500);eis(!vraag()&&zin()===hoort,'er staat niet waarom je de vraag niet ziet: '+vraag()+' '+zin());eis(zegt.join('|')===hoort,'VoiceOver zegt: '+zegt.join(' | '));
    ander(false);eis(!zin(),'je bent terug, en de zin staat er nog');await q.vraagEr();eis(!zin(),'de vraag is er, en de zin ook nog');
    ander(true);await w(1400);eis(!zin()&&q.el.dataset.doek==='weg','de vraag stond er al, en er staat: '+q.el.dataset.doek+' '+zin());ander(false);${UIT}`)]),
  // Enter ingedrukt houden tot in de volgende vraag, met de focus nog op je vorige antwoord: dat is geen antwoord. Loslaten en nog eens Enter wel
  ['Enter', 'laptop', async A => {
    const toets = (type, autoRepeat = false) => A.doe('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, autoRepeat, ...(type === 'keyDown' ? { text: '\r' } : {}) }), mijn = () => A.ev('return __q.mijn()');
    await A.ev(`${KLOK}q.open(3000+13500);q.knoppen[1].focus()`); await toets('keyDown'); let klaar = false; const er = A.ev(`await tot(()=>__q.nu().nr===2);await __q.vraagEr();await w(700)`).finally(() => { klaar = true }); while (!klaar) { await sleep(60); await toets('keyDown', true) }
    await er; const vast = await mijn(); await toets('keyUp'); await toets('keyDown'); await toets('keyUp'); const gewoon = await mijn();
    return A.ev(`const q=__q,{fout}=q;q.eis('Enter',!${vast},'ingedrukt houden koos antwoord ${vast}');q.eis('Enter',${gewoon}===2,'gewoon Enter koos antwoord ${gewoon}');${UIT}`);
  }],
  // het beeld van de film staat onzichtbaar klaar als de tijd om is, ook als je intussen je telefoon draait: dan hoort er een groter beeld bij
  ['het beeld', 'telefoon', async A => {
    await A.ev(`${KLOK}q.open(3000+25000-3500);await tot(()=>q.el.querySelector('.qbeelden img.ok'));const img=q.el.querySelector('.qbeelden img'),licht=e=>e===q.el?1:getComputedStyle(e).opacity*licht(e.parentElement);q.klein=img.src;await w(700);q.eis('het beeld',!licht(img),'het voorraadje is te zien')`);
    await zetMaat(A, '844x390');
    return A.ev(`const q=__q,{fout}=q,eis=(ja,wat)=>q.eis('het beeld',ja,wat);await tot(()=>q.el.querySelector('.qfilm > *'));eis(q.el.dataset.doek==='film','na het draaien is het beeld er niet: '+q.el.dataset.doek);
      eis(q.el.querySelector('.qfilm img')?.src!==q.klein,'het is nog het kleine beeld, dus dit bewijst niets');${UIT}`);
  }]
];

const t0 = Date.now(), { opstelling, sluit } = await startChrome(url, {});
setTimeout(() => { console.log('TOTALE TIMEOUT (120 s), gestopt.'); process.exit(1) }, 120e3).unref();
const meld = (naam, fout, erbij) => { console.log(`${fout.length ? 'MIS' : 'ok '} ${naam}: ${erbij}`); for (const f of fout) { console.log('      ' + f); mis.push(`${naam}: ${f}`) } };
if (wil('maten')) await Promise.all(maten.map(async maat => {
  const { A, weg } = await opstelling({ account: true, een: true, films: true }); await zetMaat(A, maat);
  for (const taal of ['nl', 'en']) {
    await A.ev(`(await import('/src/core/settings.js')).setSetting('taal','${taal}');return 1`); await A.herlaad(); await A.ev(`${veilig(maat)}return 1`);
    let gewoon = {};
    for (const letters of [100, 130]) {
      const r = await A.ev(`document.documentElement.style.fontSize='${letters}%';${NAMETEN}`);
      for (const k in gewoon) if (r.px[k] < .99 * gewoon[k]) r.fout.push(`${k}: ${r.px[k]} px, en met gewone letters ${gewoon[k]}`);   // wie grote letters vraagt, krijgt nooit kleinere
      gewoon = r.px; meld(`${maat} ${taal} ${letters}%`, r.fout, `doek ${r.doek}, eerste rij ${r.rij}, kleinste letter ${Math.min(...Object.values(r.px))}`);
    }
  }
  mis.push(...A.fouten.map(f => `${maat}: ${f}`)); await weg();
}));
// Hapert de computer zelf (er draait van alles naast, en er zit meer dan 50 ms tussen twee beeldjes), dan loopt het gordijn een tel achter, en zo hoort het ook.
// Ging een proef mis en haperde het intussen, dan dus nog een keer, hooguit drie keer. Zonder hapering telt de eerste keer.
await Promise.all(PROEVEN.filter(([naam]) => wil('tijd') || deel.some(d => naam.includes(d))).map(async ([naam, maat, doe]) => {
  for (let keer = 1, klaar = false; !klaar; keer++) {
    const { A, weg } = await opstelling({ account: true, een: true, films: true }); await zetMaat(A, maat); await A.ev(`${veilig(maat)}return 1`);
    const r = await doe(A).catch(e => ({ fout: [e.message], scheef: '?' })); r.fout.push(...A.fouten); await weg();
    klaar = !r.fout.length || !r.hik || keer === 3;
    if (klaar) meld(`${naam} (${maat})`, r.fout, `het gordijn week hooguit ${r.scheef} af${r.hik ? `, en de computer haperde ${r.hik} keer` : ''}${keer > 1 ? ` (poging ${keer})` : ''}`);
  }
}));
await sluit();
const uitConsole = mis.filter(m => /FOUT|error|warning/.test(m)).join('\n');   // wat de app zelf in de console zette
console.log(`\n${mis.length ? `${mis.length} mis\n${uitConsole}` : 'Alles goed'} (${((Date.now() - t0) / 1000).toFixed(0)} s)`); process.exit(mis.length ? 1 : 0);
