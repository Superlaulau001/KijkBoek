// Het toetsenbord. De pagina blijft staan; alleen wat erachter zou verdwijnen gaat omhoog, precies gelijk met het toetsenbord, en later weer omlaag.
//
// In de iOS-app vertelt de schil net van tevoren hoe hoog het toetsenbord wordt (ios/App/App/CapacitorView.swift). Dan gaat het zoals bij elke beweging in de app
// (ui/beweeg): onthoud waar alles staat, zet het scherm in één keer goed (--toets, html.kbd, en rollen als je veld er anders achter zit), en laat wat daardoor
// versprong van zijn oude naar zijn nieuwe plek glijden, in de vaart van het toetsenbord. Wat niet hoeft te veranderen, verandert dus ook niet. Vertrekt het
// toetsenbord even later echt, dan horen we hoe laat dat was, en loopt onze beweging er vanaf dan precies gelijk mee.
// iOS schuift bij een toetsenbord zelf ook de hele pagina omhoog, met de kop erbij. In de app houdt de schil dat tegen. Op de website (een tablet) geven we een veld in
// een venster daarom zelf de focus als je erop tikt: dan schuift de browser niet, en glijdt het net als in de app. Schoof hij toch, dan zetten we de pagina meteen terug.
//
// --toets op html = zo hoog is het toetsenbord. --kbd in .sheet = zoveel daarvan ligt over het venster: minder als de tabbalk er nog onder staat (oud.css).
import { $, rolNodig } from './dom.js';
import { getDev } from './viewport.js';
import { werk } from './meting/index.js';
import { onWissel, topS } from './sheets.js';
import { isNative } from './platform.js';
import { an, daarna, laag, mag } from '../ui/beweeg/basis.js';
import { DUUR, toetsRest, toetsStappen } from '../ui/beweeg/stappen.js';

const html = document.documentElement, app = isNative();
let hoog = 0;         // zo hoog is het toetsenbord, of wordt het
let ruimte = 0;       // zoveel daarvan houdt het vak vrij: 0 als je op een tab typt, want daar staat het veld bovenaan
let vak = null;       // het vak waarin je typt, en dat zelf rolt
let rol = null;       // {van, naar}: zo ver rolde het vak om je veld te laten zien. Gaat het toetsenbord weg, dan rolt het terug
let net = 0;          // tot dan is dat rollen nog vers. Een ander veld heeft vaak ook een ander toetsenbord (cijfers, of geen suggesties), en dat zegt iOS net iets later
let lopend = [], vloer = { van: 0, naar: 0, begin: 0 }, straks = 0, streepje = null;   // streepje: na deze beweging komt het terug in je veld
let eigen = null;     // het veld dat we nu zelf de focus geven: dan rolt de browser niet
// Zoveel ms na de aankondiging vertrekt het toetsenbord. Dat verschilt per toestel (4 tot 90), dus we rekenen op net zo lang als de vorige keer. Horen we daarna hoe laat het
// echt vertrok, dan gaan we daar gelijk mee lopen. De eerste keer wachten we op dat bericht: iOS moet het toetsenbord dan nog laden (vlak na installeren via Xcode duurt dat
// soms seconden), en zou de pagina intussen vertrekken, dan sprong ze.
const aanloop = { op: 3000, neer: 3000 };
let gok = 0;          // toen kwam de aankondiging waar alles nu op rekent. 0 = we weten hoe laat het echt vertrok

/** Een ander veld, of een ander scherm terwijl je typt. Dat houdt de telefoon even bezig, en hoort er een lager toetsenbord bij, dan zegt iOS dat pas net daarna. Daarom
 *  begint het glijden een tiende seconde later: komt dat bericht, dan verandert alleen waar het heen gaat. Zo zie je ook het begin, en gaat het in één keer goed. */
const zo = () => (vanaf = performance.now() + 100);
let vanaf = 0;

const rand = el => el.getBoundingClientRect(), bodem = () => rand(document.body).bottom;
/** Een venster, een account maken met je filmpas (.pmrol), of een ander inlogscherm: dat laatste laten we op de website aan de browser over. */
const VAK = '#panel, .pmrol' + (app ? ', #poort' : '');
function typVak() { const a = document.activeElement; return a && /^(INPUT|TEXTAREA)$/.test(a.tagName) ? a.closest(VAK) : null }
/** Een venster dat nog omhoog komt, staat zoveel lager dan straks. */
const nog = () => (vak?.id === 'panel' ? rand(vak).top - rand(vak.parentElement).top - vak.offsetTop : 0);
function stop() { lopend.forEach(a => a.cancel()); lopend = [] }

/** Waar iets nu staat, ook als het nog onderweg is. eind = waar het laatste dat erin zit ophoudt: de berichten van een gesprek hangen onderaan hun vak, dus dan
 *  blijft het vak zelf staan maar gaat wat erin zit omhoog. */
function plek(el) {
  const r = rand(el); let k = el.lastElementChild; while (k && !rand(k).height) k = k.previousElementSibling;
  return { el, top: r.top, onder: r.bottom, eind: k ? rand(k).bottom : r.bottom };
}
/** Wat er direct in het vak staat. In een deel met data-los gaat alles apart: daar hangt een knop onderaan, en staan je velden bovenaan. */
const delen = () => [...vak.children].flatMap(el => (el.matches('[data-los]') ? [...el.children] : el));
/** Alles wat kan verspringen en nu te zien is: een melding onderin, en het vak met wat erin staat. */
const plekken = metVak => [...(metVak ? [vak, ...delen()] : []), $('#savebar'), $('#toast')].filter(el => { const r = el && rand(el); return r && r.height > 1 && r.right > 0 }).map(plek);

/** Glijden, precies gelijk met het toetsenbord. sinds = toen begon het, of dan begint het (op de klok van performance.now). Is ons eerste beeldje later, dan slaat de
 *  beweging dat stukje over. Moet het nog beginnen, dan zit dat wachten in de beweging zelf: zo staat ze al klaar bij iOS voordat het toetsenbord vertrekt. */
function ga(el, van, naar, sinds) { const wacht = Math.max(0, sinds - performance.now()), a = an(el, toetsStappen(van, naar), DUUR.toets, { wacht }); a.startTime = sinds - wacht; lopend.push(a) }
/** Zo laat vertrok het echt: alles gaat daar gelijk mee lopen. Alleen niet terug: waren we al te vroeg weg, dan blijft het zo.
 *  (Met currentTime: een andere startTime neemt iOS niet over als de beweging al loopt.) */
function gelijk(sinds) {
  if (performance.now() > vloer.begin && sinds > vloer.begin + 8) return;
  vloer.begin = sinds; for (const a of lopend) if (a.playState === 'running') a.currentTime = document.timeline.currentTime - sinds + a.effect.getTiming().duration - DUUR.toets;
}
/** Van waar het stond naar waar het nu staat. Eerst alles meten, dan pas bewegen: anders meet je de beweging mee. */
function glijd(was, sinds) {
  const nu = was.filter(w => w.el.isConnected).map(w => [w, plek(w.el)]), over = nog(), zelf = nu.find(([w]) => w.el === vak);
  const mee = zelf ? zelf[0].top - zelf[1].top : 0;   // zo ver ging het vak zelf: wat erin zit gaat dan vanzelf mee
  for (const [w, n] of nu) {
    let ver = w.top - n.top; if (w.el !== vak && Math.abs(ver) < 1) ver = w.eind - n.eind;
    if (w.el !== vak && vak.contains(w.el)) ver -= mee;
    if (Math.abs(ver) < 1 || Math.max(w.onder, n.onder) < 0 || Math.min(w.top, n.top) > innerHeight) continue;
    ga(w.el, w.el === vak ? ver + over : ver, 0, sinds);
  }
}
/** Het vlak achter het toetsenbord (.vloer in oud.css) gaat er ook gelijk mee op en neer. */
function glijdVloer(naar, sinds) {
  const van = vloer.naar + (vloer.van - vloer.naar) * toetsRest(performance.now() - vloer.begin); if (!vloer.el && !naar) return;
  if (!vloer.el) { vloer.el = laag('vloer'); document.body.append(vloer.el) }
  vloer.el.style.transform = `translateY(${-naar}px)`; Object.assign(vloer, { van: sinds === null ? naar : van, naar, begin: sinds ?? 0 });
  if (sinds !== null && Math.abs(van - naar) > 1) ga(vloer.el, -van, -naar, sinds);
}
/** Tot hier zie je iets van dit vak: tot zijn onderkant, of tot het toetsenbord dat eroverheen ligt. */
export const zichtTot = el => Math.min(rand(el).bottom, bodem() - ruimte);
/** Zolang je veld nog onderweg is, zie je het streepje niet: iOS zet dat al waar het veld straks staat. */
function verbergStreepje() {
  const veld = document.activeElement, mee = typVak() && lopend.find(a => a.effect.target.contains(veld)); if (!mee) return;
  streepje = mee; veld.style.caretColor = 'transparent'; daarna(mee, () => { if (streepje === mee || document.activeElement !== veld) veld.style.caretColor = '' });
}

/** Zover rollen dat je veld tussen de kop en het toetsenbord staat. Wil een veld er ook iets onder laten zien, dan heeft het scroll-margin-bottom.
 *  We rollen alleen het vak zelf: scrollIntoView kent het toetsenbord niet, en schoof daarom de hele app omhoog (27 dec 2026 gezien in de simulator). */
export function toonVeld() {
  const veld = document.activeElement; if (!typVak()) return;
  vak = typVak(); const r = rand(veld), v = rand(vak), op = nog(), kop = $('.kopbalk', vak); if (kop?.contains(veld)) return;
  const voet = [...vak.children].find(el => el.matches('.gvoet, .lvoet') && !el.contains(veld));
  const boven = Math.max(v.top, kop ? rand(kop).bottom : 0) - op, onder = Math.min(v.bottom - op, bodem() - ruimte) - (voet ? voet.offsetHeight : 0);
  const bij = Math.min(parseFloat(getComputedStyle(veld).scrollMarginBottom) || 0, Math.max(0, onder - boven - r.height - 24));   // nooit meer dan er past: je veld zelf gaat voor
  const n = rolNodig({ top: r.top - op, bottom: r.bottom - op + bij }, boven, onder); if (!n) return;
  const van = rol && Math.abs(vak.scrollTop - rol.naar) < 2 ? rol.van : vak.scrollTop;
  vak.scrollTop += n; rol = ruimte ? { van, naar: vak.scrollTop } : null; net = performance.now() + 1000;
}

/** De app gaat zelf naar een ander veld. Is het toetsenbord er al, dan rollen we precies ver genoeg; deed de browser dat daarna ook nog, dan schoot de pagina door. */
export function naarVeld(veld) { eigen = hoog ? veld : null; veld.focus({ preventScroll: hoog > 0 }); eigen = null }

/** Er staat een ander scherm in dit vak, en je typt misschien meteen verder. Het begint bovenaan, of zover gerold als je veld nodig heeft. van = zo ver was het
 *  gerold: wat er al stond, glijdt vandaar naar zijn nieuwe plek. */
export function beginWeer(rolvak, van) {
  stop(); rol = null; rolvak.scrollTop = 0; toonVeld(); const ver = rolvak.scrollTop - van;
  if (Math.abs(ver) > 1 && mag()) { const begin = zo(); for (const el of rolvak.children) ga(el, ver, 0, begin) }
}

/** Het vak heeft geen ruimte voor het toetsenbord meer nodig. */
function vrij() { clearTimeout(straks); $('#sheet').style.removeProperty('--toets'); html.classList.remove('kbd'); ruimte = 0; rol = null }

/** Het scherm goed zetten voor een toetsenbord van deze hoogte. sinds = toen begon het te bewegen, of null: het staat er ineens. Dan glijdt er niets, tenzij er al iets gleed. */
function zet(nieuw, sinds = null) {
  const klaar = werk('toetsenbord'), nu = typVak(), echt = nieuw >= 40 && !getDev() ? nieuw : 0, moet = nu ? echt : 0, venster = $('#sheet'); hoog = nieuw; gok = 0;
  try {
    if (nu && nu !== vak) { vak = nu; rol = null }
    const glij = (sinds !== null || lopend.some(a => a.playState === 'running')) && mag();
    // Het venster gaat zelf dicht: dan schuift het weg zoals het er staat, en pas als het weg is komt de ruimte vrij.
    const weg = !moet && ruimte > 0 && vak.id === 'panel' && !venster.hidden && !venster.classList.contains('open'), om = !weg && (moet > 0 || ruimte > 0);
    const was = glij ? plekken(om) : [], onder = om ? vak.scrollHeight - vak.clientHeight - vak.scrollTop : 0, y = om ? vak.scrollTop : 0;
    stop(); html.style.setProperty('--toets', echt + 'px');
    if (weg) { venster.style.setProperty('--toets', ruimte + 'px'); clearTimeout(straks); straks = setTimeout(vrij, 360) }
    else if (om) {
      // Terug naar waar het stond: het toetsenbord gaat weg, of het blijkt lager dan waar we net voor rolden (dan hoefde het minder ver). Zelf intussen gerold: dan blijf je daar.
      const terug = (!moet || (moet < ruimte && performance.now() < net)) && rol && Math.abs(y - rol.naar) < 2 ? rol.van : null;
      if (moet) { clearTimeout(straks); venster.style.removeProperty('--toets'); html.classList.add('kbd'); ruimte = moet } else vrij();
      if (vak.id === 'panel' && topS()?.onder) vak.scrollTop = vak.scrollHeight - vak.clientHeight - onder;   // een gesprek: wat onderaan te lezen was, blijft onderaan te lezen
      else { if (terug !== null) { vak.scrollTop = terug; rol = null } if (moet) toonVeld() }
    }
    if (glij) { const begin = sinds ?? Math.max(performance.now(), vanaf); glijd(was, begin); verbergStreepje() }
    glijdVloer(moet, glij ? sinds : null);
  } finally { klaar() }
}
// Er staat een ander scherm in het venster. Typ je daar niet meteen verder, dan staat het er gewoon, en schuift het toetsenbord er overheen weg.
onWissel(() => queueMicrotask(() => { if (ruimte && vak.id === 'panel' && !typVak()) { stop(); vrij() } }));

// Een ander veld, terwijl het toetsenbord er al is. Koos de browser het zelf (het pijltje boven het toetsenbord), dan rolt hij er op de website ook zelf heen: daarna pas, en zonder te glijden.
document.addEventListener('focusin', e => {
  const weer = sinds => { if (hoog && typVak()) zet(hoog, sinds) };
  if (app || e.target === eigen) weer(zo()); else setTimeout(weer, 50);
});
if (app) {
  // Eerst de aankondiging (zonder begin), en als het echt vertrokken is nog eens, met hoe laat dat was. iOS zegt allebei soms dubbel.
  addEventListener('toetsenbord', ({ detail: { hoog: h, duur, begin } }) => {
    h = Math.round(h); const nu = performance.now(), kant = h ? 'op' : 'neer';
    if (!begin) { if (h !== hoog) { zet(h, duur ? nu + aanloop[kant] : null); gok = duur ? nu : 0 } }
    else if (gok && h === hoog) { const sinds = nu - Math.max(0, Date.now() - begin); aanloop[kant] = Math.max(0, Math.min(150, sinds - gok)); gok = 0; gelijk(sinds) }
  });
} else if (window.visualViewport) {
  // Bij een tik op een veld schuift Safari zelf de hele pagina omhoog. Geven wij dat veld de focus, dan laat hij dat, en kan het glijden zoals in de app.
  let vinger = false; addEventListener('pointerdown', e => { vinger = e.pointerType === 'touch' }, true);
  document.addEventListener('mousedown', e => {
    const veld = e.target.closest(':is(#panel, .pmrol) :is(textarea, input:is(:not([type]), [type="text"], [type="search"], [type="url"], [type="email"], [type="tel"], [type="password"], [type="number"]))');
    const al = veld === document.activeElement; if (!vinger || !veld || (al && (hoog || !vak))) return;   // al: je verborg alleen het toetsenbord, en tikt nu weer op hetzelfde veld
    e.preventDefault(); if (al) veld.blur(); eigen = veld; veld.focus({ preventScroll: true }); eigen = null;
    const p = document.caretPositionFromPoint?.(e.clientX, e.clientY), n = p?.offsetNode === veld ? p.offset : veld.value.length; if (veld.selectionStart !== null) veld.setSelectionRange(n, n);   // het streepje waar je tikte
  });
  const kijk = () => {
    const vv = visualViewport, schoof = scrollY > 0 || vv.offsetTop > 0; if (schoof && typVak()) scrollTo(0, 0);
    const onder = rand(document.body).height - vv.height * (vv.scale || 1), h = onder < 40 ? 0 : Math.max(40, Math.round(onder - vv.offsetTop));   // ingezoomd telt niet mee
    if (h !== hoog || schoof) zet(h, schoof ? null : performance.now());
    html.style.setProperty('--kbtop', (ruimte ? Math.max(0, Math.round(vv.offsetTop)) : 0) + 'px');
  };
  for (const wat of ['resize', 'scroll']) visualViewport.addEventListener(wat, kijk);
  // Safari meldt niet altijd dat er iets veranderde. Kwam de balk met de pijltjes en het vinkje er later bij, dan lag het schrijfvak daarachter tot je het toetsenbord dichtdeed
  // (29 dec 2026, één keer gezien in de simulator). Daarom kijken we na het openen nog een paar keer, en bij elke letter. Klopt het al, dan verandert er niets. In de app hoeft
  // dit niet: daar meldt iOS elke verandering aan de schil.
  document.addEventListener('focusin', () => [300, 700, 1500].forEach(ms => setTimeout(kijk, ms))); document.addEventListener('input', kijk);
}
