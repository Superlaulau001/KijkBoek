// De open pagina van Zoeken (geen zoekwoord, geen filter): kleurvakken, een aanrader, genres en jaren.
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { sectieKop } from '../../ui/balk.js';
import { mascotte } from '../../ui/mascotte.js';
import { svg } from '../../ui/icon.js';
import { S } from '../../core/shell.js';
import { pimg } from '../film/parts.js';
import { tmdbOn, tegelPosters, hasServices, vanBuiten } from './logic.js';
import { genresOpNaam, decLabel, kprofs } from './filters.js';

let kp = [];
/** Kleurvak i (zoals laatst getoond). */
export const kprof = i => kp[i];

export const raadAan = () => `<button class="raad" data-act="suggest">${mascotte({ staat: 'denken' })}<span><b>${t('zoeken.raadAan')}</b><small>${t(tmdbOn() ? 'zoeken.raadAanUitleg' : 'zoeken.raadAanSleutel')}</small></span></button>`;

/** Boven een aanrader op de filmpagina (c = de staat van dat scherm): een andere film vragen, en alleen op je diensten zoeken. */
export const aanraderKop = c => `<div class="pickhead"><span>${t('zoeken.sug.kop')}</span><button class="linkbtn" style="margin:0" data-act="suggest">${t('zoeken.sug.andere')}</button></div>${
  hasServices() ? `<button class="pill${S.sugMine ? ' on' : ''}" aria-pressed="${!!S.sugMine}" data-act="sugmine" style="margin:-2px 0 14px">${svg('tv', 2)}${t('zoeken.sug.mijnDiensten')}</button>` : ''}${
  S.sugMine && vanBuiten(c.f.id) ? `<p class="small">${t('zoeken.sug.nietsMijn')}</p>` : ''}`;

/** Eén vak: de naam en een halve poster. De uitleg is voor VoiceOver. */
const vak = (p, i, poster) => `<button class="kvak" data-kp="${i}" style="--kc:var(--kp-${p.kleur});--kt:var(--kp-tekst-${p.kleur})" aria-label="${esc(p.t + ', ' + p.s)}"><b>${esc(p.t)}</b>${poster ? `<i>${pimg(poster, 'w185')}</i>` : ''}</button>`;

export function openHtml() {
  kp = kprofs();
  const po = tegelPosters(kp), v = kp.map((p, i) => vak(p, i, po[i])), half = Math.ceil(v.length / 2);
  const tijd = [['recent', t('zoeken.netUit')], ...[2020, 2010, 2000, 1990, 1980, 1970].map(d => [d, decLabel(d)]), ['classic', t('zoeken.chip.classic')]];
  return `${sectieKop(t('zoeken.waarZin'), `<span>${t('zoeken.elkeWeek')}</span>`)}
  <div class="kvakken"><div>${v.slice(0, half).join('')}</div><div>${v.slice(half).join('')}</div></div>${raadAan()}
  ${sectieKop(t('zoeken.filter.genre'))}<div class="zgenres">${genresOpNaam().map(([id, l]) => `<button data-qg="${id}">${esc(l)}</button>`).join('')}</div>
  ${sectieKop(t('zoeken.welkeTijd'))}<div class="ztijd">${tijd.map(([k, l]) => `<button data-qt="${k}">${esc(l)}</button>`).join('')}</div>`;
}
