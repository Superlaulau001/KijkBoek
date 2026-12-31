// De schil van de app: welke tab open is, de tabbalk, en het (opnieuw) tekenen van tabs.
// Tabs worden één keer opgebouwd en bewaard; S.ver gaat omhoog als er gegevens veranderen, en een
// tab wordt pas opnieuw getekend als hij zichtbaar wordt (of op de achtergrond, via prerender).
// Features haken in via router.registerTab({id, view, refresh?, enabled?}) en onRender().
import { APP_NAME } from '../app.config.js';
import { $, zetHtml, stopScroll, rolNaarBoven } from './dom.js';
import { t } from './i18n/index.js';
import { tabs, navTabs, getTab, tabAan, accountUitleg } from './router.js';
import { tabbarHtml } from '../ui/tabbar.js';
import { onthoudStreep } from '../ui/beweeg/vak.js';
import { store } from './store/index.js';
import { onMetaChange, clearFailed, probeerWeer, wantAllDocs, tmdbRustig } from './tmdb/meta.js';
import { refreshSheet, closeSheet } from './sheets.js';
import { tikOpTab } from './stapel.js';
import { feedback } from './feedback/index.js';
import { nakijken } from './venster.js';
import { markeerGeladen, laadOpnieuw, posterMislukt } from './posters.js';
import { besluit, bewaarStand, standVan, vergeetStand, herstelRijen, rijStanden, zetRijen } from './tabstand.js';
import { opOnline, opVoorgrond, isOnline } from './levensloop.js';
import { opGroot } from './groot.js';
import { isBezoeker } from './bezoek.js';
import { ZAAL, zaalOpen } from './bioscoop.js';
import { bewaakVinger, zodraLos } from './vinger.js';
import { storingHtml } from './storing.js';
import { registerActions } from './actions.js';
import { werk, tel } from './meting/index.js';

/** Gedeelde schermstand. docs = je filmrecords (alleen lezen; voor de console en tests). */
export const S = { docs: store.films.cache, tab: 'zoek', ver: 0 };

/** per tab: de S.ver waarmee hij het laatst is getekend */
export const built = {};
const hooks = [];

/** Extra werk bij elke render. */
export const onRender = fn => { hooks.push(fn); };

/** Markeer tabs als verouderd: ze worden opnieuw getekend zodra ze zichtbaar zijn. */
export const markStale = (...ids) => ids.forEach(id => { built[id] = -1 });

const stuk = new Set();   // tabs die niet getekend konden worden: daar staat een melding met een knop, de rest werkt gewoon door
/** Een tab tekenen. Staat hij al in beeld (blijf), dan blijf je waar je was, ook in de rijen die je opzij schoof. */
export function buildTab(id, blijf = id === S.tab && id === zichtbaar) {
  const sec = $('#v-' + id), tb = getTab(id);
  if (!sec || !tb) { built[id] = S.ver; return }
  const sc = $('#scroller'), y = blijf ? sc.scrollTop : 0, rijen = blijf && rijStanden(sec);
  const klaar = werk((id === S.tab ? 'tab ' : 'vooraf ') + id);   // opstartmeting: vooraf = een verborgen tab (prerender)
  try { (accountUitleg(tb.account, 'tab') || tb.view)(sec); stuk.delete(id) }
  catch (e) { console.error(`Tab '${id}' tekenen mislukt:`, e); stuk.add(id); zetHtml(sec, storingHtml('scherm', 'hertekenen')) }
  finally { klaar() }
  if (blijf) {
    // Is de hele pagina vervangen, dan zet een iPhone je anders bovenaan: WebKit meet een vak met container-type
    // (de Top 10, een vel) eerst leeg, en dan is de pagina heel even te kort.
    if (y && sc.scrollTop < y) sc.scrollTop = y;
    zetRijen(rijen, sec);
  }
  built[id] = S.ver;
}
registerActions({ hertekenen: () => { markStale(S.tab); render(false) } });

let preT = 0;
/** Bouw de andere tabs alvast op de achtergrond, zodat wisselen direct is. Niet zolang er nog TMDB-gegevens binnenstromen
 *  (bijv. na een import): dan zijn ze meteen weer verouderd; een tab wordt dan pas getekend als je erheen gaat. */
export function prerender(delay = 600) {
  clearTimeout(preT); preT = setTimeout(function step() {
    if (!tmdbRustig()) { preT = setTimeout(step, 1500); return }
    const id = tabs().map(x => x.id).filter(x => $('#v-' + x)).find(x => x !== S.tab && built[x] !== S.ver && tabAan(getTab(x))); if (!id) return;
    buildTab(id); preT = setTimeout(step, 40);
  }, delay);
}

let zichtbaar = null;   // de tab die nu in beeld staat (S.tab kan al naar de volgende wijzen)
/** Wat er in het menu staat: de tabs, en op een groot scherm ook de bioscoopzaal. */
const menu = () => (zaalOpen() ? [...navTabs(), { id: 'bioscoop', href: ZAAL }] : navTabs());

/** De (onzichtbare) kop, de tabbalk en de huidige tab tekenen. force = gegevens zijn veranderd (alle tabs verouderd). */
export function render(force = true) {
  const blijf = S.tab === zichtbaar;
  if (!blijf) { bewaarStand(zichtbaar, $('#scroller'), $('#v-' + zichtbaar)); zichtbaar = S.tab }   // vóór het wisselen
  const ttl = S.tab === 'zoek' ? APP_NAME : t('tab.' + (getTab(S.tab) ? S.tab : 'clips')); $('#title').textContent = ttl;   // onzichtbaar: de kop voor VoiceOver
  const erna = onthoudStreep($('#tabs .on')); zetHtml($('#tabs'), tabbarHtml(menu(), S.tab, { inloggen: isBezoeker() })); erna($('#tabs .on'));
  if (force) S.ver++;
  document.querySelectorAll('#main>section').forEach(x => { x.hidden = x.id !== 'v-' + S.tab });
  for (const f of hooks) { try { f() } catch (e) { console.error('Bij het tekenen:', e) } }
  if (built[S.tab] !== S.ver) buildTab(S.tab, blijf);
  nakijken();   // lange lijsten: de blokken op de plek waar je nu bent (ook na het wisselen van tab)
  prerender();
}

const omleidingen = {};
/** Een pagina die een onderdeel van een tab is: goTab(id) gaat naar `tab` en roept open() aan (bijv. de kijklijst op Profiel). */
export const registerOmleiding = (id, tab, open) => { omleidingen[id] = { tab, open } };

/** Naar een tab gaan (of naar boven scrollen als hij al open is). Staat er een venster open, dan gaat dat eerst weg; tikte je op
 *  de tab die al open was, dan blijft het daarbij. Binnen 2 minuten terug: alles staat nog zoals je het liet (core/tabstand.js); daarna begint de tab opnieuw, zoals bij de eerste keer openen. */
export function goTab(id) {
  const om = omleidingen[id]; if (om) { if (S.tab === om.tab) closeSheet(); else goTab(om.tab); return om.open() }
  const tb = getTab(id); if (tb && !tabAan(tb)) return;
  const tik = tikOpTab({ zelfde: S.tab === id, vensterOpen: $('#sheet').classList.contains('open') });
  closeSheet(); if (tik === 'venster') return;
  if (S.tab === id) { if (tb && tb.thuis && tb.thuis()) markStale(id); render(false); rolNaarBoven($('#scroller')); return }
  feedback('tab-wissel');
  const stand = standVan(id), wat = besluit(stand);
  if (wat === 'opnieuw') { vergeetStand(id); if (tb && tb.reset) tb.reset(); markStale(id) }   // te lang weg: als nieuw
  S.tab = id; render(false);
  stopScroll($('#scroller'), wat === 'herstel' ? stand.y : 0);   // ook: de vorige tab rolt niet door
  if (wat === 'herstel') herstelRijen(stand, $('#v-' + id));
}

/** De open tab bijwerken na nieuwe gegevens: lichte refresh als de tab die heeft (en die lukt), anders opnieuw tekenen. */
function refreshTab(force) {
  const tb = getTab(S.tab);
  if (tb && tb.refresh && !stuk.has(S.tab)) {
    const klaar = werk('ververs ' + S.tab);
    try { tb.refresh(); built[S.tab] = S.ver; prerender(); return }
    catch (e) { console.error(`Tab '${S.tab}' bijwerken mislukt:`, e); markStale(S.tab) }
    finally { klaar() }
  }
  render(force);
}

// nieuwe TMDB-gegevens: alles verouderd, open tab en open sheet bijwerken. Komen er veel achter elkaar binnen (een import, een
// lange lijst), dan hooguit eens per META_RUST ms opnieuw tekenen: de app blijft vlot en de laatste lading komt altijd in beeld.
export const META_RUST = 800;
let metaT = 0, metaLaatst = 0;
bewaakVinger();   // tekenen wacht zolang er een vinger op het scherm ligt, anders gaat je tik verloren
function bijwerken() {
  clearTimeout(metaT); metaT = 0; metaLaatst = Date.now();
  const klaar = werk('na nieuwe gegevens'); try { refreshTab(false); refreshSheet() } finally { klaar() }
}
const metaTekenen = () => zodraLos(bijwerken);
onMetaChange(({ meteen } = {}) => {
  S.ver++; tel('tmdb seintjes');
  if (meteen) return metaTekenen();          // de film die je net opent: meteen
  if (metaT) return;                          // staat al gepland
  const wacht = metaLaatst + META_RUST - Date.now();
  if (wacht <= 0) metaTekenen(); else metaT = setTimeout(metaTekenen, wacht);
});
/** Uitgelogd of alles gewist: elke tab begint opnieuw, en er blijft niets van de vorige stand in de pagina (ook niet in de tabs die je niet ziet). */
function schoonBeginnen() {
  for (const tb of tabs()) {
    vergeetStand(tb.id); try { tb.reset?.() } catch (e) { console.error(`Tab '${tb.id}' opnieuw beginnen mislukt:`, e) }
    markStale(tb.id); const sec = $('#v-' + tb.id); if (sec && tb.id !== S.tab) zetHtml(sec, '');
  }
  render(false);
}
// eigen gegevens veranderd (ook straks door sync): tabs verouderd
store.subscribe(e => {
  if (e.type === 'verstuurd') return;   // aan je films veranderde niets
  S.ver++; tel('store ' + e.type);
  if (e.type === 'wis') return schoonBeginnen();
  if (e.type !== 'sync') return;
  wantAllDocs();   // nieuwe films hebben nog TMDB-gegevens nodig
  queueMicrotask(() => zodraLos(bijwerken));   // pas tekenen als iedereen die luistert zijn deel bijwerkte (je diensten, je favorieten): anders staat er wat er vóór de sync was
});
opOnline(() => {
  clearFailed(); wantAllDocs(); laadOpnieuw(); refreshTab(true); refreshSheet();
});
opVoorgrond(() => { if (isOnline()) { laadOpnieuw(); probeerWeer() } });   // iOS breekt af wat nog liep toen je wegging, en een storing kan intussen voorbij zijn
// venster groter of kleiner gemaakt, tablet gedraaid: er passen meer of minder kolommen
opGroot(() => { if (zichtbaar) { markStale(...tabs().map(x => x.id)); render(false) } });
/* posters infaden zodra ze geladen zijn, en een plaatje met data-weg-bij-fout weghalen als het niet laadt.
   Eén luisteraar voor de hele app (load/error borrelen niet op, daarom 'capture') in plaats van een onload-attribuut in de
   HTML: zo mag de Content-Security-Policy (tools/pwa-plugin.js) inline JavaScript helemaal verbieden. */
document.addEventListener('load', e => { const i = e.target; if (i.matches?.('img.fi')) { i.classList.add('ok'); markeerGeladen(i.getAttribute('src')) } }, true);
document.addEventListener('error', e => { const i = e.target; if (i.matches?.('img[data-weg-bij-fout]')) i.remove(); else if (i.matches?.('img.fi')) posterMislukt(i) }, true);
/* posters die al geladen zijn meteen tonen (zonder infade) */
new MutationObserver(ms => {
  const klaar = werk('kijker geladen');
  for (const mu of ms) for (const n of mu.addedNodes) {
    if (n.nodeType !== 1) continue;
    (n.matches('img.fi') ? [n] : n.querySelectorAll('img.fi')).forEach(i => { if (i.complete && i.naturalWidth) { i.classList.add('ok'); markeerGeladen(i.getAttribute('src')) } })
  }
  klaar();
}).observe(document.body, { childList: true, subtree: true });
