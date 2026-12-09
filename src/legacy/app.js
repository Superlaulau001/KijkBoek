"use strict";
import { APP_NAME, VERSION } from '../app.config.js';
/* ============ niet inzoomen, net als een gewone app ============ */
['gesturestart','gesturechange','gestureend'].forEach(t=>document.addEventListener(t,e=>e.preventDefault(),{passive:false}));
document.addEventListener('touchmove',e=>{if(e.touches.length>1)e.preventDefault()},{passive:false});
/* ============ schermhoogte: iOS rekent die in beginscherm-apps soms te kort ============ */
/* ============ toetsenbord: iOS schuift de app niet mee, dus meten we zelf hoe hoog het toetsenbord is ============ */
function kbFit(){
  const vv=window.visualViewport;if(!vv)return;
  const html=document.documentElement;
  const full=document.body.getBoundingClientRect().height;
  let k=Math.round(full-vv.height-vv.offsetTop);
  const typing=document.activeElement&&/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)&&document.activeElement.closest('#panel');
  if(k<80||!typing||document.querySelector('#panel.tall')||(typeof DEV!=='undefined'&&DEV))k=0;
  html.style.setProperty('--kbd',k+'px');html.classList.toggle('kbd',k>0);
  if(k>0){if(window.scrollY)window.scrollTo(0,0);
    clearTimeout(kbFit.t);kbFit.t=setTimeout(()=>{const a=document.activeElement;if(a&&a.closest('#panel'))a.scrollIntoView({block:'nearest'})},60)}
}
if(window.visualViewport){visualViewport.addEventListener('resize',kbFit);visualViewport.addEventListener('scroll',kbFit)}
document.addEventListener('focusin',()=>setTimeout(kbFit,50));
document.addEventListener('focusout',()=>setTimeout(kbFit,80));
function fitApp(){
  const st=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  if(!st)return;
  const land=matchMedia('(orientation: landscape)').matches;
  const h=land?Math.min(screen.width,screen.height):Math.max(screen.width,screen.height);
  document.documentElement.style.setProperty('--apph',h+'px');
}
/* ============ alleen staand: draait de telefoon, dan draait de app terug en blijft hij rechtop ============ */
// Een beginscherm-app op de iPhone kan de schermstand niet vastzetten. Daarom draait de app zichzelf een kwartslag
// terug als de telefoon liggend gaat: alles blijft rechtop ten opzichte van de telefoon, ook als je op je zij ligt.
let DEV=0;   // hoe ver de telefoon gedraaid is: 0, 90 of -90
function devAngle(){
  if(!(innerWidth>innerHeight&&Math.min(screen.width,screen.height)<600))return 0;   // alleen telefoons die echt liggen
  let a=typeof window.orientation==='number'?window.orientation:screen.orientation?screen.orientation.angle:90;
  if(a===270)a=-90;return a===-90?-90:90;
}
function orient(){
  const a=devAngle(),h=document.documentElement,b=document.body;DEV=a;
  h.classList.toggle('land90',a===90);h.classList.toggle('land-90',a===-90);
  if(a){const W=innerWidth,H=innerHeight;
    Object.assign(b.style,{width:H+'px',height:W+'px',left:(W-H)/2+'px',top:(H-W)/2+'px',right:'auto',transform:`rotate(${-a}deg)`})}
  else['width','height','left','top','right','transform'].forEach(k=>b.style.removeProperty(k));
  if(typeof Reels!=='undefined')Reels.layoutFull();
}
addEventListener('resize',()=>setTimeout(orient,60));addEventListener('orientationchange',()=>setTimeout(orient,250));
if(screen.orientation&&screen.orientation.addEventListener)screen.orientation.addEventListener('change',()=>setTimeout(orient,60));
fitApp();addEventListener('resize',fitApp);addEventListener('orientationchange',()=>setTimeout(fitApp,250));
/* ============ hulpjes ============ */
const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const pad=n=>String(n).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>iso(new Date());
const toDate=s=>{const [y,m,d]=String(s).split('-').map(Number);return new Date(y,(m||1)-1,d||1)};
const MAAND=['januari','februari','maart','april','mei','juni','juli','augustus','september','oktober','november','december'];
const MKORT=['jan','feb','mrt','apr','mei','jun','jul','aug','sep','okt','nov','dec'];
const DAG=['zo','ma','di','wo','do','vr','za'];
const fmtDate=s=>{if(!s)return'';const d=toDate(s);return d.getDate()+' '+MAAND[d.getMonth()]+' '+d.getFullYear()};
// Cijfers worden intern bewaard van 10 tot 100 in stappen van 2, en getoond als sterren van 0,5 tot 5,0 (stappen van 0,1).
const fmtR=t=>(Math.round(t/2)/10).toFixed(1).replace('.',',');
const toStep=r=>r?Math.min(100,Math.max(10,Math.ceil(Math.round(r)/2)*2)):null;   // naar boven afronden op 0,1 ster
const STAR_P='M12 2.6l2.8 5.7 6.3.9-4.55 4.43 1.07 6.27L12 16.95l-5.62 2.95 1.07-6.27L2.9 9.2l6.3-.9z';
const starI=`<svg class="si" viewBox="0 0 24 24" aria-hidden="true"><path d="${STAR_P}"/></svg>`;
const parseR=s=>{s=String(s).trim();let n=parseFloat(s.replace(',','.'));if(isNaN(n))return null;if(n<=5)n*=20;return toStep(n)};
const fmtRun=m=>m?(m>=60?Math.floor(m/60)+' u '+(m%60?m%60+' min':''):m+' min').trim():'';
const daysAgo=ms=>Math.floor((Date.now()-ms)/864e5);
const keyOf=id=>'m'+id;
const load=(k,def)=>{try{const v=JSON.parse(localStorage.getItem(k));return v??def}catch(e){return def}};
const cap=s=>s?s[0].toUpperCase()+s.slice(1):s;
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:0;

/* kleur per cijfer: rood → oranje → geel → groen → blauw */
const STOPS=[[1,[217,74,69]],[40,[236,104,85]],[50,[242,116,95]],[60,[245,158,74]],[65,[245,194,74]],[70,[217,214,79]],[75,[142,219,108]],[80,[79,214,168]],[85,[82,207,214]],[90,[92,200,245]],[95,[122,184,250]],[100,[154,168,255]]];
function colorOf(t){
  if(!t)return'#8A9DB8';
  for(let i=1;i<STOPS.length;i++){const[a,ca]=STOPS[i-1],[b,cb]=STOPS[i];
    if(t<=b){const f=(t-a)/(b-a);return'rgb('+ca.map((c,j)=>Math.round(c+(cb[j]-c)*f)).join(',')+')'}}
  return'rgb(154,168,255)';
}
const TRACK='linear-gradient(90deg,'+STOPS.map(([p,c])=>'rgb('+c.join(',')+') '+Math.max(0,(p-10)/90*100).toFixed(1)+'%').join(',')+')';
document.documentElement.style.setProperty('--track',TRACK);

const ICON={
cal:'<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  zoek:'<path d="M4 11 12 4.5 20 11v8.5a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
  browse:'<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',chev:'<path d="m9 6 6 6-6 6"/>',
  log:'<rect x="4" y="3.5" width="16" height="17" rx="2.5"/><path d="M8 8.5h8M8 12.5h8M8 16.5h5"/>',
  kijk:'<path d="M6.5 3.5h11a1 1 0 0 1 1 1v16l-6.5-4-6.5 4v-16a1 1 0 0 1 1-1z"/>',
  cijfers:'<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
  stats:'<path d="M5 20V11M10 20V5M15 20v-7M20 20V8"/>',
  clips:'<rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M10.5 9.5v5l4-2.5z"/>',
  quote:'<path d="M4 5h16v11H9l-5 4z"/><path d="M8.5 9.5h7M8.5 12.5h4.5"/>',
  expand:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  shrink:'<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
  rotate:'<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M11 18h2"/>',
  vol:'<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  mute:'<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>',
  sociaal:'<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 5.2a3.5 3.5 0 0 1 0 6.6M18 14.2a6.5 6.5 0 0 1 3.5 5.8"/>',
  ontdek:'<circle cx="12" cy="12" r="9"/><path d="m15.6 8.4-2.2 5-5 2.2 2.2-5z"/>',
  spark:'<path d="M12 3.5l2.4 5.2 5.6.6-4.2 3.8 1.2 5.5L12 15.8 7 18.6l1.2-5.5L4 9.3l5.6-.6z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',min:'<path d="M5 12h14"/>',x:'<path d="m7 7 10 10M17 7 7 17"/>',
  heart:'<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/>',
  lists:'<path d="M4 6h11M4 12h11M4 18h7M18 14v6M15 17h6"/>',
  share:'<path d="M12 3.5v11M7.5 8 12 3.5 16.5 8"/><path d="M5 13v5.5A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V13"/>',
  play:'<circle cx="12" cy="12" r="9"/><path d="M10 8.5v7l6-3.5z"/>',
  cards:'<rect x="8" y="3.5" width="12" height="16" rx="2.5"/><path d="M5 7.5v11A2.5 2.5 0 0 0 7.5 21H15"/>',
  undo:'<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  dice:'<rect x="4" y="4" width="16" height="16" rx="3.5"/><circle cx="9" cy="9" r=".9"/><circle cx="15" cy="15" r=".9"/><circle cx="15" cy="9" r=".9"/><circle cx="9" cy="15" r=".9"/>',
  back:'<path d="m15 5-7 7 7 7"/>',
  rw:'<path d="M4 12a8 8 0 0 1 13.7-5.6L20 9M20 4v5h-5M20 12a8 8 0 0 1-13.7 5.6L4 15M4 20v-5h5"/>',
  check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',up:'<path d="m6 15 6-6 6 6"/>',down:'<path d="m6 9 6 6 6-6"/>',tv:'<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8"/>'
};
const svg=(k,w=1.9,fill='none')=>`<svg viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;

/* ============ opslag: IndexedDB op de telefoon (met reserve in localStorage) ============ */
const Store={
  db:null,ls:false,
  async open(){
    try{
      this.db=await new Promise((res,rej)=>{const r=indexedDB.open('kijkboek',2);
        r.onupgradeneeded=()=>{const db=r.result;
          if(!db.objectStoreNames.contains('films'))db.createObjectStore('films',{keyPath:'key'});
          if(!db.objectStoreNames.contains('meta'))db.createObjectStore('meta',{keyPath:'id'})};
        r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);r.onblocked=()=>rej(new Error('blocked'))});
    }catch(e){this.ls=true}
  },
  async all(){
    if(this.ls){try{return JSON.parse(localStorage.getItem('kb-docs')||'[]')}catch(e){return[]}}
    return new Promise((res,rej)=>{const r=this.db.transaction('films').objectStore('films').getAll();r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
  },
  write(fn){
    if(this.ls){localStorage.setItem('kb-docs',JSON.stringify([...S.docs.values()]));return Promise.resolve()}
    return new Promise((res,rej)=>{const t=this.db.transaction('films','readwrite');fn(t.objectStore('films'));
      t.oncomplete=()=>res();t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error||new Error('abort'))});
  },
  put(d){return this.write(s=>s.put(d))},
  putMany(list){return this.write(s=>list.forEach(d=>s.put(d)))},
  del(key){return this.write(s=>s.delete(key))},
  clear(){return this.write(s=>s.clear())},
  async metaAll(){
    if(this.ls){try{return JSON.parse(localStorage.getItem('kb-meta')||'[]')}catch(e){return[]}}
    return new Promise((res,rej)=>{const r=this.db.transaction('meta').objectStore('meta').getAll();r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
  },
  metaPut(list){
    if(this.ls){try{localStorage.setItem('kb-meta',JSON.stringify([...META.values()].filter(m=>S.docs.has(keyOf(m.id)))))}catch(e){}return Promise.resolve()}
    return new Promise(res=>{const t=this.db.transaction('meta','readwrite');const st=t.objectStore('meta');list.forEach(m=>st.put(m));t.oncomplete=res;t.onerror=res;t.onabort=res});
  }
};
let persistAsked=false;
async function askPersist(){
  if(persistAsked)return;persistAsked=true;
  try{if(navigator.storage&&navigator.storage.persist)await navigator.storage.persist()}catch(e){}
}

/* ============ staat ============ */
/* Clips staat tijdelijk uit, zodat de app geen YouTube-spelers gebruikt en de YouTube-regels nog niet gelden.
   Alle code van Clips (zoek op "clips: trailers") blijft bewaard: zet dit op true om Clips terug te zetten. */
const CLIPS_AAN=false;
const S={docs:new Map(),films:[],N:[],C:[],byId:new Map(),filmsState:'laden',tab:'zoek',q:'',limit:50,sort:'cijfer',onMine:false,cv:'films',cpk:'dir',cpmin:1};
let SERV=new Set(load('kb-services',[])); // id's van je streamingdiensten
const saveServ=()=>localStorage.setItem('kb-services',JSON.stringify([...SERV]));

/* ============ TMDB: posters, details, streaming (eigen sleutel op dit toestel) ============ */
const META=new Map();            // tmdb-id -> {id,t,ot,y,p, full?, at, rt, g, ov, dir, cast, wp, tr, rec}
const IMG='https://image.tmdb.org/t/p/';
const T={key:localStorage.getItem('kb-tmdb')||'',bad:false};
const isTmdb=id=>typeof id==='number'&&id>0&&id<1e9;
async function tmdb(path,params={}){
  const u=new URL('https://api.themoviedb.org/3'+path);
  u.searchParams.set('api_key',T.key);for(const k in params)u.searchParams.set(k,params[k]);
  const r=await fetch(u);
  if(r.status===401){const e=new Error('sleutel');e.auth=true;throw e}
  if(!r.ok)throw new Error('http '+r.status);
  return r.json();
}
const metaOf=j=>({id:j.id,t:j.title||j.original_title||'',ot:j.original_title||'',y:(j.release_date||'').slice(0,4),p:j.poster_path||'',b:j.backdrop_path||'',va:Math.round((j.vote_average||0)*10)/10,vc:j.vote_count||0});
function fullOf(j){
  const m=metaOf(j);m.full=1;m.at=Date.now();m.rt=j.runtime||0;m.g=(j.genres||[]).map(g=>g.name);m.ov=j.overview||'';
  const cr=j.credits||{};
  m.dir=(cr.crew||[]).filter(c=>c.job==='Director').map(c=>[c.id,c.name,c.profile_path||'']);
  m.cast=(cr.cast||[]).slice(0,10).map(c=>[c.id,c.name,c.character||'',c.profile_path||'']);
  const nl=((j['watch/providers']||{}).results||{}).NL||{};
  const pv=a=>(a||[]).slice().sort((x,y)=>(x.display_priority||0)-(y.display_priority||0)).map(p=>[p.provider_id,p.provider_name,p.logo_path]);
  m.wp={link:nl.link||'',flat:pv(nl.flatrate),free:pv([...(nl.free||[]),...(nl.ads||[])]),rent:pv(nl.rent),buy:pv(nl.buy)};
  const v=((j.videos||{}).results||[]).filter(v=>v.site==='YouTube');
  const tr=v.find(v=>v.type==='Trailer'&&v.official)||v.find(v=>v.type==='Trailer')||v.find(v=>v.type==='Teaser');m.tr=tr?tr.key:'';
  const recs=((j.recommendations||{}).results||[]).slice(0,12).map(metaOf);m.rec=recs.map(r=>r.id);
  return {m,recs};
}
const Q=[],qmode=new Map(),failed=new Set();let inflight=0,dirtyT=0,pend=[];
function want(id,full,urgent){
  if(!T.key||T.bad||!isTmdb(id)||failed.has(id))return;
  const m=META.get(id);
  if(m&&(!full||m.full&&m.b!==undefined&&!(urgent&&Date.now()-m.at>7*864e5)))return;
  if(qmode.has(id)){if(full)qmode.set(id,true);if(urgent){Q.splice(Q.indexOf(id),1);Q.unshift(id)}return}
  qmode.set(id,!!full);urgent?Q.unshift(id):Q.push(id);setTimeout(pump,0);
}
function pump(){
  while(inflight<5&&Q.length){
    const id=Q.shift(),full=qmode.get(id);qmode.delete(id);inflight++;
    (full?tmdb('/movie/'+id,{language:'en-US',append_to_response:'credits,watch/providers,videos,recommendations'}).then(j=>{
        const {m,recs}=fullOf(j);META.set(id,m);pend.push(m);
        recs.forEach(r=>{if(!META.has(r.id)){META.set(r.id,r);pend.push(r)}});
      }):tmdb('/movie/'+id,{language:'en-US'}).then(j=>{if((META.get(id)||{}).full)return;const m=metaOf(j);META.set(id,m);pend.push(m)}))
      .then(dirty)
      .catch(e=>{failed.add(id);if(e.auth)keyBad()})
      .finally(()=>{inflight--;pump()});
  }
}
function wantAllDocs(){for(const d of S.docs.values())if(!d.custom)want(d.id,true)}
function refreshWatchlist(){if(!navigator.onLine)return;for(const d of S.docs.values()){if(!d.watch||d.custom)continue;const m=META.get(d.id);if(m&&m.full&&Date.now()-(m.at||0)>7*864e5)want(d.id,true,true)}}
function dirty(){clearTimeout(dirtyT);dirtyT=setTimeout(()=>{
  if(pend.length){Store.metaPut(pend);pend=[]}
  S.ver++;if(S.tab==='browse'){renderResults();built.browse=S.ver;prerender()}else render(false);
  refreshSheet();
},180)}
function keyBad(){if(T.bad)return;T.bad=true;toast('Je TMDB-sleutel werkt niet. Controleer hem bij Gegevens.')}
addEventListener('online',()=>{failed.clear();wantAllDocs();if(S.tab==='browse')renderResults();else render()});
const pimg=(path,size)=>`<img class="fi" src="${IMG}${size}${path}" alt="" loading="lazy" decoding="async" onload="this.classList.add('ok')">`;
function phHtml(t,small){
  const s=small?(String(t||'?').replace(/^(the|de|het|een|a|an|la|le|el)\s+/i,'').trim().charAt(0).toUpperCase()||'?'):String(t||'');
  return `<span class="po pph${small?' s':''}"><i>${esc(s)}</i></span>`;
}
function poster(id,size='w154',t=''){
  if(!T.key)return'';
  const m=META.get(id);want(id,false);
  if(m&&!m.p)return phHtml(t||m.t,size==='w154');
  return `<span class="po">${m&&m.p?pimg(m.p,size):''}</span>`;
}
function bigPoster(id,t,size='w185'){const m=META.get(id);if(m&&m.p)return `<span class="po">${pimg(m.p,size)}</span>`;if(!m&&isTmdb(id)&&T.key){want(id,false);return '<span class="po"></span>'}return phHtml(t,false)}
let onl={q:'',res:[]},onlT=0;
function onlineSearch(){
  clearTimeout(onlT);const q=S.q.trim();
  if(!T.key||T.bad||q.length<2||!navigator.onLine){onl={q:'',res:[]};return}
  onlT=setTimeout(async()=>{
    try{const j=await tmdb('/search/movie',{query:q,language:'en-US',include_adult:'false'});
      const ms=(j.results||[]).slice(0,12).map(metaOf);const add=ms.filter(m=>!META.has(m.id));add.forEach(m=>META.set(m.id,m));
      if(S.q.trim()===q){onl={q,res:ms.map(m=>m.id)};renderResults()}
    }catch(e){if(e.auth)keyBad()}
  },350);
}

/* ============ films en kijkbeurten ============ */
async function saveDoc(d){
  d.upd=Date.now();S.ver++;
  const empty=!d.custom&&!d.watch&&!d.fav&&!d.logs.length&&!d.rating;
  const go=async()=>{if(empty){S.docs.delete(d.key);await Store.del(d.key)}else{S.docs.set(d.key,d);await Store.put(d)}};
  try{await go();askPersist();return true}
  catch(e){
    // opslag vol? eerst de poster-cache opruimen: je cijfers gaan altijd voor
    try{if(window.caches){await caches.delete('kijkboek-posters')}await go();askPersist();return true}
    catch(e2){toast('Opslaan is niet gelukt. Probeer het opnieuw.');return false}
  }
}
async function removeDoc(d){S.docs.delete(d.key);S.ver++;try{await Store.del(d.key)}catch(e){toast('Verwijderen is niet gelukt.')}}
function docFor(f){return S.docs.get(keyOf(f.id))||{key:keyOf(f.id),id:f.id,t:f.t,custom:!!f.custom,rating:null,watch:false,logs:[]}}
const byDate=(a,b)=>(a.d||'').localeCompare(b.d||'')||(a.at||0)-(b.at||0);
const latest=d=>d.logs.length?[...d.logs].sort(byDate)[d.logs.length-1]:null;
const lastDate=d=>{const l=latest(d);return l?l.d:(d.upd?iso(new Date(d.upd)):'')};
function filmOf(id){const d=S.docs.get(keyOf(id)),m=META.get(id);return d?{id,t:d.t,custom:!!d.custom}:m&&m.t?{id,t:m.t}:S.byId.get(id)||{id,t:'Onbekende film'}}
function recompute(d){const l=latest(d);d.rating=l?l.r||null:null}
const favs=()=>[...S.docs.values()].filter(d=>d.fav).sort((a,b)=>a.fav-b.fav);
const allLogs=()=>{const a=[];S.docs.forEach(d=>d.logs.forEach(l=>a.push(l)));return a.sort(byDate)};

/* ============ filmlijst ============ */
async function loadFilms(){
  try{
    const r=await fetch('films.json');if(!r.ok)throw 0;
    const a=await r.json();
    S.films=a.map(x=>({id:x[0],t:x[1]}));
    S.N=S.films.map(f=>norm(f.t));S.C=S.N.map(n=>n.replace(/ /g,''));
    S.films.forEach(f=>S.byId.set(f.id,f));
    S.filmsState='ok';
  }catch(e){S.filmsState='fout'}
  if(S.tab==='browse')renderResults();else built.browse=-1;
  if(S.tab==='clips')Reels.fill();
}
function search(q){
  const nq=norm(q);if(!nq)return[];
  const words=nq.split(' '),cq=nq.replace(/ /g,'');
  const hits=[];
  const tier=(n,c)=>n===nq||c===cq?0:n.startsWith(nq)||c.startsWith(cq)?1:(' '+n).includes(' '+words[0])?2:3;
  const mine=new Set();
  for(const d of S.docs.values()){const n=norm(d.t),c=n.replace(/ /g,'');   // je eigen films, onder hun eigen naam
    if(words.every(w=>n.includes(w))||c.includes(cq)){mine.add(d.id);hits.push({f:{id:d.id,t:d.t,custom:!!d.custom},k:tier(n,c)-4,i:-1})}}
  const N=S.N,C=S.C;
  for(let i=0;i<N.length;i++){const n=N[i];
    if((words.every(w=>n.includes(w))||(cq.length>3&&C[i].includes(cq)))&&!mine.has(S.films[i].id)){hits.push({f:S.films[i],k:tier(n,C[i]),i});if(hits.length>=3000)break}}
  hits.sort((a,b)=>a.k-b.k||a.i-b.i);
  return hits.map(h=>h.f);
}

/* ============ mijlpalen ============ */
const MT=[1,10,25,50,100,150,200,250,300,400,500,750,1000],MY=[10,25,50,75,100,150,200];
function milestones(){
  const a=allLogs(),out=[];
  MT.forEach(n=>{if(a.length>=n)out.push({n,lbl:n===1?'Je eerste film gelogd':`${n} films gelogd`,d:a[n-1].d})});
  const per={};a.forEach(l=>{const y=(l.d||'').slice(0,4);if(!y)return;(per[y]=per[y]||[]).push(l)});
  for(const y in per)MY.forEach(n=>{if(per[y].length>=n)out.push({n,lbl:`${n} films in ${y}`,d:per[y][n-1].d,y})});
  return out.sort((x,y)=>(y.d||'').localeCompare(x.d||'')||y.n-x.n);
}

/* ============ weergave ============ */
const TABS=[['zoek','Start'],['ontdek','Ontdek'],['browse','Zoeken'],['sociaal','Vrienden'],['cijfers','Profiel']];
/* pagina's worden één keer opgebouwd en bewaard; wisselen is daarna direct */
const built={};S.ver=0;
function buildTab(t){if(t==='clips'){built[t]=S.ver;return}const sec=$('#v-'+t);if(!sec)return;if(t==='zoek')viewHome(sec);else if(t==='ontdek')viewDiscover(sec);else if(t==='sociaal')viewSocial(sec);else if(t==='browse')viewSearch(sec);else if(t==='kijk')viewWatch(sec);else viewRatings(sec);built[t]=S.ver}
let preT=0;
function prerender(delay=600){clearTimeout(preT);preT=setTimeout(function step(){const t=['zoek','ontdek','browse','sociaal','cijfers','kijk'].find(x=>x!==S.tab&&built[x]!==S.ver);if(!t)return;buildTab(t);preT=setTimeout(step,40)},delay)}
function render(force=true){
  const ttl=S.tab==='zoek'?APP_NAME:S.tab==='kijk'?'Kijklijst':(TABS.find(t=>t[0]===S.tab)||[0,'Clips'])[1];$('#title').textContent=ttl;$('#mini').textContent=ttl;syncBack();
  $('#tset').hidden=S.tab!=='zoek';$('#tclips').hidden=!CLIPS_AAN||S.tab!=='zoek';$('#tkijk').hidden=S.tab!=='browse';$('#tkback').hidden=S.tab!=='kijk';
  const kf=S.kijkFrom||'browse',kb=$('#tkback');kb.dataset.tab=kf;kb.setAttribute('aria-label','Terug naar '+(kf==='cijfers'?'Profiel':'Zoeken'));
  const hl=S.tab==='kijk'?kf:S.tab;$('#tabs').innerHTML=TABS.map(([k,l])=>`<button data-tab="${k}" class="${hl===k?'on':''}" aria-label="${l}"${hl===k?' aria-current="page"':''}><span class="ic">${svg(k,hl===k?2.2:1.8)}</span><span>${l}</span></button>`).join('');
  if(force)S.ver++;
  document.querySelectorAll('#main>section').forEach(x=>{x.hidden=x.id!=='v-'+S.tab});
  const rl=CLIPS_AAN&&S.tab==='clips';$('#scroller').hidden=rl;$('#reels').hidden=!rl;if(rl)Reels.show();else Reels.hide();
  if(built[S.tab]!==S.ver)buildTab(S.tab);
  prerender();
}
const pbadge=r=>r?`<span class="pb" style="--sc:${colorOf(r)}">${starI}${fmtR(r)}</span>`:'';
function scoreEl(t){return t?`<span class="sc" style="--sc:${colorOf(t)}">${starI}${fmtR(t)}</span>`:''}
function myLogos(id){
  const m=META.get(id);if(!m||!m.wp||!SERV.size)return'';
  const l=[...m.wp.flat,...m.wp.free].filter(p=>SERV.has(p[0])).slice(0,3);
  return l.length?`<span class="minilogos">${l.map(p=>`<img src="${IMG}w92${p[2]}" alt="${esc(p[1])}" loading="lazy">`).join('')}</span>`:'';
}
function filmRow(f,sub,opts={}){
  const d=S.docs.get(keyOf(f.id));const r=d&&d.rating;const m=META.get(f.id);
  const title=d?d.t:m&&m.t?m.t:f.t;
  let s=sub??(f.custom?'Zelf toegevoegd':d&&d.logs.length?'Gezien '+fmtDate(lastDate(d)):'');
  if(m&&m.y&&!f.custom)s=m.y+(s?' · '+s:'');
  const right=opts.logos?(myLogos(f.id)||(r?'':'')):(d&&d.watch&&!r?'<span class="chip">Kijklijst</span>':'');
  return `<li><button class="row" data-open="${f.id}">${opts.rank?`<span class="rank">${opts.rank}</span>`:''}${f.custom?(T.key?phHtml(title,true):''):poster(f.id,'w154',title)}<span class="t"><b>${esc(title)}</b>${s?`<span>${esc(s)}</span>`:''}</span>${right}${scoreEl(r)}</button></li>`;
}
function backupNotice(){
  if(!S.docs.size)return'';
  const last=+localStorage.getItem('kb-lastBackup')||0;
  if(last&&daysAgo(last)<14)return'';
  const txt=last?`Je laatste backup is ${daysAgo(last)} dagen oud.`:'Je hebt nog geen backup gemaakt.';
  return `<div class="notice"><span>${txt}</span><button data-act="export">Backup maken</button></div>`;
}

/* --- startscherm: nu in de bioscoop en nieuw op je diensten --- */
const HKEY={cinema:'kb-home-cinema',fresh:'kb-home-new',soon:'kb-home-soon'};
const HOME={cinema:load(HKEY.cinema,null),fresh:load(HKEY.fresh,null),soon:load(HKEY.soon,null),busy:{}};
/* week volgens NL-tijd: de datum van de maandag waarin ts valt (een nieuwe week begint zondagnacht 00:00) */
function nlWeek(ts){try{const p={};new Intl.DateTimeFormat('en-US',{timeZone:'Europe/Amsterdam',year:'numeric',month:'numeric',day:'numeric',weekday:'short'}).formatToParts(new Date(ts)).forEach(x=>p[x.type]=x.value);
  const back=(['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(p.weekday)+6)%7;return new Date(Date.UTC(+p.year,+p.month-1,+p.day-back)).toISOString().slice(0,10)}catch(e){return iso(new Date(ts-((new Date(ts).getDay()+6)%7)*864e5))}}
async function homeFetch(kind){
  if(!T.key||T.bad||!navigator.onLine||HOME.busy[kind])return;
  const sk=[...SERV].sort().join(','),c=HOME[kind];
  if(kind==='fresh'&&!SERV.size)return;
  if(c&&nlWeek(c.at)===nlWeek(Date.now())&&(kind!=='fresh'||c.k===sk))return;   // één keer per week: vernieuwen vanaf maandag 00:00 (NL)
  HOME.busy[kind]=true;
  try{
    let j;
    if(kind==='cinema')j=await tmdb('/movie/now_playing',{region:'NL',language:'en-US',page:1});
    else if(kind==='soon'){const a=await tmdb('/movie/upcoming',{region:'NL',language:'en-US',page:1}),b=await tmdb('/movie/upcoming',{region:'NL',language:'en-US',page:2}).catch(()=>({results:[]}));
      const td=today(),seen=new Set();j={results:[...(a.results||[]),...(b.results||[])].filter(r=>r.release_date>td&&!seen.has(r.id)&&seen.add(r.id)).sort((x,y)=>x.release_date.localeCompare(y.release_date))}}
    else j=await tmdb('/discover/movie',{language:'en-US',include_adult:'false',watch_region:'NL',with_watch_providers:[...SERV].join('|'),with_watch_monetization_types:'flatrate|free|ads',sort_by:'popularity.desc','primary_release_date.gte':iso(new Date(Date.now()-365*864e5)),'vote_count.gte':'30'});
    const items=(j.results||[]).filter(r=>r.poster_path).slice(0,20).map(r=>{const m=metaOf(r);return {id:m.id,t:m.t,y:m.y,p:m.p,d:kind==='soon'?r.release_date:undefined}});
    HOME[kind]={at:Date.now(),k:sk,items};
    try{localStorage.setItem(HKEY[kind],JSON.stringify(HOME[kind]))}catch(e){}
    if(S.tab==='zoek')buildTab('zoek');else built.zoek=-1;
  }catch(e){if(e.auth)keyBad()}
  finally{HOME.busy[kind]=false}
}
const shortDate=s=>{const d=toDate(s);return d.getDate()+' '+MKORT[d.getMonth()]};
function recCard(x){const d=S.docs.get(keyOf(x.id)),on=d&&d.watch;
  return `<div class="rec"><button data-open="${x.id}" style="text-align:left;width:100%">${x.p?`<span class="po">${pimg(x.p,'w185')}</span>`:phHtml(x.t,false)}<b>${esc(x.t)}</b></button><button class="addw${on?' on':''}" data-wadd="${x.id}" aria-label="${on?'Op je kijklijst':'Zet op kijklijst'}">${svg(on?'check':'plus',2.4)}</button></div>`}
/* 'Omdat je ... hoog gaf': elke dag om 00:00 (NL-tijd) een willekeurige film met 85 of hoger.
   De keuze hangt af van de datum, dus de hele dag blijft het dezelfde film. */
const nlDay=()=>{try{return new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Amsterdam',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())}catch(e){return today()}};
function dayRng(seed){let h=2166136261;for(const c of seed){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}
  return()=>{h+=0x6D2B79F5;let t=h;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
function becauseShelf(){
  if(!T.key)return'';
  const cand=[...S.docs.values()].filter(d=>!d.custom&&(d.rating||0)>=85&&d.logs.length).sort((a,b)=>String(a.id).localeCompare(String(b.id)));
  const rnd=dayRng('omdat-'+nlDay());
  for(let i=cand.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[cand[i],cand[j]]=[cand[j],cand[i]]}
  for(const d of cand){
    const m=META.get(d.id);
    if(!m||!m.full||!m.rec){if(failed.has(d.id)||!navigator.onLine)continue;want(d.id,true,true);return''}   // gegevens van de film van vandaag nog laden
    const recs=m.rec.map(id=>META.get(id)).filter(r=>r&&!(S.docs.get(keyOf(r.id))||{logs:[]}).logs.length).slice(0,12);
    if(recs.length<3)continue;                               // te weinig aanraders: volgende film van vandaag
    const pp=m.p?`${IMG}w185${m.p}`:'';
    return `<button class="bcard" data-open="${d.id}" aria-label="Omdat je ${esc(d.t)} ${fmtR(d.rating)} sterren gaf">${pp?`<img class="bbg" src="${pp}" alt="" aria-hidden="true">`:''}<span class="bin">${pp?`<span class="po bth"><img class="fi ok" src="${pp}" alt=""></span>`:phHtml(d.t,false)}<span class="btx"><small>Omdat je hem een <i style="color:${colorOf(d.rating)}">${fmtR(d.rating)}</i> gaf</small><b class="mq">${esc(d.t)}</b></span></span></button><div class="hscroll shelf">${recs.map(recCard).join('')}</div>`;
  }
  return'';
}
/* om middernacht (NL) de startpagina opnieuw opbouwen, ook als de app open bleef of uit de slaapstand komt */
let shownDay=nlDay();
function dayCheck(){const d=nlDay();if(d!==shownDay){shownDay=d;S.ver++;render(false)}}
setInterval(dayCheck,30000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')dayCheck()});
/* 'Voor jou vandaag': elke dag om 00:00 (NL-tijd) een nieuwe top 10 uit je eigen cijfers,
   aangevuld met films die al lang op je kijklijst staan en iets voor het seizoen (kerst, halloween...) */
HOME.season=load('kb-home-season',null);
async function seasonFetch(){
  const sn=seasonNow();if(!sn||!T.key||T.bad||!navigator.onLine||HOME.busy.season)return;
  const c=HOME.season;if(c&&c.k===sn.k&&nlWeek(c.at)===nlWeek(Date.now()))return;
  HOME.busy.season=true;
  try{
    const x=SEASONS.find(z=>z[0]===sn.k)[2],p={language:'en-US',include_adult:'false',sort_by:'popularity.desc','vote_count.gte':'150'};
    if(x.kw){const id=await resolveId('keyword',x.kw);if(id)p.with_keywords=id}
    if(x.genres)p.with_genres=x.genres.join(',');
    const j=await tmdb('/discover/movie',p);
    const items=(j.results||[]).filter(r=>r.poster_path).slice(0,20).map(r=>{const m=metaOf(r);return {id:m.id,t:m.t,y:m.y,p:m.p}});
    HOME.season={at:Date.now(),k:sn.k,items};try{localStorage.setItem('kb-home-season',JSON.stringify(HOME.season))}catch(e){}
    if(S.tab==='zoek')buildTab('zoek');else built.zoek=-1;
  }catch(e){if(e.auth)keyBad()}
  finally{HOME.busy.season=false}
}
function forYou(){
  if(!T.key)return [];
  const rnd=dayRng('voorjou-'+nlDay()),mix=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
  const skip=id=>{const d=S.docs.get(keyOf(id));return !!(d&&(d.logs.length||d.watch))};
  const score=new Map(),why=new Map();
  for(const d of S.docs.values()){
    if(d.custom||(d.rating||0)<70||!d.logs.length)continue;
    const m=META.get(d.id);if(!m||!m.full||!m.rec)continue;
    const w=(d.rating-60)/40;
    m.rec.forEach((id,i)=>{if(skip(id))return;const r=META.get(id);if(!r||!r.p)return;
      const v=w*(1-i/24);score.set(id,(score.get(id)||0)+v);const b=why.get(id);if(!b||v>b.v)why.set(id,{v,t:d.t})});
  }
  const recs=[...score.entries()].sort((a,b)=>b[1]-a[1]).slice(0,40).map(([id,s])=>({id,k:s*(.55+rnd()*.9)})).sort((a,b)=>b.k-a.k).slice(0,7)
    .map(x=>({id:x.id,why:'Lijkt op '+why.get(x.id).t}));
  const now=Date.now();
  const old=mix([...S.docs.values()].filter(d=>d.watch&&!d.logs.length&&!d.custom&&now-(d.watchAt||d.upd||now)>42*864e5).sort((a,b)=>String(a.id).localeCompare(String(b.id)))).slice(0,2)
    .map(d=>{const days=daysAgo(d.watchAt||d.upd),mo=Math.floor(days/30);return {id:d.id,t:d.t,why:'Al '+(mo>=2?mo+' maanden':Math.floor(days/7)+' weken')+' op je kijklijst'}});
  const sn=seasonNow(),sc=HOME.season,ids=new Set([...recs,...old].map(x=>x.id));
  const sea=sn&&sc&&sc.k===sn.k?mix(sc.items.filter(x=>!skip(x.id)&&!ids.has(x.id))).slice(0,2).map(x=>{if(!META.has(x.id))META.set(x.id,{id:x.id,t:x.t,ot:'',y:x.y,p:x.p});return {id:x.id,why:sn.t}}):[];
  const order=['r','r','s','r','o','r','r','s','r','o','r'],q={r:recs,s:sea,o:old},out=[];
  for(const k of order){const x=q[k].shift();if(x)out.push(x);if(out.length===10)break}
  for(const k of ['r','s','o'])while(out.length<10&&q[k].length)out.push(q[k].shift());
  return out;
}
function forYouShelf(){
  const L=forYou();if(L.length<4)return'';
  return `<h2 class="sec">Voor jou vandaag</h2><div class="hscroll shelf">${L.map((x,i)=>{const m=META.get(x.id)||{},d=S.docs.get(keyOf(x.id)),on=d&&d.watch,t=m.t||x.t||'';
    return `<div class="rec fy"><button data-open="${x.id}" style="text-align:left;width:100%">${m.p?`<span class="po">${pimg(m.p,'w185')}</span>`:phHtml(t,false)}<span class="fyn num" aria-hidden="true">${i+1}</span><b>${esc(t)}</b><small>${esc(x.why)}</small></button><button class="addw${on?' on':''}" data-wadd="${x.id}" aria-label="${on?'Op je kijklijst':'Zet op kijklijst'}">${svg(on?'check':'plus',2.4)}</button></div>`}).join('')}</div>`;
}
/* 'Je maand' */
function monthCard(){
  const now=new Date(),key=now.getFullYear()+'-'+pad(now.getMonth()+1);
  const ent=[];S.docs.forEach(d=>d.logs.forEach(l=>{if((l.d||'').startsWith(key))ent.push({d,l})}));
  const mn=MAAND[now.getMonth()];
  if(!ent.length)return'';
  const rs=ent.map(e=>e.l.r).filter(Boolean),avg=Math.round(mean(rs));
  const best=ent.filter(e=>e.l.r).sort((a,b)=>b.l.r-a.l.r||(b.l.d||'').localeCompare(a.l.d||''))[0];
  return `<h2 class="sec">Je maand</h2><div class="monthc">
    <div class="mtile"><span class="num">${ent.length}</span><small>${ent.length===1?'film':'films'} gekeken in ${mn}</small></div>
    <div class="mtile"><span class="num" style="color:${rs.length?colorOf(avg):'var(--mist)'}">${rs.length?starI+fmtR(avg):'–'}</span><small>gemiddeld deze maand</small></div>
    ${best?`<button class="mbest" data-open="${best.d.id}">${best.d.custom?(T.key?phHtml(best.d.t,true):''):poster(best.d.id,'w154',best.d.t)}<span class="t"><small>Beste film van de maand</small><b>${esc(best.d.t)}</b></span>${scoreEl(best.l.r)}</button>`:''}
  </div>`;
}
function homeShelf(title,kind){
  const c=HOME[kind];if(!T.key||!c||!c.items||!c.items.length)return'';
  const td=today(),items=c.items.filter(x=>{const d=S.docs.get(keyOf(x.id));return !(d&&d.logs.length)&&!(kind==='soon'&&x.d&&x.d<=td)}).slice(0,15);
  if(!items.length)return'';
  items.forEach(x=>{if(!META.has(x.id))META.set(x.id,{id:x.id,t:x.t,ot:'',y:x.y,p:x.p})});
  return `<h2 class="sec">${title}</h2><div class="hscroll shelf">${items.map(x=>{const d=S.docs.get(keyOf(x.id)),on=d&&d.watch;
    return `<div class="rec"><button data-open="${x.id}" style="text-align:left;width:100%"><span class="po">${pimg(x.p,'w185')}</span><b>${esc(x.t)}</b></button><button class="addw${on?' on':''}" data-wadd="${x.id}" aria-label="${on?'Op je kijklijst':'Zet op kijklijst'}">${svg(on?'check':'plus',2.4)}</button></div>`}).join('')}</div>`;
}

/* --- zoeken + start --- */
function viewSearch(m){
  if(!$('#q',m)){
    m.innerHTML=`<div class="search">${svg('browse')}<input id="q" type="search" placeholder="Zoek een film" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" aria-label="Zoek een film"><button class="clear" data-act="clearq" aria-label="Zoekveld leegmaken" hidden>${svg('x',2.2)}</button></div><div id="res"></div>`;
    $('#q').value=S.q;
  }
  renderResults();
}
function favGrid(){
  const f=favs();if(!f.length)return'';
  return `<h2 class="sec">Favorieten</h2><div class="favs">${f.map(d=>{const m=META.get(d.id);if(!d.custom)want(d.id,false);
    return `<button class="fav" data-open="${d.id}" aria-label="${esc(d.t)}">${T.key&&m&&m.p?`<span class="po">${pimg(m.p,'w185')}</span>`:phHtml(d.t,false)}${pbadge(d.rating)}</button>`}).join('')}</div>`;
}
function viewHome(m){
    const recent=[...S.docs.values()].filter(d=>d.logs.length).sort((a,b)=>lastDate(b).localeCompare(lastDate(a))||(b.upd||0)-(a.upd||0)).slice(0,T.key?12:6);
    m.innerHTML=`${forYouShelf()}${swipeCta()}${backupNotice()}${favGrid()}`+
      (recent.length?(T.key?`<h2 class="sec">Laatst gezien</h2><div class="hscroll shelf">${recent.map(d=>`<div class="rec"><button data-open="${d.id}" style="text-align:left;width:100%">${d.custom?phHtml(d.t,false):bigPoster(d.id,d.t)}${pbadge(d.rating)}<b>${esc(d.t)}</b></button></div>`).join('')}</div>`
        :`<h2 class="sec">Laatst gezien</h2><ul class="list">${recent.map(d=>filmRow({id:d.id,t:d.t,custom:d.custom})).join('')}</ul>`):
        `<div class="empty"><b>Welkom bij ${APP_NAME}</b>Zoek een film die je hebt gezien, geef een cijfer en hij staat in je logboek.</div>`)+
      (T.key?(SERV.size?(h=>h&&h+'<p class="src">Streaminggegevens: JustWatch</p>')(homeShelf('Nieuw op je diensten','fresh')):`<h2 class="sec">Nieuw op je diensten</h2><div class="notice"><span>Kies welke streamingdiensten je hebt, dan zie je hier wat er nieuw op staat.</span><button data-act="services">Kiezen</button></div>`):'')+
      homeShelf('Nu in de bioscoop','cinema')+
      homeShelf('Binnenkort in de bioscoop','soon')+
      becauseShelf()+
      monthCard();
    homeFetch('fresh');homeFetch('cinema');homeFetch('soon');seasonFetch();
}
function syncBack(){const b=$('#tback');if(b)b.hidden=!(S.tab==='browse'&&T.key&&activeChips().length)}
function renderResults(){
  syncBack();
  const res=$('#res');if(!res)return;
  $('.clear').hidden=!S.q;
  if(!S.q.trim()){res.innerHTML=browseHtml();brMaybeLoad();return}
  if(S.filmsState!=='ok'&&!S.films.length&&!onl.res.length){res.innerHTML=`<p class="hint">${S.filmsState==='laden'?'Filmlijst laden…':'De filmlijst kon niet laden.'}</p>`;return}
  const local=search(S.q);let all=local;
  if(onl.q===S.q.trim()&&onl.res.length){
    const mine=local.filter(f=>S.docs.has(keyOf(f.id))),ids=new Set(mine.map(f=>f.id));
    const on=onl.res.filter(id=>!ids.has(id)).map(id=>{ids.add(id);return filmOf(id)});
    all=[...mine,...on,...local.filter(f=>!ids.has(f.id))];
  }
  const shown=all.slice(0,S.limit);
  const seen=new Map();shown.forEach(f=>{const n=norm(f.t);seen.set(n,(seen.get(n)||0)+1)});
  res.innerHTML=(shown.length?`<ul class="list">${shown.map(f=>filmRow(f,seen.get(norm(f.t))>1&&!f.custom&&!S.docs.get(keyOf(f.id))&&!(META.get(f.id)||{}).y?'TMDB-nummer '+f.id:undefined)).join('')}</ul>`:`<div class="empty"><b>Niets gevonden</b>Probeer een andere titel, of voeg de film zelf toe.</div>`)
    +(all.length>S.limit?`<button class="more" data-act="more">Meer resultaten</button>`:'')
    +'';
}

/* --- bladeren op filters --- */
const sugBtn=()=>`<button class="suggest" data-act="suggest" style="margin-top:28px">${svg('dice',1.7)}<span><b>Raad een film aan</b><small>${T.key?'Een willekeurige goede film, zonder dat je de score ziet':'Koppel eerst je TMDB-sleutel bij Gegevens'}</small></span></button>`;
const GENRES=[[28,'Actie'],[12,'Avontuur'],[35,'Komedie'],[80,'Misdaad'],[99,'Documentaire'],[18,'Drama'],[10751,'Familie'],[14,'Fantasy'],[36,'Geschiedenis'],[27,'Horror'],[10402,'Muziek'],[9648,'Mysterie'],[10749,'Romantiek'],[878,'Sciencefiction'],[53,'Thriller'],[10752,'Oorlog'],[37,'Western']];
const GN=Object.fromEntries(GENRES);
const THEMES=[['Overval','heist'],['Tijdreizen','time travel'],['Ruimte','outer space'],['Wraak','revenge'],['Sport','sports'],['Superhelden','superhero'],['Zombies','zombie'],['Kunstmatige intelligentie','artificial intelligence'],['Seriemoordenaar','serial killer'],['Spionage','spy'],['Maffia','mafia'],['Dystopie','dystopia'],['Rampen','natural disaster'],['Overleven','survival'],['Rechtszaak','courtroom'],['Opgroeien','coming of age'],['Roadtrip','road trip'],['Gevangenis','prison']];
const SEASONS=[['kerst','Kerst',{kw:'christmas'}],['halloween','Halloween',{kw:'halloween'}],['zomer','Zomer',{kw:'summer'}],['date','Date night',{genres:[10749,35]}],['gezin','Met het gezin',{genres:[10751]}]];
const RUNTIMES=[['kort','Kort, onder 90 minuten',{lte:89}],['normaal','Normaal, 90 tot 150 minuten',{gte:90,lte:150}],['lang','Lang, boven 2,5 uur',{gte:151}]];
const CERTS=[['AL','Alle leeftijden'],['6','Tot en met 6 jaar'],['9','Tot en met 9 jaar'],['12','Tot en met 12 jaar'],['14','Tot en met 14 jaar'],['16','Tot en met 16 jaar']];
const LANGS=[['en','Engels'],['nl','Nederlands'],['fr','Frans'],['es','Spaans'],['it','Italiaans'],['de','Duits'],['ko','Koreaans'],['ja','Japans'],['zh','Chinees'],['hi','Hindi'],['da','Deens'],['sv','Zweeds'],['no','Noors'],['tr','Turks'],['pt','Portugees'],['ru','Russisch'],['pl','Pools'],['th','Thai']];
const LN=Object.fromEntries(LANGS);
const STUDIOS=['A24','Pixar','Walt Disney Pictures','Marvel Studios','Studio Ghibli','DreamWorks Animation','Warner Bros. Pictures','Universal Pictures','Lucasfilm','Blumhouse Productions','Legendary Pictures','Illumination','Laika','Neon','Lionsgate','Paramount Pictures'];
const COLLS=['Harry Potter','Star Wars','The Lord of the Rings','Mission: Impossible','John Wick','Fast & Furious','James Bond','Toy Story','The Dark Knight','Jurassic Park','Pirates of the Caribbean','Shrek','The Hunger Games','The Matrix','The Avengers','Dune','Indiana Jones','Back to the Future'];
const FILTERS=[['serv','Op mijn diensten'],['year','Releasejaar'],['decade','Decennium'],['recent','Net uitgekomen'],['soon','Binnenkort'],['classic','Klassiekers'],
  ['genre','Genre'],['anim','Animatie of normaal'],['theme','Thema'],['truestory','Waargebeurd'],['season','Seizoen of gelegenheid'],['runtime','Looptijd'],['cert','Leeftijd (Kijkwijzer)'],
  ['lang','Taal'],['studio','Studio'],['coll','Filmreeksen'],['crew','Regisseur'],['cast','Acteur'],
  ['pop','Meest populair nu'],['top','Hoogst gewaardeerd aller tijden'],['gems','Verborgen parels'],['like','Lijkt op een film']];
const FL=Object.fromEntries(FILTERS);
const FGROUPS=[['Kijken',['serv']],['Tijd',['year','decade','recent','soon','classic']],['Soort film',['genre','anim','theme','truestory','season','runtime','cert']],['Herkomst',['lang','studio','coll']],['Mensen',['crew','cast']],['Lijsten',['pop','top','gems','like']]];
const TOGGLES={serv:['serv',true],recent:['time','recent'],soon:['time','soon'],classic:['time','classic'],truestory:['truestory',true],pop:['list','pop'],top:['list','top'],gems:['list','gems']};
S.flt={};
const decLabel=d=>'Jaren '+(d<2000?String(d).slice(2):d);
function chipFor(k){const F=S.flt;switch(k){
  case 'serv':return F.serv?'Op mijn diensten':'';
  case 'year':return F.year?String(F.year):'';case 'decade':return F.decade?decLabel(F.decade):'';
  case 'recent':return F.time==='recent'?'Net uitgekomen':'';case 'soon':return F.time==='soon'?'Binnenkort':'';case 'classic':return F.time==='classic'?'Klassiekers':'';
  case 'genre':return (F.genres||[]).map(id=>GN[id]).join(', ');case 'anim':return F.anim==='only'?'Alleen animatie':F.anim==='none'?'Geen animatie':'';
  case 'theme':return F.theme?F.theme.name:'';case 'truestory':return F.truestory?'Waargebeurd':'';
  case 'season':return F.season?SEASONS.find(x=>x[0]===F.season)[1]:'';case 'runtime':return F.runtime?{kort:'Kort',normaal:'Normale lengte',lang:'Lang'}[F.runtime]:'';
  case 'cert':return F.cert?(F.cert==='AL'?'Alle leeftijden':'Kijkwijzer t/m '+F.cert):'';case 'lang':return F.lang?LN[F.lang]:'';
  case 'studio':return F.studio?F.studio.name:'';case 'coll':return F.coll?F.coll.name:'';case 'crew':return F.crew?'Regie: '+F.crew.name:'';case 'cast':return F.cast?F.cast.name:'';
  case 'pop':return F.list==='pop'?'Meest populair':'';case 'top':return F.list==='top'?'Hoogst gewaardeerd':'';case 'gems':return F.list==='gems'?'Verborgen parels':'';case 'like':return F.like?'Lijkt op '+F.like.name:'';}
  return''}
function activeChips(){const out=[];for(const [k] of FILTERS){if(k==='genre'){(S.flt.genres||[]).forEach(id=>out.push({k:'genre:'+id,l:GN[id]}));continue}const l=chipFor(k);if(l)out.push({k,l})}return out}
function setF(k,v){
  const F=S.flt;
  if(k==='coll'||k==='like'||k==='list'){S.flt=v==null?{}:{[k]:v};return}
  delete F.coll;delete F.like;delete F.list;
  if(['year','decade','time'].includes(k)){delete F.year;delete F.decade;delete F.time}
  if(v==null||v===false||(Array.isArray(v)&&!v.length))delete F[k];else F[k]=v;
}
function removeF(key){const F=S.flt;
  if(key.startsWith('genre:')){const id=key.slice(6);F.genres=id==='*'?[]:(F.genres||[]).filter(g=>String(g)!==id);if(!F.genres.length)delete F.genres;return}
  if(TOGGLES[key]){const [fk]=TOGGLES[key];delete F[fk];return}
  delete F[key];
}
const RES=load('kb-resolve',{});
async function resolveId(type,q){const k=type+':'+q.toLowerCase();if(RES[k])return RES[k];
  const j=await tmdb('/search/'+type,{query:q});const r=j.results||[];const hit=r.find(x=>(x.name||'').toLowerCase()===q.toLowerCase())||r[0];
  if(!hit)return null;RES[k]=hit.id;try{localStorage.setItem('kb-resolve',JSON.stringify(RES))}catch(e){}return hit.id}
async function brQuery(){
  const F=S.flt;
  if(F.coll)return{mode:'coll',id:F.coll.id};
  if(F.like)return{mode:'like',id:F.like.id};
  const p={language:'en-US',include_adult:'false',include_video:'false',sort_by:'popularity.desc','vote_count.gte':'20'},td=today();
  if(F.year)p.primary_release_year=F.year;
  if(F.decade){p['primary_release_date.gte']=F.decade+'-01-01';p['primary_release_date.lte']=(F.decade+9)+'-12-31'}
  if(F.time==='recent'){p['primary_release_date.gte']=iso(new Date(Date.now()-90*864e5));p['primary_release_date.lte']=td}
  if(F.time==='soon'){p['primary_release_date.gte']=iso(new Date(Date.now()+864e5));delete p['vote_count.gte']}
  if(F.time==='classic'){p['primary_release_date.lte']='1979-12-31';p['vote_count.gte']='800';p.sort_by='vote_count.desc'}
  const genres=[...(F.genres||[])],kws=[];
  if(F.season){const x=SEASONS.find(z=>z[0]===F.season)[2];if(x.genres)genres.push(...x.genres);if(x.kw)kws.push(await resolveId('keyword',x.kw))}
  if(F.theme)kws.push(F.theme.id);
  if(F.truestory)kws.push(await resolveId('keyword','based on true story'));
  if(F.anim==='only')genres.push(16);
  if(F.anim==='none')p.without_genres='16';
  if(genres.length)p.with_genres=[...new Set(genres)].join(',');
  if(kws.filter(Boolean).length)p.with_keywords=kws.filter(Boolean).join(',');
  if(F.runtime){const r=RUNTIMES.find(z=>z[0]===F.runtime)[2];if(r.gte)p['with_runtime.gte']=r.gte;if(r.lte)p['with_runtime.lte']=r.lte}
  if(F.cert){p.certification_country='NL';p['certification.lte']=F.cert}
  if(F.lang)p.with_original_language=F.lang;
  if(F.studio)p.with_companies=F.studio.id;
  if(F.crew)p.with_crew=F.crew.id;
  if(F.cast)p.with_cast=F.cast.id;
  if(F.list==='top'){p.sort_by='vote_average.desc';p['vote_count.gte']='2500'}
  if(F.list==='gems'){p.sort_by='vote_average.desc';p['vote_average.gte']='7.2';p['vote_count.gte']='150';p['vote_count.lte']='1500'}
  if(F.list==='pop')p.sort_by='popularity.desc';
  if(F.serv&&SERV.size){p.watch_region='NL';p.with_watch_providers=[...SERV].join('|');p.with_watch_monetization_types='flatrate|free|ads'}
  return{mode:'discover',p};
}
const BR={key:'',items:[],page:0,total:1,busy:false,err:''};
function brMaybeLoad(){if(activeChips().length&&BR.key!==JSON.stringify(S.flt))brLoad(false)}
async function brLoad(more){
  const key=JSON.stringify(S.flt);
  if(!more){BR.key=key;BR.items=[];BR.page=0;BR.total=1;BR.err='';BR.busy=false}
  if(BR.busy||BR.page>=BR.total||!T.key)return;
  if(!navigator.onLine){BR.err='Je hebt internet nodig om te bladeren.';renderResults();return}
  BR.busy=true;if(more)renderResults();
  try{
    const q=await brQuery();let res=[],total=1;
    if(q.mode==='coll'){const j=await tmdb('/collection/'+q.id,{language:'en-US'});res=(j.parts||[]).slice().sort((a,b)=>(a.release_date||'9999').localeCompare(b.release_date||'9999'))}
    else if(q.mode==='like'){const j=await tmdb('/movie/'+q.id+'/recommendations',{language:'en-US',page:BR.page+1});res=j.results||[];total=Math.min(j.total_pages||1,5)}
    else{const j=await tmdb('/discover/movie',{...q.p,page:BR.page+1});res=j.results||[];total=Math.min(j.total_pages||1,40)}
    if(BR.key!==key)return;
    res.forEach(r=>{if(!META.has(r.id))META.set(r.id,metaOf(r))});
    const have=new Set(BR.items.map(x=>x.id));
    BR.items.push(...res.filter(r=>!have.has(r.id)).map(r=>({id:r.id,t:r.title||r.original_title||'',y:(r.release_date||'').slice(0,4),d:r.release_date||'',p:r.poster_path||'',va:r.vote_average||0})));
    BR.page++;BR.total=total;
  }catch(e){if(BR.key===key)BR.err=e.auth?'Je TMDB-sleutel werkt niet.':'Laden is niet gelukt. Probeer het opnieuw.';if(e.auth)keyBad()}
  finally{if(BR.key===key){BR.busy=false;if(S.tab==='browse'&&!S.q.trim())renderResults()}}
}
const TIMEK=['year','decade','recent','soon','classic'],LISTK=['pop','top','gems'];
function fAvail(k){const F=S.flt;
  if(chipFor(k))return true;
  if(k==='serv'&&!SERV.size)return false;
  if(F.coll||F.like||F.list)return false;
  if(k==='coll'||k==='like'||LISTK.includes(k))return !activeChips().length;
  if(TIMEK.includes(k)&&(F.year||F.decade||F.time))return false;
  return true}
const anyFree=()=>FILTERS.some(([k])=>!chipFor(k)&&fAvail(k));
function catRows(){
  return FGROUPS.map(([g,all])=>{const ks=all.filter(fAvail);return !ks.length?'':`<div class="bgrp">${g}</div>`+ks.map(k=>{const v=k==='genre'?chipFor(k):TOGGLES[k]?'':chipFor(k),on=TOGGLES[k]&&chipFor(k);
    return `<button class="brow${on?' on':''}" data-fcat="${k}"><span>${esc(FL[k])}</span>${v?`<small>${esc(v)}</small>`:''}${on?svg('check',2.4):TOGGLES[k]?'':svg('chev',2)}</button>`}).join('')}).join('');
}
function gridCard(x){const d=S.docs.get(keyOf(x.id)),r=d&&d.logs.length&&d.rating;
  return `<button class="gcard" data-open="${x.id}">${x.p?`<span class="po">${pimg(x.p,'w185')}</span>`:phHtml(x.t,false)}${pbadge(r)}<b>${esc(x.t)}</b>${S.flt.list==='top'&&x.va?`<small><span class="tsc" style="color:${colorOf(Math.round(x.va*10))}">★ ${Math.round(x.va*10)}</span></small>`:''}</button>`}
function browseHtml(){
  const info=S.filmsState==='laden'?'Filmlijst laden…':S.filmsState==='fout'?'De filmlijst kon niet laden. Open de app één keer met internet, dan werkt hij daarna ook offline.':`Zoek op titel in ${S.films.length.toLocaleString('nl-NL')} films, of blader hieronder.`;
  if(!T.key)return `<p class="hint">${info}</p><div class="notice"><span>Koppel je TMDB-sleutel bij Gegevens om te bladeren op genre, jaar, regisseur en meer.</span><button data-act="settings">Gegevens</button></div>${sugBtn()}`;
  const ch=activeChips();
  if(!ch.length)return (S.filmsState==='ok'?'':`<p class="hint">${info}</p>`)+quickHtml()+sugBtn();
  return `<div class="chips">${ch.map(c=>`<button class="chip2" data-frm="${c.k}" aria-label="${esc(c.l)} weghalen">${esc(c.l)}${svg('x',2.6)}</button>`).join('')}${anyFree()?`<button class="chip2 add" data-act="fcats">${svg('plus',2.6)}Filter</button>`:''}</div>
  ${BR.items.length?`<div class="grid3">${BR.items.map(gridCard).join('')}</div>`:''}
  ${BR.busy?'<p class="hint" style="text-align:center;padding:20px 0">Films laden…</p>':BR.err?`<div class="notice"><span>${esc(BR.err)}</span><button data-act="bretry">Opnieuw</button></div>`:!BR.items.length&&BR.key===JSON.stringify(S.flt)?'<div class="empty"><b>Geen films gevonden</b>Haal een filter weg of kies een andere combinatie.</div>':BR.page<BR.total?'<button class="more" data-act="brmore">Meer films laden</button>':''}
  <button class="add" data-act="fclear">${svg('x')}Alle filters wissen</button>${sugBtn()}`;
}
/* snel kiezen: kijkprofielen (kant-en-klare combinaties) en één tik op genre, tijd of duur; de rest zit onder 'Meer filters' */
const ENG_G={Action:28,Adventure:12,Comedy:35,Crime:80,Documentary:99,Drama:18,Family:10751,Fantasy:14,History:36,Horror:27,Music:10402,Mystery:9648,Romance:10749,'Science Fiction':878,Thriller:53,War:10752,Western:37};
function tasteGenres(){
  const w={};
  for(const d of S.docs.values()){if((d.rating||0)<80||d.custom)continue;const m=META.get(d.id);if(!m||!m.full)continue;
    (m.g||[]).forEach(n=>{const id=ENG_G[n];if(id)w[id]=(w[id]||0)+d.rating-60})}
  return Object.entries(w).sort((a,b)=>b[1]-a[1]).slice(0,2).map(x=>+x[0]);
}
/* seizoen of gelegenheid van nu, voor de kijkprofielen en 'Voor jou' */
function seasonNow(){const d=new Date(),m=d.getMonth()+1,day=d.getDate();
  if(m===12&&day<=26)return {k:'kerst',t:'Kerst',s:'Films voor de feestdagen',kw:'christmas'};
  if((m===10&&day>=10)||(m===11&&day===1))return {k:'halloween',t:'Halloween',s:'Griezelen in oktober',kw:'halloween'};
  if(m===2&&day<=14)return {k:'date',t:'Valentijn',s:'Romantisch en luchtig'};
  if(m>=6&&m<=8)return {k:'zomer',t:'Zomer',s:'Zon, vakantie en avontuur',kw:'summer'};
  return null}
const KPG=['#1B3A66','#3A2457','#4A2330','#1F4A47','#4A3A1F','#2B2F66','#123F55','#4A2347'];
function kprofs(){
  const out=[],sn=seasonNow(),tg=tasteGenres();
  if(sn)out.push({t:sn.t,s:sn.s,f:{season:sn.k},c:sn.k==='kerst'?'#5A1E24':sn.k==='halloween'?'#55301A':''});
  if(tg.length===2)out.push({t:'Jouw smaak',s:GN[tg[0]]+' en '+GN[tg[1]].toLowerCase(),f:{genres:tg}});
  out.push({t:'Lichte komedie',s:'Lachen zonder zwaarte',f:{genres:[35],anim:'none'}},
    {t:'Horroravond',s:'Licht uit, volume aan',f:{genres:[27]}},
    {t:'Spanning in 90 minuten',s:'Kort en strak',f:{genres:[53],runtime:'kort'}},
    {t:'Waargebeurd drama',s:'Echte verhalen',f:{genres:[18],truestory:true}},
    {t:'Verborgen parels',s:'Goed, maar weinig bekend',f:{list:'gems'}},
    {t:'Met het gezin',s:'Voor jong en oud',f:{season:'gezin'}},
    {t:'Sci-fi klassiekers',s:'Van voor 1980',f:{genres:[878],time:'classic'}},
    {t:'Koreaanse films',s:'Van thriller tot drama',f:{lang:'ko'}},
    {t:'Lange epen',s:'Boven 2,5 uur',f:{runtime:'lang'}});
  return out;
}
function quickHtml(){
  S.kp=kprofs();
  const chips=(arr,attr)=>`<div class="qch">${arr.map(([v,l])=>`<button class="pill" ${attr}="${v}">${esc(l)}</button>`).join('')}</div>`;
  return `<h2 class="sec">Waar heb je zin in?</h2><div class="hscroll kps">${S.kp.map((p,i)=>`<button class="kp" data-kp="${i}" style="--kc:${p.c||KPG[i%KPG.length]}"><b>${esc(p.t)}</b><small>${esc(p.s)}</small></button>`).join('')}</div>
  <div class="bgrp">Genre</div>${chips(GENRES.map(([id,l])=>[id,l]),'data-qg')}
  <div class="bgrp">Tijd</div>${chips([['recent','Net uit'],['2020','Jaren 2020'],['2010','Jaren 2010'],['2000','Jaren 2000'],['1990','Jaren 90'],['1980','Jaren 80'],['classic','Klassiekers']],'data-qt')}
  <div class="bgrp">Duur</div>${chips(RUNTIMES.map(([k])=>[k,{kort:'Kort',normaal:'Normaal',lang:'Lang'}[k]]),'data-qr')}
  ${SERV.size?`<div class="bgrp">Kijken</div>${chips([['1','Op mijn diensten']],'data-qs')}`:''}
  <button class="brow qmore" data-act="fcats"><span>Meer filters</span>${svg('chev',2)}</button>`;
}
function brChanged(){if(S.tab!=='browse'){S.tab='browse';render(false)}renderResults();$('#scroller').scrollTo(0,0)}
function drawFCats(){openSheet(`<h3 class="mq">Filter toevoegen</h3>${catRows()}`)}
function fresHtml(desc){
  const r=desc.res;if(!desc.q)return'';if(!r)return '<p class="small">Zoeken…</p>';if(!r.length)return '<p class="small">Niets gevonden.</p>';
  const k=desc.cat;
  return `<ul class="people" style="margin-top:8px">${r.map(x=>{let img='',sub='';
    if(k==='crew'||k==='cast'){img=x.profile_path?`<img src="${IMG}w185${x.profile_path}" alt="">`:'';sub=[x.known_for_department==='Directing'?'Regisseur':x.known_for_department==='Acting'?'Acteur':x.known_for_department,(x.known_for||[]).map(f=>f.title||f.name).filter(Boolean).slice(0,2).join(', ')].filter(Boolean).join(' · ')}
    else if(k==='like'){img=x.p?`<img src="${IMG}w92${x.p}" alt="">`:'';sub=x.y||''}
    else if(k==='coll'){img=x.poster_path?`<img src="${IMG}w92${x.poster_path}" alt="">`:''}
    else if(k==='studio'){sub=x.origin_country||''}
    const label=x.name||x.t||x.title||'';
    return `<li><button class="person" data-fpick="${k}|${x.id}|${esc(label)}">${k==='theme'||k==='studio'?'':`<span class="ph">${img}</span>`}<span class="t"><b>${esc(label)}</b>${sub?`<small>${esc(sub)}</small>`:''}</span></button></li>`}).join('')}</ul>`;
}
let fqT=0;
async function fSearch(desc){
  const q=desc.q.trim(),k=desc.cat;if(!q){desc.res=null;return}
  try{
    let r=[];
    if(k==='like'){const loc=search(q).slice(0,6).map(f=>{const m=META.get(f.id)||{};return{id:f.id,t:filmOf(f.id).t,y:m.y||'',p:m.p||''}});
      let on=[];try{const j=await tmdb('/search/movie',{query:q,language:'en-US',include_adult:'false'});on=(j.results||[]).slice(0,10).map(x=>{const m=metaOf(x);if(!META.has(m.id))META.set(m.id,m);return{id:m.id,t:m.t,y:m.y,p:m.p}})}catch(e){}
      const seen=new Set();r=[...on,...loc].filter(x=>!seen.has(x.id)&&seen.add(x.id)).slice(0,12)}
    else{const type={theme:'keyword',studio:'company',coll:'collection',crew:'person',cast:'person'}[k];
      const j=await tmdb('/search/'+type,{query:q,language:'en-US',include_adult:'false'});r=(j.results||[]).slice(0,15);
      if(k==='crew')r.sort((a,b)=>(b.known_for_department==='Directing')-(a.known_for_department==='Directing'));
      if(k==='cast')r.sort((a,b)=>(b.known_for_department==='Acting')-(a.known_for_department==='Acting'))}
    if(desc.q.trim()===q)desc.res=r;
  }catch(e){desc.res=[];if(e.auth)keyBad()}
}
function drawFPick(desc){
  const k=desc.cat,F=S.flt;let body='';
  const pills=(arr,cur,key)=>`<div class="pills">${arr.map(([v,l])=>`<button class="pill${String(cur)===String(v)?' on':''}" data-fset="${key}|${esc(v)}">${esc(l)}</button>`).join('')}</div>`;
  if(k==='year'){const y=new Date().getFullYear()+1;body=pills(Array.from({length:y-1929},(_,i)=>[y-i,y-i]),F.year,'year')}
  else if(k==='decade')body=pills([2020,2010,2000,1990,1980,1970,1960,1950,1940,1930,1920].map(d=>[d,decLabel(d)]),F.decade,'decade');
  else if(k==='genre')body=`<div class="pills">${GENRES.map(([id,l])=>`<button class="pill${(F.genres||[]).includes(id)?' on':''}" data-fgen="${id}">${l}</button>`).join('')}</div><p class="small">Kies er één of meer. Films moeten bij alle gekozen genres horen.</p><div class="acts"><button class="btn pri" data-act="close">Klaar</button></div>`;
  else if(k==='anim')body=pills([['only','Alleen animatie'],['none','Geen animatie']],F.anim,'anim')+'<p class="small">Zonder keuze zie je allebei.</p>';
  else if(k==='season')body=pills(SEASONS.map(x=>[x[0],x[1]]),F.season,'season');
  else if(k==='runtime')body=pills(RUNTIMES.map(x=>[x[0],x[1]]),F.runtime,'runtime');
  else if(k==='cert')body=pills(CERTS,F.cert,'cert')+'<p class="small">Toont films die volgens de Kijkwijzer geschikt zijn tot en met die leeftijd. Niet elke film heeft een Nederlandse keuring.</p>';
  else if(k==='lang')body=pills(LANGS,F.lang,'lang');
  else{
    const pre=k==='theme'?THEMES.map(([l,q])=>[q,l]):k==='studio'?STUDIOS.map(n=>[n,n]):k==='coll'?COLLS.map(n=>[n,n]):[];
    const ph={theme:'Zoek een ander thema, in het Engels',studio:'Zoek een studio',coll:'Zoek een filmreeks',crew:'Zoek een regisseur',cast:'Zoek een acteur',like:'Zoek een film'}[k];
    body=`<div class="search" style="margin-top:14px">${svg('browse')}<input id="fq" type="search" placeholder="${ph}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" value="${esc(desc.q||'')}"></div><div id="fres">${fresHtml(desc)}</div>`
      +(pre.length?`<div id="fpre"${desc.q?' hidden':''}><div class="pills">${pre.map(([q,l])=>`<button class="pill" data-fpre="${k}|${esc(q)}|${esc(l)}">${esc(l)}</button>`).join('')}</div></div>`:'');
  }
  const cur=chipFor(k);
  openSheet(`<h3 class="mq">${esc(FL[k])}</h3>${cur?`<div class="sub">Gekozen: ${esc(cur)} · <button class="linkbtn" style="margin:0" data-frm="${k==='genre'?'genre:*':k}">Weghalen</button></div>`:''}${body}`);
}

/* --- logboek --- */
/* --- logboek per jaar (opent vanuit het jaaroverzicht) --- */
function logHtml(ent){
  let html='',month='';
  for(const {d,l,rw} of ent){
    const dt=toDate(l.d),mk=dt.getFullYear()+'-'+dt.getMonth();
    if(mk!==month){if(month)html+='</ul>';month=mk;html+=`<h2 class="sec">${cap(MAAND[dt.getMonth()])}</h2><ul class="list">`}
    const sub=[rw?`<span class="rw">${svg('rw',2.2)}Herkeken</span>`:'',l.rev?esc(l.rev):''].filter(Boolean).join(' · ');
    html+=`<li><button class="row" data-open="${d.id}"><span class="day"><b>${dt.getDate()}</b><small>${DAG[dt.getDay()]}</small></span>${d.custom?(T.key?phHtml(d.t,true):''):poster(d.id,'w154',d.t)}<span class="t"><b>${esc(d.t)}</b>${sub?`<span class="rev">${sub}</span>`:''}</span>${scoreEl(l.r)}</button></li>`;
  }
  return html?html+'</ul>':'';
}
function yearLogs(y){
  const ent=[];
  for(const d of S.docs.values()){const first=[...d.logs].sort(byDate)[0];d.logs.forEach(l=>{if((l.d||'').startsWith(y))ent.push({d,l,rw:l!==first})})}
  return ent.sort((a,b)=>(b.l.d||'').localeCompare(a.l.d||'')||(b.l.at||0)-(a.l.at||0));
}
function drawYLog(desc){
  const ent=yearLogs(desc.y).reverse();   // eerst gekeken eerst
  openSheet(`<h3 class="mq" style="font-size:34px">Logboek ${desc.y}</h3><div class="sub">${ent.length} keer gekeken, van eerst naar laatst</div>`
    +(ent.length?`<div class="g4grid">${ent.map(({d,l,rw})=>card4(d.id,d.t,l.r,d.custom,shortDate(l.d)+(rw?' · herkeken':''))).join('')}</div>`
      :`<div class="empty"><b>Niets gelogd in ${desc.y}</b>Films die je in dit jaar hebt gezien, verschijnen hier.</div>`));
}

/* --- kijklijst --- */
function watchPool(){
  let w=[...S.docs.values()].filter(d=>d.watch);
  if(S.onMine)w=w.filter(d=>{const m=META.get(d.id);return m&&m.wp&&[...m.wp.flat,...m.wp.free].some(p=>SERV.has(p[0]))});
  return w;
}
function viewWatch(m){
  const nW=[...S.docs.values()].filter(d=>d.watch).length;
  const seg=listsRow()+(nW?`<div class="whead"><h2 class="sec">Om nog te kijken</h2><label class="switch mini" aria-label="Alleen films op mijn diensten"><b>Mijn diensten</b><input type="checkbox" id="onmine"${S.onMine?' checked':''}><span class="sw"></span></label></div>`:`<h2 class="sec">Om nog te kijken</h2>`);
  const w=watchPool().sort((a,b)=>(b.watchAt||b.upd||0)-(a.watchAt||a.upd||0));
  const ctl=nW?`<div class="wtools"><button class="pill pri" data-act="pick">${svg('dice',2)}Wat zal ik kijken?</button></div>`:'';
  if(!nW){m.innerHTML=seg+`<div class="empty" style="padding-top:28px"><b>Je kijklijst is leeg</b>Open een film en tik op “Zet op kijklijst” om hem te bewaren voor later.</div>`;return}
  const note=S.onMine&&!SERV.size?`<div class="notice"><span>Kies eerst welke streamingdiensten je hebt.</span><button data-act="services">Kiezen</button></div>`:'';
  m.innerHTML=seg+ctl+note+(w.length?`<ul class="list">${w.map(d=>filmRow({id:d.id,t:d.t,custom:d.custom},'Toegevoegd op '+fmtDate(iso(new Date(d.watchAt||d.upd))),{logos:true})).join('')}</ul>`
    :(SERV.size?`<div class="empty"><b>Niets op je diensten</b>Geen enkele film van je kijklijst staat nu op je streamingdiensten.</div>`:''))
    +(SERV.size?'<p class="src">Streaminggegevens: JustWatch</p>':'');
  S.docs.forEach(d=>{if(d.watch&&!d.custom)want(d.id,true)});
}
/* --- cijfers en statistieken --- */
function peopleStats(kind,min,limit=5){
  const map=new Map();
  for(const d of S.docs.values()){if(!d.rating||d.custom)continue;const m=META.get(d.id);if(!m||!m.full)continue;
    const arr=kind==='dir'?m.dir:m.cast.slice(0,6);
    const seen=new Set();arr.forEach(p=>{if(seen.has(p[0]))return;seen.add(p[0]);
      const e=map.get(p[0])||{id:p[0],name:p[1],ph:kind==='dir'?p[2]:p[3],n:0,sum:0};e.n++;e.sum+=d.rating;map.set(p[0],e)})}
  return [...map.values()].filter(e=>e.n>=min).sort((a,b)=>b.sum/b.n-a.sum/a.n||b.n-a.n).slice(0,limit);
}
function miniPerson(e){return `<button class="mp" data-person="${e.id}" data-pname="${esc(e.name)}"><span class="ph">${e.ph?`<img src="${IMG}w185${e.ph}" alt="" loading="lazy">`:''}</span><span class="t"><b>${esc(e.name)}</b><small>${e.n} films</small></span>${scoreEl(Math.round(e.sum/e.n))}</button>`}
function personRow(e,sub){return `<li><button class="person" data-person="${e.id}" data-pname="${esc(e.name)}"><span class="ph">${e.ph?`<img src="${IMG}w185${e.ph}" alt="" loading="lazy">`:''}</span><span class="t"><b>${esc(e.name)}</b><small>${esc(sub)}</small></span>${e.sum?scoreEl(Math.round(e.sum/e.n)):''}</button></li>`}
/* poster-kaart voor rijen van 4: poster, titel en cijfer */
function card4(id,t,r,custom,sub){
  const m=META.get(id);if(!custom&&isTmdb(id))want(id,false);
  const po=T.key&&!custom&&m&&m.p?`<span class="po">${pimg(m.p,'w185')}</span>`:(T.key&&!custom&&isTmdb(id)&&!m?'<span class="po"></span>':phHtml(t,false));
  return `<button class="g4" data-open="${id}">${po}${pbadge(r)}<b>${esc(t)}</b>${sub?`<small>${esc(sub)}</small>`:''}</button>`;
}
function personCard(e){
  const r=Math.round(e.sum/e.n),ini=String(e.name||'?').split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase();
  return `<button class="g4" data-person="${e.id}" data-pname="${esc(e.name)}">${e.ph?`<span class="po">${pimg(e.ph,'w185')}</span>`:`<span class="po pph"><i>${esc(ini)}</i></span>`}${pbadge(r)}<b>${esc(e.name)}</b><small>${e.n} ${e.n===1?'film':'films'}</small></button>`;
}
/* Profiel: je getallen, kijklijst, lijsten, favoriete makers, en daaronder Films en Jaaroverzicht */
function profileTop(){
  const all=[...S.docs.values()],seen=all.filter(d=>d.logs.length),rated=seen.filter(d=>d.rating);
  const avg=rated.length?Math.round(mean(rated.map(d=>d.rating))):0;
  const y=String(new Date().getFullYear()),ny=allLogs().filter(l=>(l.d||'').startsWith(y)).length;
  const nW=all.filter(d=>d.watch).length;
  const chev=svg('chev',2).replace('<svg','<svg class="chev"');
  return `<div class="ptiles"><div class="ptile"><span class="num">${seen.length}</span><small>${seen.length===1?'film':'films'} gezien</small></div>
    <div class="ptile"><span class="num" style="color:${avg?colorOf(avg):'var(--mist)'}">${avg?starI+fmtR(avg):'–'}</span><small>gemiddeld</small></div>
    <div class="ptile"><span class="num">${ny}</span><small>in ${y}</small></div></div>
  <button class="plink" data-tab="kijk">${svg('kijk',1.9)}<span><b>Kijklijst</b><small>${nW} ${nW===1?'film':'films'}</small></span>${chev}</button>
  ${listsRow()}
  ${LIKES.length?`<h2 class="sec">Favoriete makers</h2><div class="hscroll">${LIKES.map(p=>`<button class="mk" data-person="${p.id}" data-pname="${esc(p.name)}"><span class="ph">${T.key&&p.ph?`<img src="${IMG}w185${p.ph}" alt="" loading="lazy">`:`<i>${esc(String(p.name).split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase())}</i>`}</span><b>${esc(p.name)}</b></button>`).join('')}</div>`:''}`;
}
function viewRatings(m){
  const r=[...S.docs.values()].filter(d=>d.logs.length);
  if(S.cv!=='jaren')S.cv='films';
  const tabs=`<div class="seg ctabs" role="tablist">${[['films','Films'],['jaren','Jaaroverzicht']].map(([k,l])=>`<button data-cv="${k}" class="${S.cv===k?'on':''}" role="tab" aria-selected="${S.cv===k}">${l}</button>`).join('')}</div>`;
  m.innerHTML=profileTop()+tabs+(S.cv==='jaren'?ratingsYears():ratingsFilms(r));
}
function ratingsFilms(r){
  if(!r.length)return `<div class="empty"><b>Nog geen films</b>Zodra je een film logt, verschijnt hij hier.</div>`;
  const sorters={cijfer:(a,b)=>(b.rating||0)-(a.rating||0)||a.t.localeCompare(b.t,'nl'),datum:(a,b)=>lastDate(b).localeCompare(lastDate(a))||(b.rating||0)-(a.rating||0),titel:(a,b)=>a.t.localeCompare(b.t,'nl')};
  r.sort(sorters[S.sort]||sorters.cijfer);
  return `<div class="csort">${[['cijfer','Hoogste cijfer'],['datum','Laatst gezien'],['titel','Titel']].map(([k,l])=>`<button class="pill${S.sort===k?' on':''}" data-sort="${k}">${l}</button>`).join('')}</div>
  <div class="g4grid">${r.map(d=>card4(d.id,d.t,d.rating,d.custom)).join('')}</div>`;
}
function ratingsPeople(r){
  const sub=`<div class="seg ctabs2">${[['dir','Regisseurs'],['cast','Acteurs']].map(([k,l])=>`<button data-cpk="${k}" class="${S.cpk===k?'on':''}">${l}</button>`).join('')}</div>`;
  if(!T.key)return sub+`<div class="notice"><span>Koppel TMDB bij Gegevens om je regisseurs en acteurs te zien.</span><button data-act="settings">Gegevens</button></div>`;
  const need=r.filter(d=>!d.custom),have=need.filter(d=>(META.get(d.id)||{}).full).length;
  const prog=have<need.length?`<p class="hint">Filmgegevens ophalen: ${have} van ${need.length}</p>`:'';
  const all=peopleStats(S.cpk,S.cpmin,100000);
  return sub+`<div class="csort">${[1,2,3].map(n=>`<button class="pill${S.cpmin===n?' on':''}" data-cpmin="${n}">${n===1?'Alle':n+'+ films'}</button>`).join('')}<span>${all.length} ${S.cpk==='dir'?'regisseurs':'acteurs'}</span></div>${prog}
  ${all.length?`<div class="g4grid">${all.map(personCard).join('')}</div>`:`<div class="empty"><b>Nog niemand gevonden</b>${S.cpmin>1?`Niemand met ${S.cpmin} of meer films. Kies "Alle".`:'Zodra je films een cijfer geeft, verschijnen hier de makers.'}</div>`}`;
}
function ratingsYears(){
  const L=allLogs(),years=[...new Set(L.map(l=>(l.d||'').slice(0,4)).filter(Boolean))].sort().reverse();
  if(!years.length)return `<div class="empty"><b>Nog geen jaaroverzicht</b>Zodra je een film logt, verschijnt hier je jaar.</div>`;
  const chev=svg('back',2.2).replace('<svg','<svg style="width:22px;height:22px;transform:rotate(180deg);color:var(--mist)"');
  const ms=milestones().slice(0,5);
  return `<div class="ylist">${years.map(y=>{const n=L.filter(l=>(l.d||'').startsWith(y)).length;
    return `<button class="yearcard" data-wrapped="${y}"><span class="num">${y}</span><span><b>Jaaroverzicht</b>${n} keer gekeken</span>${chev}</button>`}).join('')}</div>
  ${ms.length?`<h2 class="sec">Mijlpalen</h2>${ms.map(x=>`<div class="badge"><i>${x.n}</i><span><b>${esc(x.lbl)}</b><small>${fmtDate(x.d)}</small></span></div>`).join('')}`:''}`;
}

/* ============ clips: trailers van willekeurige films, van begin tot eind ============ */
// Drie YouTube-spelers liggen onder de lijst: voor de vorige, de huidige en de volgende clip.
// De volgende clip staat al geladen en gepauzeerd op zijn startpunt, zodat swipen meteen doorspeelt.
// Reclame van YouTube wordt niet verstopt: die speelt zichtbaar af en je kunt erop tikken om over te slaan.
const NP=3;
const Reels={
  el:null,list:null,wrap:null,apiP:null,P:[],items:[],idx:-1,sound:false,seen:new Set(),filling:false,
  on:false,moveT:0,tick:0,userPaused:false,sheetPaused:false,ad:false,direct:null,failN:0,
  init(){
    if(this.el)return;
    const r=$('#reels');this.el=r;
    r.innerHTML=`<div id="rpwrap">${[0,1,2].map(k=>`<div class="rp" id="rpw${k}"><div id="rp${k}"></div></div>`).join('')}<div class="rftap" data-act="rtap"></div><div class="rfbar"><button class="rsound" data-act="rsound">${svg('mute',2)}<span>Tik voor geluid</span></button><button class="rfx" data-act="rfullx" aria-label="Volledig scherm sluiten">${svg('shrink',2.2)}</button></div></div><div id="rlist"></div>
      <div class="rhead"><b>Clips</b><button class="rsound" data-act="rsound">${svg('mute',2)}<span>Tik voor geluid</span></button></div>
      <div class="radtag">Advertentie van YouTube</div>`;
    this.list=$('#rlist');this.wrap=$('#rpwrap');
    this.list.addEventListener('scroll',()=>this.onScroll(),{passive:true});
  },
  msg(html){this.list.innerHTML=`<div class="rmsg"><div>${html}</div></div>`},
  show(){
    this.init();const was=this.on;this.on=true;
    if(was&&this.items.length)return;
    if(!T.key){this.msg('<b>Koppel eerst TMDB</b>Clips haalt trailers op via TMDB. Vul je sleutel in bij Gegevens.<br><button class="pill" data-act="settings">Gegevens</button>');return}
    if(!this.items.length&&!navigator.onLine){this.msg('<b>Geen internet</b>Clips werkt alleen met een internetverbinding.');return}
    if(!this.items.length&&!this.list.querySelector('.rslide'))this.msg('<b>Clips laden…</b>');
    this.loadApi().then(()=>this.makePlayers()).catch(()=>{if(!this.items.length)this.msg('<b>YouTube kon niet laden</b>Controleer je internetverbinding en probeer het opnieuw.')});
    this.fill();this.resume();
  },
  /* volledig scherm: de speler vult het hele scherm. Staat de telefoon rechtop, dan draait het beeld een kwartslag,
     zodat je de telefoon kantelt om te kijken (zoals bij YouTube). */
  full:null,
  enterFull(){
    if(this.full||this.idx<0)return;this.full='btn';
    this.el.classList.add('full');document.documentElement.classList.add('rfull');
    this.layoutFull();this.setLive(true);
    if(!this.userPaused)this.playCur();
  },
  exitFull(){
    if(!this.full)return;this.full=null;
    this.el.classList.remove('full');document.documentElement.classList.remove('rfull');
    this.wrap.removeAttribute('style');
    if(!this.aligned())this.setLive(false);
  },
  layoutFull(){
    if(!this.full)return;const W=document.body.clientWidth,H=document.body.clientHeight,st=this.wrap.style;
    if(W>=H){st.width=W+'px';st.height=H+'px';st.left='0';st.top='0';st.transform='none';return}
    const r=DEV===-90?-90:90;   // ligt de telefoon al, dan draait het beeld mee zodat het rechtop staat
    st.width=H+'px';st.height=W+'px';st.left=(W-H)/2+'px';st.top=(H-W)/2+'px';st.transform=`rotate(${r}deg)`;
  },
  hide(){this.exitFull();this.on=false;this.stopTick();this.P.forEach(s=>{if(s.ready)try{s.pl.pauseVideo()}catch(e){}})},
  pause(){this.sheetPaused=true;const s=this.cur();if(s&&s.ready)try{s.pl.pauseVideo()}catch(e){}},
  resume(){this.sheetPaused=false;if(!this.on||this.userPaused||this.idx<0)return;this.playCur()},
  loadApi(){
    if(window.YT&&YT.Player)return Promise.resolve();
    if(!this.apiP)this.apiP=new Promise((res,rej)=>{
      const prev=window.onYouTubeIframeAPIReady;window.onYouTubeIframeAPIReady=()=>{if(prev)prev();res()};
      const sc=document.createElement('script');sc.src='https://www.youtube.com/iframe_api';sc.async=true;
      sc.onerror=()=>{this.apiP=null;sc.remove();rej()};document.head.appendChild(sc)});
    return this.apiP;
  },
  makePlayers(){
    if(this.P.length)return;
    for(let k=0;k<NP;k++){
      const s={k,pl:null,ready:false,item:-1,start:0,first:false,loaded:false,actAt:0,box:$('#rpw'+k)};this.P.push(s);
      s.pl=new YT.Player('rp'+k,{width:'100%',height:'100%',
        /* LET OP voordat Clips weer aangaat (CLIPS_AAN): YouTube verbiedt het verbergen of blokkeren van onderdelen van de speler.
           Nu staan de knoppen uit (controls:0) en ligt er een laag over de speler (pointer-events:none). Eerst aanpassen. */
        playerVars:{playsinline:1,controls:0,disablekb:1,fs:0,rel:0,iv_load_policy:3,modestbranding:1,mute:1,autoplay:0,origin:location.origin},
        events:{onReady:()=>{s.ready=true;s.pl.mute();this.sync()},onStateChange:e=>this.onState(s,e.data),onError:e=>this.onErr(s,e.data)}});
    }
  },
  slotOf(i){return this.P.length?this.P[((i%NP)+NP)%NP]:null},
  cur(){return this.idx>=0?this.slotOf(this.idx):null},
  isCur(s){return s&&s.item===this.idx&&this.idx>=0},
  pickFilm(){
    const N=Math.min(S.films.length,20000);if(!N)return null;
    for(let t=0;t<60;t++){const r=Math.random(),f=S.films[Math.floor(N*r*r)];if(f&&!this.seen.has(f.id)){this.seen.add(f.id);return f}}
    return null;
  },
  async fill(){
    if(this.filling||!T.key||T.bad||!S.films.length)return;this.filling=true;
    try{
      let guard=0;
      while(this.items.length<Math.max(this.idx,0)+5&&guard++<40){
        const f=this.pickFilm();if(!f)break;
        let j;try{j=await tmdb('/movie/'+f.id,{language:'en-US',append_to_response:'videos'})}catch(e){if(e.auth){keyBad();break}if(!navigator.onLine)break;continue}
        if(j.adult)continue;
        const v=((j.videos||{}).results||[]).filter(x=>x.site==='YouTube'&&(x.type==='Trailer'||x.type==='Teaser'))
          .sort((a,b)=>(b.type==='Trailer')-(a.type==='Trailer')||(b.official?1:0)-(a.official?1:0));
        if(!v.length)continue;
        if(!META.has(j.id))META.set(j.id,metaOf(j));
        this.add({id:j.id,t:j.title||j.original_title||f.t,y:(j.release_date||'').slice(0,4),keys:v.map(x=>x.key),k:0,dead:false});
      }
      if(!this.items.length&&this.on)this.msg('<b>Geen clips gevonden</b>Controleer je internetverbinding en open Clips opnieuw.');
    }finally{this.filling=false}
  },
  slideHtml(it,i){
    const d=S.docs.get(keyOf(it.id)),on=d&&d.watch;
    return `<div class="rslide" data-ri="${i}"><div class="rpad t"></div><div class="rpad b"></div><div class="rvid" data-act="rtap"><img src="https://i.ytimg.com/vi/${it.keys[it.k]}/hqdefault.jpg" alt=""><i class="rplay">${svg('play',1.6)}</i><button class="rfs" data-act="rfull" aria-label="Volledig scherm">${svg('expand',2.2)}</button></div>
      <div class="rbar"><i></i></div>
      <div class="rinfo"><b class="mq">${esc(it.t)}</b>${it.y?`<small>${it.y}</small>`:''}
      <div class="racts"><button class="pill" data-open="${it.id}">Bekijk film</button><button class="pill${on?' on':''}" data-rwadd="${it.id}">${svg(on?'check':'plus',2.2)}${on?'Op kijklijst':'Kijklijst'}</button></div></div></div>`;
  },
  add(it){
    if(!this.list.querySelector('.rslide'))this.list.innerHTML='';
    const i=this.items.push(it)-1;
    this.list.insertAdjacentHTML('beforeend',this.slideHtml(it,i));
    if(this.idx<0)this.activate(0);else this.sync();
  },
  slide(i){return this.list.querySelector(`.rslide[data-ri="${i}"]`)},
  /* zorgt dat de huidige, volgende en vorige clip in hun eigen speler klaarstaan */
  sync(){
    if(this.idx<0||!this.P.length)return;
    for(const i of [this.idx,this.idx+1,this.idx-1]){
      const it=this.items[i];if(!it||it.dead)continue;const s=this.slotOf(i);
      if(s.ready&&s.item!==i)this.loadSlot(s,i);
    }
    this.playCur();
  },
  loadSlot(s,i){
    const it=this.items[i];s.item=i;s.start=0;s.first=true;s.loaded=false;s.loadAt=Date.now();s.box.classList.remove('show');
    try{s.pl.mute();s.pl.loadVideoById({videoId:it.keys[it.k],startSeconds:s.start})}catch(e){}
  },
  fixStart(s){},
  sh(){const f=this.list.querySelector('.rslide');return f?f.getBoundingClientRect().height:this.list.clientHeight},
  aligned(){return Math.abs(this.list.scrollTop-this.idx*this.sh())<4},
  setLive(on){
    const s=this.cur();
    this.P.forEach(x=>x.box.classList.toggle('show',on&&x===s));
    const sl=this.slide(this.idx);if(sl)sl.classList.toggle('live',on);
  },
  playCur(){
    const s=this.cur();if(!s||!s.ready||s.item!==this.idx)return;
    if(!this.on||this.sheetPaused||this.userPaused)return;
    s.actAt=Date.now();
    // ook als het vooraf laden nog niet klaar is (bijvoorbeeld omdat YouTube eerst reclame wil tonen): gewoon starten
    try{if(this.sound)s.pl.unMute();s.pl.playVideo()}catch(e){}
    // vooraf geladen maar nooit gestart: YouTube wacht op een tik (meestal voor reclame), dus meteen aantikbaar maken
    if(!s.loaded&&s.pl.getPlayerState()===YT.PlayerState.UNSTARTED&&Date.now()-(s.loadAt||0)>1500&&this.aligned())this.setDirect('tap');
    this.startTick();
  },
  onState(s,st){
    const P=YT.PlayerState;
    if(st===P.PLAYING){
      if(s.first){s.first=false;this.fixStart(s)}
      if(s.loaded){if(this.isCur(s))this.live(s);else s.pl.pauseVideo();return}
      if(!this.isCur(s)){
        // vooraf laden: kort laten bufferen, dan gepauzeerd op het startpunt laten wachten
        setTimeout(()=>{if(s.loaded)return;s.loaded=true;if(!this.isCur(s)){try{s.pl.pauseVideo();s.pl.seekTo(s.start,true)}catch(e){}}else this.live(s)},400);
        return;
      }
      s.loaded=true;this.live(s);
    }else if(st===P.ENDED){
      if(s.first){s.first=false;this.fixStart(s);if(this.isCur(s))s.pl.playVideo();return}
      s.pl.seekTo(s.start,true);if(this.isCur(s))s.pl.playVideo();
    }else if(st===P.PAUSED&&this.isCur(s)&&!this.direct){
      // iPhone pauzeert soms een video die zonder tik geluid krijgt: dan zonder geluid verder
      if(this.sound&&!this.userPaused&&!this.sheetPaused&&this.on&&Date.now()-s.actAt<1500){
        s.pl.mute();this.setSound(false);s.pl.playVideo();toast('Tik op het geluid om het weer aan te zetten');
      }
    }
  },
  live(s){
    if(!this.on||this.sheetPaused||this.userPaused){s.pl.pauseVideo();return}
    if(this.sound&&s.pl.isMuted()){s.actAt=Date.now();s.pl.unMute()}
    const sl=this.slide(this.idx);if(sl)sl.classList.remove('paused');
    if(this.aligned())this.setLive(true);
    this.startTick();
  },
  onErr(s,code){
    const i=s.item,it=this.items[i];if(!it)return;
    if(it.k<it.keys.length-1){it.k++;const img=this.slide(i)?.querySelector('img');if(img)img.src=`https://i.ytimg.com/vi/${it.keys[it.k]}/hqdefault.jpg`;this.loadSlot(s,i);if(i===this.idx)this.playCur();return}
    it.dead=true;s.item=-1;
    if(i===this.idx){this.setDirect(null);this.skip()}
  },
  skip(){
    if(++this.failN>6)return;
    this.fill().then(()=>{if(this.items[this.idx+1])this.list.scrollTo({top:(this.idx+1)*this.sh(),behavior:'smooth'})});
  },
  activate(i){
    if(i===this.idx)return;
    const old=this.cur();
    if(old&&old.ready&&old.item===this.idx){try{old.pl.pauseVideo();old.pl.seekTo(old.start,true)}catch(e){}}
    const os=this.slide(this.idx);if(os)os.classList.remove('live','paused');
    this.idx=i;this.userPaused=false;this.setDirect(null);this.stopTick();this.setLive(false);this.fill();
    const it=this.items[i];if(!it)return;
    if(it.dead){this.skip();return}
    this.failN=0;this.sync();
  },
  /* 'direct': de YouTube-speler zelf is zichtbaar en aantikbaar (reclame, of YouTube wacht op een tik) */
  setDirect(mode){
    if(this.direct===mode)return;this.direct=mode;this.ad=mode==='ad';
    if(!this.el)return;this.el.classList.toggle('adm',!!mode);
    const tag=this.el.querySelector('.radtag');if(tag)tag.textContent=mode==='ad'?'Advertentie van YouTube':'Tik op de video om te starten';
    if(mode)this.setLive(true);
  },
  startTick(){
    this.stopTick();let lastT=-1,frozen=0;
    this.tick=setInterval(()=>{
      const s=this.cur();if(!s||!s.ready||s.item!==this.idx||!this.on)return;
      const P=YT.PlayerState,t=s.pl.getCurrentTime()||0,st=s.pl.getPlayerState();
      const moving=st===P.PLAYING&&lastT>=0&&t-lastT>0.02;
      if(st===P.PLAYING&&!moving)frozen++;else frozen=0;
      lastT=t;
      if(moving){
        // de trailer zelf loopt: speler tonen en voortgang bijwerken (aan het eind begint hij opnieuw)
        if(this.direct)this.setDirect(null);
        if(this.aligned()&&!this.el.querySelector('.rslide.live'))this.setLive(true);
        const bar=this.slide(this.idx)?.querySelector('.rbar i');if(bar){const D=s.pl.getDuration()||0;bar.style.width=D?Math.min(100,t/D*100)+'%':'0%'}
        return;
      }
      if(this.userPaused||this.sheetPaused||!this.aligned())return;
      // speelt de speler maar loopt de tijd niet op: advertentie. Komt er na een seconde nog niets: YouTube wacht op een tik
      if(frozen>=3)this.setDirect('ad');
      else if(st!==P.PLAYING&&Date.now()-s.actAt>1000&&this.direct!=='ad')this.setDirect('tap');
    },200);
  },
  stopTick(){clearInterval(this.tick)},
  onScroll(){
    const h=this.sh();if(!h)return;
    if(!this.aligned())this.setLive(false);
    clearTimeout(this.moveT);
    this.moveT=setTimeout(()=>{
      const st=this.list.scrollTop,i=Math.round(st/h);if(Math.abs(st-i*h)>4)return;
      if(i!==this.idx)this.activate(i);
      else{const s=this.cur();if(s&&s.ready&&(s.pl.getPlayerState()===YT.PlayerState.PLAYING||this.direct))this.setLive(true)}
    },110);
  },
  tap(){
    const s=this.cur();if(!s||!s.ready||s.item!==this.idx)return;const sl=this.slide(this.idx);
    if(s.pl.getPlayerState()===YT.PlayerState.PLAYING){this.userPaused=true;s.pl.pauseVideo();if(sl)sl.classList.add('paused')}
    else{this.userPaused=false;s.actAt=Date.now();if(this.sound)s.pl.unMute();s.pl.playVideo();if(sl)sl.classList.remove('paused')}
  },
  setSound(on){
    this.sound=on;
    this.el.querySelectorAll('.rsound').forEach(b=>{b.classList.toggle('on',on);
      b.innerHTML=on?svg('vol',2):`${svg('mute',2)}<span>Tik voor geluid</span>`;
      b.setAttribute('aria-label',on?'Geluid uit':'Geluid aan')});
  },
  toggleSound(){
    this.setSound(!this.sound);const s=this.cur();
    if(s&&s.ready){if(this.sound){s.actAt=Date.now();s.pl.unMute();s.pl.setVolume(100);if(!this.userPaused)s.pl.playVideo()}else s.pl.mute()}
  },
  async watch(b){
    const id=+b.dataset.rwadd,f=filmOf(id),d=docFor(f);d.watch=!d.watch;d.watchAt=d.watch?Date.now():undefined;
    if(await saveDoc(d)){watchMsg(d);b.classList.toggle('on',d.watch);b.innerHTML=`${svg(d.watch?'check':'plus',2.2)}${d.watch?'Op kijklijst':'Kijklijst'}`;built.kijk=-1}
  }
};

/* ============ sheets met terug-knop ============ */
let cur=null,stack=[];
const topS=()=>stack[stack.length-1];
function openSheet(html,opt={}){
  const s=$('#sheet'),p=$('#panel');
  const top='<div class="grab"></div>'+(stack.length>1?`<button class="back" data-act="back">${svg('back',2.2)}Terug</button>`:'');
  p.className='panel'+(opt.hero!==undefined?' tinted':'')+(opt.tall?' tall':'')+(opt.full?' full':'');p.style.removeProperty('--tintsoft');
  p.innerHTML=(opt.hero!==undefined?`<div class="fhero">${opt.hero}${top}</div>`:top)+html;
  if(s.hidden){$('#panel').scrollTop=0;s.hidden=false;$('#savebar').classList.add('insheet');if(S.tab==='clips')Reels.pause();requestAnimationFrame(()=>requestAnimationFrame(()=>s.classList.add('open')))}
}
function navAnim(dir){
  const p=$('#panel');if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  p.classList.remove('navin','navback');void p.offsetWidth;p.classList.add(dir);
  clearTimeout(navAnim.t);navAnim.t=setTimeout(()=>p.classList.remove('navin','navback'),460);
}
function show(desc,{replace=false,fresh=false}={}){
  const push=!fresh&&!replace&&!$('#sheet').hidden&&stack.length>0;
  if(fresh||$('#sheet').hidden)stack=[];
  if(replace)stack.pop();
  if(push)stack[stack.length-1].sc=$('#panel').scrollTop;
  stack.push(desc);drawTop();$('#panel').scrollTop=0;
  if(push)navAnim('navin');
}
function back(){stack.pop();if(!stack.length)return closeSheet();drawTop();const t=topS();$('#panel').scrollTop=t.sc||0;navAnim('navback')}
function drawTop(){const d=topS();cur=d.k==='film'?d.cur:null;DRAW[d.k](d)}
function closeSheet(){
  const s=$('#sheet');if(s.hidden)return;
  const p=$('#panel'),sc=$('.scrim');
  if(p.style.transform)p.style.transform='translate3d(0,100%,0)';
  sc.style.opacity='';
  s.classList.remove('open');cur=null;stack=[];$('#savebar').classList.remove('insheet');
  if(S.tab==='clips')Reels.resume();
  if(document.activeElement)document.activeElement.blur();
  setTimeout(()=>{if(!s.classList.contains('open')){s.hidden=true;p.style.transform='';p.style.transition='';sc.style.transition=''}},matchMedia('(prefers-reduced-motion:reduce)').matches?0:340);
}
function refreshSheet(){
  if($('#sheet').hidden||!stack.length)return;const d=topS();
  if(d.k==='film'){const f=d.cur.f;const m=META.get(f.id);
    const po=$('#fpo');if(po&&m&&m.p&&!po.querySelector('img')){po.className='po';po.innerHTML=pimg(m.p,'w342')}
    else if(po&&m&&!m.p&&!po.classList.contains('pph')){po.className='po pph';po.innerHTML=`<i>${esc(f.t)}</i>`}
    const hero=$('#panel .fhero');if(hero&&m&&m.b&&!hero.querySelector('img.bd'))hero.insertAdjacentHTML('afterbegin',`<img class="bd fi" src="${IMG}w780${m.b}" alt="" onload="this.classList.add('ok')">`);
    if(hero)applyTint(f.id);
    const y=$('#fyr');if(y)y.textContent=yearLine(f.id);
    const tl=$('#ftools');if(tl)tl.innerHTML=toolsHtml();
    const dt=$('#fdet');if(dt&&dt.dataset.full!==String(!!(m&&m.full)))dt.outerHTML=detailHtml(f);
  }else if(d.k==='person'){const b=$('#pbody');if(b)b.innerHTML=personBody(d)}
  else if((d.k==='list'||d.k==='lpick')&&!(document.activeElement&&document.activeElement.id==='ln')){const y=$('#panel').scrollTop;drawTop();$('#panel').scrollTop=y}
  else if(d.k==='wrapped'||d.k==='services'||d.k==='people'||d.k==='ylog'){const y=$('#panel').scrollTop;drawTop();$('#panel').scrollTop=y}
}

/* --- posterkleur: de hoofdkleur van de poster kleurt het filmscherm --- */
function hexOf(r,g,b){return '#'+[r,g,b].map(v=>Math.round(Math.max(0,Math.min(255,v))).toString(16).padStart(2,'0')).join('')}
function mixHex(a,b,t){const A=a.match(/\w\w/g).map(h=>parseInt(h,16)),B=b.match(/\w\w/g).map(h=>parseInt(h,16));return hexOf(...A.map((v,i)=>v*t+B[i]*(1-t)))}
function calmColor(r,g,b){
  r/=255;g/=255;b/=255;const mx=Math.max(r,g,b),mn=Math.min(r,g,b);let h=0,s=0,l=(mx+mn)/2;
  if(mx!==mn){const d=mx-mn;s=l>.5?d/(2-mx-mn):d/(mx+mn);h=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4;h/=6}
  s=Math.min(s,.6);l=Math.min(Math.max(l,.3),.44);
  const q=l<.5?l*(1+s):l+s-l*s,pp=2*l-q,f=t=>{t=(t+1)%1;return t<1/6?pp+(q-pp)*6*t:t<.5?q:t<2/3?pp+(q-pp)*(2/3-t)*6:pp};
  return hexOf(f(h+1/3)*255,f(h)*255,f(h-1/3)*255);
}
function tintFor(id,cb){
  const m=META.get(id);if(!m||!m.p)return;
  if(typeof m.c==='string'){if(m.c)cb(m.c);return}
  if(m.c===false)return;m.c=false;
  const img=new Image();img.crossOrigin='anonymous';
  img.onload=()=>{try{const c=document.createElement('canvas');c.width=24;c.height=36;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0,24,36);
    const d=x.getImageData(0,0,24,36).data;let r=0,g=0,b=0,w=0;
    for(let i=0;i<d.length;i+=4){const R=d[i],G=d[i+1],B=d[i+2],mx=Math.max(R,G,B),mn=Math.min(R,G,B),sat=mx?(mx-mn)/mx:0,wt=.08+sat*sat*(mx/255);r+=R*wt;g+=G*wt;b+=B*wt;w+=wt}
    m.c=calmColor(r/w,g/w,b/w);Store.metaPut([m]);cb(m.c)}catch(e){m.c=false}};
  img.onerror=()=>{m.c=false};
  img.src=IMG+'w92'+m.p+'?kleur=1';
}
function applyTint(id){tintFor(id,hex=>{if(cur&&cur.f.id===id){const p=$('#panel');if(p.classList.contains('tinted'))p.style.setProperty('--tintsoft',mixHex(hex,'#14233A',.34))}})}
function roll(n,from,to){
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  const t0=performance.now(),D=460;
  const step=t=>{if(!document.body.contains(n)||document.activeElement===n)return;const k=Math.min(1,(t-t0)/D),e=1-Math.pow(1-k,3),v=Math.round(from+(to-from)*e);
    n.value=fmtR(v);n.style.setProperty('--sc',colorOf(v));if(k<1)requestAnimationFrame(step)};
  n.value=fmtR(from);n.style.setProperty('--sc',colorOf(from));requestAnimationFrame(step);
}

/* --- film --- */
function openFilm(id,opts={}){
  const f=filmOf(id);const d=JSON.parse(JSON.stringify(docFor(f)));
  const L=latest(d);
  show({k:'film',cur:{f,d,rt:d.rating||70,date:L?L.d:today(),rev:L?L.rev||'':'',rewatch:false,edit:null,confirm:null,pick:opts.pick||false,seen:!!f.custom,roll:!!d.rating}},opts);
  if(!f.custom)want(id,true,true);
}
/* Nederlandse bioscoopdatum voor films uit 'Binnenkort in de bioscoop' */
function soonDate(id){const c=HOME.soon,f=x=>String(x.id)===String(id);let x=c&&c.items&&c.items.find(f);if(!x&&S.flt.time==='soon')x=BR.items.find(f);return x&&x.d&&x.d>today()?x.d:''}
function yearLine(id){const m=META.get(id);if(!m)return'';
  return [m.y,fmtRun(m.rt),(m.g||[]).slice(0,2).join(', ')].filter(Boolean).join(' · ')}
function origLine(f){const m=META.get(f.id);return m&&m.ot&&norm(m.ot)!==norm(f.t)?'Originele titel: '+m.ot:''}
function toolsHtml(){
  const {f,d}=cur;const m=META.get(f.id)||{};const l=latest(d);
  return `<button class="tool${d.fav?' on':''}" data-act="fav">${svg('heart',1.9,d.fav?'currentColor':'none')}Favoriet</button>
  <button class="tool" data-act="share"${l?'':' aria-disabled="true"'}>${svg('share')}Delen</button>
  <a class="tool" ${m.tr?`href="https://www.youtube.com/watch?v=${esc(m.tr)}" target="_blank" rel="noopener"`:'aria-disabled="true"'}>${svg('play')}Trailer</a>
  <button class="tool" data-act="reviews"${isTmdb(f.id)&&T.key?'':' aria-disabled="true"'}>${svg('quote',1.9)}Reviews</button>`;
}
function provHtml(m){
  const w=m.wp||{flat:[],free:[],rent:[],buy:[]};
  const rows=[['Streamen',w.flat],['Gratis',w.free],['Huren',w.rent],['Kopen',w.buy]].filter(r=>r[1]&&r[1].length);
  return `<div class="sect"><h4>Kijken in Nederland</h4>${rows.length?rows.map(([n,a])=>`<div class="prov"><span>${n}</span><div class="logos">${a.slice(0,8).map(p=>`<img src="${IMG}w92${p[2]}" alt="${esc(p[1])}" title="${esc(p[1])}" class="${SERV.has(p[0])?'mine':''}" loading="lazy">`).join('')}</div></div>`).join('')
    +`<p class="small">${esc(rows[0][1].slice(0,4).map(p=>p[1]).join(', '))}${rows[0][1].length>4?' en meer':''} · bron: JustWatch</p>`+(w.link?`<a class="linkbtn" href="${esc(w.link)}" target="_blank" rel="noopener">Alle opties bekijken</a>`:'')
    :`<p class="small" style="margin-top:0">Volgens JustWatch nu niet te streamen, huren of kopen in Nederland.</p>`}</div>`;
}
function detailHtml(f){
  if(f.custom)return'<div id="fdet"></div>';
  const m=META.get(f.id);
  if(!T.key)return `<div id="fdet" data-full="false"><p class="small" style="margin-top:22px">Koppel TMDB bij Gegevens om poster, cast, streamingdiensten en vergelijkbare films te zien.</p></div>`;
  if(!m||!m.full)return `<div id="fdet" data-full="false"><p class="small" style="margin-top:22px">${navigator.onLine?'Details laden…':'Details verschijnen zodra je online bent.'}</p></div>`;
  const ppl=[...m.dir.map(p=>({id:p[0],name:p[1],ph:p[2],sub:'Regie'})),...m.cast.slice(0,8).map(p=>({id:p[0],name:p[1],ph:p[3],sub:p[2]||'Acteur'}))];
  const recs=(m.rec||[]).map(id=>META.get(id)).filter(Boolean);
  return `<div id="fdet" data-full="true">${provHtml(m)}
  ${m.ov?`<div class="sect"><h4>Over de film</h4><p class="ov clamp" id="ov">${esc(m.ov)}</p>${m.ov.length>220?'<button class="linkbtn" data-act="ovmore">Meer lezen</button>':''}</div>`:''}
  ${ppl.length?`<div class="sect"><h4>Regie en cast</h4><ul class="people">${ppl.map(p=>`<li><button class="person" data-person="${p.id}" data-pname="${esc(p.name)}"><span class="ph">${p.ph?`<img src="${IMG}w185${p.ph}" alt="" loading="lazy">`:''}</span><span class="t"><b>${esc(p.name)}</b><small>${esc(p.sub)}</small></span>${LIKES.some(x=>x.id===p.id)?`<span class="plk">${svg('heart',2,'currentColor')}</span>`:''}</button></li>`).join('')}</ul></div>`:''}
  ${recs.length?`<div class="sect"><h4>Vergelijkbare films</h4><div class="hscroll">${recs.map(r=>{const dd=S.docs.get(keyOf(r.id));const on=dd&&dd.watch;
    return `<div class="rec"><button data-open="${r.id}" style="text-align:left;width:100%">${r.p?`<span class="po">${pimg(r.p,'w185')}</span>`:phHtml(r.t,false)}<b>${esc(r.t)}</b><small>${r.y||''}${dd&&dd.rating?' · '+fmtR(dd.rating):''}</small></button><button class="addw${on?' on':''}" data-wadd="${r.id}" aria-label="${on?'Op je kijklijst':'Zet op kijklijst'}">${svg(on?'check':'plus',2.4)}</button></div>`}).join('')}</div></div>`:''}
  </div>`;
}
function personScore(pid){const mine=myFilmsWith(pid).filter(x=>x.d.rating);if(!mine.length)return'';return `<span class="sc" style="font-size:22px;--sc:${colorOf(Math.round(mean(mine.map(x=>x.d.rating))))}">${starI}${fmtR(Math.round(mean(mine.map(x=>x.d.rating))))}</span>`}
function drawFilm(){
  const {f,d}=cur;const ed=cur.edit!==null;
  if(isTmdb(f.id)&&T.key&&!REV.has(f.id)){const id=f.id;setTimeout(()=>{if(!REV.has(id)&&navigator.onLine)loadReviews(id,1)},600)}
  const logs=d.logs.map((l,i)=>({l,i})).sort((a,b)=>byDate(b.l,a.l));
  const sub=f.custom?'Zelf toegevoegd':(d.rating?'Je cijfer nu: '+fmtR(d.rating)+' sterren':'Nog geen cijfer');
  const ol=f.custom?'':origLine(f);
  const rd=f.custom?'':soonDate(f.id);
  const head=`<h3 class="mq">${esc(f.t)}</h3><div class="sub" id="fyr">${f.custom?'':esc(yearLine(f.id))}</div>${rd?`<div class="sub rel">${svg('cal',2)}In de bioscoop vanaf ${fmtDate(rd)}</div>`:''}${ol?`<div class="sub">${esc(ol)}</div>`:''}<div class="sub">${esc(sub)}</div>`;
  const m=META.get(f.id);const hasHero=T.key&&!f.custom;
  const unlogged=!d.logs.length&&!ed,showScore=!unlogged||cur.seen;
  const pickHtml=`${cur.pick==='suggest'?`<div class="pickhead"><span>Aanrader voor jou</span><button class="linkbtn" style="margin:0" data-act="suggest">Andere film</button></div>${SERV.size?`<button class="pill${S.sugMine?' on':''}" data-act="sugmine" style="margin:-2px 0 14px">${svg('tv',2)}Alleen op mijn diensten</button>`:''}`
    :cur.pick?`<div class="pickhead"><span>Gekozen uit je kijklijst</span><button class="linkbtn" style="margin:0" data-act="pick">Andere kiezen</button></div>`:''}`;
  const fpo=m&&m.p?`<span class="po" id="fpo">${pimg(m.p,'w342')}</span>`:m?`<span class="po pph" id="fpo"><i>${esc(f.t)}</i></span>`:'<span class="po" id="fpo"></span>';
  const firstActs=unlogged&&!cur.seen?`<div class="acts"><button class="btn pri" data-act="seen">Ik heb hem gezien</button><button class="btn" data-act="watch">${d.watch?'Van kijklijst halen':'Zet op kijklijst'}</button></div>`:'';
  openSheet((hasHero?`<div class="fhead over">${fpo}<div>${head}</div></div>${pickHtml?'<div style="height:14px"></div>'+pickHtml:''}`:pickHtml+head)+`
  <div class="tools" id="ftools">${toolsHtml()}</div>
  ${firstActs}${showScore?`
  ${ed?`<div class="editing"><span>Je bewerkt de kijkbeurt van ${fmtDate(d.logs[cur.edit].d)}</span></div>`:''}
  <div class="starbox" id="stars" style="--sc:${colorOf(cur.rt)}"><div class="srow" id="srow" role="slider" tabindex="0" aria-label="Cijfer in sterren" aria-valuemin="0.5" aria-valuemax="5" aria-valuenow="${cur.rt/20}">${starsHtml(cur.rt)}</div><span class="sval" id="sval">${fmtR(cur.rt)}</span></div>
  <input class="range" id="rng" type="range" min="10" max="100" step="2" value="${cur.rt}" aria-label="Cijfer per 0,1 ster">
  <div class="ends"><span>0,5</span><span>5,0</span></div>
  ${d.logs.length&&!ed?`<label class="switch"><input type="checkbox" id="rwt"${cur.rewatch?' checked':''}><span class="sw"></span><span><b>Opnieuw gekeken</b><small>Zet aan als je de film echt nog een keer hebt gezien</small></span></label>`:''}
  <label class="lab" for="dt">${d.logs.length&&!ed&&!cur.rewatch?'Eerder gezien op':'Gezien op'}</label><input class="field" id="dt" type="date" value="${cur.date}" max="${today()}">
  <label class="lab" for="rev">Korte review</label><textarea class="field" id="rev" maxlength="1000" placeholder="Wat vond je ervan?">${esc(cur.rev)}</textarea>
  <div class="acts"><button class="btn pri" data-act="save">${ed?'Wijziging opslaan':d.logs.length?(cur.rewatch?'Opslaan als nieuwe kijkbeurt':'Cijfer bijwerken'):'Opslaan in logboek'}</button>
  ${ed?'<button class="btn ghost" data-act="canceledit">Bewerken annuleren</button>':`<button class="btn" data-act="watch">${d.watch?'Van kijklijst halen':'Zet op kijklijst'}</button>`}</div>`:''}
  ${logs.length?`<div class="sect"><h4>Eerder gekeken</h4>`+logs.map(({l,i},k)=>`<div class="past"><div class="h">${l.r?`<span class="sc" style="--sc:${colorOf(l.r)}">${starI}${fmtR(l.r)}</span>`:''}<small>${fmtDate(l.d)||'Datum onbekend'}${k<logs.length-1?' · herkeken':''}</small></div>${l.rev?`<p>${esc(l.rev)}</p>`:''}<div class="pa"><button data-edit="${i}">Bewerken</button><button class="dng" data-dl="${i}">${cur.confirm==='log'+i?'Tik nogmaals om te verwijderen':'Verwijderen'}</button></div></div>`).join('')+'</div>':''}
  ${detailHtml(f)}
  ${f.custom?`<div class="acts"><button class="btn dng" data-act="rmfilm">${cur.confirm==='film'?'Tik nogmaals: film en kijkbeurten verwijderen':'Film verwijderen'}</button></div>`:''}`,
  hasHero?{full:true,hero:m&&m.b?`<img class="bd fi" src="${IMG}w780${m.b}" alt="" onload="this.classList.add('ok')">`:''}:{full:true});
  if(hasHero)applyTint(f.id);
  if(cur.roll&&showScore){cur.roll=false;rollStars(Math.max(10,cur.rt-20),cur.rt)}
}
function starsHtml(v){
  let h='';for(let i=0;i<5;i++){const f=Math.max(0,Math.min(1,v/20-i));
    h+=`<span class="st"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${STAR_P}"/></svg><span class="sf" style="width:${(f*100).toFixed(1)}%"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${STAR_P}"/></svg></span></span>`}
  return h;
}
function paintStars(v){
  const box=$('#stars');if(!box)return;
  box.style.setProperty('--sc',colorOf(v));
  box.querySelectorAll('.sf').forEach((el,i)=>{el.style.width=(Math.max(0,Math.min(1,v/20-i))*100).toFixed(1)+'%'});
  const sv=$('#sval');if(sv)sv.textContent=fmtR(v);
  const row=$('#srow');if(row)row.setAttribute('aria-valuenow',(v/20).toFixed(1));
}
function setRt(v,from){
  cur.rt=Math.min(100,Math.max(10,Math.round(v/2)*2));
  const r=$('#rng');if(r&&from!=='rng')r.value=cur.rt;
  paintStars(cur.rt);
}
function rollStars(from,to){
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  const t0=performance.now(),D=460;
  const step=t=>{if(!$('#stars'))return;const k=Math.min(1,(t-t0)/D),e=1-Math.pow(1-k,3);paintStars(from+(to-from)*e);if(k<1)requestAnimationFrame(step);else paintStars(cur?cur.rt:to)};
  paintStars(from);requestAnimationFrame(step);
}
/* over de sterren tikken of vegen: halve sterren; de balk eronder: per 0,1 ster */
let starDrag=false;
function starFromX(e){const row=$('#srow');if(!row)return;const r=row.getBoundingClientRect();
  const f=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));setRt(Math.max(10,Math.ceil(f*10)*10),'stars');
  if(navigator.vibrate)try{navigator.vibrate(5)}catch(_){}}
document.addEventListener('pointerdown',e=>{if(!cur||!e.target.closest('#srow'))return;e.preventDefault();starDrag=true;starFromX(e)});
document.addEventListener('pointermove',e=>{if(starDrag)starFromX(e)});
['pointerup','pointercancel'].forEach(t=>document.addEventListener(t,()=>{starDrag=false}));
/* tijdens het beoordelen staat het venster vast: vegen over sterren of balk schuift niets mee */
document.addEventListener('touchmove',e=>{if(starDrag||(e.target.closest&&e.target.closest('#srow,.starbox')&&!e.target.closest('.range')))e.preventDefault()},{passive:false});
document.addEventListener('keydown',e=>{if(!cur||e.target.id!=='srow')return;
  if(e.key==='ArrowRight'||e.key==='ArrowUp'){e.preventDefault();setRt(cur.rt+10,'stars')}
  if(e.key==='ArrowLeft'||e.key==='ArrowDown'){e.preventDefault();setRt(cur.rt-10,'stars')}});

/* --- persoon --- */
/* mensen geef je geen cijfer: met een hartje zet je ze bij je favoriete makers in je profiel */
let LIKES=load('kb-mensen',[]);if(!Array.isArray(LIKES))LIKES=[];
function saveLikes(){try{localStorage.setItem('kb-mensen',JSON.stringify(LIKES))}catch(e){toast('Bewaren is niet gelukt')}}
function likeToggle(desc){
  const i=LIKES.findIndex(x=>x.id===desc.id);
  if(i>=0)LIKES.splice(i,1);else LIKES.unshift({id:desc.id,name:desc.name,ph:desc.ph||'',at:Date.now()});
  saveLikes();built.cijfers=-1;return i<0;
}
const PCRED=new Map();
function myFilmsWith(pid){
  const out=[];
  for(const d of S.docs.values()){if(d.custom)continue;const m=META.get(d.id);if(!m||!m.full)continue;
    const dr=m.dir.find(p=>p[0]===pid),ca=m.cast.find(p=>p[0]===pid);
    if(dr||ca)out.push({d,role:dr?'Regie':(ca[2]||'Acteur')})}
  return out.sort((a,b)=>(b.d.rating||0)-(a.d.rating||0));
}
function personBody(desc){
  const mine=myFilmsWith(desc.id),rated=mine.filter(x=>x.d.rating);
  let h='';
  h+=`<div class="sect"><h4>Jouw films</h4>${mine.length?`<ul class="list">${mine.map(x=>filmRow({id:x.d.id,t:x.d.t},x.role)).join('')}</ul>`:'<p class="small" style="margin-top:0">Je hebt nog geen films van deze persoon gelogd.</p>'}</div>`;
  const pc=PCRED.get(desc.id);
  if(pc&&pc.length){const ids=new Set(mine.map(x=>x.d.id));const other=pc.filter(x=>!ids.has(x.id)).slice(0,20);
    if(other.length)h+=`<div class="sect"><h4>Andere films</h4><ul class="list">${other.map(x=>filmRow(filmOf(x.id),x.role)).join('')}</ul></div>`}
  else if(T.key&&navigator.onLine&&!pc)h+='<p class="small">Andere films laden…</p>';
  return h;
}
function openPerson(id,name){
  show({k:'person',id,name});
  if(T.key&&!PCRED.has(id)&&navigator.onLine){
    tmdb('/person/'+id+'/movie_credits',{language:'en-US'}).then(j=>{
      const map=new Map();
      (j.crew||[]).filter(c=>c.job==='Director').forEach(c=>map.set(c.id,{...c,role:'Regie'}));
      (j.cast||[]).forEach(c=>{if(!map.has(c.id))map.set(c.id,{...c,role:c.character||'Acteur'})});
      const list=[...map.values()].filter(c=>c.release_date&&(c.vote_count||0)>20).sort((a,b)=>(b.popularity||0)-(a.popularity||0));
      list.forEach(c=>{if(!META.has(c.id))META.set(c.id,metaOf(c))});
      PCRED.set(id,list.map(c=>({id:c.id,role:c.role})));refreshSheet();
    }).catch(e=>{PCRED.set(id,[]);if(e.auth)keyBad();refreshSheet()});
  }
}
function drawPerson(desc){
  let ph='';for(const m of META.values()){if(!m.full)continue;const p=m.dir.find(x=>x[0]===desc.id);if(p&&p[2]){ph=p[2];break}const c=m.cast.find(x=>x[0]===desc.id);if(c&&c[3]){ph=c[3];break}}
  desc.ph=ph||desc.ph||'';const liked=LIKES.some(x=>x.id===desc.id);
  openSheet(`<div class="fhead" style="align-items:center">${T.key?`<span class="ph" style="width:76px;height:76px">${ph?`<img src="${IMG}w185${ph}" alt="">`:''}</span>`:''}<div><h3 class="mq">${esc(desc.name)}</h3><button class="pill plike${liked?' on':''}" data-act="plike" aria-pressed="${liked}">${svg('heart',2,liked?'currentColor':'none')}Favoriet</button></div></div><div id="pbody">${personBody(desc)}</div>`);
}

/* --- film toevoegen --- */
function drawAdd(){
  openSheet(`<h3 class="mq">Film toevoegen</h3><div class="sub">Voor films die niet in de lijst staan.</div>
  <label class="lab" for="nt">Titel</label><input class="field" id="nt" type="text" autocomplete="off" value="${esc(S.q)}" enterkeyhint="done">
  <div class="acts"><button class="btn pri" data-act="addsave">Toevoegen</button><button class="btn ghost" data-act="close">Annuleren</button></div>`);
  setTimeout(()=>{const i=$('#nt');if(i){i.focus();i.select()}},60);
}
async function addSave(){
  const t=$('#nt').value.trim();if(!t){$('#nt').focus();return}
  const id=Date.now();
  const d={key:keyOf(id),id,t,custom:true,rating:null,watch:false,logs:[]};
  if(await saveDoc(d)){render();openFilm(id,{replace:true})}
}

/* --- jaaroverzicht --- */
function drawWrapped(desc){
  const y=desc.y;const ent=[];
  S.docs.forEach(d=>d.logs.forEach(l=>{if((l.d||'').startsWith(y))ent.push({d,l})}));
  const films=new Map();ent.forEach(({d,l})=>{const e=films.get(d.id);if(!e||(l.r||0)>(e.r||0))films.set(d.id,{d,r:l.r})});
  const rs=ent.map(e=>e.l.r).filter(Boolean);const avg=Math.round(mean(rs));
  let mins=0,known=0;ent.forEach(({d})=>{const m=META.get(d.id);if(m&&m.rt){mins+=m.rt;known++}});
  const mo=Array.from({length:12},()=>({n:0,r:[]}));ent.forEach(({l})=>{const k=toDate(l.d).getMonth();mo[k].n++;if(l.r)mo[k].r.push(l.r)});
  const mx=Math.max(1,...mo.map(x=>x.n));const busy=mo.reduce((b,x,i)=>x.n>mo[b].n?i:b,0);
  const top5=[...films.values()].filter(x=>x.r).sort((a,b)=>b.r-a.r).slice(0,5);
  const dir=new Map(),act=new Map(),gen=new Map();
  films.forEach(({d,r})=>{const m=META.get(d.id);if(!m||!m.full)return;
    m.dir.forEach(p=>{const e=dir.get(p[0])||{id:p[0],name:p[1],ph:p[2],n:0,sum:0,c:0};e.n++;if(r){e.sum+=r;e.c++}dir.set(p[0],e)});
    m.cast.slice(0,6).forEach(p=>{const e=act.get(p[0])||{id:p[0],name:p[1],ph:p[3],n:0,sum:0,c:0};e.n++;if(r){e.sum+=r;e.c++}act.set(p[0],e)});
    (m.g||[]).forEach(g=>gen.set(g,(gen.get(g)||0)+1))});
  const best=map=>[...map.values()].sort((a,b)=>b.n-a.n||(b.c?b.sum/b.c:0)-(a.c?a.sum/a.c:0))[0];
  const bd=best(dir),ba=best(act),bg=[...gen.entries()].sort((a,b)=>b[1]-a[1])[0];
  const msy=milestones().filter(x=>(x.d||'').startsWith(y));
  const pr=e=>e?`<ul class="people">${personRow({id:e.id,name:e.name,ph:e.ph,sum:e.sum,n:e.c||1},e.n+' '+(e.n===1?'film':'films')+' dit jaar')}</ul>`:'';
  openSheet(`<div class="wr"><h3 class="mq" style="font-size:36px">Jouw ${y}</h3>
  <div class="big num" style="color:var(--straal)">${ent.length}</div><div class="lbl">keer een film gekeken, ${films.size} ${films.size===1?'film':'verschillende films'}</div>
  <div class="trio"><div><span class="num" style="color:${colorOf(avg)}">${rs.length?starI+fmtR(avg):'–'}</span><small>gemiddeld cijfer</small></div><div><span class="num">${known?Math.round(mins/60):'–'}</span><small>uur film${known&&known<ent.length?' (van '+known+' films)':''}</small></div><div><span class="num">${cap(MKORT[busy])}</span><small>drukste maand: ${MAAND[busy]}, ${mo[busy].n} ${mo[busy].n===1?'film':'films'}</small></div></div>
  ${top5.length?`<div class="sect"><h4>Je beste films</h4><div class="hscroll">${top5.map(x=>{const m=META.get(x.d.id);return `<div class="rec"><button data-open="${x.d.id}" style="text-align:left;width:100%">${T.key&&m&&m.p?`<span class="po">${pimg(m.p,'w185')}</span>`:phHtml(x.d.t,false)}${pbadge(x.r)}<b>${esc(x.d.t)}</b></button></div>`}).join('')}</div></div>`:''}
  <div class="sect"><h4>Per maand</h4><div class="months">${mo.map(x=>`<div style="height:${x.n?Math.max(6,x.n/mx*100):3}%;background:${x.r.length?colorOf(Math.round(mean(x.r))):'var(--rand)'}">${x.n?`<em>${x.n}</em>`:''}</div>`).join('')}</div>
  <div class="monthx">${MAAND.map(n=>`<span>${n[0].toUpperCase()}</span>`).join('')}</div>
  <p class="small">Hoogte is het aantal films, de kleur je gemiddelde cijfer in die maand.</p>
  <button class="allppl ylog" data-ylog="${y}"><span class="l">${svg('log',2)}Logboek ${y}</span><span class="r">${ent.length}${svg('back',2.2).replace('<svg','<svg style="transform:rotate(180deg)"')}</span></button></div>
  ${bd?`<div class="sect"><h4>Favoriete regisseur</h4>${pr(bd)}</div>`:''}
  ${ba?`<div class="sect"><h4>Meest geziene acteur</h4>${pr(ba)}</div>`:''}
  ${bg?`<div class="sect"><h4>Meest gekeken genre</h4><p style="margin:0;font-size:17px;font-weight:600">${esc(bg[0])} <span style="color:var(--mist);font-weight:400">· ${bg[1]} ${bg[1]===1?'film':'films'}</span></p></div>`:''}
  ${!T.key?'<p class="small">Koppel TMDB bij Gegevens voor uren, regisseurs, acteurs en genres.</p>':''}
  ${msy.length?`<div class="sect"><h4>Mijlpalen</h4>${msy.map(x=>`<div class="badge"><i>${x.n}</i><span><b>${esc(x.lbl)}</b><small>${fmtDate(x.d)}</small></span></div>`).join('')}</div>`:''}
  </div>`);
}

/* --- gegevens, diensten, backup --- */
function drawSettings(desc){
  const docs=[...S.docs.values()];
  const last=+localStorage.getItem('kb-lastBackup')||0;
  const sv=SERV.size?[...SERV].map(id=>(provList().find(p=>p[0]===id)||[0,'?'])[1]).join(', '):'Nog niet gekozen';
  openSheet(`<h3 class="mq">Gegevens</h3><div class="sub">Alles staat alleen op deze telefoon. Een backup is je reservekopie.</div>
  <div style="margin-top:14px">
  <div class="kv"><span>Films met cijfer</span><b>${docs.filter(d=>d.rating).length}</b></div>
  <div class="kv"><span>Kijkbeurten</span><b>${docs.reduce((s,d)=>s+d.logs.length,0)}</b></div>
  <div class="kv"><span>Op kijklijst</span><b>${docs.filter(d=>d.watch).length}</b></div>
  <div class="kv"><span>Lijsten</span><b>${LISTS.length}</b></div>
  <div class="kv"><span>Laatste backup</span><b>${last?fmtDate(iso(new Date(last))):'nog nooit'}</b></div>
  <div class="kv"><span>Opslag</span><b id="pers">${Store.ls?'Reserve-opslag':'Op dit toestel'}</b></div>
  <div class="kv"><span>Scherm</span><b style="font-weight:500;font-size:13px">${screenInfo()}</b></div>
  </div>
  <div class="acts"><button class="btn pri" data-act="export">Backup maken</button><button class="btn" data-act="import">Backup terugzetten</button></div>
  <p class="small">Bij terugzetten worden films uit de backup toegevoegd. Staat iets er al, dan blijft de nieuwste versie bewaard.</p>
  <label class="lab">Overstappen van Letterboxd</label>
  <p class="small" style="margin-top:0">Exporteer je gegevens op letterboxd.com (Settings, Data, Export your data) en kies hier het ZIP-bestand of de losse CSV-bestanden. Je kijkdatums, cijfers, reviews, herkeken films en kijklijst komen erin zoals ze op Letterboxd staan.</p>
  <div class="acts"><button class="btn" data-act="lbimport">Importeren uit Letterboxd</button></div>
  <label class="lab">Posters en filmgegevens</label>
  ${T.key?`<div class="kv"><span>TMDB</span><b>${T.bad?'Sleutel werkt niet':'Gekoppeld'}</b></div>
    <button class="kv" style="width:100%;text-align:left" data-act="services"><span>Mijn streamingdiensten</span><b style="max-width:60%;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(sv)} ›</b></button>
    <div class="acts"><button class="btn" data-act="keydel">TMDB-sleutel verwijderen</button></div>`
  :`<p class="small" style="margin-top:0">Plak je eigen TMDB API Key voor posters, cast, streamingdiensten en meer. De sleutel blijft op deze telefoon.</p><div class="keyrow"><input class="field" id="tk" type="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="API Key"><button class="btn pri" data-act="keysave">Koppelen</button></div>`}
  <label class="lab">Over ${APP_NAME}</label>
  <div class="credit"><img src="icons/tmdb.svg" alt="TMDB" onerror="this.remove()"><p class="small">This application uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.</p></div>
  <p class="small">Filmgegevens en posters komen van TMDB. Gegevens over streaming, huren en kopen komen van JustWatch.</p>
  ${CLIPS_AAN?`<p class="small">Clips speelt trailers af via YouTube. Door Clips te gebruiken ga je akkoord met de <a class="linkbtn" style="margin:0" href="https://www.youtube.com/t/terms" target="_blank" rel="noopener">YouTube-voorwaarden</a>; zie ook het <a class="linkbtn" style="margin:0" href="https://policies.google.com/privacy" target="_blank" rel="noopener">privacybeleid van Google</a>.</p>`:''}
  <div class="acts"><button class="btn dng" data-act="wipe">${desc&&desc.confirm?'Tik nogmaals: alles wissen':'Alles wissen'}</button></div>
  <p class="small">${APP_NAME} versie ${VERSION}</p>`);
  if(navigator.storage&&navigator.storage.persisted)navigator.storage.persisted().then(p=>{const e=$('#pers');if(e&&p)e.textContent='Op dit toestel, beschermd'}).catch(()=>{});
}
const provList=()=>load('kb-provlist',[]);
function drawServices(){
  const list=provList();
  if(!list.length&&T.key&&navigator.onLine&&!drawServices.busy){drawServices.busy=true;
    tmdb('/watch/providers/movie',{watch_region:'NL',language:'nl-NL'}).then(j=>{
      const l=(j.results||[]).map(p=>[p.provider_id,p.provider_name,p.logo_path,(p.display_priorities||{}).NL??p.display_priority??99]).sort((a,b)=>a[3]-b[3]).slice(0,32);
      localStorage.setItem('kb-provlist',JSON.stringify(l));drawServices.busy=false;refreshSheet();
    }).catch(()=>{drawServices.busy=false;toast('Diensten laden is niet gelukt')});
  }
  openSheet(`<h3 class="mq">Mijn diensten</h3><div class="sub">Tik op de streamingdiensten die je hebt. Die worden uitgelicht bij films, en je kunt je kijklijst erop filteren. Gegevens en logo's van JustWatch.</div>
  ${list.length?`<div class="svcgrid">${list.map(p=>`<button class="svc${SERV.has(p[0])?' on':''}" data-svc="${p[0]}"><img src="${IMG}w92${p[2]}" alt="">${esc(p[1])}</button>`).join('')}</div>`:`<p class="small">${T.key?(navigator.onLine?'Diensten laden…':'Verbind met internet om je diensten te kiezen.'):'Koppel eerst TMDB.'}</p>`}
  <div class="acts"><button class="btn pri" data-act="back">Klaar</button></div>`);
}
async function exportBackup(){
  const data={app:'KijkBoek',versie:2,gemaakt:new Date().toISOString(),films:[...S.docs.values()],lijsten:LISTS,diensten:[...SERV],mensen:LIKES};
  const name='kijkboek-backup-'+today()+'.json';
  const blob=new Blob([JSON.stringify(data,null,1)],{type:'application/json'});
  let file=null;try{file=new File([blob],name,{type:'application/json'})}catch(e){}
  try{
    if(file&&navigator.canShare&&navigator.canShare({files:[file]}))await navigator.share({files:[file],title:APP_NAME+' backup'});
    else{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500)}
    localStorage.setItem('kb-lastBackup',Date.now());toast('Backup gemaakt');
  }catch(e){toast(e&&e.name==='AbortError'?'Backup niet bewaard':'Backup maken is niet gelukt')}
  if(stack.length&&topS().k==='settings')drawTop();
  render();
}
function validDoc(x){return x&&typeof x==='object'&&(typeof x.id==='number'||typeof x.id==='string')&&typeof x.t==='string'}
function cleanDoc(x){
  const id=typeof x.id==='string'&&/^\d+$/.test(x.id)?+x.id:x.id;
  const logs=Array.isArray(x.logs)?x.logs.filter(l=>l&&typeof l==='object').map(l=>({d:/^\d{4}-\d\d-\d\d$/.test(l.d)?l.d:l.d===''?'':today(),r:+l.r>0?toStep(+l.r):null,rev:String(l.rev||'').slice(0,1000),at:l.at||0})):[];
  const rating=x.rating?toStep(x.rating):null;
  const o={key:keyOf(id),id,t:x.t.slice(0,300),custom:!!x.custom,rating,watch:!!x.watch,watchAt:x.watchAt||(x.watch?x.upd||Date.now():undefined),logs,upd:x.upd||Date.now()};
  if(x.fav)o.fav=+x.fav||Date.now();
  return o;
}
async function importBackup(file){
  let data;
  try{data=JSON.parse(await file.text())}catch(e){toast('Dit bestand is geen '+APP_NAME+'-backup');return}
  const list=(Array.isArray(data)?data:data&&(data.films||data.items||data.docs))||[];
  const ok=Array.isArray(list)?list.filter(validDoc).map(cleanDoc):[];
  const ls=data&&Array.isArray(data.lijsten)?data.lijsten.filter(l=>l&&l.id&&l.name&&Array.isArray(l.items)):[];
  if(!ok.length&&!ls.length){toast('Geen films gevonden in dit bestand');return}
  const write=[];let added=0,updated=0;
  for(const d of ok){const ex=S.docs.get(d.key);if(!ex){added++;write.push(d)}else if((d.upd||0)>(ex.upd||0)){updated++;write.push(d)}}
  try{await Store.putMany(write);write.forEach(d=>S.docs.set(d.key,d));askPersist()}catch(e){toast('Terugzetten is niet gelukt');return}
  const fromLists=mergeLists(ls);
  if(!SERV.size&&data&&Array.isArray(data.diensten)){SERV=new Set(data.diensten.filter(Number.isFinite));saveServ()}
  if(data&&Array.isArray(data.mensen)){data.mensen.forEach(p=>{if(p&&Number.isFinite(p.id)&&p.name&&!LIKES.some(x=>x.id===p.id))LIKES.push({id:p.id,name:String(p.name).slice(0,200),ph:String(p.ph||''),at:p.at||0})});saveLikes()}
  toast(`${added} films toegevoegd${updated?', '+updated+' bijgewerkt':''}${fromLists?', '+fromLists+(fromLists===1?' lijst':' lijsten')+' teruggezet':''}`);
  wantAllDocs();render();if(stack.length&&topS().k==='settings')drawTop();
}

/* --- overstappen van Letterboxd --- */
// Leest de Letterboxd-export (ZIP of losse CSV-bestanden). Elke kijkbeurt komt op de echte kijkdatum
// uit diary.csv, met het cijfer, de review en 'herkeken' zoals op Letterboxd. Films die wel als gezien
// of beoordeeld staan maar niet in het dagboek, krijgen één kijkbeurt op de datum uit Letterboxd.
function parseCSV(text){
  const rows=[];let row=[],f='',q=false;
  text=String(text).replace(/^﻿/,'');
  for(let i=0;i<text.length;i++){const c=text[i];
    if(q){if(c==='"'){if(text[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
    else if(c==='"')q=true;
    else if(c===','){row.push(f);f=''}
    else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(f);rows.push(row);row=[];f=''}
    else f+=c}
  if(f||row.length){row.push(f);rows.push(row)}
  const head=(rows.shift()||[]).map(h=>h.trim());
  return rows.filter(r=>r.length>1||r[0]).map(r=>Object.fromEntries(head.map((h,i)=>[h,r[i]??''])));
}
async function unzipCsv(buf){
  const dv=new DataView(buf),u8=new Uint8Array(buf),out={};
  let e=u8.length-22;while(e>=0&&dv.getUint32(e,true)!==0x06054b50)e--;
  if(e<0)throw new Error('zip');
  const n=dv.getUint16(e+10,true);let p=dv.getUint32(e+16,true);
  for(let k=0;k<n;k++){
    if(dv.getUint32(p,true)!==0x02014b50)break;
    const meth=dv.getUint16(p+10,true),csize=dv.getUint32(p+20,true),nl=dv.getUint16(p+28,true),xl=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),lo=dv.getUint32(p+42,true);
    const name=new TextDecoder().decode(u8.subarray(p+46,p+46+nl));p+=46+nl+xl+cl;
    if(!/\.csv$/i.test(name))continue;
    const ln=dv.getUint16(lo+26,true),lx=dv.getUint16(lo+28,true),st=lo+30+ln+lx,data=u8.subarray(st,st+csize);
    let bytes;
    if(meth===0)bytes=data;
    else if(meth===8){if(typeof DecompressionStream!=='function')throw new Error('inflate');
      bytes=new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())}
    else continue;
    out[name]=new TextDecoder().decode(bytes);
  }
  return out;
}
const LB={busy:false,done:0,total:0,res:null};
function drawLB(){
  const r=LB.res;
  if(!r){openSheet(`<h3 class="mq">Letterboxd importeren</h3><div class="sub" id="lbprog">${LB.total?`Films koppelen: ${LB.done} van ${LB.total}`:'Bestanden lezen…'}</div><p class="small">Laat de app open tot dit klaar is.</p>`);return}
  openSheet(`<h3 class="mq">Import klaar</h3><div class="sub">Je Letterboxd-gegevens staan nu in ${APP_NAME}.</div>
  <div style="margin-top:14px">
  <div class="kv"><span>Films gezien</span><b>${r.films}</b></div>
  <div class="kv"><span>Kijkbeurten</span><b>${r.logs}</b></div>
  ${r.from?`<div class="kv"><span>Periode</span><b>${r.from===r.to?r.from:r.from+' tot '+r.to}</b></div>`:''}
  <div class="kv"><span>Met review</span><b>${r.revs}</b></div>
  <div class="kv"><span>Op kijklijst</span><b>${r.watch}</b></div>
  </div>
  ${r.own?`<p class="small">${r.own} ${r.own===1?'film stond':'films stonden'} niet in de filmlijst. ${r.own===1?'Die staat':'Die staan'} erin als eigen film.</p>`:''}
  <div class="acts"><button class="btn pri" data-act="close">Klaar</button></div>`);
}
async function importLetterboxd(fileList){
  if(LB.busy){toast('Er loopt al een import');return}
  LB.busy=true;LB.done=0;LB.total=0;LB.res=null;show({k:'lb'},{fresh:true});
  try{
    const files={};
    for(const f of fileList){
      if(/\.zip$/i.test(f.name)||f.type.includes('zip')){
        let all;try{all=await unzipCsv(await f.arrayBuffer())}catch(e){toast(e.message==='inflate'?'Pak het ZIP-bestand eerst uit en kies de CSV-bestanden':'Dit ZIP-bestand kan ik niet lezen');closeSheet();return}
        for(const n in all){const parts=n.split('/'),base=parts.pop().toLowerCase();if(parts.some(x=>/^(lists|likes|deleted|orphaned)$/i.test(x)))continue;files[base]=all[n]}
      }else if(/\.csv$/i.test(f.name))files[f.name.toLowerCase().replace(/ ?\(\d+\)(?=\.csv$)/,'')]=await f.text();
    }
    const get=n=>files[n]?parseCSV(files[n]):[];
    const diary=get('diary.csv'),ratings=get('ratings.csv'),watched=get('watched.csv'),reviews=get('reviews.csv'),wl=get('watchlist.csv');
    if(!diary.length&&!ratings.length&&!watched.length&&!wl.length){toast('Geen Letterboxd-gegevens gevonden. Kies het ZIP-bestand of diary.csv.');closeSheet();return}
    const F=new Map(),K=r=>norm(r.Name)+'|'+(r.Year||'');
    const film=r=>{const k=K(r);let x=F.get(k);if(!x){x={name:String(r.Name||'').trim(),year:String(r.Year||'').trim(),logs:[],rating:null,seen:false,wl:0};F.set(k,x)}return x};
    const stars=v=>{const n=parseFloat(String(v||'').replace(',','.'));return n>0?toStep(n*20):null};
    const okD=v=>/^\d{4}-\d\d-\d\d$/.test(String(v||'').trim())?String(v).trim():'';
    const atOf=(v,i)=>(Date.parse(okD(v)||'2000-01-01')||0)+i;
    diary.forEach((r,i)=>{if(!r.Name)return;const d=okD(r['Watched Date'])||okD(r.Date);if(!d)return;film(r).logs.push({d,r:stars(r.Rating),rev:'',at:atOf(r.Date,i)})});
    reviews.forEach((r,i)=>{if(!r.Name)return;const x=film(r),d=okD(r['Watched Date']),txt=String(r.Review||'').trim();if(!txt)return;
      let l=d?x.logs.find(o=>o.d===d&&!o.rev):null;
      if(!l&&!d&&x.logs.length)l=[...x.logs].sort(byDate)[x.logs.length-1];
      if(!l){const dd=d||okD(r.Date);if(!dd)return;l={d:dd,r:stars(r.Rating),rev:'',at:atOf(r.Date,1e6+i)};x.logs.push(l)}
      l.rev=txt.slice(0,1000)});
    ratings.forEach(r=>{if(!r.Name)return;const x=film(r);x.rating=stars(r.Rating);x.rd=okD(r.Date)});
    watched.forEach(r=>{if(!r.Name)return;const x=film(r);x.seen=true;x.wd=okD(r.Date)});
    wl.forEach(r=>{if(!r.Name)return;film(r).wl=Date.parse(okD(r.Date))||Date.now()});
    let n=0;
    for(const x of F.values()){
      if(!x.logs.length&&(x.seen||x.rating)){const d=x.wd||x.rd;if(d)x.logs.push({d,r:x.rating,rev:'',at:atOf(d,2e6+n++)})}
      if(x.logs.length&&x.rating){x.logs.sort(byDate);x.logs[x.logs.length-1].r=x.rating}   // je huidige cijfer op Letterboxd
    }
    if(!S.films.length&&S.filmsState==='laden')await new Promise(res=>{const t=setInterval(()=>{if(S.filmsState!=='laden'){clearInterval(t);res()}},200)});
    const list=[...F.values()].filter(x=>x.name);
    LB.total=list.length;if(topS()&&topS().k==='lb')drawTop();
    const useT=T.key&&!T.bad&&navigator.onLine;let base=Date.now();
    const match=async x=>{
      let id=null;
      if(useT&&!T.bad){
        try{
          const q={query:x.name,include_adult:'false',language:'en-US'};
          let r=x.year?((await tmdb('/search/movie',{...q,primary_release_year:x.year})).results||[]):[];
          if(!r.length)r=((await tmdb('/search/movie',q)).results||[]).filter(m=>!x.year||Math.abs(+(m.release_date||'0').slice(0,4)-+x.year)<=1);
          const m=r.find(m=>norm(m.title)===norm(x.name)||norm(m.original_title)===norm(x.name))||r[0];
          if(m){id=m.id;if(!META.has(m.id))META.set(m.id,metaOf(m))}
        }catch(e){if(e.auth)keyBad()}
      }
      if(id==null){const i=S.N.indexOf(norm(x.name));if(i>=0)id=S.films[i].id}
      x.id=id;LB.done++;
      const pe=$('#lbprog');if(pe)pe.textContent=`Films koppelen: ${LB.done} van ${LB.total}`;
    };
    let qi=0;await Promise.all(Array.from({length:useT?6:1},async()=>{while(qi<list.length)await match(list[qi++])}));
    const out=new Map();let own=0;
    for(const x of list){
      const custom=x.id==null;if(custom){own++;x.id=base++}
      const key=keyOf(x.id);
      let d=out.get(key);
      if(!d){const ex=S.docs.get(key);d=ex?JSON.parse(JSON.stringify(ex)):{key,id:x.id,t:x.name,custom,rating:null,watch:false,logs:[]};out.set(key,d)}
      for(const l of x.logs){const same=d.logs.find(o=>o.d===l.d);if(same){if(l.r)same.r=l.r;if(l.rev)same.rev=l.rev}else d.logs.push({d:l.d,r:l.r,rev:l.rev,at:l.at})}
      if(d.logs.length){d.watch=false;delete d.watchAt}else if(x.wl){d.watch=true;d.watchAt=d.watchAt||x.wl}
      recompute(d);d.upd=Date.now();
    }
    const docs=[...out.values()].filter(d=>d.logs.length||d.watch);
    try{await Store.putMany(docs);docs.forEach(d=>S.docs.set(d.key,d));askPersist()}catch(e){toast('Importeren is niet gelukt');closeSheet();return}
    const lg=list.flatMap(x=>x.logs).map(l=>l.d).sort();
    LB.res={films:docs.filter(d=>d.logs.length).length,logs:lg.length,from:(lg[0]||'').slice(0,4),to:(lg[lg.length-1]||'').slice(0,4),
      revs:list.reduce((s,x)=>s+x.logs.filter(l=>l.rev).length,0),watch:docs.filter(d=>d.watch).length,own};
    S.ver++;wantAllDocs();render();
    if(topS()&&topS().k==='lb')drawTop();else toast(`${LB.res.films} films uit Letterboxd geïmporteerd`);
  }finally{LB.busy=false}
}

/* --- reviews van TMDB-gebruikers (Engels, zonder cijfers) --- */
const REV=new Map();   // film-id -> {items,page,pages,total,busy,err}
function revText(t){
  // TMDB-reviews bevatten soms wat opmaak: tags weghalen, alinea's houden
  const div=document.createElement('div');div.innerHTML=String(t||'').replace(/<br\s*\/?>/gi,'\n');
  return div.textContent.replace(/\r/g,'').replace(/\n{3,}/g,'\n\n').trim();
}
async function loadReviews(id,page){
  const st=REV.get(id)||{items:[],page:0,pages:1,total:0};st.busy=true;st.err=false;REV.set(id,st);
  try{const j=await tmdb(`/movie/${id}/reviews`,{language:'en-US',page});
    st.items.push(...(j.results||[]).map(r=>({a:(r.author_details&&r.author_details.name)||r.author||(r.author_details&&r.author_details.username)||'Onbekend',
      u:(r.author_details&&r.author_details.username)||'',d:(r.created_at||'').slice(0,10),c:revText(r.content),url:r.url||''})).filter(r=>r.c));
    st.page=j.page||page;st.pages=j.total_pages||1;st.total=j.total_results||st.items.length;
  }catch(e){st.err=true;if(e.auth)keyBad()}
  st.busy=false;
  const t=topS();if(t&&t.k==='reviews'&&t.id===id)drawTop();
}
function moreReviews(id){const st=REV.get(id);if(!st||st.busy||st.page>=st.pages)return;loadReviews(id,st.page+1);const b=$('#revmore');if(b){b.textContent='Laden…';b.disabled=true}}
function drawReviews(desc){
  const id=desc.id,st=REV.get(id);
  if(!st){loadReviews(id,1)}
  const head=`<h3 class="mq">Reviews</h3><div class="sub">${esc(desc.t)}${st&&st.total?` · ${st.total} ${st.total===1?'review':'reviews'} van TMDB-gebruikers`:''}</div>`;
  if(!st||(st.busy&&!st.items.length)){desc.wasLoading=true;openSheet(head+'<div class="revs">'+'<div class="rsk"><i></i><i></i><i style="width:92%"></i><i style="width:70%"></i></div>'.repeat(3)+'</div>',true);return}
  if(st.err&&!st.items.length){openSheet(head+'<div class="empty"><b>Reviews konden niet laden</b>Controleer je internetverbinding en probeer het opnieuw.</div>',true);return}
  if(!st.items.length){openSheet(head+'<div class="empty"><b>Nog geen reviews</b>Niemand heeft op TMDB een review over deze film geschreven.</div>',true);return}
  const fade=desc.wasLoading;desc.wasLoading=false;
  openSheet(head+`<div class="revs${fade?' fade':''}">${st.items.map((r,i)=>{const op=st.open&&st.open.has(i);return `<article class="rev${op?' open':''}" data-i="${i}"><div class="rh"><b>${esc(r.a)}</b><small>${r.d?fmtDate(r.d):''}</small></div>
    <p class="rt" lang="en">${esc(r.c)}</p>${op?'':'<button class="linkbtn" data-act="revopen">Lees verder</button>'}${r.url?`<a class="linkbtn rl" href="${esc(r.url)}" target="_blank" rel="noopener">Op TMDB</a>`:''}</article>`}).join('')}</div>
    ${st.page<st.pages?`<button class="more" id="revmore" data-act="revmore" data-id="${id}">Meer reviews</button>`:''}
    <p class="small">Reviews van gebruikers van TMDB, in het Engels. Cijfers laten we weg.</p>`,true);
  // "Lees verder" alleen tonen als de tekst echt is ingekort
  requestAnimationFrame(()=>document.querySelectorAll('#panel .rev').forEach(r=>{const p=r.querySelector('.rt'),b=r.querySelector('[data-act=revopen]');if(p&&b&&p.scrollHeight<=p.clientHeight+2)b.remove()}));
}

/* --- deelkaartje --- */
function wrapText(x,text,maxW,maxLines){
  const words=String(text).split(/\s+/);const lines=[];let line='';
  for(const w of words){const t=line?line+' '+w:w;if(x.measureText(t).width>maxW&&line){lines.push(line);line=w;if(lines.length===maxLines)break}else line=t}
  if(lines.length<maxLines&&line)lines.push(line);
  else if(lines.length===maxLines&&words.join(' ').length>lines.join(' ').length){let l=lines[maxLines-1];while(x.measureText(l+'…').width>maxW&&l.length)l=l.slice(0,-1);lines[maxLines-1]=l.replace(/\s+\S*$/,'')+'…'}
  return lines;
}
async function shareCard(){
  const {f,d}=cur;const l=latest(d);if(!l){toast('Sla eerst een kijkbeurt op');return}
  toast('Deelkaartje maken…');
  const W=1080,H=1920,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d');
  try{await document.fonts.load('800 100px Marquee');await document.fonts.load('700 100px Kop')}catch(e){}
  const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'#16305A');g.addColorStop(.55,'#0D1828');g.addColorStop(1,'#0A1322');x.fillStyle=g;x.fillRect(0,0,W,H);
  const m=META.get(f.id);let img=null;
  if(T.key&&m&&m.p){try{const r=await fetch(IMG+'w780'+m.p+'?kaart=1',{mode:'cors'});if(r.ok)img=await createImageBitmap(await r.blob())}catch(e){img=null}}
  const pw=600,ph=900,px=(W-pw)/2,py=150;
  x.save();x.shadowColor='rgba(0,0,0,.55)';x.shadowBlur=60;x.shadowOffsetY=24;
  x.beginPath();x.roundRect?x.roundRect(px,py,pw,ph,28):x.rect(px,py,pw,ph);x.fillStyle='#1A2C48';x.fill();x.restore();
  x.save();x.beginPath();x.roundRect?x.roundRect(px,py,pw,ph,28):x.rect(px,py,pw,ph);x.clip();
  if(img)x.drawImage(img,px,py,pw,ph);else{x.fillStyle='#E8EEF7';x.font='700 70px Kop, serif';x.textAlign='center';wrapText(x,f.t,pw-80,5).forEach((ln,i)=>x.fillText(ln,W/2,py+300+i*92))}
  x.restore();
  let y=py+ph+130;x.textAlign='center';x.fillStyle='#E8EEF7';x.font='700 76px Kop, serif';
  wrapText(x,f.t,940,2).forEach(ln=>{x.fillText(ln,W/2,y);y+=96});
  const sub=[m&&m.y,m&&m.dir&&m.dir[0]&&m.dir[0][1]].filter(Boolean).join('  ·  ');
  if(sub){x.font='500 38px -apple-system, system-ui, sans-serif';x.fillStyle='#8A9DB8';x.fillText(sub,W/2,y-20);y+=40}
  if(l.r){x.font='800 230px Marquee, sans-serif';x.fillStyle=colorOf(l.r);const tx=fmtR(l.r),tw=x.measureText(tx).width,ss=150,gap=24,x0=W/2-(ss+gap+tw)/2;
    x.save();x.translate(x0,y+190-ss*0.86);x.scale(ss/24,ss/24);x.fill(new Path2D(STAR_P));x.restore();
    x.textAlign='left';x.fillText(tx,x0+ss+gap,y+190);x.textAlign='center';y+=240}
  if(l.rev){x.font='400 40px -apple-system, system-ui, sans-serif';x.fillStyle='#C9D4E3';const lines=wrapText(x,'“'+l.rev+'”',900,Math.max(1,Math.min(4,Math.floor((H-200-y)/54))));lines.forEach(ln=>{x.fillText(ln,W/2,y+30);y+=54})}
  x.font='500 34px -apple-system, system-ui, sans-serif';x.fillStyle='#8A9DB8';if(l.d)x.fillText('Gezien op '+fmtDate(l.d),W/2,H-150);
  x.font='700 48px Kop, serif';x.fillStyle='#4C9DFF';x.fillText(APP_NAME,W/2,H-80);
  let blob;try{blob=await new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(new Error('leeg')),'image/png'))}catch(e){toast('Deelkaartje maken is niet gelukt');return}
  const name='kijkboek-'+norm(f.t).replace(/ /g,'-').slice(0,40)+'.png';
  const file=new File([blob],name,{type:'image/png'});
  try{
    if(navigator.canShare&&navigator.canShare({files:[file]}))await navigator.share({files:[file]});
    else{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500)}
    toast('Deelkaartje klaar');
  }catch(e){if(!(e&&e.name==='AbortError'))toast('Delen is niet gelukt')}
  window.__lastCard=blob;
}

function drawPeople(desc){
  const k=desc.kind||'dir',min=desc.min||2;
  const all=peopleStats(k,min,100000);
  openSheet(`<h3 class="mq">Regisseurs en acteurs</h3><div class="sub">Gesorteerd op je gemiddelde cijfer voor hun films.</div>
  <div class="seg" style="margin-top:14px">${[['dir','Regisseurs'],['cast','Acteurs']].map(([v,l])=>`<button data-pk="${v}" class="${k===v?'on':''}">${l}</button>`).join('')}</div>
  <div class="tools2" style="margin-top:10px">${[1,2,3].map(n=>`<button class="pill${min===n?' on':''}" data-pmin="${n}">${n===1?'Alle':n+'+ films'}</button>`).join('')}</div>
  ${all.length?`<ul class="people">${all.map((e,i)=>personRow(e,(i+1)+'. '+e.n+' '+(e.n===1?'film':'films'))).join('')}</ul>`:`<p class="small">Nog niemand met ${min} of meer films.</p>`}`);
}
const DRAW={reviews:drawReviews,lb:drawLB,ylog:drawYLog,fcats:drawFCats,fpick:drawFPick,people:drawPeople,film:drawFilm,person:drawPerson,settings:drawSettings,wrapped:drawWrapped,services:drawServices,add:drawAdd,talent:drawTalent,chat:drawChat,lpick:drawLPick,list:drawList,lmake:drawLMake};

/* ============ meldingen ============ */
let tt=0;
function toast(msg){const t=$('#toast');t.classList.toggle('attop',$('#sheet').classList.contains('open'));if(!t.classList.contains('attop'))hideSaveBar();t.textContent=msg;t.classList.add('show');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('show'),2600)}

/* ============ invoer ============ */
let lastPick=null,lastSug=null,sugBusy=false;const sugTotal={};
S.sugMine=localStorage.getItem('kb-sugmine')==='1';
async function suggest(){
  if(!T.key||T.bad){show({k:'settings'},{fresh:true});toast('Koppel eerst je TMDB-sleutel');return}
  if(!navigator.onLine){toast('Voor een aanrader heb je internet nodig');return}
  if(sugBusy)return;sugBusy=true;
  const btn=$('.suggest');if(btn)btn.setAttribute('aria-busy','true');
  const mine=S.sugMine&&SERV.size>0;
  const base={language:'en-US',include_adult:'false',include_video:'false','vote_average.gte':'6','vote_average.lte':'10','vote_count.gte':'300',sort_by:'popularity.desc'};
  if(mine)Object.assign(base,{watch_region:'NL',with_watch_providers:[...SERV].join('|'),with_watch_monetization_types:'flatrate|free|ads'});
  const k=mine?'mijn:'+[...SERV].sort().join(','):'alle';
  const seen=id=>{const d=S.docs.get(keyOf(id));return d&&d.logs.length};
  try{
    for(let tries=0;tries<4;tries++){
      if(!sugTotal[k]){const j=await tmdb('/discover/movie',{...base,page:1});sugTotal[k]=Math.max(1,Math.min(j.total_pages||1,300))}
      const page=1+Math.floor(Math.random()*sugTotal[k]);
      const j=await tmdb('/discover/movie',{...base,page});
      const cand=(j.results||[]).filter(r=>(r.vote_average||0)>=6&&!seen(r.id)&&r.id!==lastSug);
      if(cand.length){
        const r=cand[Math.floor(Math.random()*cand.length)],m=metaOf(r);
        const old=META.get(r.id);META.set(r.id,old?{...old,va:m.va,vc:m.vc}:m);lastSug=r.id;
        const replace=!$('#sheet').hidden&&stack.length&&topS().k==='film'&&topS().cur.pick==='suggest';
        openFilm(r.id,{pick:'suggest',replace,fresh:!replace});return;
      }
    }
    toast(mine?'Niets gevonden op je diensten. Zet het filter uit en probeer opnieuw.':'Geen film gevonden. Probeer het nog eens.');
  }catch(e){if(e.auth)keyBad();else toast('Een aanrader ophalen lukt nu niet. Probeer het later opnieuw.')}
  finally{sugBusy=false;const b=$('.suggest');if(b)b.removeAttribute('aria-busy')}
}
function pickRandom(){
  const pool=watchPool();
  if(!pool.length){toast(S.onMine?'Niets van je kijklijst staat op je diensten':'Je kijklijst is leeg');return}
  let p=pool[Math.floor(Math.random()*pool.length)];
  if(pool.length>1)while(p.id===lastPick)p=pool[Math.floor(Math.random()*pool.length)];
  lastPick=p.id;
  const replace=!$('#sheet').hidden&&stack.length&&topS().k==='film'&&topS().cur.pick==='watch';
  openFilm(p.id,{pick:'watch',replace,fresh:!replace});
}
document.addEventListener('click',async e=>{
  const b=e.target.closest('button,[data-act]');if(!b)return;
  if(b.tagName==='A')return;
  const act0=b.dataset.act;
  if(b.dataset.tab){if(b.dataset.tab==='clips'&&!CLIPS_AAN)return;if(b.dataset.tab==='kijk'&&S.tab!=='kijk')S.kijkFrom=S.tab==='cijfers'?'cijfers':'browse';if(S.tab!==b.dataset.tab){S.tab=b.dataset.tab;S.limit=50;render(false);$('#scroller').scrollTo(0,0)}else{render(false);$('#scroller').scrollTo({top:0,behavior:'smooth'})}return}
  if(b.dataset.rwadd){Reels.watch(b);return}
  if(b.dataset.soc){S.soc=b.dataset.soc;buildTab('sociaal');return}
  if(b.dataset.chat!==undefined){show({k:'chat',i:+b.dataset.chat});return}
  if(b.dataset.dgen!==undefined){const g=+b.dataset.dgen;if(g===DISC.g)return;DISC.g=g;DISC.items=[];DISC.page=0;DISC.pages=1;discLoad(false);buildTab('ontdek');return}
  if(b.dataset.lpick){hideSaveBar();openLPick(+b.dataset.lpick||b.dataset.lpick);return}
  if(b.dataset.list){show({k:'list',lid:b.dataset.list});return}
  if(b.dataset.ltog){const L=listOf(b.dataset.ltog),desc=topS();if(!L||!desc)return;const was=inList(L,desc.id);
    if(listToggle(L,desc.id))toast(was?`Uit “${L.name}” gehaald`:`Toegevoegd aan “${L.name}”`);keepTop();return}
  if(b.dataset.lrm){const desc=topS(),L=desc&&listOf(desc.lid);if(!L)return;const id=+b.dataset.lrm||b.dataset.lrm;listToggle(L,id);if(!L.items.length)desc.edit=false;keepTop();return}
  if(act0==='rsound'){Reels.toggleSound();return}
  if(act0==='rtap'){Reels.tap();return}
  if(act0==='rfull'){Reels.enterFull();return}
  if(act0==='rfullx'){Reels.exitFull();return}
  if(b.dataset.open){openFilm(+b.dataset.open||b.dataset.open);return}
  if(b.dataset.person){openPerson(+b.dataset.person,b.dataset.pname||'');return}
  if(b.dataset.sort){S.sort=b.dataset.sort;render();return}
  if(b.dataset.cv){if(S.cv!==b.dataset.cv){S.cv=b.dataset.cv;render();$('#scroller').scrollTo(0,0)}return}
  if(b.dataset.cpk){S.cpk=b.dataset.cpk;render();return}
  if(b.dataset.cpmin){S.cpmin=+b.dataset.cpmin;render();return}
  if(b.dataset.pk||b.dataset.pmin){const d=topS();if(b.dataset.pk)d.kind=b.dataset.pk;if(b.dataset.pmin)d.min=+b.dataset.pmin;drawTop();$('#panel').scrollTop=0;return}
  if(b.dataset.wrapped){show({k:'wrapped',y:b.dataset.wrapped});return}
  if(b.dataset.ylog){show({k:'ylog',y:b.dataset.ylog});return}
  if(b.dataset.fcat){const k=b.dataset.fcat,inSheet=!$('#sheet').hidden;
    if(TOGGLES[k]){const [fk,fv]=TOGGLES[k];setF(fk,S.flt[fk]===fv?null:fv);if(inSheet)closeSheet();brChanged();return}
    show({k:'fpick',cat:k});return}
  if(b.dataset.kp){const p=(S.kp||[])[+b.dataset.kp];if(p){S.flt=JSON.parse(JSON.stringify(p.f));brChanged()}return}
  if(b.dataset.qg){S.flt={genres:[+b.dataset.qg]};brChanged();return}
  if(b.dataset.qt){const v=b.dataset.qt;S.flt=/^\d+$/.test(v)?{decade:+v}:{time:v};brChanged();return}
  if(b.dataset.qr){S.flt={runtime:b.dataset.qr};brChanged();return}
  if(b.dataset.qs){S.flt={serv:true};brChanged();return}
  if(b.dataset.fset){const [k,v]=b.dataset.fset.split('|');const val=k==='year'||k==='decade'?+v:v;setF(k,String(S.flt[k])===String(val)?null:val);closeSheet();brChanged();return}
  if(b.dataset.fgen){const id=+b.dataset.fgen,g=S.flt.genres||[];setF('genres',g.includes(id)?g.filter(x=>x!==id):[...g,id]);const y=$('#panel').scrollTop;drawTop();$('#panel').scrollTop=y;brChanged();return}
  if(b.dataset.frm){removeF(b.dataset.frm);if(!$('#sheet').hidden)closeSheet();brChanged();return}
  if(b.dataset.fpick){const [k,id,...rest]=b.dataset.fpick.split('|');const name=rest.join('|');setF(k,{id:+id,name});closeSheet();brChanged();return}
  if(b.dataset.fpre){const [k,q,l]=b.dataset.fpre.split('|');b.disabled=true;
    try{let id=null;if(k==='theme')id=await resolveId('keyword',q);else if(k==='studio')id=await resolveId('company',q);else if(k==='coll')id=await resolveId('collection',q);
      if(!id){toast('Niet gevonden bij TMDB');b.disabled=false;return}setF(k,{id,name:l});closeSheet();brChanged()}
    catch(e){toast(navigator.onLine?'Dat lukte niet. Probeer het opnieuw.':'Je hebt internet nodig om te bladeren.');b.disabled=false}
    return}
  if(b.dataset.svc){const id=+b.dataset.svc;SERV.has(id)?SERV.delete(id):SERV.add(id);saveServ();b.classList.toggle('on');render();return}
  if(b.dataset.wadd){const id=+b.dataset.wadd;const f=filmOf(id);const d=docFor(f);d.watch=!d.watch;d.watchAt=d.watch?Date.now():undefined;
    if(await saveDoc(d)){watchMsg(d);b.classList.toggle('on',d.watch);b.innerHTML=svg(d.watch?'check':'plus',2.4);if(S.tab!=='zoek'&&S.tab!=='browse')render()}return}
  const act=b.dataset.act;
  if(act==='close'){closeSheet();return}
  if(act==='back'){back();return}
  if(act==='talent'){show({k:'talent'});return}
  if(act==='swipe'){swOpen();return}
  if(act==='swclose'){swClose();return}
  if(act==='swundo'){swUndo();return}
  if(act==='swno'){swGo('no');return}
  if(act==='swseen'){swGo('seen');return}
  if(act==='swwant'){swGo('want');return}
  if(act==='swretry'){SW.err='';swFill();return}
  if(act==='plike'){const t=topS();if(!t||t.k!=='person')return;const on=likeToggle(t);keepTop();if(S.tab==='cijfers')render(false);toast(on?t.name+' staat nu bij je favoriete makers':'Uit je favoriete makers gehaald');return}
  if(act==='invite'){if(navigator.share)navigator.share({title:APP_NAME,text:'Houd samen met mij je films bij in '+APP_NAME,url:location.origin+location.pathname}).catch(()=>{});else toast('Uitnodigen kan binnenkort');return}
  if(act==='dmore'){discLoad(true);b.textContent='Laden…';b.disabled=true;return}
  if(act==='dretry'){discLoad(false);buildTab('ontdek');return}
  if(act==='lpick'&&cur){openLPick(cur.f.id);return}
  if(act==='lmake'){show({k:'lmake'});return}
  if(act==='lnew'){show({k:'lmake',id:topS().id});return}
  if(act==='lsave'){listSave();return}
  if(act==='lren'){const t=topS();t.ren=!t.ren;t.confirm=false;keepTop();if(t.ren)focusLn();return}
  if(act==='ledit'){const t=topS();t.edit=!t.edit;t.confirm=false;keepTop();return}
  if(act==='ldel'){const t=topS(),L=listOf(t.lid);if(!L)return;
    if(!t.confirm){t.confirm=true;keepTop();return}
    LISTS=LISTS.filter(x=>x!==L);saveLists();touchLists();toast(`Lijst “${L.name}” verwijderd`);back();return}
  if(act==='more'){S.limit+=50;renderResults();return}
  if(act==='fcats'){show({k:'fcats'});return}
  if(act==='fclear'){S.flt={};brChanged();return}
  if(act==='fhome'){S.flt={};S.q='';onl={q:'',res:[]};S.limit=50;const q=$('#q');if(q)q.value='';brChanged();return}
  if(act==='brmore'){brLoad(true);return}
  if(act==='bretry'){BR.key='';brChanged();return}
  if(act==='add'){show({k:'add'});return}
  if(act==='addsave'){addSave();return}
  if(act==='clearq'){S.q='';onl={q:'',res:[]};S.limit=50;$('#q').value='';renderResults();$('#q').focus();return}
  if(act==='settings'){show({k:'settings'},{fresh:true});return}
  if(act==='services'){show({k:'services'});return}
  if(act==='export'){exportBackup();return}
  if(act==='lbimport'){$('#lbfile').value='';$('#lbfile').click();return}
  if(act==='import'){$('#file').value='';$('#file').click();return}
  if(act==='pick'){pickRandom();return}
  if(act==='people'){show({k:'people',kind:'dir',min:2});return}
  if(act==='suggest'){suggest();return}
  if(act==='sugmine'){S.sugMine=!S.sugMine;localStorage.setItem('kb-sugmine',S.sugMine?'1':'0');suggest();return}
  if(act==='onmine'){S.onMine=!S.onMine;render();return}
  if(act==='ovmore'){const o=$('#ov');if(o)o.classList.remove('clamp');b.remove();return}
  if(act==='keysave'){
    const k=$('#tk').value.trim();if(!/^[0-9a-f]{32}$/i.test(k)){toast('Plak de API Key van 32 tekens');return}
    const old=T.key;T.key=k;T.bad=false;
    try{await tmdb('/configuration');localStorage.setItem('kb-tmdb',k);failed.clear();toast('TMDB gekoppeld');drawTop();render();wantAllDocs()}
    catch(e){T.key=old;toast(e.auth?'Deze sleutel werkt niet':'Geen verbinding met TMDB. Probeer het later opnieuw.')}
    return}
  if(act==='keydel'){localStorage.removeItem('kb-tmdb');T.key='';T.bad=false;onl={q:'',res:[]};drawTop();render();toast('TMDB-sleutel verwijderd');return}
  if(act==='wipe'){
    const dsc=topS();
    if(dsc.confirm){await Store.clear().catch(()=>{});S.docs.clear();LISTS=[];saveLists();render();dsc.confirm=false;drawTop();toast('Alles gewist');return}
    dsc.confirm=true;drawTop();return}
  if(act==='revmore'){moreReviews(+b.dataset.id);return}
  if(act==='revopen'){const r=b.closest('.rev'),t=topS(),st=t&&REV.get(t.id);r.classList.add('open');b.remove();if(st)(st.open||(st.open=new Set())).add(+r.dataset.i);return}
  if(!cur)return;
  const {d}=cur;
  if(act==='share'){shareCard();return}
  if(act==='reviews'){show({k:'reviews',id:cur.f.id,t:cur.f.t});return}
  if(act==='fav'){
    if(!d.fav&&favs().filter(x=>x.id!==d.id).length>=4){toast('Je hebt al 4 favorieten. Haal er eerst een weg.');return}
    d.fav=d.fav?undefined:Date.now();
    if(await saveDoc(d)){toast(d.fav?'Toegevoegd aan je favorieten':'Uit je favorieten gehaald');$('#ftools').innerHTML=toolsHtml();render()}
    return}
  if(act==='save'){
    cur.rt=toStep(cur.rt)||70;
    const entry={d:cur.date||today(),r:cur.rt,rev:cur.rev.trim(),at:Date.now()};
    const wasWatch=d.watch,editing=cur.edit!==null;
    const updating=!editing&&d.logs.length>0&&!cur.rewatch;
    const before=milestones().length;
    if(editing){const o=d.logs[cur.edit];d.logs[cur.edit]={...entry,d:cur.date||(o.d===''?'':entry.d),at:o.at||entry.at}}
    else if(updating){const L=latest(d);L.r=entry.r;L.rev=entry.rev;L.d=cur.date||(L.d===''?'':entry.d)}
    else{d.logs.push(entry);d.watch=false}
    recompute(d);
    if(await saveDoc(d)){
      closeSheet();render();
      const ms=milestones();
      if(updating)toast('Cijfer bijgewerkt');
      else if(!editing&&ms.length>before){const n=ms.find(x=>x.d===entry.d)||ms[0];toast('Mijlpaal: '+n.lbl.charAt(0).toLowerCase()+n.lbl.slice(1))}
      else toast(editing?'Wijziging opgeslagen':wasWatch?'Opgeslagen, en van je kijklijst gehaald':'Opgeslagen in logboek');
    }
    return}
  if(act==='seen'){cur.seen=true;drawKeep();const sb=$('.scorebox');if(sb)sb.scrollIntoView({behavior:'smooth',block:'center'});return}
  if(act==='watch'){
    d.watch=!d.watch;d.watchAt=d.watch?Date.now():undefined;
    if(await saveDoc(d)){render();watchMsg(d);drawKeep()}
    return}
  if(act==='canceledit'){const L=latest(d);cur.edit=null;cur.rt=d.rating||70;cur.rewatch=false;cur.date=L?L.d:today();cur.rev=L?L.rev||'':'';drawFilm();return}
  if(b.dataset.edit!==undefined){
    const i=+b.dataset.edit,l=d.logs[i];cur.edit=i;cur.rt=l.r||70;cur.date=l.d;cur.rev=l.rev||'';cur.confirm=null;drawFilm();$('#panel').scrollTop=0;return}
  if(b.dataset.dl!==undefined){
    const i=+b.dataset.dl;
    if(cur.confirm!=='log'+i){cur.confirm='log'+i;drawKeep();return}
    d.logs.splice(i,1);recompute(d);cur.confirm=null;cur.edit=null;
    if(await saveDoc(d)){render();toast('Kijkbeurt verwijderd');drawKeep()}
    return}
  if(act==='rmfilm'){
    if(cur.confirm!=='film'){cur.confirm='film';drawKeep();return}
    const dd=d;closeSheet();await removeDoc(dd);render();toast('Film verwijderd');return}
});
function drawKeep(){const p=$('#panel'),y=p.scrollTop;drawFilm();p.scrollTop=y}

/* plus/min: tik = 1 stap, vasthouden = doorlopen */
let hold=0,holdT=0;
document.addEventListener('pointerdown',e=>{
  const b=e.target.closest('[data-step]');if(!b||!cur)return;
  e.preventDefault();const dir=+b.dataset.step;
  setRt(cur.rt+dir);const n=$('#num');if(n){n.classList.remove('pop');void n.offsetWidth;n.classList.add('pop')}
  clearTimeout(holdT);clearInterval(hold);
  holdT=setTimeout(()=>{hold=setInterval(()=>{if(cur)setRt(cur.rt+dir)},70)},380);
});
const stopHold=()=>{clearTimeout(holdT);clearInterval(hold)};
['pointerup','pointercancel','pointerleave'].forEach(t=>document.addEventListener(t,stopHold));

let qT=0;
document.addEventListener('input',e=>{
  const el=e.target;
  if(el.id==='q'){S.q=el.value;S.limit=50;cancelAnimationFrame(qT);qT=requestAnimationFrame(renderResults);onlineSearch();return}
  if(el.id==='fq'){const desc=topS();if(!desc||desc.k!=='fpick')return;desc.q=el.value;desc.res=null;const pre=$('#fpre');if(pre)pre.hidden=!!desc.q;
    $('#fres').innerHTML=fresHtml(desc);clearTimeout(fqT);fqT=setTimeout(async()=>{await fSearch(desc);if(topS()===desc){const fr=$('#fres');if(fr)fr.innerHTML=fresHtml(desc)}},350);return}
  if(!cur)return;
  if(el.id==='rng')setRt(+el.value,'rng');
  else if(el.id==='rwt'){cur.rewatch=el.checked;const L=latest(cur.d);
    if(cur.rewatch){cur.date=today();cur.rev=''}else if(L){cur.date=L.d;cur.rev=L.rev||''}
    drawKeep()}
  else if(el.id==='dt')cur.date=el.value;
  else if(el.id==='rev')cur.rev=el.value;
});
document.addEventListener('focusout',e=>{if(e.target.id==='num'&&cur)setRt(cur.rt)});
document.addEventListener('focusin',e=>{if(e.target.id==='num')setTimeout(()=>e.target.select(),0)});
document.addEventListener('keydown',e=>{
  if(e.key==='Enter'&&(e.target.id==='q'||e.target.id==='fq'))e.target.blur();
  if(e.key==='Enter'&&e.target.id==='nt'){e.preventDefault();addSave()}
  if(e.key==='Enter'&&e.target.id==='ln'){e.preventDefault();listSave()}
  if(e.key==='Enter'&&e.target.id==='num')e.target.blur();
  if(e.key==='Escape'&&!$('#sheet').hidden)closeSheet();
});
document.addEventListener('change',e=>{if(e.target.id==='onmine'){S.onMine=e.target.checked;render()}});
$('#file').addEventListener('change',e=>{const f=e.target.files&&e.target.files[0];if(f)importBackup(f)});
$('#lbfile').addEventListener('change',e=>{const f=[...(e.target.files||[])];if(f.length)importLetterboxd(f)});

/* sheet omlaag vegen om te sluiten: alleen het venster beweegt, vloeiend, en glijdt bij loslaten verder weg */
(()=>{const p=$('#panel'),sc=$('.scrim');let y0=null,dy=0,drag=false,pts=[],ph=0,raf=0;
  const paint=()=>{raf=0;p.style.transform=`translate3d(0,${dy}px,0)`;sc.style.opacity=String(Math.max(0,1-dy/ph))};
  p.addEventListener('touchstart',e=>{
    if(e.touches.length>1||e.target.closest('input,textarea,.range,.step,.hscroll,.starbox,#srow')){y0=null;return}
    y0=e.touches[0].clientY;dy=0;drag=false;pts=[[performance.now(),y0]];
  },{passive:true});
  p.addEventListener('touchmove',e=>{
    if(y0===null)return;
    const y=e.touches[0].clientY,d=y-y0;
    if(!drag){
      if(d>3&&p.scrollTop<=0){drag=true;y0=y;ph=Math.max(300,p.offsetHeight);p.style.transition='none';sc.style.transition='none'}
      else if(d<-3||p.scrollTop>0){y0=null;return}
      else{if(p.scrollTop<=0&&d>0)e.preventDefault();return}
    }
    e.preventDefault();
    dy=Math.max(0,y-y0);
    const now=performance.now();pts.push([now,y]);while(pts.length>2&&now-pts[0][0]>100)pts.shift();
    if(!raf)raf=requestAnimationFrame(paint);
  },{passive:false});
  const end=()=>{
    if(y0===null||!drag){y0=null;drag=false;return}
    y0=null;drag=false;if(raf){cancelAnimationFrame(raf);paint()}
    const a=pts[0],z=pts[pts.length-1],vel=(z[1]-a[1])/Math.max(16,z[0]-a[0]);
    if(dy>110||(vel>.35&&dy>24)){
      // glijdt weg met ongeveer de snelheid van je vinger
      const ms=Math.round(Math.min(340,Math.max(180,(ph-dy)/Math.max(vel,.9))));
      p.style.transition=`transform ${ms}ms cubic-bezier(.25,.8,.35,1)`;sc.style.transition=`opacity ${ms}ms ease-out`;closeSheet();
    }else{p.style.transition='transform .36s cubic-bezier(.2,.85,.25,1)';sc.style.transition='';p.style.transform='';sc.style.opacity='';
      setTimeout(()=>{if(!drag)p.style.transition=''},380)}
  };
  p.addEventListener('touchend',end);p.addEventListener('touchcancel',end);
})();

/* ============ offline & updates ============ */
function showUpdate(reg){
  if($('.update'))return;
  const u=document.createElement('div');u.className='update';
  u.innerHTML='<span>Er is een nieuwe versie van '+APP_NAME+'.</span><button>Bijwerken</button>';
  u.querySelector('button').onclick=()=>{window.__upd=true;if(reg.waiting)reg.waiting.postMessage('SKIP_WAITING');else location.reload()};
  document.body.appendChild(u);
}
// service worker alleen in de gebouwde versie, niet tijdens `npm run dev`
if(import.meta.env.PROD&&'serviceWorker' in navigator&&location.protocol!=='file:'){
  navigator.serviceWorker.register('sw.js').then(reg=>{
    if(reg.waiting&&navigator.serviceWorker.controller)showUpdate(reg);
    reg.addEventListener('updatefound',()=>{const w=reg.installing;if(!w)return;
      w.addEventListener('statechange',()=>{if(w.state==='installed'&&navigator.serviceWorker.controller)showUpdate(reg)})});
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')reg.update().catch(()=>{})});
  }).catch(()=>{});
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(window.__upd)location.reload()});
}

/* ============ eenmalig herstel: opnieuw beoordeelde Letterboxd-films (3 december 2026) ============ */
// Kijkbeurten uit de Letterboxd-import herken je aan hun vaste tijdstempel. Heb je zo'n film op 3 december
// opnieuw opgeslagen, dan worden die kijkbeurten samengevoegd: nieuw cijfer en review, oorspronkelijke datum.
async function fixLetterboxdOnce(){
  if(localStorage.getItem('kb-fix-lb1'))return;
  const A=1796256890466,B=1796256890612,isImp=l=>(l.at||0)>=A&&(l.at||0)<=B;
  const changed=[],before=[];
  for(const d of S.docs.values()){
    const imp=d.logs.filter(isImp);if(imp.length!==1)continue;
    const redo=d.logs.filter(l=>!isImp(l)&&l.d==='2026-12-03'&&(l.at||0)>B);if(!redo.length)continue;
    before.push(JSON.parse(JSON.stringify(d)));
    redo.sort((a,b)=>(a.at||0)-(b.at||0));
    const last=redo[redo.length-1];
    const rev=[...redo].reverse().map(l=>l.rev).find(Boolean)||imp[0].rev||'';
    const merged={d:imp[0].d,r:last.r||imp[0].r,rev,at:imp[0].at};
    d.logs=d.logs.filter(l=>l!==imp[0]&&!redo.includes(l));d.logs.push(merged);recompute(d);d.upd=Date.now();changed.push(d);
  }
  if(changed.length){
    try{localStorage.setItem('kb-voor-herstel',JSON.stringify(before))}catch(e){}
    try{await Store.putMany(changed)}catch(e){toast('Herstel is niet gelukt. Open de app opnieuw.');return 0}
  }
  localStorage.setItem('kb-fix-lb1','1');
  return changed.length;
}
/* eenmalig: alle 'herkeken' films terug naar één kijkbeurt (eerste kijkdatum, laatste beoordeling) */
/* eenmalig: cijfers van 1 tot 100 naar sterren (naar boven afgerond op 0,1 ster); de oude cijfers blijven bewaard */
async function starsOnce(){
  if(localStorage.getItem('kb-fix-sterren1'))return 0;
  const changed=[],before=[];
  for(const d of S.docs.values()){
    const nr=d.rating?toStep(d.rating):null;let diff=nr!==(d.rating||null);
    const logs=d.logs.map(l=>{const r=l.r?toStep(l.r):null;if(r!==(l.r||null))diff=true;return {...l,r}});
    if(!diff)continue;
    before.push(JSON.parse(JSON.stringify(d)));d.logs=logs;d.rating=nr;changed.push(d);
  }
  if(changed.length){
    try{localStorage.setItem('kb-voor-sterren',JSON.stringify(before))}catch(e){}
    try{await Store.putMany(changed)}catch(e){return 0}
  }
  localStorage.setItem('kb-fix-sterren1','1');
  return changed.length;
}
async function mergeRewatchesOnce(){
  if(localStorage.getItem('kb-fix-rw1'))return 0;
  const changed=[],before=[];
  for(const d of S.docs.values()){
    if(d.logs.length<2)continue;
    before.push(JSON.parse(JSON.stringify(d)));
    const byAt=[...d.logs].sort((a,b)=>(a.at||0)-(b.at||0)||(a.d||'').localeCompare(b.d||''));
    const last=byAt[byAt.length-1],first=[...d.logs].sort(byDate)[0];
    const rev=[...byAt].reverse().map(l=>l.rev).find(Boolean)||'';
    d.logs=[{d:first.d,r:last.r||first.r,rev,at:first.at||last.at||Date.now()}];
    recompute(d);d.upd=Date.now();changed.push(d);
  }
  if(changed.length){
    try{localStorage.setItem('kb-voor-herstel2',JSON.stringify(before))}catch(e){}
    try{await Store.putMany(changed)}catch(e){toast('Opruimen is niet gelukt. Open de app opnieuw.');return 0}
  }
  localStorage.setItem('kb-fix-rw1','1');
  return changed.length;
}

/* ============ lijsten: eigen verzamelingen naast de kijklijst ============ */
// Bewaard in localStorage als [{id,name,items:[{id,t,at}],at,upd}], nieuwste film bovenaan.
let LISTS=load('kb-lijsten',[]);if(!Array.isArray(LISTS))LISTS=[];
function saveLists(){try{localStorage.setItem('kb-lijsten',JSON.stringify(LISTS));return true}catch(e){toast('Lijst bewaren is niet gelukt');return false}}
const listOf=lid=>LISTS.find(l=>l.id===lid);
const inList=(L,id)=>L.items.some(x=>String(x.id)===String(id));
const listsWith=id=>LISTS.filter(L=>inList(L,id));
const listCount=L=>L.items.length===1?'1 film':L.items.length+' films';
function itemTitle(it){const d=S.docs.get(keyOf(it.id)),m=META.get(it.id);return d?d.t:m&&m.t?m.t:it.t||filmOf(it.id).t}
function touchLists(){built.kijk=-1;built.cijfers=-1;if(S.tab==='kijk'||S.tab==='cijfers')render(false)}
function listToggle(L,id){
  if(inList(L,id))L.items=L.items.filter(x=>String(x.id)!==String(id));
  else L.items.unshift({id,t:filmOf(id).t,at:Date.now()});
  L.upd=Date.now();const ok=saveLists();touchLists();return ok;
}
function coverCell(it){
  const m=META.get(it.id);
  if(T.key&&m&&m.p)return pimg(m.p,'w185');
  if(T.key&&isTmdb(it.id)&&!m){want(it.id,false);return '<span></span>'}
  return `<i class="pt">${esc(itemTitle(it))}</i>`;
}
function listCover(L){
  const it=L.items;
  if(!it.length)return `<span class="lcov"><span class="e">${svg('lists',1.8)}</span></span>`;
  if(it.length<4)return `<span class="lcov">${coverCell(it[0])}</span>`;
  return `<span class="lcov q">${it.slice(0,4).map(coverCell).join('')}</span>`;
}
function listsRow(){
  return `<h2 class="sec" style="margin-top:4px">Mijn lijsten</h2><div class="hscroll lists">${LISTS.map(L=>`<button class="lcard" data-list="${esc(L.id)}">${listCover(L)}<b>${esc(L.name)}</b><small>${listCount(L)}</small></button>`).join('')}
  <button class="lcard new" data-act="lmake">${`<span class="lcov">${svg('plus',2)}</span>`}<b>Nieuwe lijst</b><small></small></button></div>`;
}
function keepTop(){const p=$('#panel'),y=p.scrollTop;drawTop();p.scrollTop=y}
function focusLn(){const el=$('#ln');if(el){el.focus();const n=el.value.length;try{el.setSelectionRange(n,n)}catch(e){}}}
function openLPick(id){show(LISTS.length?{k:'lpick',id}:{k:'lmake',id})}
function lnewHtml(val,btn){return `<div class="lnew"><input class="field" id="ln" type="text" maxlength="60" autocomplete="off" enterkeyhint="done" placeholder="Naam van de lijst" value="${esc(val||'')}" aria-label="Naam van de lijst"><button class="btn pri" data-act="lsave">${btn}</button></div>`}
/* sheet: film in een of meer lijsten zetten */
function drawLPick(desc){
  const f=filmOf(desc.id);
  openSheet(`<h3 class="mq">Opslaan in lijst</h3><div class="sub">${esc(f.t)}</div><div class="lrows">
  ${LISTS.map(L=>{const on=inList(L,desc.id);return `<button class="lrow${on?' on':''}" data-ltog="${esc(L.id)}" aria-pressed="${on}">${listCover(L)}<span class="t"><b>${esc(L.name)}</b><small>${listCount(L)}</small></span><span class="tg">${svg(on?'check':'plus',2.4)}</span></button>`}).join('')}
  <button class="lrow new" data-act="lnew"><span class="lcov">${svg('plus',2)}</span><span class="t"><b>Nieuwe lijst maken</b><small>Bewaar films per thema, stemming of gelegenheid</small></span></button>
  </div><div class="acts"><button class="btn" data-act="back">Klaar</button></div>`,{tall:true});
}
/* sheet: nieuwe lijst maken vanuit de kijklijst */
function drawLMake(desc){
  const f=desc&&desc.id!=null?filmOf(desc.id):null;
  openSheet(`<h3 class="mq">Nieuwe lijst</h3><div class="sub">${f?`${esc(f.t)} komt er meteen in.`:'Bijvoorbeeld “Met vrienden”, “Klassiekers” of “Voor een regenachtige zondag”.'}</div>${lnewHtml('','Maken')}`,{tall:true});
  focusLn();
}
/* sheet: een lijst bekijken */
function drawList(desc){
  const L=listOf(desc.lid);
  if(!L){openSheet(`<div class="empty"><b>Deze lijst bestaat niet meer</b></div>`,{tall:true});return}
  const cards=L.items.map(it=>{const d=S.docs.get(keyOf(it.id)),m=META.get(it.id);
    let c=card4(it.id,itemTitle(it),d&&d.logs.length?d.rating:null,!!(d&&d.custom)||(!isTmdb(it.id)),m&&m.y?String(m.y):'');
    if(desc.edit)c=c.replace('data-open=','aria-label="Uit lijst halen" data-lrm=').replace('</button>',`<span class="lx">${svg('x',3)}</span></button>`);
    return c}).join('');
  openSheet(`<h3 class="mq">${esc(L.name)}</h3><div class="sub">${listCount(L)}</div>
  <div class="ltools"><button class="pill${desc.ren?' on':''}" data-act="lren">Naam wijzigen</button>${L.items.length?`<button class="pill${desc.edit?' on':''}" data-act="ledit">${desc.edit?'Klaar':'Films weghalen'}</button>`:''}<button class="pill dng" data-act="ldel">${desc.confirm?'Tik nogmaals om te verwijderen':'Lijst verwijderen'}</button></div>
  ${desc.ren?lnewHtml(L.name,'Bewaren'):''}
  ${L.items.length?`<div class="g4grid${desc.edit?' edit':''}">${cards}</div>`:`<div class="empty"><b>Deze lijst is nog leeg</b>Zet een film op je kijklijst en tik daarna op “Aan lijst toevoegen”.</div>`}`,{tall:true});
}
function listSave(){
  const desc=topS(),el=$('#ln');if(!desc||!el)return;
  const name=el.value.replace(/\s+/g,' ').trim().slice(0,60);if(!name){el.focus();return}
  const same=LISTS.find(x=>x.name.toLowerCase()===name.toLowerCase());
  if(desc.k==='list'){const L=listOf(desc.lid);if(!L)return;
    if(same&&same!==L){toast('Je hebt al een lijst met die naam');return}
    L.name=name;L.upd=Date.now();saveLists();desc.ren=false;el.blur();touchLists();keepTop();return}
  if(same){toast('Je hebt al een lijst met die naam');return}
  const L={id:'l'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),name,items:[],at:Date.now(),upd:Date.now()};
  if(desc.id!=null)L.items.push({id:desc.id,t:filmOf(desc.id).t,at:Date.now()});
  LISTS.unshift(L);if(!saveLists()){LISTS.shift();return}
  el.blur();touchLists();
  if(desc.id!=null){toast(`Toegevoegd aan “${name}”`);
    if(stack.length>1&&stack[stack.length-2].k==='lpick')back();else show({k:'lpick',id:desc.id},{replace:true})}
  else{toast(`Lijst “${name}” gemaakt`);show({k:'list',lid:L.id},{replace:true})}
}
/* balk na 'Zet op kijklijst' */
let sbT=0;
function watchMsg(d){if(d.watch)saveBar(d.id);else{hideSaveBar();toast('Van je kijklijst gehaald')}}
function saveBar(id){
  const el=$('#savebar');$('#toast').classList.remove('show');
  el.classList.toggle('insheet',$('#sheet').classList.contains('open'));
  el.innerHTML=`<span class="ok">${svg('check',3.2)}</span><span>Op je kijklijst gezet</span><button data-lpick="${esc(id)}">Aan lijst toevoegen${svg('chev',2.4)}</button>`;
  el.classList.remove('show');void el.offsetWidth;el.classList.add('show');
  clearTimeout(sbT);sbT=setTimeout(hideSaveBar,5000);
}
function hideSaveBar(){clearTimeout(sbT);const el=$('#savebar');if(el)el.classList.remove('show')}
/* lijsten uit een backup of uit de oude opslag terugzetten */
function normList(L){
  const items=[],seen=new Set();
  for(const raw of Array.isArray(L.items)?L.items:[]){
    const r=raw&&typeof raw==='object'?raw.id:raw;const id=typeof r==='string'&&/^\d+$/.test(r)?+r:r;
    if(id==null||seen.has(String(id)))continue;seen.add(String(id));
    const t=(raw&&typeof raw==='object'&&raw.t)||(L.titles&&L.titles[r])||filmOf(id).t;
    items.push({id,t:String(t).slice(0,300),at:(raw&&raw.at)||L.at||Date.now()});
  }
  return {id:String(L.id),name:String(L.name).slice(0,60),items,at:L.at||Date.now(),upd:L.upd||Date.now()};
}
function mergeLists(ls){
  let n=0;
  for(const raw of ls||[]){if(!raw||!raw.id||!raw.name||!Array.isArray(raw.items))continue;
    const L=normList(raw),ex=listOf(L.id)||LISTS.find(x=>x.name.toLowerCase()===L.name.toLowerCase());
    if(ex){for(const it of L.items)if(!inList(ex,it.id))ex.items.push(it)}else LISTS.push(L);n++}
  if(n){saveLists();touchLists()}
  return n;
}
function oldListsOnce(){
  const old=load('kb-lists',null);if(old===null)return 0;
  const n=mergeLists(Array.isArray(old)?old:[]);
  localStorage.removeItem('kb-lists');return n;
}

/* ============ snel raten: swipe door bekende films ============ */
// Rechts = gezien (zonder cijfer), links = niet gezien, omhoog = wil ik zien. Tik of veeg over de sterren = gezien met dat cijfer.
// Snel geraten films krijgen een kijkbeurt zonder datum, zodat 'Je maand' en je jaaroverzicht blijven kloppen.
const SW={open:false,items:[],page:0,busy:false,done:false,err:'',n:0,undo:[],anim:false,star:0,sdrag:false,nee:new Set(load('kb-swipe-nee',[]))};
function swSaveNee(){try{localStorage.setItem('kb-swipe-nee',JSON.stringify([...SW.nee].slice(-6000)))}catch(e){}}
const swHas=id=>{const d=S.docs.get(keyOf(id));return !!(d&&(d.logs.length||d.watch))||SW.nee.has(id)};
function swipeCta(){
  if(!T.key)return'';
  const n=[...S.docs.values()].filter(d=>d.logs.length).length;
  return `<button class="suggest swcta" data-act="swipe">${svg('cards',1.7)}<span><b>Snel raten</b><small>${n<25?'Swipe door bekende films en vul je logboek in een paar minuten':'Swipe door films die je misschien al gezien hebt'}</small></span></button>`;
}
async function swFill(){
  if(SW.busy||SW.done||!T.key||T.bad)return;
  if(!navigator.onLine){SW.err='Je hebt internet nodig om films te laden.';swDraw();return}
  SW.busy=true;SW.err='';if(!SW.items.length)swDraw();
  try{
    let tries=0;
    while(SW.items.length<8&&tries<6&&!SW.done){
      tries++;const p=SW.page+1;
      const j=await tmdb('/discover/movie',{language:'en-US',include_adult:'false',sort_by:'vote_count.desc',page:p});
      SW.page=p;if(p>=Math.min(j.total_pages||1,500))SW.done=true;
      const have=new Set(SW.items.map(x=>x.id));
      (j.results||[]).filter(r=>r.poster_path&&!swHas(r.id)&&!have.has(r.id)).forEach(r=>{const m=metaOf(r);if(!META.has(m.id))META.set(m.id,m);SW.items.push({id:m.id,t:m.t,y:m.y,p:m.p,pg:p})});
    }
  }catch(e){SW.err=e.auth?'Je TMDB-sleutel werkt niet.':'Laden is niet gelukt.';if(e.auth)keyBad()}
  finally{SW.busy=false;if(SW.open)swDraw()}
}
function swOpen(){
  Object.assign(SW,{open:true,items:[],page:Math.max(0,(+localStorage.getItem('kb-swipe-p')||1)-1),done:false,err:'',n:0,undo:[],anim:false,star:0,sdrag:false});
  $('#swipe').hidden=false;swDraw();swFill();
}
function swClose(){
  SW.open=false;$('#swipe').hidden=true;$('#swipe').innerHTML='';
  try{localStorage.setItem('kb-swipe-p',String(SW.items.length?SW.items[0].pg:SW.page+1))}catch(e){}
  S.ver++;render(false);
}
function swCard(x,top){
  return `<div class="swc${top?' swf':' nx'}"><img src="${IMG}w500${x.p}" alt="" draggable="false"><div class="swi"><b>${esc(x.t)}</b>${x.y?`<small>${x.y}</small>`:''}</div>${top?'<span class="swtag yes">Gezien</span><span class="swtag no">Niet gezien</span><span class="swtag want">Wil ik zien</span>':''}</div>`;
}
function swDraw(){
  const el=$('#swipe');if(!el||!SW.open)return;
  const x=SW.items[0],y=SW.items[1];
  let deck;
  if(x)deck=(y?swCard(y,false):'')+swCard(x,true);
  else if(SW.busy)deck='<div class="swmsg">Films laden…</div>';
  else if(SW.err)deck=`<div class="swmsg"><b>${esc(SW.err)}</b><button class="pill" data-act="swretry">Opnieuw</button></div>`;
  else if(SW.done)deck='<div class="swmsg"><b>Je bent erdoorheen</b>Je hebt alle bekende films gehad.</div>';
  else deck='<div class="swmsg">Films laden…</div>';
  el.innerHTML=`<div class="swtop"><button class="iconbtn" data-act="swclose" aria-label="Sluiten">${svg('x',2.2)}</button><b>${SW.n?SW.n+' beoordeeld':'Snel raten'}</b><button class="iconbtn" data-act="swundo" aria-label="Ongedaan maken"${SW.undo.length?'':' disabled'}>${svg('undo',2)}</button></div>
  <div class="swdeck">${deck}</div>
  <div class="swrate"${x?'':' style="visibility:hidden"'}><small>Gezien? Tik een cijfer</small><div class="swstars" id="swstars" role="slider" aria-label="Cijfer in sterren" aria-valuemin="0.5" aria-valuemax="5">${starsHtml(0)}</div></div>
  <div class="swacts"${x?'':' style="visibility:hidden"'}><button class="swb no" data-act="swno"><i>${svg('x',2.4)}</i>Niet gezien</button><button class="swb want" data-act="swwant"><i>${svg('kijk',2.1)}</i>Wil ik zien</button><button class="swb yes" data-act="swseen"><i>${svg('check',2.4)}</i>Gezien</button></div>`;
  SW.items.slice(1,4).forEach(z=>{const i=new Image();i.src=IMG+'w500'+z.p});
}
function swPaint(v){const st=$('#swstars');if(!st)return;st.style.setProperty('--sc',v?colorOf(v):'var(--straal)');
  st.querySelectorAll('.sf').forEach((e,i)=>{e.style.width=(Math.max(0,Math.min(1,v/20-i))*100).toFixed(1)+'%'})}
function swStarAt(e,st){const r=st.getBoundingClientRect(),f=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));return Math.max(10,Math.ceil(f*10)*10)}
function swTags(c,dx,dy){const q=(s,v)=>{const t=c.querySelector('.swtag.'+s);if(t)t.style.opacity=String(Math.max(0,Math.min(1,v)))};
  q('yes',dx/100);q('no',-dx/100);q('want',Math.abs(dx)<90?-dy/110:0)}
function swGo(kind,r,el){
  if(SW.anim||!SW.items.length)return;
  el=el||$('#swipe .swc.swf');SW.anim=true;
  if(el){el.style.transition='transform .28s ease-in,opacity .28s ease-in';swTags(el,kind==='seen'?200:kind==='no'?-200:0,kind==='want'?-200:0);
    el.style.transform=kind==='want'?'translate(0,-120%)':`translate(${kind==='seen'?'140%':'-140%'},0) rotate(${kind==='seen'?16:-16}deg)`;el.style.opacity='0'}
  setTimeout(async()=>{await swAct(kind,r);SW.anim=false},el?250:0);
}
async function swAct(kind,r){
  const x=SW.items[0];if(!x)return;
  const d=docFor({id:x.id,t:x.t}),snap=S.docs.has(d.key)?JSON.parse(JSON.stringify(d)):null;
  if(kind==='no'){SW.nee.add(x.id);swSaveNee()}
  else{
    if(kind==='want'){d.watch=true;d.watchAt=Date.now()}
    else{if(!d.logs.length)d.logs.push({d:'',r:r||null,rev:'',at:Date.now()});d.watch=false;d.watchAt=undefined;recompute(d)}
    if(!await saveDoc(d)){swDraw();return}
    want(d.id,true);if(kind==='seen')SW.n++;
  }
  SW.undo.push({x,kind,snap});if(SW.undo.length>40)SW.undo.shift();
  SW.items.shift();SW.star=0;swDraw();
  if(SW.items.length<5)swFill();
}
async function swUndo(){
  if(SW.anim)return;const u=SW.undo.pop();if(!u)return;
  if(u.kind==='no'){SW.nee.delete(u.x.id);swSaveNee()}
  else{
    if(u.snap)await saveDoc(u.snap);
    else{const d=S.docs.get(keyOf(u.x.id));if(d){d.logs=[];d.watch=false;d.watchAt=undefined;recompute(d);await saveDoc(d)}}
    if(u.kind==='seen')SW.n=Math.max(0,SW.n-1);
  }
  SW.items.unshift(u.x);swDraw();
}
(()=>{let drag=null;
  document.addEventListener('pointerdown',e=>{
    if(!SW.open||SW.anim)return;
    const st=e.target.closest('#swstars');
    if(st){e.preventDefault();SW.sdrag=true;SW.star=swStarAt(e,st);swPaint(SW.star);try{st.setPointerCapture(e.pointerId)}catch(_){}return}
    const c=e.target.closest('.swc.swf');if(!c)return;
    e.preventDefault();drag={c,x0:e.clientX,y0:e.clientY,dx:0,dy:0};c.style.transition='none';try{c.setPointerCapture(e.pointerId)}catch(_){}
  });
  document.addEventListener('pointermove',e=>{
    if(!SW.open)return;
    if(SW.sdrag){const st=$('#swstars');if(st){SW.star=swStarAt(e,st);swPaint(SW.star)}return}
    if(!drag)return;drag.dx=e.clientX-drag.x0;drag.dy=e.clientY-drag.y0;
    drag.c.style.transform=`translate(${drag.dx}px,${drag.dy}px) rotate(${drag.dx/18}deg)`;swTags(drag.c,drag.dx,drag.dy);
  });
  const up=e=>{
    if(!SW.open)return;
    if(SW.sdrag){SW.sdrag=false;const v=SW.star;if(v&&e.type==='pointerup'){if(navigator.vibrate)try{navigator.vibrate(8)}catch(_){}setTimeout(()=>swGo('seen',v),170)}else swPaint(0);return}
    if(!drag)return;const {c,dx,dy}=drag;drag=null;
    if(dx>100)swGo('seen',null,c);else if(dx<-100)swGo('no',null,c);else if(dy<-110&&Math.abs(dx)<90)swGo('want',null,c);
    else{c.style.transition='transform .28s cubic-bezier(.2,.8,.3,1.15)';c.style.transform='';swTags(c,0,0)}
  };
  document.addEventListener('pointerup',up);document.addEventListener('pointercancel',up);
  document.addEventListener('keydown',e=>{
    if(!SW.open)return;
    if(e.key==='Escape'){swClose();return}
    if(e.target&&/^(INPUT|TEXTAREA)$/.test(e.target.tagName))return;
    if(e.key==='ArrowRight')swGo('seen');else if(e.key==='ArrowLeft')swGo('no');else if(e.key==='ArrowUp')swGo('want');
    else if(/^[1-5]$/.test(e.key))swGo('seen',+e.key*20);
  });
})();
/* ============ Ontdek: kleine films en nieuw talent ============ */
// Films die in Nederland net uit zijn of binnenkort uitkomen, zonder de grote studio's (TMDB-bedrijfsnummers),
// zodat vooral kleinere films overblijven die weinig promotie krijgen.
const BIG_CO='2|3|420|1|6125|174|33|5|4|25|127928|521|6704|923|12|7|34|3172|1632';
const DGEN=[[0,'Alles'],[99,'Docu'],[27,'Horror'],[28,'Actie'],[18,'Drama'],[16,'Animatie'],[53,'Thriller'],[35,'Komedie'],[878,'Sciencefiction']];
const DGN={...GN,16:'Animatie'};
const DISC={g:0,items:[],page:0,pages:1,busy:false,err:false,loaded:false,tok:0};
async function discLoad(more){
  if(!T.key||T.bad)return;if(more&&(DISC.busy||DISC.page>=DISC.pages))return;
  const tok=++DISC.tok,g=DISC.g,page=more?DISC.page+1:1;
  DISC.busy=true;DISC.err=false;DISC.loaded=true;
  const p={include_adult:'false',region:'NL',with_release_type:'2|3|4',sort_by:'popularity.desc',
    'release_date.gte':iso(new Date(Date.now()-75*864e5)),'release_date.lte':iso(new Date(Date.now()+45*864e5)),
    without_companies:BIG_CO,page};
  if(g)p.with_genres=g;
  try{
    const [en,nl]=await Promise.all([tmdb('/discover/movie',{...p,language:'en-US'}),tmdb('/discover/movie',{...p,language:'nl-NL'}).catch(()=>({results:[]}))]);
    if(tok!==DISC.tok)return;
    const ov=new Map((nl.results||[]).map(r=>[r.id,r.overview||'']));
    const seen=new Set(more?DISC.items.map(x=>x.id):[]);
    const items=(en.results||[]).filter(r=>r.poster_path&&(ov.get(r.id)||r.overview)&&!seen.has(r.id)).map(r=>{
      const m=metaOf(r);if(!META.has(m.id))META.set(m.id,m);
      return {id:r.id,t:m.t,y:m.y,p:r.poster_path,d:r.release_date||'',g:(r.genre_ids||[]).map(x=>DGN[x]).filter(Boolean).slice(0,2),ov:ov.get(r.id)||r.overview}});
    DISC.items=more?DISC.items.concat(items):items;DISC.page=page;DISC.pages=Math.min(en.total_pages||1,20);
  }catch(e){if(tok===DISC.tok){if(e.auth)keyBad();DISC.err=true}}
  finally{if(tok===DISC.tok){DISC.busy=false;built.ontdek=-1;if(S.tab==='ontdek')buildTab('ontdek')}}
}
function dcard(x){
  const d=S.docs.get(keyOf(x.id)),on=d&&d.watch,td=today(),soon=x.d>td;
  const dl=x.d?(x.d.slice(0,4)===td.slice(0,4)?shortDate(x.d):fmtDate(x.d)):'';
  return `<div class="dcard"><div class="dpo"><button data-open="${x.id}" aria-label="${esc(x.t)}"><span class="po">${pimg(x.p,'w185')}</span></button><button class="addw${on?' on':''}" data-wadd="${x.id}" aria-label="${on?'Op je kijklijst':'Zet op kijklijst'}">${svg(on?'check':'plus',2.4)}</button></div>
  <button class="dt" data-open="${x.id}"><span class="dtag${soon?' soon':''}">${soon?'Binnenkort':'Net uit'}</span><b>${esc(x.t)}</b><span class="meta">${esc([x.y,x.g.join(', ')].filter(Boolean).join(' · '))}</span>${dl?`<span class="when">${svg('cal',2)}${soon?'In Nederland vanaf '+dl:'Sinds '+dl+' in Nederland'}</span>`:''}<span class="ov">${esc(x.ov)}</span></button></div>`;
}
function viewDiscover(m){
  const intro='';
  const talent=`<button class="talent" data-act="talent"><span class="tic">${svg('spark',1.9)}</span><span class="tt"><b>Nieuw talent</b><small>Net klaar met je filmopleiding of je eerste film gemaakt? Binnenkort laat je hem hier zien.</small></span>${svg('chev',2)}</button>`;
  if(!T.key){m.innerHTML=intro+talent+`<div class="notice"><span>Koppel je TMDB-sleutel bij Gegevens om kleine films te ontdekken.</span><button data-act="settings">Gegevens</button></div>`;return}
  if(!DISC.loaded)discLoad(false);
  const chips=`<div class="dchips">${DGEN.map(([id,l])=>`<button class="pill${DISC.g===id?' on':''}" data-dgen="${id}">${l}</button>`).join('')}</div>`;
  let list;
  if(DISC.items.length)list=`<h2 class="sec">Net uit en binnenkort</h2>`+DISC.items.map(dcard).join('')
    +(DISC.page<DISC.pages?`<button class="more" data-act="dmore"${DISC.busy?' disabled':''}>${DISC.busy?'Laden…':'Meer films'}</button>`:'');
  else if(DISC.busy)list=`<p class="hint" style="text-align:center;margin-top:30px">Films zoeken…</p>`;
  else if(DISC.err)list=`<div class="empty"><b>Films laden lukte niet</b>${navigator.onLine?'Probeer het opnieuw.':'Je hebt internet nodig om te ontdekken.'}<br><button class="pill" style="margin-top:12px" data-act="dretry">Opnieuw</button></div>`;
  else list=`<div class="empty"><b>Niets gevonden</b>Kies een ander genre.</div>`;
  m.innerHTML=intro+chips+talent+list;
}
function drawTalent(){
  openSheet(`<h3 class="mq">Nieuw talent</h3><div class="sub">Voor makers die net (of bijna) klaar zijn met een filmopleiding, of die hun eerste film zelf hebben gemaakt.</div>
  <div class="sect"><h4>Wat je krijgt</h4><ul class="tlist"><li>Je trailer en beschrijving in de Ontdek-feed, met het label Nieuw talent</li><li>Kijkers zetten je film op hun kijklijst en krijgen een melding als hij ergens draait</li><li>Je ziet hoe vaak je film is opgeslagen en wat kijkers ervan vinden</li></ul></div>
  <div class="sect"><h4>Wat we van je vragen</h4><ul class="tlist"><li>Titel, korte beschrijving en een trailer of stills</li><li>Waar en wanneer de film te zien is: festival, vertoning of online</li><li>Een verklaring dat je de rechten hebt, ook op de muziek</li></ul></div>
  <p class="small">Insturen kan binnenkort. Tot die tijd kiezen we de eerste films zelf uit.</p>
  <div class="acts"><button class="btn" data-act="back">Sluiten</button></div>`);
}

/* ============ Vrienden: activiteit en chats (voorbeeld, nog zonder echte vrienden) ============ */
const DEMO_FR=[{n:'Sanne',c:'#F0766B'},{n:'Tom',c:'#7FB4FF'},{n:'Noor',c:'#E7B75F'},{n:'Daan',c:'#7ED3A5'},{n:'Lisa',c:'#C39BF0'}];
const DEMO_ACT=[
  {f:0,id:666277,t:'Past Lives',w:'2 uur geleden',tx:t=>`heeft <b>${t}</b> gezien`},
  {f:1,id:693134,t:'Dune: Part Two',w:'5 uur geleden',tx:t=>`zette <b>${t}</b> op zijn kijklijst`},
  {f:2,id:976893,t:'Perfect Days',w:'gisteren',tx:t=>`schreef een review over <b>${t}</b>`,q:'Zo’n rustige film, maar hij bleef dagen in mijn hoofd.'},
  {f:3,id:915935,t:'Anatomy of a Fall',w:'gisteren',tx:t=>`heeft <b>${t}</b> gezien`},
  {f:4,id:872585,t:'Oppenheimer',w:'2 dagen geleden',tx:t=>`zette <b>${t}</b> op haar kijklijst`},
  {f:0,id:792307,t:'Poor Things',w:'3 dagen geleden',tx:t=>`maakte de lijst <b>Films voor een regenachtige zondag</b> met ${t} erin`}];
const DEMO_CHAT=[
  {f:0,tm:'14:02',nw:true,m:[['in','Heb jij Past Lives al gezien?'],['in',{id:666277,t:'Past Lives'}],['out','Nog niet! Staat nu op mijn lijst'],['in','Doen, echt prachtig']]},
  {f:1,tm:'gisteren',m:[['out',{id:693134,t:'Dune: Part Two'}],['out','Deze moeten we in IMAX zien'],['in','Zaterdagavond?']]},
  {f:2,tm:'ma',m:[['in',{id:976893,t:'Perfect Days'}],['in','Deze is echt iets voor jou']]}];
const avHtml=f=>`<span class="av" style="--c:${f.c}">${esc(f.n.charAt(0))}</span>`;
const smallPo=(id,t)=>T.key?(poster(id,'w154',t)||phHtml(t,true)):phHtml(t,true);
function viewSocial(m){
  const tab=S.soc||'act';
  const note=`<div class="notice" style="margin-top:0"><span>Voorbeeld: zo gaat dit eruitzien. Vrienden volgen en chatten komt in een latere versie.</span></div>`;
  const seg=`<div class="seg"><button class="${tab==='act'?'on':''}" data-soc="act">Activiteit</button><button class="${tab==='chat'?'on':''}" data-soc="chat">Chats</button></div>`;
  let body;
  if(tab==='act'){
    body=`<h2 class="sec">Je vrienden</h2><div class="frow"><button class="fr inv" data-act="invite"><span class="av">${svg('plus',2)}</span>Uitnodigen</button>${DEMO_FR.map(f=>`<div class="fr">${avHtml(f)}${esc(f.n)}</div>`).join('')}</div>
    <h2 class="sec">Wat je vrienden kijken</h2>`+DEMO_ACT.map(a=>{const f=DEMO_FR[a.f];
      return `<div class="act">${avHtml(f)}<div class="tx"><b>${esc(f.n)}</b> ${a.tx(esc(a.t))}${a.q?`<q>${esc(a.q)}</q>`:''}<small>${a.w}</small></div><button data-open="${a.id}" aria-label="${esc(a.t)}">${smallPo(a.id,a.t)}</button></div>`}).join('');
  }else{
    body=`<h2 class="sec">Chats</h2>`+DEMO_CHAT.map((c,i)=>{const f=DEMO_FR[c.f],last=c.m[c.m.length-1],lt=typeof last[1]==='string'?last[1]:'Film: '+last[1].t;
      return `<button class="chat" data-chat="${i}">${avHtml(f)}<span class="t"><b>${esc(f.n)}${c.nw?'<i class="dot"></i>':''}</b><small>${last[0]==='out'?'Jij: ':''}${esc(lt)}</small></span><span class="tm">${c.tm}</span></button>`}).join('')
      +'';
  }
  m.innerHTML=note+seg+body;
}
function drawChat(desc){
  const c=DEMO_CHAT[desc.i];if(!c){openSheet('');return}const f=DEMO_FR[c.f];
  const bub=([dir,x])=>{
    if(typeof x==='string')return `<div class="bub${dir==='out'?' out':''}">${esc(x)}</div>`;
    const d=S.docs.get(keyOf(x.id)),on=d&&d.watch;
    return `<div class="bub film${dir==='out'?' out':''}" style="align-self:${dir==='out'?'flex-end':'flex-start'}"><button data-open="${x.id}" aria-label="${esc(x.t)}">${smallPo(x.id,x.t)}</button><span><small>${dir==='out'?'Je stuurde een film':esc(f.n)+' stuurde een film'}</small><b>${esc(x.t)}</b><button class="linkbtn" data-open="${x.id}">Bekijk film</button></span></div>`};
  openSheet(`<div class="chead">${avHtml(f)}<div><h3 class="mq" style="font-size:26px">${esc(f.n)}</h3><div class="sub" style="margin-top:0">Voorbeeldchat</div></div></div>
  <div class="bubbles">${c.m.map(bub).join('')}</div>
  <div class="cinput"><input class="field" type="text" placeholder="Berichten sturen kan binnenkort" disabled aria-label="Bericht"><button class="btn pri" disabled>Stuur</button></div>`,{tall:true});
}

/* ============ iOS-fout: na het toetsenbord blijft een beginscherm-app ~60 punten te kort ============ */
// In een app op het beginscherm krimpt iOS het scherm zodra het toetsenbord één keer open is geweest, en het groeit
// daarna niet meer terug: de balk onderin staat dan te hoog en onderin blijft een lege band. Door de app heel even te
// verbergen en meteen weer te tonen, meet iOS het scherm opnieuw en klopt alles weer.
let fullIH=innerHeight;
const typingNow=()=>{const a=document.activeElement;return !!(a&&/^(INPUT|TEXTAREA)$/.test(a.tagName))};
function expectedIH(){
  const st=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  if(st&&!DEV&&innerHeight>=innerWidth)return Math.max(fullIH,screen.height);
  return fullIH;
}
addEventListener('resize',()=>{if(!typingNow())fullIH=Math.max(fullIH,innerHeight)});
addEventListener('scroll',()=>{if(!typingNow()&&(scrollY||scrollX))scrollTo(0,0)},{passive:true});
function screenInfo(){
  const vv=window.visualViewport,b=document.body.getBoundingClientRect();
  const st=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  return [`${innerHeight}/${screen.height}`,vv?Math.round(vv.height)+'+'+Math.round(vv.offsetTop):'-',Math.round(b.height),
    'balk '+getComputedStyle($('#tabs')).paddingBottom+' tot '+Math.round($('#tabs').getBoundingClientRect().bottom),st?'app':'web'].join(' · ');
}
function healViewport(){
  if(typingNow()||DEV)return;
  if(innerHeight>=expectedIH()-4)return;
  const sc=$('#scroller'),p=$('#panel'),y1=sc?sc.scrollTop:0,y2=p?p.scrollTop:0,b=document.body;
  b.style.display='none';void b.offsetHeight;b.style.display='';
  if(sc)sc.scrollTop=y1;if(p)p.scrollTop=y2;
  fullIH=Math.max(fullIH,innerHeight);
}
document.addEventListener('focusout',e=>{if(e.target&&/^(INPUT|TEXTAREA)$/.test(e.target.tagName))setTimeout(healViewport,140)});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(healViewport,120)});
addEventListener('pageshow',()=>setTimeout(healViewport,300));
setTimeout(healViewport,600);

/* ============ start ============ */
(async()=>{
  await Store.open();
  try{for(const d of await Store.all())if(d&&d.key)S.docs.set(d.key,d)}catch(e){toast('Je gegevens konden niet worden geladen')}
  try{for(const m of await Store.metaAll())if(m&&m.id)META.set(m.id,m)}catch(e){}
  const n1=await fixLetterboxdOnce(),n2=await mergeRewatchesOnce(),n3=oldListsOnce(),n4=await starsOnce();
  if(n4)setTimeout(()=>toast('Je cijfers staan nu in sterren'),3200);
  if(n3)setTimeout(()=>toast(`${n3===1?'1 oude lijst':n3+' oude lijsten'} teruggezet`),4800);
  if(n1||n2)setTimeout(()=>toast(`${n1+n2>1?(n1+n2)+' films':'1 film'} opgeruimd: één kijkbeurt per film, met je laatste cijfer`),2700);
  render();orient();
  // openingsscherm: blijft staan tot ongeveer 2 seconden na het openen, en vervaagt dan
  const intro=$('#intro');
  if(intro)setTimeout(()=>{intro.classList.add('weg');setTimeout(()=>intro.remove(),400)},Math.max(0,2000-performance.now()));
  loadFilms();
  wantAllDocs();
  refreshWatchlist();
})();
/* titel krimpt bij scrollen; posters die al geladen zijn meteen tonen */

new MutationObserver(ms=>{for(const mu of ms)for(const n of mu.addedNodes){if(n.nodeType!==1)continue;
  (n.matches('img.fi')?[n]:n.querySelectorAll('img.fi')).forEach(i=>{if(i.complete&&i.naturalWidth)i.classList.add('ok')})}}).observe(document.body,{childList:true,subtree:true});
window.__kb={S,parseR,fmtR,search,Store,META,T,milestones,get SERV(){return SERV}};
