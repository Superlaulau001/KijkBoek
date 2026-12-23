// Schermen van de Letterboxd-import: het blok in Instellingen en het voortgang/klaar-sheet.
import { sectieKop } from '../../ui/balk.js';
import { APP_NAME } from '../../app.config.js';
import { t } from '../../core/i18n/index.js';
import { openSheet } from '../../core/sheets.js';

export const lbDeel = () => `${sectieKop(t('import.kop'))}
  <p class="small" style="margin-top:0">${t('import.uitleg', { app: APP_NAME })}</p>
  <div class="acts"><button class="btn" data-act="lbimport">${t('import.knop')}</button></div>`;

export const voortgang = (done, total) => total ? t('import.koppelen', { done, total }) : t('import.lezen');

/** desc.st = {done, total, res, pauze, imp} (gedeeld met actions.js) */
export function drawLB(desc) {
  const { done, total, res: r, pauze, imp } = desc.st;
  if (pauze && imp) {
    openSheet(`<h3 class="mq">${t('import.pauzeTitel')}</h3>
    <p class="small">${t('import.pauze')}${imp.klaar ? ' ' + t('import.pauzeKlaar', { n: imp.klaar, total }) : ''}</p>
    <div class="acts"><button class="btn" data-act="close">${t('import.sluiten')}</button><button class="btn pri" data-act="lbverder">${t('import.verder')}</button></div>`);
    return;
  }
  if (!r) { openSheet(`<h3 class="mq">${t('import.titel')}</h3><div class="sub" id="lbprog">${voortgang(done, total)}</div><p class="small">${t('import.openLaten')}</p>`); return }
  const kv = (l, v) => `<div class="kv"><span>${l}</span><b>${v}</b></div>`;
  openSheet(`<h3 class="mq">${t('import.klaarTitel')}</h3><div class="sub">${t('import.klaarSub', { app: APP_NAME })}</div>
  <div style="margin-top:14px">
  ${kv(t('import.filmsGezien'), r.films)}
  ${kv(t('import.kijkbeurten'), r.logs)}
  ${r.from ? kv(t('import.periode'), r.from === r.to ? r.from : t('import.periodeTot', { van: r.from, tot: r.to })) : ''}
  ${kv(t('import.metReview'), r.revs)}
  ${kv(t('import.opKijklijst'), r.watch)}
  </div>
  ${r.own ? `<p class="small">${t('import.eigen', { n: r.own })}</p>` : ''}
  <div class="acts"><button class="btn pri" data-act="close">${t('import.klaar')}</button></div>`);
}
