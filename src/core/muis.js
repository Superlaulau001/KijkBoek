// Muis en toetsenbord, alleen op de website. Op een telefoon veeg je door een rij en door een pagina. Met een muis en een toetsenbord:
// - krijgt een rij die opzij rolt een pijl links en rechts, zodra je eroverheen gaat (één stel pijlen voor de hele app);
// - rollen Page Down, spatie en de pijltjestoetsen de pagina, ook als je nog nergens op klikte;
// - gaat een klik niet verloren als de pagina zich net opnieuw tekent;
// - staat het menu ook met Tab vooraan als het links staat, en sta je na het sluiten van een scherm weer op de knop waarmee je het opende;
// - blijf je met Tab staan waar je was, ook als de pagina zich intussen opnieuw tekent.
// In de iOS-app en met een vinger gebeurt hier niets.
import { $ } from './dom.js';
import { flags } from '../flags.js';
import { isNative } from './platform.js';
import { isGroot, opGroot } from './groot.js';
import { opNavigatie } from './router.js';
import { onShow, onSheetOpen, onSheetClose, topS } from './sheets.js';
import { svg } from '../ui/icon.js';

const PIJL = 44;
const rustig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---- pijlen bij een rij ---- */
let rij = null, pijlen = null;
const maat = el => { const s = getComputedStyle(el), r = el.getBoundingClientRect(); return { r, links: parseFloat(s.paddingLeft) || 0, rechts: parseFloat(s.paddingRight) || 0 } };
/** Kan deze rij nog naar links of naar rechts? */
export const kanNog = ({ scrollLeft: x, scrollWidth: alles, clientWidth: breed }) => ({ links: x > 4, rechts: x + breed < alles - 4 });

function verberg() { rij = null; pijlen?.forEach(b => { b.hidden = true }) }
function plaats() {
  if (!rij?.isConnected) return verberg();
  const { r, links, rechts } = maat(rij), kan = kanNog(rij), beeld = rij.querySelector('.po, img, .av')?.getBoundingClientRect() || r;
  const top = Math.round(beeld.top + beeld.height / 2 - PIJL / 2) + 'px';
  pijlen[0].hidden = !kan.links; pijlen[1].hidden = !kan.rechts;
  Object.assign(pijlen[0].style, { top, left: Math.max(r.left + 4, r.left + links - PIJL / 2) + 'px' });
  Object.assign(pijlen[1].style, { top, left: Math.min(r.right - PIJL - 4, r.right - rechts - PIJL / 2) + 'px' });
}
function maakPijlen() {
  pijlen = [-1, 1].map(kant => {
    const b = document.createElement('button');
    b.className = 'rijpijl' + (kant < 0 ? ' links' : ''); b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); b.innerHTML = svg('chev', 2.4);
    b.addEventListener('click', e => {
      if (!rij?.isConnected) rij = document.elementsFromPoint(e.clientX, e.clientY).map(x => x.closest('.hscroll')).find(Boolean) || null;   // intussen opnieuw getekend
      if (!rij) return verberg();
      const m = maat(rij); rij.scrollBy({ left: kant * (m.r.width - m.links - m.rechts) * .85, behavior: rustig() ? 'auto' : 'smooth' });
    });
    return document.body.appendChild(b);
  });
}
function overRij(e) {
  if (e.pointerType !== 'mouse' || e.target.closest?.('.rijpijl')) return;
  const nu = e.target.closest?.('.hscroll'); if (nu === rij) return;
  if (!nu || nu.scrollWidth - nu.clientWidth < 8) return verberg();
  if (!pijlen) maakPijlen();
  rij = nu; plaats();
}

/* ---- een klik die anders verloren gaat ----
   Tekent een lijst zich opnieuw terwijl je de muisknop indrukt (er komt net een beeld of bericht binnen), dan is de knop waar je op drukte weg en
   geeft de browser geen klik. Staat dezelfde knop er weer, dan krijgt die hem alsnog. */
let ingedrukt = null;
const KNOP = 'button,[data-act]', wat = b => JSON.stringify([b.tagName, b.id, { ...b.dataset }]);
export const zelfdeKnop = (a, b) => !!a && !!b && Object.keys(a.dataset).length > 0 && wat(a) === wat(b);
function laatLos(e) {
  const was = ingedrukt; ingedrukt = null; if (!was || was.isConnected || e.pointerType !== 'mouse') return;
  const nu = document.elementFromPoint(e.clientX, e.clientY)?.closest(KNOP); if (!zelfdeKnop(was, nu)) return;
  nu.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, view: window, detail: 1, metaKey: e.metaKey, ctrlKey: e.ctrlKey, shiftKey: e.shiftKey }));
}

/* ---- toetsenbord ---- */
const ROLT = new Set([' ', 'PageDown', 'PageUp', 'Home', 'End', 'ArrowDown', 'ArrowUp']);
let toets = false, van = null;   // toets: de laatste invoer was het toetsenbord. van: waar je stond toen er een venster openging

/** Het vak dat nu rolt: het open venster, of anders de pagina. Met een laag erboven (de poort, snel raten, een losse zegel) geen van beide. */
function rolvak() {
  if (!$('#poort').hidden || !$('#swipe').hidden || $('.los')) return null;
  return $('#sheet').hidden ? $('#scroller') : $('#panel');
}
const zetIn = vak => { vak.tabIndex = -1; vak.focus({ preventScroll: true }) };
function bijToets(e) {
  const met = e.metaKey || e.ctrlKey || e.altKey;
  if (ROLT.has(e.key) && !met) {
    const vak = rolvak(), a = document.activeElement, nergens = !a || a === document.body;
    // na een klik in het menu staat het toetsenbord nog op die knop: dan rolt Page Down gewoon weer de pagina
    if (vak && (nergens || (!toets && e.key !== ' ' && !vak.contains(a) && !a.matches('input, textarea, select')))) zetIn(vak);
  }
  if (!met) toets = true;
}
/** Dezelfde knop, ook als de pagina intussen opnieuw getekend is. Alleen als je hem ziet: een film kan ook op een andere tab staan. */
const terugIn = (vak, el) => (!el ? null : vak.contains(el) ? el : [...vak.querySelectorAll(KNOP)].find(b => zelfdeKnop(el, b) && b.getClientRects().length) || null);
const stond = new WeakMap();   // scherm → de knop waar je op stond toen je vandaar verder ging
/** Er staat een ander scherm (verder of terug). Met het toetsenbord sta je dan in dat scherm, en na teruggaan op de knop van toen. */
function naWissel() {
  const p = $('#panel'), a = document.activeElement; if (!toets || $('#sheet').hidden || (a !== p && p.contains(a))) return;
  const el = terugIn(p, stond.get(topS())); if (el) el.focus({ preventScroll: true }); else if (a !== p) zetIn(p);
}

/* De knop waar je op stond is weg omdat de pagina zich opnieuw tekende: dan begon Tab weer van voren af aan. Staat dezelfde knop er weer, dan sta je daar.
   Dit kijkt pas mee vanaf de eerste keer dat je Tab gebruikt. */
let laatst = null, volger = null;
function volg() {
  volger ||= new window.MutationObserver(() => {
    if (!toets || !laatst || laatst.isConnected || document.activeElement !== document.body) return;
    const vak = rolvak(), el = vak && terugIn(vak, laatst); if (el) el.focus({ preventScroll: true });
  });
  for (const vak of [$('#main'), $('#panel')]) volger.observe(vak, { childList: true, subtree: true });
}

export function startMuis() {
  if (isNative() || !flags.grootScherm) return;
  document.addEventListener('pointerover', overRij);
  document.addEventListener('scroll', e => { if (rij) { if (e.target === rij) plaats(); else verberg() } }, { capture: true, passive: true });
  document.addEventListener('keydown', bijToets, true);
  document.addEventListener('keydown', function eerste(e) { if (e.key === 'Tab') { document.removeEventListener('keydown', eerste, true); volg() } }, true);
  document.addEventListener('focusin', e => { laatst = toets ? e.target : null });
  document.addEventListener('pointerdown', e => { toets = false; ingedrukt = e.pointerType === 'mouse' && e.button === 0 ? e.target.closest?.(KNOP) : null }, true);
  document.addEventListener('pointerup', laatLos, true);
  onShow(() => {
    verberg(); const a = toets ? document.activeElement : null;
    if ($('#sheet').hidden) van = a; else if (a && $('#panel').contains(a) && a !== $('#panel')) stond.set(topS(), a);
    queueMicrotask(naWissel);
  });
  opNavigatie(() => queueMicrotask(naWissel));
  onSheetOpen(() => { if (toets) zetIn($('#panel')) });
  onSheetClose(() => { const el = van; van = null; if (toets && el) setTimeout(() => terugIn($('#scroller'), el)?.focus({ preventScroll: true })) });
  // het menu staat links en dus ook met Tab vooraan; op een telefoon onderaan
  const menu = () => {
    const tabs = $('#tabs'), sc = $('#scroller'), vooraan = tabs.nextElementSibling === sc;
    if (isGroot() && !vooraan) sc.before(tabs); else if (!isGroot() && vooraan) $('#reels').after(tabs);
  };
  menu(); opGroot(menu);
}
