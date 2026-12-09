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


/* pagina's worden één keer opgebouwd en bewaard; wisselen is daarna direct */
/* ============ sheets met terug-knop ============ */
/* --- gegevens, diensten, backup --- */
/* backup terugzetten (features/dev): lijsten en favoriete makers uit de backup */

// sheets
const regSheet=registerSheet;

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
  const act=b.dataset.act;
  if(act==='close'){closeSheet();return}
  if(act==='back'){back();return}
});

/* ============ offline & updates ============ */

/* ============ start ============ */
(async()=>{
  const st=await store.init();
  if(!st.filmsOk)toast('Je gegevens konden niet worden geladen');
  await loadMetaCache();
  const n3=oldListsOnce();await runFixes();
  if(n3)setTimeout(()=>toast(t('lijsten.oudeTeruggezet',{n:n3})),4800);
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
