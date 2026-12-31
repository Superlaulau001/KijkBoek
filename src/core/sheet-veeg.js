// Een venster omlaag vegen om het te sluiten: alleen het venster beweegt, vloeiend, en het glijdt bij loslaten verder weg.
import { $ } from './dom.js';
import { sluit, houdVast } from './sheets.js';

/** Hoeveel pixels een vinger beweegt voordat de richting vaststaat (ook voor de sterren, features/film/stars.js). */
export const VEEG_DREMPEL = 8;

/** Bij de start aanroepen: vegen op het venster. */
export function initSheetSwipe() {
  const p = $('#panel'), sc = $('.scrim'); let y0 = null, x0 = 0, zijwaarts = false, dy = 0, drag = false, pts = [], ph = 0, raf = 0;
  const paint = () => { raf = 0; p.style.transform = `translate3d(0,${dy}px,0)`; sc.style.opacity = String(Math.max(0, 1 - dy / ph)) };
  const klaar = () => { y0 = null; drag = false; houdVast(false) };
  const veerTerug = () => {
    p.style.transition = 'transform .36s cubic-bezier(.2,.85,.25,1)'; sc.style.transition = ''; p.style.transform = ''; sc.style.opacity = '';
    setTimeout(() => { if (!drag) p.style.transition = '' }, 380);
  };
  const begin = y => { drag = true; houdVast(true); y0 = y; ph = Math.max(300, p.offsetHeight); p.style.transition = 'none'; sc.style.transition = 'none' };
  p.addEventListener('touchstart', e => {
    const el = e.target;
    if (drag) { cancelAnimationFrame(raf); raf = 0; veerTerug(); klaar(); return }   // een tweede vinger erbij: niet halverwege blijven hangen
    // iets anders dan het venster: lijstjes die zelf rollen (#lvond = de gevonden films onderin een lijst), en plekken waar je sleept of typt
    if (e.touches.length > 1 || el.closest('textarea,.step,.hscroll,.zaal,.mkrsnij,.mijsnij,.lrijen,#lvond') || el.closest('input')) { y0 = null; return }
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
      p.style.transition = `transform ${ms}ms cubic-bezier(.25,.8,.35,1)`; sc.style.transition = `opacity ${ms}ms ease-out`; sluit();
    } else veerTerug();
    klaar();
  };
  p.addEventListener('touchend', end); p.addEventListener('touchcancel', end);
}
