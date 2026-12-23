// Sheets: schermen die van onderen openschuiven, met een stapel (terugknop) en omlaag vegen om te sluiten.
// Een feature registreert de tekenfunctie met router.registerSheet('soort', desc => openSheet(html)),
// en opent hem met show({k:'soort', ...}). desc is het 'beschrijvings'-object van dat sheet; het
// mag eigen staat bewaren (zoals desc.confirm), want het blijft op de stapel staan.
import { $, zetHtml, vergeetHtml, stopScroll, zetUit } from './dom.js';
import { getSheet, genavigeerd, accountUitleg, sheetAdressen } from './router.js';
import { registerActions } from './actions.js';
import { sheetTop } from '../ui/sheet.js';
import { feedback } from './feedback/index.js';
import { naarBesluit, zelfdeScherm } from './stapel.js';
import { werk } from './meting/index.js';
import { isGroot, isLaptop, opGroot } from './groot.js';

let stack = [], getekend = null;   // getekend = het scherm (desc) dat nu in het venster staat
let sluitT = 0, keer = 0;           // sluitT: het venster glijdt nu weg; keer: telt openen en sluiten, voor de beelden die nog komen
const refreshers = new Map(), openHooks = [], closeHooks = [], showHooks = [];

/** Het bovenste sheet (desc), of undefined. */
export const topS = () => stack[stack.length - 1];
/** Het sheet onder het bovenste, of undefined. */
export const belowTop = () => stack[stack.length - 2];
export const stackSize = () => stack.length;

/** Seintje bij openen/sluiten van de sheet-laag (bijv. om video te pauzeren). */
export const onSheetOpen = fn => { openHooks.push(fn); };
export const onSheetClose = fn => { closeHooks.push(fn); };
/** Seintje vlak voordat er een scherm komt, ook als er al een open is. Voor een eigen laag erboven die dan weg moet (de losse zegel). */
export const onShow = fn => { showHooks.push(fn); };

/**
 * Wat er moet gebeuren met een open sheet als er nieuwe gegevens binnenkomen.
 * Zonder registratie: niets. Geef keepTop mee om hem gewoon opnieuw te tekenen.
 */
export const registerSheetRefresh = (soort, fn) => { refreshers.set(soort, fn); };

/** Een schermlezer noemt een venster bij zijn kop. Zonder kop: 'dialoogvenster', en verder niets. */
const geefNaam = p => { const kop = p.querySelector('h1, h2, h3')?.textContent.trim(); if (kop) p.setAttribute('aria-label', kop); else p.removeAttribute('aria-label') };

/** Wat onder het venster ligt even uitzetten, ook voor VoiceOver. Met tabbalk blijft de tabbalk werken. */
const eronder = (uit, tabs) => { zetUit($('#scroller'), 'venster', uit); zetUit($('#tabs'), 'venster', uit && !tabs) };

/* Een laptop heeft plek voor twee dingen. mag(desc) → true = dit scherm mag naast de lijst staan waar je het koos (een gesprek naast je gesprekken).
   De lijst blijft dan gewoon werken, en wat je daar kiest komt in de plaats van wat er openstond. toon(desc) = dit staat er nu naast (of null). */
const naasten = [], wortel = () => document.documentElement?.classList;
export const registerNaast = (mag, toon) => { naasten.push({ mag, toon }); };
const naastLijst = d => isLaptop() && !!d && naasten.some(n => n.mag(d));
/** Staat er nu een scherm naast de lijst? */
export const isNaast = () => stack.length > 0 && $('#sheet').classList.contains('naast');   // bij het sluiten houdt hij de klasse nog even, om op zijn plek te vervagen
let uitLijst = false;   // was de laatste klik in de pagina zelf, en niet in het venster?
document.addEventListener('click', e => { uitLijst = !!e.target.closest?.('#scroller') }, true);

/* Op een groot scherm ligt een korte vraag als klein venster over de pagina waar je was (een film, een gesprek). Er is maar één #panel, dus die pagina zelf
   schuift zolang in een tweede vak (.achter). Zo blijft ze te zien, en staat ze er na het sluiten weer precies zo, ook met wat je er net typte.
   Op een telefoon alleen als het venster dat zelf wil (desc.over). Anders sluit je daar met wegvegen alles, dus ook de film eronder. */
const over = d => isGroot() || !!d?.over;
const paginas = new WeakSet();       // de schermen die de hele pagina vullen; de rest is een klein venster
let achter = null, overgang = '';    // achter: {el, d, html}. overgang: hoe het nieuwe scherm in beeld komt (zie navAnim)
const paginaIn = rij => rij.filter(d => paginas.has(d)).pop();
function ruimAchter() { achter?.el.remove(); achter = null }

/** Er komt een ander scherm in #panel. Twee films waarvan nog niets bekend is geven dezelfde html, terwijl de eerste intussen is bijgewerkt
 *  (refreshFilm). Daarom begint een ander scherm altijd vers; anders bleven zijn poster en verhaal staan onder de titel van de tweede. */
function wissel(p, d, klein) {
  const html = p.__kbHtml; vergeetHtml(p); overgang = '';
  if (achter?.d === d && !klein) { p.replaceChildren(...achter.el.childNodes); p.__kbHtml = achter.html; overgang = 'geen' }
  else if (klein && paginas.has(getekend) && stack.includes(getekend)) {
    ruimAchter(); const el = document.createElement('div'), y = p.scrollTop;
    el.className = p.className + ' achter'; el.inert = true; el.append(...p.childNodes); $('#sheet').prepend(el); el.scrollTop = y;
    achter = { el, d: getekend, html }; overgang = 'opkomst';
  }
  getekend = d;
}

/** Zet html in het sheet en schuif het open als het dicht was. opt: {tall, full, kaal, tabs, smal}. kaal = over het hele scherm en zonder
 *  greep en terugknop: het scherm tekent zelf een knop met data-act="back" (filmscherm). tabs = de tabbalk blijft staan en werkt. */
export function openSheet(html, opt = {}) {
  const s = $('#sheet'), p = $('#panel'), d = topS(), klein = over(d) && !opt.kaal, tabs = !!opt.tabs || (!!opt.kaal && isGroot());   // links is er altijd plek voor het menu
  if (opt.kaal) paginas.add(d); else paginas.delete(d);
  const pagina = opt.kaal ? d : klein ? paginaIn(stack) : null, naast = naastLijst(pagina);
  if (d !== getekend) wissel(p, d, klein);
  if (achter && (!klein || !stack.includes(achter.d))) ruimAchter();
  if (!s.classList.contains('open')) feedback('sheet-open');
  p.className = 'panel' + (opt.tall ? ' tall' : '') + (opt.full ? ' full' : '') + (opt.kaal ? ' kaal' : '') + (opt.smal ? ' smal' : '');
  s.classList.toggle('met-tabs', tabs); p.setAttribute('aria-modal', String(!tabs));
  s.classList.toggle('naast', naast); s.classList.toggle('eerste', stack[0] === (pagina || d)); wortel()?.toggle('naast', naast);
  naasten.forEach(n => n.toon(naast ? stack[0] : null));
  $('#savebar').classList.toggle('insheet', !tabs);   // met tabbalk staat de melding gewoon daarboven
  zetHtml(p, (opt.kaal ? '' : sheetTop(stack.length > 1 && !(klein && paginas.has(belowTop())))) + html);   // boven een pagina is het kruisje genoeg
  geefNaam(p);
  eronder(!naast || klein, tabs);
  if (s.hidden || sluitT) {
    // Ook als het vorige venster nog wegglijdt: dan komt het weer omhoog. Zonder dat verdween het nieuwe scherm meteen, terwijl
    // de pagina eronder uit bleef staan: niets reageerde meer tot je de app opnieuw startte.
    if (sluitT) { clearTimeout(sluitT); weggegleden() }
    stopScroll(p, 0); stopScroll($('#scroller'), $('#scroller').scrollTop);   // de pagina eronder rolt niet door
    s.hidden = false; openHooks.forEach(f => f());
    const k = ++keer;
    requestAnimationFrame(() => requestAnimationFrame(() => { if (k === keer) s.classList.add('open') }));   // intussen al gesloten: niet
  }
}

const NAV = ['navin', 'navback', 'opkomst'];
/** Verder schuift van rechts in beeld, terug van links. Een klein venster over een pagina komt op, en de pagina erachter stond er al. */
function navAnim(dir) {
  const p = $('#panel'); p.classList.remove(...NAV); if (overgang === 'geen' || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  void p.offsetWidth; p.classList.add(overgang || dir);
  clearTimeout(navAnim.t); navAnim.t = setTimeout(() => p.classList.remove(...NAV), 460);
}

/** Waar een scherm begint: bovenaan, of onderaan als het zelf desc.onder zet (een gesprek). */
const plek = (d, y) => y ?? (d.onder ? $('#panel').scrollHeight : 0);

/** Toon een sheet. replace = vervang het bovenste; fresh = begin een nieuwe stapel. */
export function show(desc, { replace = false, fresh = false } = {}) {
  if (uitLijst && topS() && isNaast() && naastLijst(desc)) { if (zelfdeScherm(topS(), desc)) return; fresh = true }
  showHooks.forEach(f => f());
  const push = !fresh && !replace && !$('#sheet').hidden && stack.length > 0;
  if (fresh || $('#sheet').hidden) stack = [];
  if (replace) stack.pop();
  if (push) stack[stack.length - 1].sc = $('#panel').scrollTop;
  stack.push(desc); drawTop(); stopScroll($('#panel'), plek(desc));
  if (push) navAnim('navin');
}

/** Eén sheet terug (of sluiten als het de laatste was). */
export function back() { stack.pop(); if (!stack.length) return closeSheet(); drawTop(); const d = topS(); stopScroll($('#panel'), plek(d, d.sc)); navAnim('navback'); genavigeerd() }

/** Naar een scherm, of terug als het net onder het bovenste staat (zo stapelen gesprek en Samen niet eindeloos). */
export function naar(desc) { if (!$('#sheet').hidden && naarBesluit(belowTop(), desc) === 'terug') back(); else show(desc) }

/** Teken het bovenste sheet opnieuw. */
export function drawTop() {
  const d = topS(), heel = stack, onder = over(d) && d !== getekend && !paginas.has(d) && paginaIn(stack);
  // terug bij een klein venster: de pagina eronder is intussen weg, dus die eerst weer neerzetten
  if (onder && onder !== getekend && onder !== achter?.d) { stack = heel.slice(0, heel.indexOf(onder) + 1); drawTop(); $('#panel').scrollTop = onder.sc || 0; stack = heel }
  const klaar = werk('sheet ' + d.k); try { getSheet(d.k)(d) } finally { klaar() }
}

/** Teken het bovenste sheet opnieuw en houd de scrollpositie. */
export function keepTop() { const p = $('#panel'), y = p.scrollTop; drawTop(); p.scrollTop = y }

/** De open vensters van onder naar boven, en ze in één keer goed zetten: de terugknop van de browser (core/adres.js) kan meer stappen tegelijk doen. */
export const stapel = () => [...stack];
export function zetStapel(nieuw, { stil = false } = {}) {
  const d = nieuw[nieuw.length - 1], was = topS(); if (!d) return closeSheet();
  showHooks.forEach(f => f());
  const terug = stack.includes(d); if (was) was.sc = $('#panel').scrollTop;
  stack = [...nieuw]; drawTop(); stopScroll($('#panel'), plek(d, d.sc));
  if (was && was !== d && !stil) navAnim(terug ? 'navback' : 'navin');
}

/** Na het wegglijden: wat het vegen op het venster zette, weer weg. */
function weggegleden() { sluitT = 0; for (const e of [$('#panel'), $('.scrim')]) { e.style.transform = ''; e.style.transition = '' } }

export function closeSheet() {
  const s = $('#sheet'); if (s.hidden || sluitT) return;
  const p = $('#panel'), sc = $('.scrim');
  if (p.style.transform) p.style.transform = 'translate3d(0,100%,0)';
  sc.style.opacity = '';
  eronder(false);
  s.classList.remove('open'); wortel()?.remove('naast'); stack = []; naasten.forEach(n => n.toon(null)); $('#savebar').classList.remove('insheet');
  closeHooks.forEach(f => f());
  if (document.activeElement) document.activeElement.blur();
  keer++;
  sluitT = setTimeout(() => { s.hidden = true; weggegleden(); ruimAchter() }, matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 340);
}

/** Het kruisje, 'Klaar', ernaast klikken of wegvegen. Een klein venster sluit alleen zichzelf: de pagina waar het overheen lag blijft open. */
function sluit() {
  const onder = over(topS()) && !paginas.has(topS()) && paginaIn(stack); if (!onder) return closeSheet();
  if (!isGroot()) glijWeg($('#panel'));
  weggegleden(); zetStapel(stack.slice(0, stack.indexOf(onder) + 1));
}
/** Op een telefoon glijdt het omlaag weg. Dat is alleen nog een plaatje: de pagina eronder doet het al weer. */
function glijWeg(p) {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const el = p.cloneNode(true); el.removeAttribute('id'); el.classList.remove(...NAV); el.inert = true; p.after(el);
  void el.offsetHeight; el.style.transform = 'translate3d(0,100%,0)'; setTimeout(() => el.remove(), 340);
}

/** Escape: één ding terug. Wat je aan het typen bent gaat daar niet mee weg: dan gaat eerst alleen de cursor eruit. */
function escape(e) {
  if (e.key !== 'Escape' || e.isComposing || $('#sheet').hidden || $('#sheet').inert) return;   // inert: de inlogpoort ligt eroverheen
  if (!isGroot()) return sluit();
  const veld = e.target.matches?.('textarea, input[type="search"]') && e.target.value.trim() ? e.target : null;
  if (veld?.type === 'search') { e.preventDefault(); veld.value = ''; veld.dispatchEvent(new window.Event('input', { bubbles: true })) }
  else if (veld) veld.blur();
  else if (paginas.has(topS())) back();
  else sluit();
}

/** Na nieuwe gegevens: het open sheet bijwerken (zie registerSheetRefresh). */
export function refreshSheet() {
  if ($('#sheet').hidden || !stack.length) return;
  const d = topS(), fn = refreshers.get(d.k);
  if (fn && !accountUitleg(sheetAdressen().get(d.k)?.account, 'venster')) fn(d);
}

registerActions({ close: () => sluit(), back: () => back() });
opGroot(() => { if (!$('#sheet').hidden && stack.length) keepTop() });   // een venster van een andere maat kan ergens anders horen te staan
document.addEventListener('keydown', escape);

/** Hoeveel pixels een vinger beweegt voordat de richting vaststaat (ook voor de sterren, features/film/stars.js). */
export const VEEG_DREMPEL = 8;

/* sheet omlaag vegen om te sluiten: alleen het venster beweegt, vloeiend, en glijdt bij loslaten verder weg */
export function initSheetSwipe() {
  const p = $('#panel'), sc = $('.scrim'); let y0 = null, x0 = 0, zijwaarts = false, dy = 0, drag = false, pts = [], ph = 0, raf = 0;
  const paint = () => { raf = 0; p.style.transform = `translate3d(0,${dy}px,0)`; sc.style.opacity = String(Math.max(0, 1 - dy / ph)) };
  const begin = y => { drag = true; y0 = y; ph = Math.max(300, p.offsetHeight); p.style.transition = 'none'; sc.style.transition = 'none' };
  p.addEventListener('touchstart', e => {
    const el = e.target;
    if (e.touches.length > 1 || el.closest('textarea,.step,.hscroll,.zaal') || el.closest('input')) { y0 = null; return }
    // de sterren op het filmscherm: daar veeg je zijwaarts om te beoordelen; het sheet beweegt alleen als je vooral omlaag veegt
    zijwaarts = !!el.closest('#srow');
    y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; dy = 0; drag = false; pts = [[performance.now(), y0]];
  }, { passive: true });
  p.addEventListener('touchmove', e => {
    if (y0 === null) return;
    const y = e.touches[0].clientY, d = y - y0;
    if (!drag && zijwaarts) {
      const dx = Math.abs(e.touches[0].clientX - x0);
      if (Math.max(dx, Math.abs(d)) <= VEEG_DREMPEL) return;                    // richting nog niet duidelijk
      if (dx >= Math.abs(d) || d < 0 || p.scrollTop > 0) { y0 = null; return }  // beoordelen of omhoog: niet het sheet
      begin(y);
    }
    if (!drag) {
      if (d > 3 && p.scrollTop <= 0) begin(y)
      else if (d < -3 || p.scrollTop > 0) { y0 = null; return }
      else { if (p.scrollTop <= 0 && d > 0) e.preventDefault(); return }
    }
    e.preventDefault();
    dy = Math.max(0, y - y0);
    const now = performance.now(); pts.push([now, y]); while (pts.length > 2 && now - pts[0][0] > 100) pts.shift();
    if (!raf) raf = requestAnimationFrame(paint);
  }, { passive: false });
  const end = () => {
    if (y0 === null || !drag) { y0 = null; drag = false; return }
    y0 = null; drag = false; if (raf) { cancelAnimationFrame(raf); paint() }
    const a = pts[0], z = pts[pts.length - 1], vel = (z[1] - a[1]) / Math.max(16, z[0] - a[0]);
    if (dy > 110 || (vel > .35 && dy > 24)) {
      // glijdt weg met ongeveer de snelheid van je vinger
      const ms = Math.round(Math.min(340, Math.max(180, (ph - dy) / Math.max(vel, .9))));
      p.style.transition = `transform ${ms}ms cubic-bezier(.25,.8,.35,1)`; sc.style.transition = `opacity ${ms}ms ease-out`; sluit();
    } else {
      p.style.transition = 'transform .36s cubic-bezier(.2,.85,.25,1)'; sc.style.transition = ''; p.style.transform = ''; sc.style.opacity = '';
      setTimeout(() => { if (!drag) p.style.transition = '' }, 380)
    }
  };
  p.addEventListener('touchend', end); p.addEventListener('touchcancel', end);
}
