// Clips: trailers van willekeurige films, van begin tot eind (YouTube). STAAT UIT (flags.clips = false):
// zo gebruikt de app geen YouTube-speler en gelden de YouTube-regels nog niet. De code blijft bewaard.
import { $ } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { getDev } from '../../core/viewport.js';
import { metaOf } from '../../core/tmdb/map.js';
import { S, built } from '../../core/shell.js';
import { T, tmdb } from '../../core/tmdb/client.js';
import { META, keyBad } from '../../core/tmdb/meta.js';
import { filmOf, docFor, saveDoc, keyOf } from '../../core/films.js';
import { toast } from '../../core/toast.js';
import { t } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { watchMsg } from '../film/parts.js';

// Drie YouTube-spelers liggen onder de lijst: voor de vorige, de huidige en de volgende clip.
// De volgende clip staat al geladen en gepauzeerd op zijn startpunt, zodat swipen meteen doorspeelt.
// Reclame van YouTube wordt niet verstopt: die speelt zichtbaar af en je kunt erop tikken om over te slaan.
const NP=3;
export const Reels={
  el:null,list:null,wrap:null,apiP:null,P:[],items:[],idx:-1,sound:false,seen:new Set(),filling:false,
  on:false,moveT:0,tick:0,userPaused:false,sheetPaused:false,ad:false,direct:null,failN:0,
  init(){
    if(this.el)return;
    const r=$('#reels');this.el=r;
    r.innerHTML=`<div id="rpwrap">${[0,1,2].map(k=>`<div class="rp" id="rpw${k}"><div id="rp${k}"></div></div>`).join('')}<div class="rftap" data-act="rtap"></div><div class="rfbar"><button class="rsound" data-act="rsound">${svg('mute',2)}<span>${t('clips.tikGeluid')}</span></button><button class="rfx" data-act="rfullx" aria-label="${t('clips.volledigSluiten')}">${svg('shrink',2.2)}</button></div></div><div id="rlist"></div>
      <div class="rhead"><b>${t('clips.titel')}</b><button class="rsound" data-act="rsound">${svg('mute',2)}<span>${t('clips.tikGeluid')}</span></button></div>
      <div class="radtag">${t('clips.advertentie')}</div>`;
    this.list=$('#rlist');this.wrap=$('#rpwrap');
    this.list.addEventListener('scroll',()=>this.onScroll(),{passive:true});
  },
  msg(html){this.list.innerHTML=`<div class="rmsg"><div>${html}</div></div>`},
  show(){
    this.init();const was=this.on;this.on=true;
    if(was&&this.items.length)return;
    if(!T.key){this.msg(`<b>${t('clips.koppel')}</b>${t('clips.koppelUitleg')}`);return}
    if(!this.items.length&&!navigator.onLine){this.msg(`<b>${t('clips.geenInternet')}</b>${t('clips.geenInternetUitleg')}`);return}
    if(!this.items.length&&!this.list.querySelector('.rslide'))this.msg(`<b>${t('clips.laden')}</b>`);
    this.loadApi().then(()=>this.makePlayers()).catch(()=>{if(!this.items.length)this.msg(`<b>${t('clips.ytFout')}</b>${t('clips.controleer')}`)});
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
  // Clips koos willekeurige films uit films.json; die is weg sinds deel C3. Gaat Clips ooit aan: eerst een andere bron
  // (bijv. trending via de server), zie docs/later.md. Tot dan heeft Clips geen films.
  bron:[],
  pickFilm(){
    const N=this.bron.length;if(!N)return null;
    for(let t=0;t<60;t++){const f=this.bron[Math.floor(Math.random()*N)];if(f&&!this.seen.has(f.id)){this.seen.add(f.id);return f}}
    return null;
  },
  async fill(){
    if(this.filling||!T.key||T.bad||!this.bron.length)return;this.filling=true;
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
      if(!this.items.length&&this.on)this.msg(`<b>${t('clips.geenClips')}</b>${t('clips.geenClipsUitleg')}`);
    }finally{this.filling=false}
  },
  slideHtml(it,i){
    const d=S.docs.get(keyOf(it.id)),on=d&&d.watch;
    return `<div class="rslide" data-ri="${i}"><div class="rpad t"></div><div class="rpad b"></div><div class="rvid" data-act="rtap"><img src="https://i.ytimg.com/vi/${it.keys[it.k]}/hqdefault.jpg" alt=""><i class="rplay">${svg('play',1.6)}</i><button class="rfs" data-act="rfull" aria-label="${t('clips.volledig')}">${svg('expand',2.2)}</button></div>
      <div class="rbar"><i></i></div>
      <div class="rinfo"><b class="mq">${esc(it.t)}</b>${it.y?`<small>${it.y}</small>`:''}
      <div class="racts"><button class="pill" data-open="${it.id}">${t('vrienden.bekijk')}</button><button class="pill${on?' on':''}" data-rwadd="${it.id}">${svg(on?'check':'plus',2.2)}${t(on?'clips.opKijklijst':'clips.kijklijst')}</button></div></div></div>`;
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
        s.pl.mute();this.setSound(false);s.pl.playVideo();toast(t('clips.geluidWeer'));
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
    const tag=this.el.querySelector('.radtag');if(tag)tag.textContent=t(mode==='ad'?'clips.advertentie':'clips.tikStart');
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
      b.innerHTML=on?svg('vol',2):`${svg('mute',2)}<span>${t('clips.tikGeluid')}</span>`;
      b.setAttribute('aria-label',t(on?'clips.geluidUit':'clips.geluidAan'))});
  },
  toggleSound(){
    this.setSound(!this.sound);const s=this.cur();
    if(s&&s.ready){if(this.sound){s.actAt=Date.now();s.pl.unMute();s.pl.setVolume(100);if(!this.userPaused)s.pl.playVideo()}else s.pl.mute()}
  },
  async watch(b){
    const id=+b.dataset.rwadd,f=filmOf(id),d=docFor(f);d.watch=!d.watch;d.watchAt=d.watch?Date.now():undefined;
    if(await saveDoc(d)){watchMsg(d);b.classList.toggle('on',d.watch);b.innerHTML=`${svg(d.watch?'check':'plus',2.2)}${t(d.watch?'clips.opKijklijst':'clips.kijklijst')}`;built.kijk=-1}
  }
};

