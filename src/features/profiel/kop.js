// Profiel: het brede beeld met je getallen (en je naam, zodra vrienden echt aanstaan), en het venster om een ander beeld te kiezen.
import { esc } from '../../core/format.js';
import { openSheet } from '../../core/sheets.js';
import { S, render, markStale } from '../../core/shell.js';
import { t } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { pimg } from '../film/parts.js';
import { wieBenIk, kopBeeld, kopKeuzes, gekozenKop, profileStats } from './logic.js';

const LANG = 14;   // langere naam: kleinere letters
const getal = (attr, n, tekst) => `<li><button ${attr}><b>${n}</b> <span>${tekst}</span></button></li>`;

export function kopHtml() {
  const ik = wieBenIk(() => { markStale('profiel'); if (S.tab === 'profiel') render(false) });
  const s = profileStats(), beeld = kopBeeld(), naam = ik.naam;
  return `<header class="pkop${beeld ? ' met' : ''}">${beeld ? `<div class="pbeeld">${beeld.b ? pimg(beeld.b, 'w1280') : ''}</div><i class="pklok"></i>` : ''}
  <div class="pknop">${s.seen ? `<button data-act="kopkeuze" aria-label="${t('profiel.kiesBeeld')}">${svg('pen', 1.9)}</button>` : ''}<button id="tset" data-act="settings" aria-label="${t('profiel.instellingen')}">${svg('gear', 1.9)}</button></div>
  <div class="pwie${naam ? '' : ' kaal'}">${naam ? `<h1${naam.length > LANG ? ' class="klein"' : ''}>${esc(naam)}</h1>` : ''}${ik.bio ? `<p>${esc(ik.bio)}</p>` : ''}
  <ul>${getal('data-cv="films"', s.seen, t('profiel.kopFilms', { n: s.seen }))}${getal('data-cv="dagboek"', s.inYear, t('profiel.ditJaar'))}${ik.vrienden ? getal('data-tab="sociaal"', ik.vrienden, t('profiel.kopVrienden', { n: ik.vrienden })) : getal('data-cv="kijk"', s.watch, t('profiel.opKijklijst'))}</ul></div></header>`;
}

/** Venster 'Kies je beeld'. */
export function drawKopKeuze() {
  const nu = gekozenKop()?.id, L = kopKeuzes();
  openSheet(`<h3 class="mq">${t('profiel.kiesJeBeeld')}</h3><div class="sub">${t(L.length ? 'profiel.kiesUitleg' : 'profiel.kiesLeeg')}</div>
  <button class="kauto${nu ? '' : ' aan'}" data-kop="auto" aria-pressed="${!nu}"><span><b>${t('profiel.automatisch')}</b><small>${t('profiel.automatischUitleg')}</small></span>${nu ? '' : svg('check', 2.4)}</button>
  <div class="kkies">${L.map(x => `<button class="${x.id === nu ? 'aan' : ''}" data-kop="${x.id}" aria-pressed="${x.id === nu}"><span class="po">${x.b ? pimg(x.b, 'w780') : ''}</span><b>${esc(x.t)}</b></button>`).join('')}</div>`, { tall: true });
}
