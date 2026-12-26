// Snel raten: de kaartenstapel (eigen laag #swipe over de app).
import { $ } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { IMG } from '../../core/tmdb/images.js';
import { t } from '../../core/i18n/index.js';
import { mascotte } from '../../ui/mascotte.js';
import { svg } from '../../ui/icon.js';
import { sterrenVulling, vulSterren } from '../../ui/stars.js';
import { sterrenTekst } from '../../ui/affiche.js';
import { SW } from './logic.js';

/** Wat er op de kaart komt te staan terwijl je hem wegveegt. Niet voor VoiceOver: de knoppen onderaan zeggen hetzelfde. */
const stempel = (soort, tekst) => `<span class="swtag ${soort}" aria-hidden="true">${tekst}</span>`;
/** Eén film op de stapel. top: de bovenste. De film eronder zie je alvast, maar VoiceOver leest hem pas voor als hij aan de beurt is. */
function card(x, top) {
  return `<div class="swc${top ? ' swf' : ' nx'}"${top ? '' : ' aria-hidden="true"'}><img src="${IMG}w500${x.p}" alt="" draggable="false"><div class="swi"><b>${esc(x.t)}</b>${x.y ? `<small>${x.y}</small>` : ''}</div>${top ? stempel('yes', t('snelraten.gezien')) + stempel('no', t('snelraten.nietGezien')) + stempel('want', t('snelraten.wilZien')) : ''}</div>`;
}
export function swDraw() {
  const el = $('#swipe'); if (!el || !SW.open) return;
  const x = SW.items[0], y = SW.items[1];
  let deck;
  if (x) deck = (y ? card(y, false) : '') + card(x, true);
  else if (SW.busy) deck = `<div class="swmsg">${mascotte({ staat: 'denken', maat: 'var(--mascotte-leeg)' })}${t('snelraten.laden')}</div>`;
  else if (SW.err) deck = `<div class="swmsg"><b>${esc(SW.err)}</b><button class="pill" data-act="swretry">${t('zoeken.opnieuw')}</button></div>`;
  else if (SW.done) deck = `<div class="swmsg"><b>${t('snelraten.klaar')}</b>${t('snelraten.klaarUitleg')}</div>`;
  else deck = `<div class="swmsg">${mascotte({ staat: 'denken', maat: 'var(--mascotte-leeg)' })}${t('snelraten.laden')}</div>`;
  // De sterren zijn er niet voor VoiceOver: die stuurt op een schuif pijltjestoetsen, en daarmee veeg je hier de film weg. Een cijfer geef je dan op de filmpagina.
  // 'Ongedaan maken' gaat niet echt uit: anders sta je met een toetsenbord ineens nergens als je de laatste terugdraait.
  const vis = x ? '' : ' style="visibility:hidden"';
  el.innerHTML = `<div class="swtop"><button class="iconbtn" data-act="swclose" aria-label="${t('ontdek.sluiten')}">${svg('x', 2.2)}</button><b>${SW.n ? t('snelraten.beoordeeld', { n: SW.n }) : t('snelraten.titel')}</b><button class="iconbtn" data-act="swundo" aria-label="${t('snelraten.ongedaan')}"${SW.undo.length ? '' : ' aria-disabled="true"'}>${svg('undo', 2)}</button></div>
  <div class="swdeck">${deck}</div>
  <div class="swrate" aria-hidden="true"${vis}><small>${t('snelraten.tikCijfer')}</small><div class="sterren" id="swstars" role="slider" aria-label="${t('film.sterrenLabel')}" aria-valuemin="0.5" aria-valuemax="5">${sterrenVulling}</div></div>
  <div class="swacts"${vis}><button class="swb no" data-act="swno"><i>${svg('x', 2.4)}</i>${t('snelraten.nietGezien')}</button><button class="swb want" data-act="swwant"><i>${svg('kijk', 2.1)}</i>${t('snelraten.wilZien')}</button><button class="swb yes" data-act="swseen"><i>${svg('check', 2.4)}</i>${t('snelraten.gezien')}</button></div>`;
  SW.items.slice(1, 4).forEach(z => { const i = new Image(); i.src = IMG + 'w500' + z.p });
}
export function swPaint(v) {
  const st = $('#swstars'); if (!st) return;
  vulSterren(st, v); if (!v) return;
  st.setAttribute('aria-valuenow', v / 20); st.setAttribute('aria-valuetext', sterrenTekst(v));
}
export function swTags(c, dx, dy) {
  const q = (s, v) => { const tg = c.querySelector('.swtag.' + s); if (tg) tg.style.opacity = String(Math.max(0, Math.min(1, v))) };
  q('yes', dx / 100); q('no', -dx / 100); q('want', Math.abs(dx) < 90 ? -dy / 110 : 0);
}
