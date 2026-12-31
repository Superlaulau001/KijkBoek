// Profiel: de rij bovenaan (Instellingen, je naam, drie puntjes), de brede foto eronder, en het venster om een andere foto te kiezen.
import { esc } from '../../core/format.js';
import { titelVan } from '../../core/films.js';
import { bekendProfiel } from '../../core/gedeeld/profiel.js';
import { isBezoeker } from '../../core/bezoek.js';
import { openSheet } from '../../core/sheets.js';
import { S, render, markStale } from '../../core/shell.js';
import { t } from '../../core/i18n/index.js';
import { avatar, rondeFoto } from '../../ui/avatar.js';
import { svg } from '../../ui/icon.js';
import { hertekenInstellingen } from '../instellingen/open.js';
import { pimg, phHtml } from '../film/parts.js';
import { laatstGezien } from '../dagboek/logic.js';
import { mijnFoto } from './mij-logic.js';
import { wieBenIk, naamHier, kopBeeld, kopKeuzes, gekozenKop, profileStats, favFilms } from './logic.js';

const ikBinnen = () => { markStale('profiel'); if (S.tab === 'profiel') render(false) };
/** Rechtsboven: 'Profiel aanpassen', en staan je lijsten open, dan een plus voor een nieuwe lijst. */
const rechts = () => (S.cv === 'lijsten' ? `<button data-act="lmake" aria-label="${t('lijsten.nieuweLijst')}">${svg('plus', 2)}</button>` : `<button data-act="mij" aria-label="${t('profiel.mij.titel')}">${svg('puntjes', 1.3)}</button>`);
/** Bovenaan, boven de onderdelen. Heb je nog geen naam ingevuld, dan vraagt de app erom. */
export function naamRij() {
  const naam = wieBenIk(ikBinnen);
  return `<div class="pnaam"><button id="tset" data-act="settings" aria-label="${t('profiel.instellingen')}">${svg('gear', 1.4)}</button>
  ${naam || !naamHier() ? `<b>${esc(naam)}</b>` : `<button class="leeg" data-act="mijNaam">${t('profiel.mij.naamLeeg')}</button>`}
  ${rechts()}</div>`;
}

/** Bovenaan Instellingen: je foto (of je letter), je naam en je gebruikersnaam. Een tik opent 'Profiel aanpassen'. */
export function instelKop() {
  if (isBezoeker()) return '';
  const naam = wieBenIk(hertekenInstellingen), foto = mijnFoto(), wie = bekendProfiel()?.gebruikersnaam;
  return `<div class="irgroep"><button class="inaam" data-act="mij">${foto || !naam ? rondeFoto(foto) : avatar(naam, '', { maat: 60, jij: true })}
    <span class="irtekst"><b>${naam || !naamHier() ? esc(naam) : t('profiel.mij.naamLeeg')}</b>${wie ? `<small>@${esc(wie)}</small>` : ''}</span><span class="vo">${t('profiel.mij.titel')}</span><span class="iricoon">${svg('pen')}</span></button></div>`;
}

/** Hoe hoog de foto is en hoe ver je profielfoto en je favorieten eroverheen schuiven (op), rekent style.css uit. Dat hangt af van hoeveel favorieten je hebt. */
const ruimte = () => { const n = favFilms().length; return n >= 4 ? '' : n ? ' favdeels' : ' favgeen' };
/** Boven je lijsten staat geen foto: daar doen de posters het werk. */
export function kopHtml() {
  const beeld = S.cv === 'lijsten' ? null : kopBeeld();
  return `<header class="pkop${beeld ? ' met' + ruimte() + (S.cv === 'profiel' && laatstGezien(1).length ? ' op' : '') : ''}">${beeld ? `<div class="pbeeld">${beeld.b ? pimg(beeld.b, 'w1280') : ''}</div>` : ''}</header>`;
}

/** De regel waarmee je een ander beeld kiest: in Instellingen, en bij 'Profiel aanpassen' (mij.js). */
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
  <div class="kkies">${L.map(x => `<button class="${x.id === nu ? 'aan' : ''}" data-kop="${x.id}" aria-pressed="${x.id === nu}">${x.b ? `<span class="po">${pimg(x.b, 'w780')}</span>` : phHtml(x.t, false)}<span class="vo">${esc(x.t)}</span></button>`).join('')}</div>`, { tall: true });
}
