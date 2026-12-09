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
regSheet('chat',drawChat);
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
  if(act0==='rsound'){Reels.toggleSound();return}
  if(act0==='rtap'){Reels.tap();return}
  if(act0==='rfull'){Reels.enterFull();return}
  if(act0==='rfullx'){Reels.exitFull();return}
  const act=b.dataset.act;
  if(act==='close'){closeSheet();return}
  if(act==='back'){back();return}
  if(act==='invite'){if(navigator.share)navigator.share({title:APP_NAME,text:'Houd samen met mij je films bij in '+APP_NAME,url:location.origin+location.pathname}).catch(()=>{});else toast('Uitnodigen kan binnenkort');return}
});

/* ============ offline & updates ============ */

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
