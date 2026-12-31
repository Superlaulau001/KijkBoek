// Schermen van de Letterboxd-import: het blok in Instellingen, het begin (vanaf de quizpagina) en het voortgang/klaar-sheet.
import { sectieKop } from '../../ui/balk.js';
import { APP_NAME } from '../../app.config.js';
import { $ } from '../../core/dom.js';
import { t } from '../../core/i18n/index.js';
import { openSheet } from '../../core/sheets.js';
import { instelRij } from '../../ui/instelrij.js';
import { an, daarna, mag, naElkaar } from '../../ui/beweeg/basis.js';
import { afRing, ringHtml, vulRing } from '../../ui/beweeg/ring.js';
import { DUUR, VAART } from '../../ui/beweeg/stappen.js';
import { onthoudWoord } from '../../ui/beweeg/woord.js';
import { goudenStoel } from '../groepen/zaal.js';
import { GOUD_MIN, goudVooraf } from './goud.js';

/** Wat je voor het importeren krijgt: dat moet je zien voordat je begint (docs/plan-quiz.md). En of een oud bestand ook telt. Heb je de stoel al: niets. */
const goudRegel = g => (g ? `<p class="small"><b class="goudzin">${t('import.goud', { n: GOUD_MIN })}</b>${g === 'eerder' ? ' ' + t('import.goudEerder') : ''}</p>` : '');
/** Eerst wat je moet doen, dan wat er met je films gebeurt. */
const uitleg = (stijl = '') => `<p class="small"${stijl}>${t('import.uitleg')}</p><p class="small">${t('import.erin', { app: APP_NAME })}</p>`;
const goudVak = tekst => `<div class="goudvak">${goudenStoel()}<p>${tekst}</p></div>`;

/** De regel op 'Je films en gegevens': opent het begin hieronder. */
export const lbRegel = () => instelRij({ icoon: 'filmplus', tekst: t('import.halen'), onder: t('import.blijftStaan'), hoog: true, attr: 'data-act="lbStart"' });
/** Het oude scherm (flags.instellingenLijst uit). */
export const lbDeel = () => `${sectieKop(t('import.kop'))}
  ${uitleg(' style="margin-top:0"')}
  ${goudRegel(goudVooraf())}
  <div class="acts"><button class="btn" data-act="lbimport">${t('import.knop')}</button></div>`;

/** Het begin, als klein venster over de quizpagina of over Instellingen. Op de quizpagina staan de stoel en wat je ervoor moet doen al vlak naast de knop: daar dus
 *  alleen nog of een oud bestand ook telt (stoelGezien). fout: je vorige bestand werd niets (een sleutel uit nl.json). Dan staat hier waarom, met de knop voor een
 *  ander bestand. */
export function drawLbStart({ fout, stoelGezien } = {}) {
  const g = !fout && goudVooraf();
  openSheet(`<h3 class="mq">${t('import.kop')}</h3>${fout ? `<p class="poort-fout" role="alert">${t('import.' + fout)}</p>` : ''}
  ${g === 'eerder' || !stoelGezien ? goudRegel(g) : ''}
  ${uitleg()}
  <div class="acts"><button class="btn pri" data-act="lbimport">${t('import.knop')}</button></div>`);
}

const LEES = 1400;   // zo lang blijft 'Import klaar' staan voordat de uitslag komt
const ring = () => $('#lbring')?.querySelector('.bw-ring');
/** Hoe ver het is: de ring loopt vol, met eronder hoeveel films er al in zitten. Dat staat niet in de html hieronder: die blijft zo de hele import gelijk, en wordt
 *  dus niet steeds opnieuw neergezet. */
export function zetStap({ done, total, wacht }) {
  const r = ring(), wat = $('#lbwat'), regel = $('#lbprog'); if (!regel) return;
  wat.textContent = t(total ? 'import.koppelen' : 'import.lezen'); regel.textContent = wacht ? t('import.wachten') : total ? t('import.stand', { done, total }) : '';
  if (r && total) vulRing(r, done / total);
}
/** Alles staat erin: de ring sluit met een vinkje en de tekst zegt het. → een belofte: je hebt het kunnen lezen. Beweegt er niets, dan staat de uitslag er meteen. */
export async function sluitStap({ total }) {
  const r = ring(), wat = $('#lbwat'); if (!r || !mag()) return;
  const erna = onthoudWoord(wat, { duur: DUUR.zin }); wat.textContent = t('import.klaarTitel'); erna(wat);
  $('#lbprog').textContent = t('import.staanErin', { n: total, app: APP_NAME }); $('#lbopen').style.visibility = 'hidden';
  vulRing(r, 1); afRing(r); await new Promise(ok => setTimeout(ok, LEES));
}
/** Vlak voor de uitslag: waar de bovenkant van het venster staat. Niets als er geen ring in staat: dan komt er ook geen uitslag voor in de plaats. */
export const staatVoor = () => (mag() && ring() ? $('#panel').getBoundingClientRect().top : null);
/** De uitslag staat er net: het venster schuift naar zijn nieuwe hoogte en de regels komen na elkaar op. was = staatVoor(). */
export function komUitslag(was) {
  const p = $('#panel'), uit = was != null && $('.lbuit', p); if (!uit) return; const { top, bottom } = p.getBoundingClientRect(), ver = was - top;
  if (ver && bottom >= innerHeight - 1) {   // op een groot scherm ligt het venster in het midden: dan blijft het staan
    p.classList.add('verschuift'); daarna(an(p, [{ transform: `translateY(${ver}px)` }, { transform: 'none' }], DUUR.menu, { vaart: VAART.venster }), () => p.classList.remove('verschuift'));
  }
  naElkaar(uit.children, [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { stap: DUUR.menuStap, duur: 280 });
}

/** desc.st = {done, total, res, pauze, imp, wacht, fout, sluit} (gedeeld met actions.js) */
export function drawLB({ st }) {
  const { total, res: r, pauze, imp } = st;
  if (st.fout) return drawLbStart(st);
  if (st.sluit && ring()) return;   // de uitslag komt zo: nieuwe filmgegevens tekenen dit venster intussen niet over
  if (pauze && imp) {
    openSheet(`<h3 class="mq">${t('import.pauzeTitel')}</h3>
    <p class="small">${t(pauze === 'films' ? 'import.pauzeFilms' : 'import.pauze')}${imp.klaar ? ' ' + t('import.pauzeKlaar', { n: imp.klaar, total }) : ''}</p>
    <div class="acts"><button class="btn" data-act="close">${t('import.sluiten')}</button><button class="btn pri" data-act="lbverder">${t('import.verder')}</button></div>`);
    return;
  }
  if (!r) {
    openSheet(`<div class="lbbezig"><h3 class="mq">${t('import.kop')}</h3><div id="lbring">${ringHtml({ maat: 132, dik: 2.2 })}</div><p class="lbwat"><span id="lbwat"></span></p><p id="lbprog"></p><p class="small" id="lbopen">${t('import.openLaten')}</p></div>`);
    zetStap(st); return;
  }
  const kv = (l, v) => `<div class="kv"><span>${l}</span><b>${v}</b></div>`;
  openSheet(`<div class="lbuit"><h3 class="mq">${t('import.klaarTitel')}</h3><div class="sub">${t('import.klaarSub', { app: APP_NAME })}</div>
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
  <div class="acts"><button class="btn pri" data-act="close">${t('import.klaar')}</button></div></div>`);
}
