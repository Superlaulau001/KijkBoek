// Per ongeluk een film openen tijdens het vegen door een rij voorkomen. Begint een aanraking in een schuifrij en beweegt je
// vinger ook maar een klein stukje, schuift de rij, of rolde hij nog, dan was het vegen: de klik gaat dan niet door.
export const RIJEN = '.hscroll,.ztijd,.straat';   // elke rij die opzij rolt; test/tik.test.js vergelijkt dit met de opmaak
export const TIK = { speling: 6, rolt: 150 };   // px die een vinger bij een gewone tik mag bewegen; ms na het laatste rollen

/** Was dit een tik? weg = grootste afstand (px), geschoven = hoeveel de rij verschoof (px), stil = ms dat de rij stilstond bij het neerzetten. */
export const isTik = ({ weg, geschoven, stil }) => weg <= TIK.speling && Math.abs(geschoven) < 2 && stil > TIK.rolt;

export function bewaakTikken(doc = document) {
  const gerold = new WeakMap(), opt = { capture: true, passive: true };
  let a = null;   // de aanraking: {rij, x, y, links, weg, stil}
  const meet = e => { if (a) a.weg = Math.max(a.weg, Math.hypot(e.clientX - a.x, e.clientY - a.y)) };
  doc.addEventListener('scroll', e => { if (e.target.matches?.(RIJEN)) gerold.set(e.target, performance.now()) }, opt);
  doc.addEventListener('pointerdown', e => {
    const rij = e.target.closest?.(RIJEN); a = null; if (!rij) return;
    a = { rij, x: e.clientX, y: e.clientY, links: rij.scrollLeft, weg: 0, stil: performance.now() - (gerold.get(rij) ?? -Infinity) };
  }, opt);
  doc.addEventListener('pointermove', meet, opt);
  doc.addEventListener('pointerup', meet, opt);
  doc.addEventListener('click', e => {
    const b = a; a = null; if (!b || !b.rij.contains(e.target)) return;   // toetsenbord en VoiceOver: geen aanraking, gewoon doorlaten
    if (!isTik({ weg: b.weg, geschoven: b.rij.scrollLeft - b.links, stil: b.stil })) { e.preventDefault(); e.stopImmediatePropagation() }
  }, true);
}
