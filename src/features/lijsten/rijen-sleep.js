// Een rij verslepen (rijen-screen.js). Je pakt hem bij de greep, of je houdt de rij even vast; met een muis pak je hem overal. Wat je vasthoudt zweeft als een
// kopie met je vinger mee, de andere rijen schuiven op, en bij de rand rolt het scherm mee. Welke plek het wordt rekent volgorde.js uit. De lijst zelf
// verandert pas als je loslaat; breekt de telefoon het slepen af (je wordt gebeld), dan blijft alles zoals het was.
import { $ } from '../../core/dom.js';
import { feedback } from '../../core/feedback/index.js';
import { houdVast, topS } from '../../core/sheets.js';
import { VEEG_DREMPEL } from '../../core/sheet-veeg.js';
import { plekBij, rolt, schuift } from './volgorde.js';

const VAST = 260, GLIJ = 160, UITSTEEK = 12;   // ms: even vasthouden, en naar zijn plek glijden. px: zo ver mag hij boven de eerste of onder de laatste plek uit

/** De aanraking: {id, x, y, van, muis, d, doel, klok}. Heb je de rij vast, dan ook {vast, naar, n: hoeveel rijen, hoog: van één rij, vak, kopie, grip, beeld, rand}. */
let g = null, naLos = () => {};
const rustig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const verschuif = i => (g?.vast && !g.los ? schuift(i, g.van, g.naar) * g.hoog : 0);
/** Hoe rij i er nu bij staat. Tijdens het meerollen komen er rijen in beeld die pas dan getekend worden (core/venster.js). */
export const rijStand = i => { const px = verschuif(i); return { cls: g?.vast && !g.los && i === g.van ? ' pakt' : '', stijl: px ? ` style="transform:translateY(${px}px)"` : '' } };

/** Is de pagina intussen dicht, of de lijst weg? Dan telt het slepen niet meer. */
const kwijt = () => topS() !== g.d || !g.vak.isConnected;
function volg() {
  if (kwijt()) { los(true); return }
  const { hoog } = g, boven = g.vak.getBoundingClientRect().top, top = Math.max(-UITSTEEK, Math.min((g.n - 1) * hoog + UITSTEEK, g.y - boven - g.grip)), naar = plekBij(top + hoog / 2, hoog, g.n);
  g.kopie.style.transform = `translate3d(0,${top}px,0)`;
  if (naar !== g.naar) {
    g.naar = naar; feedback('rij-schuift');
    for (const rij of g.vak.querySelectorAll('.lrij')) { const px = verschuif(+rij.dataset.lr); rij.lastElementChild.style.transform = px ? `translateY(${px}px)` : '' }
  }
  if (!g.beeld && tempo()) { g.rand = g.toen = performance.now(); g.beeld = requestAnimationFrame(rol) }
}
/** Hoe hard het scherm nu meerolt (px per beeld). Blijf je aan de rand, dan gaat het steeds harder: zo kom je ook in een lange lijst snel bovenaan. */
function tempo(nu = 0) {
  const p = $('#panel').getBoundingClientRect(), kop = $('#panel .kopbalk').getBoundingClientRect().bottom;
  return rolt(g.y, kop, p.bottom, 90, 9 + (nu ? Math.min(33, Math.max(0, nu - g.rand - 600) / 60) : 0));
}
function rol(nu) {
  if (!g?.vast || g.los) return; const px = tempo(nu); if (!px) { g.beeld = 0; return }
  $('#panel').scrollTop += px * Math.min(3, Math.max(0, nu - g.toen) / 16.7); g.toen = nu; volg(); g.beeld = requestAnimationFrame(rol);
}

function pak() {
  const vak = $('#panel .lrijen'), rij = vak?.querySelector(`[data-lr="${g.van}"]`); clearTimeout(g.klok); if (!rij || topS() !== g.d) { laat(); return }
  const kopie = rij.lastElementChild.cloneNode(true); kopie.classList.add('zweeft'); kopie.inert = true;
  for (const img of kopie.querySelectorAll('img')) { img.loading = 'eager'; img.decoding = 'sync' }   // anders is de poster in Safari heel even leeg
  Object.assign(g, { vast: true, naar: g.van, n: +vak.dataset.n, hoog: rij.offsetHeight, vak, kopie, grip: g.y - rij.getBoundingClientRect().top });
  vak.append(kopie); rij.classList.add('pakt'); vak.classList.add('sleept');
  try { $('#panel').setPointerCapture(g.id) } catch (e) { /* de vinger is net los: dan komt er zo een pointerup */ } houdVast(true); feedback('rij-gepakt'); volg();
}
/** Toch niet slepen. */
function laat() { clearTimeout(g.klok); g.doel.removeEventListener('touchmove', stil); g = null }
/** Tijdens het slepen rolt de pagina niet mee met je vinger. Op wat je aanraakte zelf: dat blijft het hele gebaar horen, ook als die rij intussen uit beeld is. */
const stil = e => { if (g?.vast) e.preventDefault() };

function los(afgebroken) {
  const { van, vak, kopie, d, hoog } = g, weg = kwijt(), naar = afgebroken || weg ? van : g.naar; cancelAnimationFrame(g.beeld);
  const klaar = () => {
    g.los = true; laat(); kopie.remove(); vak.classList.remove('sleept'); vak.querySelector('.pakt')?.classList.remove('pakt');
    for (const e of vak.querySelectorAll('.lrvak')) e.style.transform = '';
    naLos(d, van, naar); houdVast(false);
  };
  if (weg || rustig()) { klaar(); return }
  if (afgebroken) { g.naar = van; for (const e of vak.querySelectorAll('.lrvak')) e.style.transform = '' }
  g.landt = true; kopie.classList.add('landt'); kopie.style.transform = `translate3d(0,${naar * hoog}px,0)`; setTimeout(klaar, GLIJ);
}

/** Bij de start aanroepen. bijLos(desc, van, naar): losgelaten, dus de lijst mag veranderen en opnieuw getekend worden. */
export function initSlepen(bijLos) {
  naLos = bijLos; const p = $('#panel');
  p.addEventListener('pointerdown', e => {
    const rij = e.target.closest?.('.lrij'); if (g || !rij || rij.matches('.weg') || e.button > 0 || !e.isPrimary || e.target.closest('.lrx') || !rij.querySelector('.lrgreep')) return;
    g = { id: e.pointerId, x: e.clientX, y: e.clientY, van: +rij.dataset.lr, muis: e.pointerType === 'mouse', d: topS(), doel: e.target }; g.doel.addEventListener('touchmove', stil, { passive: false });
    if (e.target.closest('.lrgreep')) pak(); else if (!g.muis) g.klok = setTimeout(pak, VAST);
  });
  p.addEventListener('pointermove', e => {
    if (e.pointerId !== g?.id || g.landt) return;
    if (!g.vast) { if (Math.hypot(e.clientX - g.x, e.clientY - g.y) <= VEEG_DREMPEL) return; if (!g.muis) { laat(); return } pak(); if (!g) return }   // met je vinger meteen bewogen: dan rol je de pagina
    g.y = e.clientY; volg();
  });
  p.addEventListener('scroll', () => { if (g?.vast && !g.landt) volg() }, { passive: true });   // met het wieltje van je muis
  const einde = af => e => { if (e.pointerId !== g?.id || g.landt) return; if (g.vast) los(af); else laat() };
  p.addEventListener('pointerup', einde(false)); p.addEventListener('pointercancel', einde(true));
}
