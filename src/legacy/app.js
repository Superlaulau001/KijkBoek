"use strict";
import { APP_NAME, VERSION } from '../app.config.js';
import { flags } from '../flags.js';
import { $ } from '../core/dom.js';
import { esc, norm, pad, iso, today, toDate, MAAND, MKORT, DAG, fmtDate, fmtShort, fmtR, toStep, parseR, fmtRun, daysAgo, cap, mean } from '../core/format.js';
import { STAR_P, starI, ICON, svg } from '../ui/icon.js';
import { STOPS, colorOf, TRACK } from '../core/rating-color.js';
import { orient, onOrient, getDev, screenInfo } from '../core/viewport.js';
import { toast } from '../core/toast.js';
import { saveBar, hideSaveBar } from '../core/savebar.js';
import { T, isTmdb, tmdb, tmdbLang, tmdbRegion } from '../core/tmdb/client.js';
import { IMG } from '../core/tmdb/images.js';
import { metaOf, fullOf } from '../core/tmdb/map.js';
import { store } from '../core/store/index.js';
import { t } from '../core/i18n/index.js';
import { registerTab, tabs, navTabs, getTab, registerSheet, getSheet, registerRoute, navigate } from '../core/router.js';
import { feedback } from '../core/feedback/index.js';
import { posterImg as pimg, posterPlaceholder as phHtml } from '../ui/poster.js';
import { starsHtml, scoreBadge as scoreEl, posterBadge as pbadge } from '../ui/stars.js';
import { tabbarHtml } from '../ui/tabbar.js';
import { sheetTop } from '../ui/sheet.js';
import { chip } from '../ui/chip.js';
import { filmRow as filmRowHtml } from '../ui/row.js';
import { posterCard } from '../ui/card.js';
import { filmCard } from '../ui/filmcard.js';
import { shelf } from '../ui/shelf.js';
import { cacheGet } from '../core/cache.js';
import { META, want, keyBad, wantAllDocs, refreshWatchlist, hasFailed, clearFailed, loadMetaCache, saveMeta } from '../core/tmdb/meta.js';
import { catalog, loadCatalog, onCatalogLoaded, catalogReady, search } from '../core/catalog.js';
import { keyOf, saveDoc, removeDoc, docFor, byDate, latest, lastDate, filmOf, recompute, favs, allLogs, milestones } from '../core/films.js';
import { SERV, saveServ, setServ } from '../core/diensten.js';
import { S, built, buildTab, prerender, render, goTab, onRender } from '../core/shell.js';
import { topS, belowTop, stackSize, openSheet, show, back, drawTop, keepTop, closeSheet, refreshSheet, registerSheetRefresh, onSheetOpen, onSheetClose, initSheetSwipe } from '../core/sheets.js';
import { runFixes } from '../core/store/fixes.js';
import { handle } from '../core/actions.js';
import { openFilm } from '../features/film/actions.js';
import { oldListsOnce } from '../features/lijsten/logic.js';
import { poster, bigPoster, filmRow, card4, personRow, watchMsg } from '../features/film/parts.js';
import { registerPickHeader, registerReleaseDate } from '../features/film/logic.js';
import { registerHomeCard } from '../features/start/screen.js';
import { genreLabel } from '../features/zoeken/filters.js';
/* ============ hulpjes ============ */
const load=(k,def)=>cacheGet(k,def);



document.documentElement.style.setProperty('--track',TRACK);

/* ============ opslag: IndexedDB op de telefoon (met reserve in localStorage) ============ */
const askPersist=()=>store.askPersist();

/* ============ staat ============ */
/* Clips staat tijdelijk uit, zodat de app geen YouTube-spelers gebruikt en de YouTube-regels nog niet gelden.
   Alle code van Clips (zoek op "clips: trailers") blijft bewaard: zet dit op true om Clips terug te zetten. */

/* ============ TMDB: posters, details, streaming (eigen sleutel op dit toestel) ============ */
/* ============ films en kijkbeurten ============ */
/* ============ filmlijst ============ */
/* ============ mijlpalen ============ */
/* ============ weergave ============ */
// tabs (de volgorde is de volgorde in de tabbalk); kijk en clips zijn pagina's zonder knop
registerTab({id:'ontdek',view:viewDiscover,order:20});
registerTab({id:'sociaal',view:viewSocial,order:40});
registerTab({id:'clips',view:()=>{},nav:false,enabled:()=>flags.clips});
onRender(()=>{$('#tclips').hidden=!flags.clips||S.tab!=='zoek';const rl=flags.clips&&S.tab==='clips';$('#scroller').hidden=rl;$('#reels').hidden=!rl;if(rl)Reels.show();else Reels.hide()});
onCatalogLoaded(()=>{if(S.tab==='clips')Reels.fill()});
onSheetOpen(()=>{if(S.tab==='clips')Reels.pause()});onSheetClose(()=>{if(S.tab==='clips')Reels.resume()});
/* pagina's worden één keer opgebouwd en bewaard; wisselen is daarna direct */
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
    const r=getDev()===-90?-90:90;   // ligt de telefoon al, dan draait het beeld mee zodat het rechtop staat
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
        /* LET OP voordat Clips weer aangaat (flags.clips): YouTube verbiedt het verbergen of blokkeren van onderdelen van de speler.
           Nu staan de knoppen uit (controls:0) en ligt er een laag over de speler (pointer-events:none). Eerst aanpassen. */
        playerVars:{playsinline:1,controls:0,disablekb:1,fs:0,rel:0,iv_load_policy:3,modestbranding:1,mute:1,autoplay:0,origin:location.origin},
        events:{onReady:()=>{s.ready=true;s.pl.mute();this.sync()},onStateChange:e=>this.onState(s,e.data),onError:e=>this.onErr(s,e.data)}});
    }
  },
  slotOf(i){return this.P.length?this.P[((i%NP)+NP)%NP]:null},
  cur(){return this.idx>=0?this.slotOf(this.idx):null},
  isCur(s){return s&&s.item===this.idx&&this.idx>=0},
  pickFilm(){
    const N=Math.min(catalog.films.length,20000);if(!N)return null;
    for(let t=0;t<60;t++){const r=Math.random(),f=catalog.films[Math.floor(N*r*r)];if(f&&!this.seen.has(f.id)){this.seen.add(f.id);return f}}
    return null;
  },
  async fill(){
    if(this.filling||!T.key||T.bad||!catalog.films.length)return;this.filling=true;
    try{
      let guard=0;
      while(this.items.length<Math.max(this.idx,0)+5&&guard++<40){
        const f=this.pickFilm();if(!f)break;
        let j;try{j=await tmdb('/movie/'+f.id,{append_to_response:'videos'})}catch(e){if(e.auth){keyBad();break}if(!navigator.onLine)break;continue}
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
/* --- gegevens, diensten, backup --- */
/* backup terugzetten (features/dev): lijsten en favoriete makers uit de backup */

// sheets
const regSheet=registerSheet;
regSheet('talent',drawTalent);regSheet('chat',drawChat);
// filmscherm (features/film): kop boven gekozen films en bioscoopdatums uit Start en Zoeken
// wat een open sheet doet als er nieuwe gegevens binnenkomen

/* ============ meldingen ============ */

/* ============ invoer ============ */
// routes: navigate('film',{id}) enz. (straks ook voor links, pushmeldingen en gedeelde filmkaarten)
registerRoute('tab',({id})=>goTab(id));
document.addEventListener('click',async e=>{
  const b=e.target.closest('button,[data-act]');if(!b)return;
  if(b.tagName==='A')return;
  const act0=b.dataset.act;
  if(handle(b,e))return;
  if(b.dataset.tab){goTab(b.dataset.tab);return}
  if(b.dataset.rwadd){Reels.watch(b);return}
  if(b.dataset.soc){S.soc=b.dataset.soc;buildTab('sociaal');return}
  if(b.dataset.chat!==undefined){show({k:'chat',i:+b.dataset.chat});return}
  if(b.dataset.dgen!==undefined){const g=+b.dataset.dgen;if(g===DISC.g)return;DISC.g=g;DISC.items=[];DISC.page=0;DISC.pages=1;discLoad(false);buildTab('ontdek');return}
  if(act0==='rsound'){Reels.toggleSound();return}
  if(act0==='rtap'){Reels.tap();return}
  if(act0==='rfull'){Reels.enterFull();return}
  if(act0==='rfullx'){Reels.exitFull();return}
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
  if(act==='invite'){if(navigator.share)navigator.share({title:APP_NAME,text:'Houd samen met mij je films bij in '+APP_NAME,url:location.origin+location.pathname}).catch(()=>{});else toast('Uitnodigen kan binnenkort');return}
  if(act==='dmore'){discLoad(true);b.textContent='Laden…';b.disabled=true;return}
  if(act==='dretry'){discLoad(false);buildTab('ontdek');return}
});

/* ============ offline & updates ============ */

/* ============ snel raten: swipe door bekende films ============ */
// Rechts = gezien (zonder cijfer), links = niet gezien, omhoog = wil ik zien. Tik of veeg over de sterren = gezien met dat cijfer.
// Snel geraten films krijgen een kijkbeurt zonder datum, zodat 'Je maand' en je jaaroverzicht blijven kloppen.
const SW={open:false,items:[],page:0,busy:false,done:false,err:'',n:0,undo:[],anim:false,star:0,sdrag:false,nee:new Set(store.prefs.get('swipeNee',[]))};
function swSaveNee(){try{store.prefs.setSync('swipeNee',[...SW.nee].slice(-6000))}catch(e){}}
const swHas=id=>{const d=S.docs.get(keyOf(id));return !!(d&&(d.logs.length||d.watch))||SW.nee.has(id)};
function swipeCta(){
  if(!T.key)return'';
  const n=[...S.docs.values()].filter(d=>d.logs.length).length;
  return `<button class="suggest swcta" data-act="swipe">${svg('cards',1.7)}<span><b>Snel raten</b><small>${n<25?'Swipe door bekende films en vul je logboek in een paar minuten':'Swipe door films die je misschien al gezien hebt'}</small></span></button>`;
}
registerHomeCard(swipeCta,10);
async function swFill(){
  if(SW.busy||SW.done||!T.key||T.bad)return;
  if(!navigator.onLine){SW.err='Je hebt internet nodig om films te laden.';swDraw();return}
  SW.busy=true;SW.err='';if(!SW.items.length)swDraw();
  try{
    let tries=0;
    while(SW.items.length<8&&tries<6&&!SW.done){
      tries++;const p=SW.page+1;
      const j=await tmdb('/discover/movie',{include_adult:'false',sort_by:'vote_count.desc',page:p});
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
const DISC={g:0,items:[],page:0,pages:1,busy:false,err:false,loaded:false,tok:0};
async function discLoad(more){
  if(!T.key||T.bad)return;if(more&&(DISC.busy||DISC.page>=DISC.pages))return;
  const tok=++DISC.tok,g=DISC.g,page=more?DISC.page+1:1;
  DISC.busy=true;DISC.err=false;DISC.loaded=true;
  const p={include_adult:'false',region:tmdbRegion(),with_release_type:'2|3|4',sort_by:'popularity.desc',
    'release_date.gte':iso(new Date(Date.now()-75*864e5)),'release_date.lte':iso(new Date(Date.now()+45*864e5)),
    without_companies:BIG_CO,page};
  if(g)p.with_genres=g;
  try{
    const [en,nl]=await Promise.all([tmdb('/discover/movie',{...p}),tmdb('/discover/movie',{...p,language:'nl-NL'}).catch(()=>({results:[]}))]);
    if(tok!==DISC.tok)return;
    const ov=new Map((nl.results||[]).map(r=>[r.id,r.overview||'']));
    const seen=new Set(more?DISC.items.map(x=>x.id):[]);
    const items=(en.results||[]).filter(r=>r.poster_path&&(ov.get(r.id)||r.overview)&&!seen.has(r.id)).map(r=>{
      const m=metaOf(r);if(!META.has(m.id))META.set(m.id,m);
      return {id:r.id,t:m.t,y:m.y,p:r.poster_path,d:r.release_date||'',g:(r.genre_ids||[]).map(genreLabel).filter(Boolean).slice(0,2),ov:ov.get(r.id)||r.overview}});
    DISC.items=more?DISC.items.concat(items):items;DISC.page=page;DISC.pages=Math.min(en.total_pages||1,20);
  }catch(e){if(tok===DISC.tok){if(e.auth)keyBad();DISC.err=true}}
  finally{if(tok===DISC.tok){DISC.busy=false;built.ontdek=-1;if(S.tab==='ontdek')buildTab('ontdek')}}
}
function dcard(x){
  const d=S.docs.get(keyOf(x.id)),on=d&&d.watch,td=today(),soon=x.d>td;
  const dl=x.d?(x.d.slice(0,4)===td.slice(0,4)?fmtShort(x.d):fmtDate(x.d)):'';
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


/* ============ start ============ */
(async()=>{
  const st=await store.init();
  if(!st.filmsOk)toast('Je gegevens konden niet worden geladen');
  await loadMetaCache();
  const n3=oldListsOnce();await runFixes();
  if(n3)setTimeout(()=>toast(t('lijsten.oudeTeruggezet',{n:n3})),4800);
  onOrient(()=>Reels.layoutFull());
  initSheetSwipe();
  render();orient();
  // openingsscherm: blijft staan tot ongeveer 2 seconden na het openen, en vervaagt dan
  const intro=$('#intro');
  if(intro)setTimeout(()=>{intro.classList.add('weg');setTimeout(()=>intro.remove(),400)},Math.max(0,2000-performance.now()));
  loadCatalog();
  wantAllDocs();
  refreshWatchlist();
})();
window.__kb={navigate,S,parseR,fmtR,search,store,META,T,milestones,get SERV(){return SERV}};
