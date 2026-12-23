// Profiel: je cijfers op het eerste onderdeel: vier getallen, 'Zo geef je sterren', per jaar en je mijlpalen.
import { esc, fmtR, fmtDate } from '../../core/format.js';
import { lijstTekst, t } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { sectieKop } from '../../ui/balk.js';
import { profileStats, mijnVerdeling, years, recentMilestones } from './logic.js';

const ster = i => ((i + 1) % 2 ? fmtR((i + 1) * 10) : String((i + 1) / 2));   // staafje 7 = '4', staafje 6 = '3,5'
/** De tien staafjes van 0,5 tot 5 sterren. */
function staafjes(v) {
  const max = Math.max(...v.aantal);
  return `<div class="pstaaf" role="img" aria-label="${t('profiel.meesteSterren', { c: lijstTekst(v.top.map(ster), true) })}">
    <div class="pst">${v.aantal.map((n, i) => `<span class="${v.top.includes(i) ? 'top' : ''}" style="--h:${(n / max).toFixed(3)}"></span>`).join('')}</div>
    <div class="psx" aria-hidden="true">${[1, 2, 3, 4, 5].map(n => `<span>${n}</span>`).join('')}</div></div>`;
}
/** Pas vanaf drie cijfers: daarvoor zegt het niets. */
function sterrenBlok() {
  const v = mijnVerdeling(); if (v.n < 3) return '';
  return sectieKop(t('profiel.zoGeefJe')) + `<div class="psterren">${staafjes(v)}<p><b>${fmtR(v.avg)}</b><span>${t('profiel.gemiddeld')}</span></p></div>`;
}

const tegel = (getal, tekst, jij) => `<li${jij ? ' class="jij"' : ''}><b>${getal}</b><span>${tekst}</span></li>`;
export const mijlpaal = x => `<li><b>${x.n}</b><span>${esc(x.lbl)}<small>${fmtDate(x.d)}</small></span></li>`;
export function cijfersBlok() {
  const s = profileStats(), v = mijnVerdeling();
  return `<ul class="ctegels">${tegel(s.seen, t('profiel.gezien', { n: s.seen }))}${tegel(v.n ? fmtR(v.avg) : '–', t('profiel.gemiddeld'), true)}${tegel(s.inYear, t('profiel.keerIn', { n: s.inYear, y: s.year }))}${tegel(s.watch, t('profiel.opJeKijklijst'))}</ul>
  ${sterrenBlok()}`;
}
/** Per jaar hoe vaak je keek. Geen jaren als je alleen cijfers zonder datum gaf. */
export function jarenBlok() {
  const jaren = years(); if (!jaren.length) return '';
  return sectieKop(t('profiel.perJaar')) + `<div class="cjaren">${jaren.map(({ y, n }) => `<button data-wrapped="${y}"><b>${y}</b><span>${t('profiel.keerGekeken', { n })}</span>${svg('chev', 2.2)}</button>`).join('')}</div>`;
}
export function mijlpalenBlok() { const ms = recentMilestones(); return ms.length ? sectieKop(t('profiel.mijlpalen')) + `<ul class="mijlpalen">${ms.map(mijlpaal).join('')}</ul>` : '' }
