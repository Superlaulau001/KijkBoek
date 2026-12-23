// Profiel: het brede beeld (met je naam, zodra vrienden echt aanstaan), en het venster om een ander beeld te kiezen (via Instellingen).
import { esc } from '../../core/format.js';
import { titelVan } from '../../core/films.js';
import { openSheet } from '../../core/sheets.js';
import { S, render, markStale } from '../../core/shell.js';
import { t } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { pimg } from '../film/parts.js';
import { wieBenIk, kopBeeld, kopKeuzes, gekozenKop, profileStats } from './logic.js';

const LANG = 14;   // langere naam: kleinere letters

const ikBinnen = () => { markStale('profiel'); if (S.tab === 'profiel') render(false) };
export function kopHtml() {
  const ik = wieBenIk(ikBinnen);
  const beeld = kopBeeld(), naam = ik.naam;
  return `<header class="pkop${beeld ? ' met' : ''}">${beeld ? `<div class="pbeeld">${beeld.b ? pimg(beeld.b, 'w1280') : ''}</div><i class="pklok"></i>` : ''}
  ${naam ? `<div class="pwie"><h1${naam.length > LANG ? ' class="klein"' : ''}>${esc(naam)}</h1>${ik.bio ? `<p>${esc(ik.bio)}</p>` : ''}</div>` : ''}</header>`;
}

/** De regel in Instellingen waarmee je een ander beeld kiest. */
export function beeldRij() {
  if (!profileStats().seen) return '';
  const nu = gekozenKop();
  return `<button class="kv pbeeldrij" data-act="kopkeuze"><span>${t('profiel.beeldRij')}</span><b>${nu ? esc(titelVan(nu)) : t('profiel.automatisch')} ›</b></button>`;
}

/** Venster 'Kies je beeld'. */
export function drawKopKeuze() {
  const nu = gekozenKop()?.id, L = kopKeuzes();
  openSheet(`<h3 class="mq">${t('profiel.kiesJeBeeld')}</h3><div class="sub">${t(L.length ? 'profiel.kiesUitleg' : 'profiel.kiesLeeg')}</div>
  <button class="kauto${nu ? '' : ' aan'}" data-kop="auto" aria-pressed="${!nu}"><span><b>${t('profiel.automatisch')}</b><small>${t('profiel.automatischUitleg')}</small></span>${nu ? '' : svg('check', 2.4)}</button>
  <div class="kkies">${L.map(x => `<button class="${x.id === nu ? 'aan' : ''}" data-kop="${x.id}" aria-pressed="${x.id === nu}"><span class="po">${x.b ? pimg(x.b, 'w780') : ''}</span><b>${esc(x.t)}</b></button>`).join('')}</div>`, { tall: true });
}
