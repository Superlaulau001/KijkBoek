// Snel raten: openen/sluiten, vegen (kaart en sterren), knoppen en toetsen.
import { $, onthoudFocus } from '../../core/dom.js';
import { registerActions } from '../../core/actions.js';
import { S, render } from '../../core/shell.js';
import { registerLaag, genavigeerd } from '../../core/router.js';
import { bovenlaag, refreshSheet } from '../../core/sheets.js';
import { zodraLos } from '../../core/vinger.js';
import { SW, fill, openState, closeState, act, undo } from './logic.js';
import { swDraw, swPaint, swTags } from './screen.js';
import { halveBij } from '../../ui/stars.js';
import { feedback } from '../../core/feedback/index.js';

let terug = null;   // VoiceOver en het toetsenbord: na het sluiten weer op de knop waarmee je begon
/** Wat eronder ligt laat je nieuwe films zien: de tab, en als je van de quizpagina komt ook die. */
const eronder = () => { S.ver++; render(false); refreshSheet() };
/** Opnieuw tekenen vervangt alle knoppen. Met VoiceOver of het toetsenbord blijf je op dezelfde knop, zodat je door kunt met de volgende film. */
const teken = () => { const focus = onthoudFocus($('#swipe')); swDraw(); focus?.() };
function swOpen() {
  if (SW.open) return;
  terug = onthoudFocus(document.body); openState(); $('#swipe').hidden = false; bovenlaag(true, 'snelraten', swClose);
  teken(); if (terug) $('#swipe button')?.focus({ preventScroll: true });
  fill(teken); genavigeerd();
}
function swClose() {
  if (!SW.open) return;
  closeState(); $('#swipe').hidden = true; $('#swipe').innerHTML = ''; bovenlaag(false, 'snelraten');
  eronder(); terug?.(); terug = null;
}

/** Bovenste kaart wegvegen en verwerken. */
function swGo(kind, r, el) {
  if (SW.anim || !SW.items.length) return;
  el = el || $('#swipe .swc.swf'); SW.anim = true;
  if (el) {
    el.style.transition = 'transform .28s ease-in,opacity .28s ease-in'; swTags(el, kind === 'seen' ? 200 : kind === 'no' ? -200 : 0, kind === 'want' ? -200 : 0);
    el.style.transform = kind === 'want' ? 'translate(0,-120%)' : `translate(${kind === 'seen' ? '140%' : '-140%'},0) rotate(${kind === 'seen' ? 16 : -16}deg)`; el.style.opacity = '0';
  }
  setTimeout(async () => {
    const ok = await act(kind, r); teken();
    SW.anim = false;
    if (!SW.open) zodraLos(eronder);   // net gesloten: deze film kwam er daarna nog bij
    else if (ok && SW.items.length < 5) fill(teken);
  }, el ? 250 : 0);
}
async function swUndo() { if (SW.anim) return; if (await undo()) teken() }

registerLaag('snelraten', { open: () => SW.open, sluit: swClose });
registerActions({
  swipe: swOpen, swclose: swClose, swundo: swUndo,
  swno: () => swGo('no'), swseen: () => swGo('seen'), swwant: () => swGo('want'),
  swretry() { SW.err = ''; fill(teken) }
}, { account: 'cijfer' });

/** Tikken of vegen over de rij sterren: hele en halve sterren. */
const starAt = (e, st) => { const r = st.getBoundingClientRect(); return halveBij((e.clientX - r.left) / r.width) };
let drag = null;
document.addEventListener('pointerdown', e => {
  if (!SW.open || SW.anim) return;
  const st = e.target.closest('#swstars');
  if (st) { e.preventDefault(); SW.sdrag = true; SW.star = starAt(e, st); swPaint(SW.star); try { st.setPointerCapture(e.pointerId) } catch (_) {} return }
  const c = e.target.closest('.swc.swf'); if (!c) return;
  e.preventDefault(); drag = { c, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0 }; c.style.transition = 'none'; try { c.setPointerCapture(e.pointerId) } catch (_) {}
});
document.addEventListener('pointermove', e => {
  if (!SW.open) return;
  if (SW.sdrag) { const st = $('#swstars'); if (st) { const v = starAt(e, st); if (v !== SW.star) feedback('ster-tik'); SW.star = v; swPaint(SW.star) } return }
  if (!drag) return; drag.dx = e.clientX - drag.x0; drag.dy = e.clientY - drag.y0;
  drag.c.style.transform = `translate(${drag.dx}px,${drag.dy}px) rotate(${drag.dx / 18}deg)`; swTags(drag.c, drag.dx, drag.dy);
});
const up = e => {
  if (!SW.open) return;
  if (SW.sdrag) { SW.sdrag = false; const v = SW.star; if (v && e.type === 'pointerup') { feedback('film-beoordeeld'); setTimeout(() => swGo('seen', v), 170) } else swPaint(0); return }
  if (!drag) return; const { c, dx, dy } = drag; drag = null;
  if (dx > 100) swGo('seen', null, c); else if (dx < -100) swGo('no', null, c); else if (dy < -110 && Math.abs(dx) < 90) { feedback('toegevoegd-aan-kijklijst'); swGo('want', null, c) }
  else { c.style.transition = 'transform .28s cubic-bezier(.2,.8,.3,1.15)'; c.style.transform = ''; swTags(c, 0, 0) }
};
document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
document.addEventListener('keydown', e => {
  if (!SW.open) return;
  if (e.key === 'Escape') { swClose(); return }   // de pagina eronder blijft open: core/sheets.js doet niets zolang er een laag ligt (bovenlaag)
  if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
  if (e.key === 'ArrowRight') swGo('seen'); else if (e.key === 'ArrowLeft') swGo('no'); else if (e.key === 'ArrowUp') swGo('want');
  else if (/^[1-5]$/.test(e.key)) swGo('seen', +e.key * 20);
});
