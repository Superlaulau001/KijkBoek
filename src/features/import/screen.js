// Schermen van de Letterboxd-import: het blok in Instellingen, het begin (vanaf de quizpagina) en het voortgang/klaar-sheet.
import { sectieKop } from '../../ui/balk.js';
import { APP_NAME } from '../../app.config.js';
import { $ } from '../../core/dom.js';
import { t } from '../../core/i18n/index.js';
import { openSheet } from '../../core/sheets.js';
import { goudenStoel } from '../groepen/zaal.js';
import { GOUD_MIN, goudVooraf } from './goud.js';

/** Wat je voor het importeren krijgt: dat moet je zien voordat je begint (docs/plan-quiz.md). En of een oud bestand ook telt. Heb je de stoel al: niets. */
const goudRegel = g => (g ? `<p class="small"><b class="goudzin">${t('import.goud', { n: GOUD_MIN })}</b>${g === 'eerder' ? ' ' + t('import.goudEerder') : ''}</p>` : '');
/** Eerst wat je moet doen, dan wat er met je films gebeurt. */
const uitleg = (stijl = '') => `<p class="small"${stijl}>${t('import.uitleg')}</p><p class="small">${t('import.erin', { app: APP_NAME })}</p>`;
const goudVak = tekst => `<div class="goudvak">${goudenStoel()}<p>${tekst}</p></div>`;

export const lbDeel = () => `${sectieKop(t('import.kop'))}
  ${uitleg(' style="margin-top:0"')}
  ${goudRegel(goudVooraf())}
  <div class="acts"><button class="btn" data-act="lbimport">${t('import.knop')}</button></div>`;

/** Het begin, als klein venster over de quizpagina. De stoel en wat je ervoor moet doen staan daar al, vlak naast de knop: hier dus alleen nog of een oud bestand
 *  ook telt. fout: je vorige bestand werd niets (een sleutel uit nl.json). Dan staat hier waarom, met de knop voor een ander bestand. */
export function drawLbStart({ fout } = {}) {
  const g = !fout && goudVooraf();
  openSheet(`<h3 class="mq">${t('import.kop')}</h3>${fout ? `<p class="poort-fout" role="alert">${t('import.' + fout)}</p>` : ''}
  ${g === 'eerder' ? goudRegel(g) : ''}
  ${uitleg()}
  <div class="acts"><button class="btn pri" data-act="lbimport">${t('import.knop')}</button></div>`);
}

/** De regel met de voortgang. Hij staat niet in de html hieronder: die blijft zo de hele import gelijk, en wordt dus niet steeds opnieuw neergezet. */
export const zetStap = ({ done, total, wacht }) => {
  const e = $('#lbprog'); if (e) e.textContent = wacht ? t('import.wachten') : total ? t('import.koppelen', { done, total }) : t('import.lezen');
};

/** desc.st = {done, total, res, pauze, imp, wacht, fout} (gedeeld met actions.js) */
export function drawLB({ st }) {
  const { total, res: r, pauze, imp } = st;
  if (st.fout) return drawLbStart(st);
  if (pauze && imp) {
    openSheet(`<h3 class="mq">${t('import.pauzeTitel')}</h3>
    <p class="small">${t(pauze === 'films' ? 'import.pauzeFilms' : 'import.pauze')}${imp.klaar ? ' ' + t('import.pauzeKlaar', { n: imp.klaar, total }) : ''}</p>
    <div class="acts"><button class="btn" data-act="close">${t('import.sluiten')}</button><button class="btn pri" data-act="lbverder">${t('import.verder')}</button></div>`);
    return;
  }
  if (!r) { openSheet(`<h3 class="mq">${t('import.kop')}</h3><div class="sub" id="lbprog"></div><p class="small">${t('import.openLaten')}</p>`); zetStap(st); return }
  const kv = (l, v) => `<div class="kv"><span>${l}</span><b>${v}</b></div>`;
  openSheet(`<h3 class="mq">${t('import.klaarTitel')}</h3><div class="sub">${t('import.klaarSub', { app: APP_NAME })}</div>
  ${r.goud === 'gelukt' ? goudVak(t('import.goudGelukt')) : ''}
  <div style="margin-top:14px">
  ${kv(t('import.filmsGezien'), r.films)}
  ${kv(t('import.kijkbeurten'), r.logs)}
  ${r.from ? kv(t('import.periode'), r.from === r.to ? r.from : t('import.periodeTot', { van: r.from, tot: r.to })) : ''}
  ${kv(t('import.metReview'), r.revs)}
  ${kv(t('import.opKijklijst'), r.watch)}
  </div>
  ${r.own ? `<p class="small">${t('import.eigen', { n: r.own })}</p>` : ''}
  ${r.goud === 'te-weinig' ? `<p class="small">${t('import.goudTeWeinig', { n: r.herkend, min: GOUD_MIN })}</p>` : ''}
  <div class="acts"><button class="btn pri" data-act="close">${t('import.klaar')}</button></div>`);
}
