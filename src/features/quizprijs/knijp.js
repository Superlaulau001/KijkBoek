// Inzoomen op een kaartje: met twee vingers, met een dubbele tik, of knijpen op een trackpad. In de app staat het zoomen van de pagina zelf uit. De afbeelding
// wordt echt breder (--z) en het vak eromheen schuift gewoon: zo voelt het schuiven zoals overal, en blijft de code scherp.
export const MEEST = 5, DICHTBIJ = 2.5, DUBBEL = 320;   // hooguit zo groot; na een dubbele tik; ms tussen twee tikken

const midden = ([a, b]) => ({ x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 }), ver = ([a, b]) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);

/** vak = het element waarin je schuift, met één afbeelding erin. */
export function maakZoombaar(vak) {
  const img = vak.querySelector('img'); let z = 1, knijp = null, tik = null;
  /** Zoomen naar z = naar: wat onder punt `van` lag, ligt daarna onder punt `op` (tussen je vingers). */
  function zoom(naar, op, van = op) {
    const a = img.getBoundingClientRect(), u = (van.x - a.left) / a.width, v = (van.y - a.top) / a.height;
    z = Math.min(MEEST, Math.max(1, naar)); vak.style.setProperty('--z', z); vak.classList.toggle('dichtbij', z > 1);
    const b = img.getBoundingClientRect(); vak.scrollLeft += b.left + u * b.width - op.x; vak.scrollTop += b.top + v * b.height - op.y;
    return a;
  }
  /** Idem, maar het groeit rustig. */
  function rustig(naar, op) {
    const a = zoom(naar, op), b = img.getBoundingClientRect(); if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    img.animate?.([{ transformOrigin: '0 0', transform: `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${a.width / b.width})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 200, easing: 'ease-out' });
  }
  const doe = (soort, fn) => vak.addEventListener(soort, fn, { passive: false });
  doe('touchstart', e => { if (e.touches.length !== 2) { knijp = null; return } e.preventDefault(); knijp = { z, ver: ver(e.touches), op: midden(e.touches) } });
  doe('touchmove', e => { if (!knijp || e.touches.length !== 2) return; e.preventDefault(); const op = midden(e.touches); zoom(knijp.z * ver(e.touches) / knijp.ver, op, knijp.op); knijp.op = op });
  doe('touchend', e => { if (e.touches.length < 2) knijp = null }); doe('touchcancel', () => { knijp = null });
  doe('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); zoom(z * Math.exp(-e.deltaY / 100), { x: e.clientX, y: e.clientY }) });
  doe('click', e => {
    const nu = { x: e.clientX, y: e.clientY, op: e.timeStamp }, twee = tik && nu.op - tik.op < DUBBEL && Math.hypot(nu.x - tik.x, nu.y - tik.y) < 40;
    tik = twee ? null : nu; if (twee) rustig(z > 1 ? 1 : DICHTBIJ, nu);
  });
}
