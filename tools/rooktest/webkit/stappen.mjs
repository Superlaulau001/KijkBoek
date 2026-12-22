// Stappen voor de WebKit-proef (wkprobeer): meten hoe de app zich houdt met een grote bibliotheek. Zie README.md hier.
// Let op: de stappen staan in template-strings, dus schrijf in een regex [0-9] in plaats van \d (daar wordt \d gewoon 'd').
//
//   node tools/rooktest/webkit/stappen.mjs <scenario> > stappen.json
//
// Scenario's (het bestand dat je als 4e argument aan wkprobeer geeft, staat in de pagina als `extra`):
//   groot    backup importeren (rooktest-groot-<n>.json), wachten tot alle TMDB-gegevens binnen zijn, herladen, dan per tab
//            tekenen, Cijfers doorscrollen, logboek, lijst met 1500 films en kijklijst. Meet tijden, haperingen, posters en DOM.
//   venster  zelfde backup; scrollt de lange lijsten heen en weer en meldt elk moment dat er een lege plek in beeld staat.
//   knipper  zelfde backup; kijkt 15 s lang elke 50 ms of posters in beeld onzichtbaar zijn (knipperen) tijdens het laden.
//   lb       Letterboxd-import (rooktest-groot-<n>-letterboxd.json): hoe lang, haperingen, eigen films, daarna TMDB laden.
//   pauze    zelfde Letterboxd-bestand; halverwege valt de server weg (pauze, dan Verder), daarna het toestel offline (pauze,
//            vanzelf verder bij 'online'). Telt eigen films (moet 0 blijven) en of alles er aan het eind in staat.
//   zaal     kleine of grote backup; opent de groep Filmclub (voorbeeld) en rolt vier seconden heen en weer door de zaal: hoe lang een beeldje duurt.
//   sync     zelfde backup; meet de sync: alles versturen na de import, de koude start (haperingen en gelezen records vanaf
//            het laden, met de eerste sync-ronde) en vijf keer een cijfer aanpassen (hoe lang tot de ronde klaar is, hoe lang
//            de pagina vastzat, en hoeveel records elke ronde van IndexedDB las).
//   opstart  zelfde backup; na het herladen meteen tikken en typen (TIKPLAN) en de opstartmeting van de app (core/meting,
//            flags.meten) uitlezen: momenten, haperingen met het werk dat toen liep, en per tik hoe laat de app eraan toekwam.
const hulp = `const w=ms=>new Promise(r=>setTimeout(r,ms));const $=s=>document.querySelector(s);const click=s=>{const e=typeof s==='string'?$(s):s;if(e)e.click();return !!e};const M=__meet;
const rustig=async max=>{const t=performance.now();for(let i=0;i<max/250&&!__kb.tmdbRustig();i++)await w(250);return Math.round(performance.now()-t)};
const pst=root=>{const l=[...(root||document).querySelectorAll('img.fi')];const zicht=l.filter(i=>{const r=i.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth&&r.width>0});return {img:l.length,inBeeld:zicht.length,inBeeldOk:zicht.filter(i=>i.classList.contains('ok')).length,legeVakken:[...(root||document).querySelectorAll('.po:not(.pph)')].filter(s=>!s.querySelector('img')).length,blobs:M.blobs,dom:document.getElementsByTagName('*').length}};
const dek=sc=>{const r=sc.getBoundingClientRect();const v=[...sc.querySelectorAll('.venster')].filter(b=>b.offsetParent);if(!v.length)return 'geen';const res=[];for(const b of v)for(const bl of b.children){const q=bl.getBoundingClientRect();if(q.bottom>r.top+1&&q.top<r.bottom-1)res.push(bl.classList.contains('vleeg')?'LEEG':'ok')}return res.join(',')||'buiten'};
const gat=d=>d.indexOf('LEEG')>=0||d==='geen';const sluit=()=>click('[data-act="close"]');
const importeer=async()=>{const i=$('#file');const dt=new DataTransfer();dt.items.add(new File([extra],'b.json',{type:'application/json'}));i.files=dt.files;i.dispatchEvent(new Event('change'));const n=(JSON.parse(extra).films||[]).length;for(let k=0;k<600&&__kb.store.films.all().length<n;k++)await w(50);await w(500);sluit();await w(300);return n};
const lbStart=()=>{const b=JSON.parse(extra);const dt=new DataTransfer();for(const [n,t] of Object.entries(b))dt.items.add(new File([t],n,{type:'text/csv'}));const i=$('#lbfile');i.files=dt.files;i.dispatchEvent(new Event('change'))};
const lbGetal=()=>{const m=/([0-9]+)[^0-9]+[0-9]+/.exec(($('#lbprog')||{}).textContent||'');return m?+m[1]:-1};
const wachtOp=async(f,max)=>{const t=performance.now();while(performance.now()-t<max){if(f())return Math.round(performance.now()-t);await w(100)}return -1};
const eigen=()=>__kb.store.films.all().filter(d=>d.custom).length;
const lijst1500=()=>[...document.querySelectorAll('[data-list]')].find(b=>/1[.,]?500/.test(b.textContent));
const scrol=async(el,stap,max)=>{const uit=[];for(let y=0;y<el.scrollHeight&&y<max;y+=stap){el.scrollTop=y;await w(60);const d=dek(el);if(gat(d))uit.push([y,d])}return uit};
`;
const meet = code => hulp + 'M.reset();const t0=performance.now();' + code;

// opstart: na het herladen tikt en typt nepserver.js op deze momenten (ms na het openen), zoals iemand die meteen begint
const TIKPLAN = [[2300, 'tik', "[data-tab='ontdek']"], [3000, 'tik', "[data-tab='browse']"], [3600, 'typ', 'a'], [3900, 'typ', 'al'],
  [4200, 'typ', 'ali'], [5000, 'tik', "[data-tab='profiel']"], [6500, 'tik', "[data-tab='zoek']"], [9000, 'tik', "[data-tab='browse']"],
  [12000, 'tik', "[data-tab='profiel']"], [20000, 'tik', "[data-tab='zoek']"]];

const scenarios = {
  groot: [
    ['import', meet(`const n=await importeer();const t1=Math.round(performance.now()-t0);const vast1=M.stand();M.reset();const tr=await rustig(240000);return {films:n,opgeslagenNa:t1,vastTijdensOpslaan:vast1,alleGegevensNa:tr,vastTijdensLaden:M.stand(),tmdbVerzoeken:M.tmdbVerzoeken,sync:M.syncAanroepen}`)],
    ['herlaad', 'return 1'],
    ['koud', meet(`const tr=await rustig(120000);return {rustigNa:tr,vast:M.stand(),p:pst()}`)],
    ['tab-profiel', meet(`__kb.navigate('tab',{id:'profiel'});click('.ptabs [data-cv="films"]');document.body.offsetHeight;const dt=Math.round(performance.now()-t0);await w(3000);return {tekenen:dt,vast:M.stand(),p:pst($('#v-profiel'))}`)],
    ['scroll-profiel', meet(`const s=$('#scroller');for(let y=0;y<Math.min(s.scrollHeight,60000);y+=600){s.scrollTop=y;await w(120)}await w(2500);return {vast:M.stand(),hoogte:s.scrollHeight,p:pst($('#v-profiel'))}`)],
    ['logboek', meet(`click('.ptabs [data-cv="profiel"]');await w(800);M.reset();click('.cjaren [data-wrapped="2020"]');await w(1000);const t2=performance.now();click('#panel [data-ylog]');document.body.offsetHeight;const tl=Math.round(performance.now()-t2);await w(2500);const p=$('#panel');for(let y=0;y<p.scrollHeight;y+=500){p.scrollTop=y;await w(120)}await w(1500);return {logboekOpenen:tl,vast:M.stand(),p:pst(p)}`)],
    ['lijst-1500', meet(`sluit();await w(600);click('.ptabs [data-cv="lijsten"]');$('#scroller').scrollTop=0;await w(300);M.reset();const kn=lijst1500();const t1=performance.now();kn&&kn.click();document.body.offsetHeight;const tl=Math.round(performance.now()-t1);await w(2500);const p=$('#panel');for(let y=0;y<Math.min(p.scrollHeight,80000);y+=800){p.scrollTop=y;await w(100)}await w(1500);return {gevonden:!!kn,openen:tl,vast:M.stand(),p:pst(p)}`)],
    ['kijklijst', meet(`sluit();await w(600);M.reset();const t1=performance.now();__kb.navigate('tab',{id:'kijk'});document.body.offsetHeight;const tk=Math.round(performance.now()-t1);await w(2500);return {openen:tk,vast:M.stand(),p:pst($('#v-profiel'))}`)],
    ['eind', hulp + 'return {tmdbVerzoeken:M.tmdbVerzoeken,sync:M.syncAanroepen,postersOpgehaald:M.posters,blobs:M.blobs,laadfouten:M.fouten}']
  ],
  venster: [
    ['import', meet(`const n=await importeer();return {films:n,na:Math.round(performance.now()-t0)}`)],
    ['profiel', meet(`__kb.navigate('tab',{id:'profiel'});await w(300);click('.ptabs [data-cv="films"]');await w(800);const s=$('#scroller');const omlaag=await scrol(s,700,30000);const uit=[];for(let y=s.scrollTop;y>0;y-=900){s.scrollTop=y;await w(60);const d=dek(s);if(gat(d))uit.push([y,d])}return {gatenOmlaag:omlaag.slice(0,8),gatenOmhoog:uit.slice(0,8),vast:M.stand()}`)],
    ['wissel', meet(`const s=$('#scroller');s.scrollTop=15000;await w(300);__kb.navigate('tab',{id:'zoek'});await w(500);__kb.navigate('tab',{id:'profiel'});await w(30);return {naWissel:dek(s),top:s.scrollTop}`)],
    ['logboek', meet(`click('.ptabs [data-cv="profiel"]');await w(500);click('.cjaren [data-wrapped="2020"]');await w(800);click('#panel [data-ylog]');await w(800);const p=$('#panel');const g=await scrol(p,500,30000);p.scrollTop=2500;await w(300);const c=p.querySelectorAll('.vblok:not(.vleeg) .g4')[8];c&&c.click();await w(800);click('[data-act="back"]');await w(600);return {gaten:g.slice(0,8),terug:{dek:dek(p),top:p.scrollTop},vast:M.stand()}`)],
    ['lijst', meet(`sluit();await w(600);click('.ptabs [data-cv="lijsten"]');$('#scroller').scrollTop=0;await w(300);const kn=lijst1500();kn&&kn.click();await w(800);const g=await scrol($('#panel'),800,60000);return {gevonden:!!kn,gaten:g.slice(0,8),vast:M.stand()}`)],
    ['kijklijst', meet(`sluit();await w(600);__kb.navigate('tab',{id:'kijk'});await w(800);const g=await scrol($('#scroller'),700,60000);return {gaten:g.slice(0,8),vast:M.stand()}`)]
  ],
  knipper: [
    ['knipper', meet(`await importeer();await w(2500);const uit={};for(const tab of ['zoek','profiel']){__kb.navigate('tab',{id:tab});await w(1500);if(tab==='profiel')$('#scroller').scrollTop=900;await w(500);let onzichtbaar=0,metingen=0,maatjeVervangen=0;const maatje=()=>document.querySelector('#v-'+tab+' [data-mascotte]');let m0=maatje();M.reset();const t1=performance.now();while(performance.now()-t1<15000){for(const x of document.querySelectorAll('#v-'+tab+' img.fi')){const r=x.getBoundingClientRect();if(r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth&&r.width>0){metingen++;if(!x.classList.contains('ok'))onzichtbaar++}}const m1=maatje();if(m0&&m1!==m0){maatjeVervangen++;m0=m1}await w(50)}uit[tab]={metingen,onzichtbaar,maatjeVervangen,vast:M.stand(),nogLaden:!__kb.tmdbRustig()}}return uit`)]
  ],
  pauze: [
    ['server-weg', meet(`lbStart();await wachtOp(()=>lbGetal()>=900,120000);M.storing=true;const opGetal=lbGetal();const naPauze=await wachtOp(()=>$('[data-act="lbverder"]'),180000);const tekst=($('#panel')||{}).textContent||'';return {opGetal,naPauze,tekst:tekst.slice(0,260),films:__kb.store.films.all().length,eigen:eigen(),vast:M.stand()}`)],
    ['verder', meet(`M.storing=false;click('[data-act="lbverder"]');await wachtOp(()=>lbGetal()>=1500,120000);M.offline=true;dispatchEvent(new Event('offline'));const naPauze=await wachtOp(()=>$('[data-act="lbverder"]'),60000);const tekst=($('#panel')||{}).textContent||'';return {naPauze,tekst:tekst.slice(0,260),films:__kb.store.films.all().length,eigen:eigen()}`)],
    ['online', meet(`M.offline=false;dispatchEvent(new Event('online'));const klaar=await wachtOp(()=>$('#panel .kv'),300000);const samenvatting=[...document.querySelectorAll('#panel .kv')].map(x=>x.textContent);return {klaar,samenvatting,films:__kb.store.films.all().length,eigen:eigen(),vast:M.stand()}`)]
  ],
  sync: [
    ['import', meet(`const r0=M.lees.records;const n=await importeer();await rustig(240000);const tv=await wachtOp(()=>__kb.store.status().nietVerstuurd===0,240000);return {films:n,verstuurdNa:tv,vast:M.stand(),sync:M.syncAanroepen,recordsGelezen:M.lees.records-r0}`)],
    ['herlaad', 'return 1'],
    // geen meet(): die zet de teller op nul, en het opstarten (de proef wacht 9 s na het herladen) moet juist meetellen
    ['koud', hulp + `const opstart={vast:M.stand(),lees:{...M.lees},sync:!!__kb.store.status().laatsteSync};M.reset();const r0=M.lees.records;const tr=await rustig(120000);await w(2000);return {opstart,daarna:{rustigNa:tr,vast:M.stand(),recordsGelezen:M.lees.records-r0}}`],
    ['beoordeel', meet(`const d=__kb.store.films.all().find(x=>!x.custom&&x.logs.length);const rondes=[],gelezen=[];for(let i=0;i<5;i++){await w(2500);const l0=__kb.store.status().laatsteSync,r0=M.lees.records;const x=JSON.parse(JSON.stringify(__kb.store.films.get(d.key)));x.rating=x.rating===80?60:80;await __kb.store.films.put(x);rondes.push(await wachtOp(()=>__kb.store.status().laatsteSync!==l0,30000));gelezen.push(M.lees.records-r0)}return {rondes,recordsGelezen:gelezen,vast:M.stand(),nietVerstuurd:__kb.store.status().nietVerstuurd}`)]
  ],
  opstart: [
    ['import', meet(`const n=await importeer();const tr=await rustig(240000);const tv=await wachtOp(()=>__kb.store.status().nietVerstuurd===0,240000);localStorage.setItem('wk-proef-tikken',JSON.stringify(${JSON.stringify(TIKPLAN)}));return {films:n,alleGegevensNa:tr,verstuurdNa:tv}`)],
    ['herlaad', 'return 1'],
    // geen meet(): het opstarten moet meetellen. Wacht tot de opstartmeting van de app klaar is (30 s na het openen).
    ['koud', hulp + `const klaar=await wachtOp(()=>__kb.metingKlaar(),45000);return {klaar,meting:__kb.meting()[0],vast:M.stand(),tikken:M.tikken,p:pst()}`]
  ],
  zaal: [
    ['zaal', meet(`await importeer();await w(1500);__kb.navigate('tab',{id:'sociaal'});await w(400);click('[data-soc="groepen"]');await w(600);click('[data-groep="groep-club"]');await w(2000);const z=$('#g-zaal'),max=z.scrollHeight-z.clientHeight,t=[];M.reset();let v=performance.now();for(let i=0;i<240;i++){z.scrollTop=max*(1-Math.cos(i/19))/2;await new Promise(r=>requestAnimationFrame(r));const n=performance.now();t.push(n-v);v=n}t.sort((a,b)=>a-b);const r=[...document.querySelectorAll('.zaalrij')];return {max,beeldje:Math.round(t[120]),p95:Math.round(t[228]),langste:Math.round(t[239]),boven34:t.filter(x=>x>34).length,effect:CSS.supports('animation-timeline: view()'),schalen:r.map(e=>getComputedStyle(e).transform.slice(7,12)),vast:M.stand()}`)]
  ],
  lb: [
    ['lb-import', meet(`const b=JSON.parse(extra);const dt=new DataTransfer();for(const [n,t] of Object.entries(b))dt.items.add(new File([t],n,{type:'text/csv'}));const i=$('#lbfile');i.files=dt.files;i.dispatchEvent(new Event('change'));let klaar=0;const voortgang=[];for(let k=0;k<6000;k++){await w(100);const p=$('#lbprog');if(p&&k%100===0)voortgang.push([Math.round((performance.now()-t0)/1000),p.textContent]);if(!p&&$('#panel .kv')){klaar=performance.now()-t0;break}}const samenvatting=[...document.querySelectorAll('#panel .kv')].map(x=>x.textContent);const vast1=M.stand(),zoek=M.tmdbVerzoeken,aanroepen=M.tmdbAanroepen;M.reset();const tr=await rustig(300000);return {importKlaar:Math.round(klaar),films:__kb.store.films.all().length,eigenFilms:__kb.store.films.all().filter(d=>d.custom).length,samenvatting,voortgang,vastTijdensImport:vast1,zoekVerzoeken:zoek,aanroepen,daarnaGegevensNa:tr,vastDaarna:M.stand(),sync:M.syncAanroepen}`)]
  ]
};

const naam = process.argv[2];
if (!scenarios[naam]) { console.error('Scenario: ' + Object.keys(scenarios).join(', ')); process.exit(1) }
process.stdout.write(JSON.stringify(scenarios[naam]));
