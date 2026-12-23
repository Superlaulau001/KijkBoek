// Sheets: schermen die van onderen openschuiven, met een stapel (terugknop) en omlaag vegen om te sluiten.
// Een feature registreert de tekenfunctie met router.registerSheet('soort', desc => openSheet(html)),
// en opent hem met show({k:'soort', ...}). desc is het 'beschrijvings'-object van dat sheet; het
// mag eigen staat bewaren (zoals desc.confirm), want het blijft op de stapel staan.
import { $, zetHtml, vergeetHtml, stopScroll, focusKnop, onthoudFocus } from './dom.js';
import { rijStanden, zetRijen } from './tabstand.js';
import { getSheet, genavigeerd } from './router.js';
import { registerActions } from './actions.js';
import { sheetTop } from '../ui/sheet.js';
import { feedback } from './feedback/index.js';
import { naarBesluit } from './stapel.js';
import { werk } from './meting/index.js';
import { toast } from './toast.js';
import { t } from './i18n/index.js';

let stack = [], getekend = null;   // getekend = het scherm (desc) dat nu in het venster staat
let sluitT = 0, keer = 0;           // sluitT: het venster glijdt nu weg; keer: telt openen en sluiten, voor de beelden die nog komen
let sleept = false, verversNa = false;   // sleept: je veegt het venster nu omlaag; verversNa: er kwamen intussen nieuwe gegevens
let terugFocus = null;                   // VoiceOver/toetsenbord: terug naar de knop waar je het venster mee opende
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

/** Wat onder het venster ligt even uitzetten, ook voor VoiceOver. Met tabbalk blijft de tabbalk werken. */
let onder = [false, false]; const lagen = new Map();
const zetUit = () => { const laag = lagen.size > 0; $('#scroller').inert = laag || onder[0]; $('#tabs').inert = laag || onder[1]; $('#sheet').inert = laag };
const eronder = (uit, tabs) => { onder = [uit, uit && !tabs]; zetUit() };
/** Een eigen laag boven alles (de losse zegel, de inlogpoort, het privacybeleid): alles eronder uit zolang hij er is. Gaat er intussen
 *  een venster open of dicht, of ligt er nog een laag, dan klopt het daarna nog steeds. */
export const bovenlaag = (aan, wie, sluit) => { if (aan) lagen.set(wie, sluit); else lagen.delete(wie); zetUit() };
/** Alle eigen lagen dicht die zichzelf kunnen sluiten: de inlogpoort komt eroverheen, en na het inloggen moeten ze er niet nog staan. */
export const sluitLagen = () => [...lagen.values()].forEach(sluit => sluit && sluit());

/** De titel van het scherm is de naam van het venster (VoiceOver leest die voor). Ook aanroepen als alleen de titel verandert. */
export function noemVenster() { const p = $('#panel'), k = p.querySelector('h1,h2,h3'); p.setAttribute('aria-label', k ? k.textContent.trim() : '') }
/** De focus het venster in: naar de titel. Gaf het scherm zelf al iets de focus, dan blijft dat zo. */
function focusErin(p) {
  if (p.contains(document.activeElement)) return;
  const k = p.querySelector('h1,h2,h3') || p.querySelector('button'); if (!k) return;
  if (k.tagName !== 'BUTTON') k.tabIndex = -1;
  k.focus({ preventScroll: true });
}

/** Zet html in het sheet en schuif het open als het dicht was. opt: {tall, full, kaal, tabs}. kaal = over het hele scherm en zonder
 *  greep en terugknop: het scherm tekent zelf een knop met data-act="back" (filmscherm). tabs = de tabbalk blijft staan en werkt. */
export function openSheet(html, opt = {}) {
  const s = $('#sheet'), p = $('#panel');
  if (!s.classList.contains('open')) feedback('sheet-open');
  p.className = 'panel' + (opt.tall ? ' tall' : '') + (opt.full ? ' full' : '') + (opt.kaal ? ' kaal' : '');
  s.classList.toggle('met-tabs', !!opt.tabs); p.setAttribute('aria-modal', String(!opt.tabs));
  $('#savebar').classList.toggle('insheet', !opt.tabs);   // met tabbalk staat de melding gewoon daarboven
  // Een ander scherm begint altijd vers. Twee films waarvan nog niets bekend is geven dezelfde html, terwijl de eerste intussen
  // is bijgewerkt (refreshFilm): zonder dit bleven zijn poster en verhaal staan onder de titel van de tweede.
  const ander = topS() !== getekend, a = focusKnop();   // a: alleen als je VoiceOver of een toetsenbord gebruikt
  if (a && (s.hidden || sluitT)) terugFocus = onthoudFocus(a.closest('#scroller,#tabs') || document.body);
  if (ander) { vergeetHtml(p); getekend = topS(); a?.blur() }   // blur: de focus hoort bij het oude scherm
  if (zetHtml(p, (opt.kaal ? '' : sheetTop(stack.length > 1)) + html)) noemVenster();
  eronder(true, !!opt.tabs);
  if (s.hidden || sluitT) {
    // Ook als het vorige venster nog wegglijdt: dan komt het weer omhoog. Zonder dat verdween het nieuwe scherm meteen, terwijl
    // de pagina eronder uit bleef staan: niets reageerde meer tot je de app opnieuw startte.
    if (sluitT) { clearTimeout(sluitT); weggegleden() }
    stopScroll(p, 0); stopScroll($('#scroller'), $('#scroller').scrollTop);   // de pagina eronder rolt niet door
    s.hidden = false; openHooks.forEach(f => f());
    const k = ++keer;
    requestAnimationFrame(() => requestAnimationFrame(() => { if (k === keer) s.classList.add('open') }));   // intussen al gesloten: niet
  }
  if (ander && a) focusErin(p);
}

function navAnim(dir) {
  const p = $('#panel'); if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  p.classList.remove('navin', 'navback'); void p.offsetWidth; p.classList.add(dir);
  clearTimeout(navAnim.t); navAnim.t = setTimeout(() => p.classList.remove('navin', 'navback'), 460);
}

/** Waar een scherm begint: bovenaan, of onderaan als het zelf desc.onder zet (een gesprek). */
const plek = (d, y) => y ?? (d.onder ? $('#panel').scrollHeight : 0);

/** Toon een sheet. replace = vervang het bovenste; fresh = begin een nieuwe stapel. */
export function show(desc, { replace = false, fresh = false } = {}) {
  showHooks.forEach(f => f());
  const was = [...stack], push = !fresh && !replace && !$('#sheet').hidden && stack.length > 0;
  if (fresh || $('#sheet').hidden) stack = [];
  if (replace) stack.pop();
  if (push) Object.assign(stack[stack.length - 1], { sc: $('#panel').scrollTop, focus: onthoudFocus($('#panel')) });
  stack.push(desc);
  if (!lukt(desc)) { stack = was; return }   // dan blijft staan wat er stond
  stopScroll($('#panel'), plek(desc));
  if (push) navAnim('navin');
}

/** Eén sheet terug (of sluiten als het de laatste was). */
export function back() { stack.pop(); if (!stack.length || !lukt(topS())) return closeSheet(); const d = topS(); stopScroll($('#panel'), plek(d, d.sc)); d.focus?.(); navAnim('navback'); genavigeerd() }

/** Naar een scherm, of terug als het net onder het bovenste staat (zo stapelen gesprek en Samen niet eindeloos). */
export function naar(desc) { if (!$('#sheet').hidden && naarBesluit(belowTop(), desc) === 'terug') back(); else show(desc) }

/** Teken het bovenste sheet opnieuw. Is het intussen gesloten (een antwoord dat laat komt), dan is er niets te tekenen. */
export function drawTop() { const d = topS(); if (!d) return; const klaar = werk('sheet ' + d.k); try { getSheet(d.k)(d) } finally { klaar() } }

/** Tekenen, met een melding als dat misgaat: anders lijkt een knop gewoon niets te doen. */
function lukt(d) {
  try { drawTop(); return true }
  catch (e) { console.error(`Scherm '${d.k}' tekenen mislukt:`, e); if (getekend === d) return true; toast(t('ui.storing.scherm.titel')); return false }
}

/** Teken het bovenste sheet opnieuw en houd de scrollpositie, ook van de rijen die je opzij schoof. */
export function keepTop() { const p = $('#panel'), y = p.scrollTop, rijen = rijStanden(p); drawTop(); p.scrollTop = y; zetRijen(rijen, p) }

/** De open vensters van onder naar boven, en ze in één keer goed zetten: de terugknop van de browser (core/adres.js) kan meer stappen tegelijk doen. */
export const stapel = () => [...stack];
export function zetStapel(nieuw, { stil = false } = {}) {
  const d = nieuw[nieuw.length - 1], was = topS(); if (!d) return closeSheet();
  showHooks.forEach(f => f());
  const terug = stack.includes(d); if (was) Object.assign(was, { sc: $('#panel').scrollTop, focus: onthoudFocus($('#panel')) });
  stack = [...nieuw]; drawTop(); stopScroll($('#panel'), plek(d, d.sc)); if (terug) d.focus?.();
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
  s.classList.remove('open'); stack = []; $('#savebar').classList.remove('insheet');
  closeHooks.forEach(f => f());
  const a = document.activeElement;
  if (a && (a === document.body || p.contains(a))) { a.blur(); terugFocus?.() }   // het toetsenbord weg; VoiceOver terug naar de knop van eerst
  terugFocus = null;
  keer++;
  // leeg als het weg is: plaatjes en teksten van een dicht scherm hoeven niet in het geheugen te blijven, ook niet na uitloggen
  sluitT = setTimeout(() => { s.hidden = true; weggegleden(); zetHtml(p, ''); getekend = null }, matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 340);
}

/** Na nieuwe gegevens: het open sheet bijwerken (zie registerSheetRefresh). */
export function refreshSheet() {
  if ($('#sheet').hidden || !stack.length) return;
  if (sleept) { verversNa = true; return }   // niet onder je vinger vandaan: dan bleef het venster halverwege hangen
  const d = topS(), fn = refreshers.get(d.k);
  if (fn) fn(d);
}

registerActions({ close: () => closeSheet(), back: () => back() });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !lagen.size && !$('#sheet').hidden) closeSheet() });

/** Hoeveel pixels een vinger beweegt voordat de richting vaststaat (ook voor de sterren, features/film/stars.js). */
export const VEEG_DREMPEL = 8;

/* sheet omlaag vegen om te sluiten: alleen het venster beweegt, vloeiend, en glijdt bij loslaten verder weg */
export function initSheetSwipe() {
  const p = $('#panel'), sc = $('.scrim'); let y0 = null, x0 = 0, zijwaarts = false, dy = 0, drag = false, pts = [], ph = 0, raf = 0;
  const paint = () => { raf = 0; p.style.transform = `translate3d(0,${dy}px,0)`; sc.style.opacity = String(Math.max(0, 1 - dy / ph)) };
  const klaar = () => { y0 = null; drag = sleept = false; if (verversNa) { verversNa = false; refreshSheet() } };
  const veerTerug = () => {
    p.style.transition = 'transform .36s cubic-bezier(.2,.85,.25,1)'; sc.style.transition = ''; p.style.transform = ''; sc.style.opacity = '';
    setTimeout(() => { if (!drag) p.style.transition = '' }, 380);
  };
  const begin = y => { drag = sleept = true; y0 = y; ph = Math.max(300, p.offsetHeight); p.style.transition = 'none'; sc.style.transition = 'none' };
  p.addEventListener('touchstart', e => {
    const el = e.target;
    if (drag) { cancelAnimationFrame(raf); raf = 0; veerTerug(); klaar(); return }   // een tweede vinger erbij: niet halverwege blijven hangen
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
    if (y0 === null || !drag) { y0 = null; return }
    if (raf) { cancelAnimationFrame(raf); paint() }
    const a = pts[0], z = pts[pts.length - 1], vel = (z[1] - a[1]) / Math.max(16, z[0] - a[0]);
    if (dy > 110 || (vel > .35 && dy > 24)) {
      // glijdt weg met ongeveer de snelheid van je vinger
      const ms = Math.round(Math.min(340, Math.max(180, (ph - dy) / Math.max(vel, .9))));
      p.style.transition = `transform ${ms}ms cubic-bezier(.25,.8,.35,1)`; sc.style.transition = `opacity ${ms}ms ease-out`; closeSheet();
    } else veerTerug();
    klaar();
  };
  p.addEventListener('touchend', end); p.addEventListener('touchcancel', end);
}
