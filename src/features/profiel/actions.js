// Profiel: van onderdeel wisselen, sorteren en je beeld bovenaan kiezen.
import { $, stopScroll, focusKnop } from '../../core/dom.js';
import { registerActions, registerAttrs } from '../../core/actions.js';
import { show, back } from '../../core/sheets.js';
import { S, render, markStale } from '../../core/shell.js';
import { beginStand, zetKop, kopBeeld } from './logic.js';

let plekken = {};   // per onderdeel: hoe ver je was, zolang je op deze tab bent
const teken = () => { markStale('profiel'); render(false) };

/** Vanaf deze scrollplek staat het onderdeel tegen de kop die onder de statusbalk vaststaat. Op het eerste onderdeel is dat eerder: dat ligt deels over de foto. */
function grens(sc) {
  const kop = $('#v-profiel .pkop'); if (!kop) return 0;
  return Math.max(0, Math.round(kop.getBoundingClientRect().bottom + parseFloat(getComputedStyle(kop).marginBottom) - sc.getBoundingClientRect().top + sc.scrollTop - $('header.top').offsetHeight - $('#v-profiel .pbalk').offsetHeight));
}
/** Naar een onderdeel. Staat de kop nog in beeld, dan blijft hij staan; anders kom je terug waar je in dat onderdeel was. Boven je lijsten staat geen foto
 *  (kop.js): sta je daar bovenaan, dan begint ook het volgende onderdeel bovenaan. */
export function kiesDeel(v) {
  if (S.cv === v) return;
  const sc = $('#scroller'), g = grens(sc), y = sc.scrollTop, vast = y >= g - 1 && (g > 0 || y > 0 || !kopBeeld()), knop = focusKnop();
  if (vast) plekken[S.cv] = y;
  S.cv = v; teken();
  if (knop && !knop.isConnected && !focusKnop()) $(`#v-profiel .pbalk [data-cv="${v}"]`)?.focus({ preventScroll: true });   // een knop als 'Alle lijsten' staat niet op het nieuwe onderdeel
  stopScroll(sc, vast ? Math.max(grens(sc), plekken[v] || 0) : Math.min(y, grens(sc)));
}
/** Langer dan 2 minuten weg geweest: alles vanaf het begin. */
export function opnieuw() { plekken = {}; beginStand() }
/** Nog eens op de tab getikt: terug naar het eerste onderdeel. */
export function thuis() { plekken = {}; if (S.cv === 'profiel') return false; S.cv = 'profiel'; return true }

registerAttrs({
  cv: (b, e, v) => kiesDeel(v),
  async kop(b, e, v) { await zetKop(v === 'auto' ? null : +v); back(); teken() }
}, { account: 'profiel' });
registerActions({ kopkeuze: () => show({ k: 'kopkeuze' }) }, { account: 'profiel' });
document.addEventListener('change', e => { if (e.target.id === 'psort') { S.sort = e.target.value; teken() } });
