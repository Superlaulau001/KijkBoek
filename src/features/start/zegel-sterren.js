// De vijf sterren onder een losse zegel. Zoals op het filmscherm (film/stars.js): tikken = hele en halve sterren, vegen = per 0,1,
// pijltjes = een halve ster, omhoog of omlaag vegen = niets. Verschil: loslaten bewaart meteen.
import { t } from '../../core/i18n/index.js';
import { feedback } from '../../core/feedback/index.js';
import { VEEG_DREMPEL } from '../../core/sheet-veeg.js';
import { cijferBij, halveBij, sterrenVulling, vulSterren } from '../../ui/stars.js';
import { sterrenTekst } from '../../ui/affiche.js';

/** Zoveel ruimte (deel van een vak) staat er links en rechts van een ster: hoort bij --ster-los (tokens.css). */
const VRIJ = .263;

export const sterrenHtml = () => `<div class="sterren" role="slider" tabindex="0" aria-label="${t('film.sterrenLabel')}" aria-valuemin="0" aria-valuemax="5">${sterrenVulling}</div>`;

/**
 * Maakt de rij bedienbaar. kies(r, tik) = losgelaten op cijfer r (tik = aangetikt, niet geveegd). bijVegen(r) = onderweg, en
 * bijVegen(null) als het vegen voorbij is. Geeft zet(r) terug: dit cijfer laten zien (0 = geen). Tijdens een aanraking wacht dat even.
 */
export function maakSterren(rij, { kies, bijVegen }) {
  let g = null, staat = 0;   // g = de aanraking: {id, x, y, r, richting: null | 'h' | 'v'}; staat = het cijfer dat er staat
  const toon = r => {
    vulSterren(rij, r, VRIJ);
    rij.setAttribute('aria-valuenow', (r || 0) / 20); rij.setAttribute('aria-valuetext', r ? sterrenTekst(r) : t('start.geenCijfer'));
  };
  const plekVan = e => { const v = rij.getBoundingClientRect(); return (e.clientX - v.left) / v.width };

  rij.addEventListener('pointerdown', e => {
    if (g || e.button > 0) return;
    e.preventDefault(); rij.setPointerCapture?.(e.pointerId);
    g = { id: e.pointerId, x: e.clientX, y: e.clientY, r: staat, richting: null };
  });
  rij.addEventListener('pointermove', e => {
    if (e.pointerId !== g?.id) return;
    if (!g.richting) {
      const dx = Math.abs(e.clientX - g.x), dy = Math.abs(e.clientY - g.y);
      if (Math.max(dx, dy) <= VEEG_DREMPEL) return;
      g.richting = dx >= dy ? 'h' : 'v';
    }
    if (g.richting !== 'h') return;
    const r = cijferBij(plekVan(e), VRIJ), oud = g.r; if (r === oud) return;
    g.r = r; toon(r); bijVegen(r);
    if (Math.floor(r / 10) !== Math.floor(oud / 10)) feedback('ster-tik');   // elke halve ster die je passeert
  });
  const los = (e, af) => {
    if (e.pointerId !== g?.id) return;
    const { richting } = g, r = richting ? g.r : halveBij(plekVan(e)); g = null; bijVegen(null);
    if (af || richting === 'v') return toon(staat);   // de browser nam het over (scrollen), of je veegde omhoog of omlaag
    toon(r); if (!richting || r !== staat) kies(r, !richting);
  };
  rij.addEventListener('pointerup', e => los(e, false));
  rij.addEventListener('pointercancel', e => los(e, true));
  rij.addEventListener('touchmove', e => { if (g?.richting === 'h') e.preventDefault() }, { passive: false });   // tijdens het vegen schuift er niets mee
  rij.addEventListener('keydown', e => {
    const stap = { ArrowRight: 10, ArrowUp: 10, ArrowLeft: -10, ArrowDown: -10 }[e.key]; if (!stap || e.altKey || e.ctrlKey || e.metaKey) return;   // die zijn van de browser
    e.preventDefault(); const r = Math.min(100, Math.max(10, staat + stap));
    if (r !== staat && (staat || stap > 0)) kies(r, false); else if (staat === 10) kies(10, true);   // lager dan een halve ster: het cijfer weer weg
  });
  return r => { staat = r || 0; if (!g) toon(staat) };
}
