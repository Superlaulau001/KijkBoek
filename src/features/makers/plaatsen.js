// De foto: het vak over het gezicht schuiven (sheet 'makerGezicht'). En bekijken hoe de maker op Ontdek komt, en plaatsen (sheet 'makerPlaatsen').
import { $ } from '../../core/dom.js';
import { esc, fmtDag } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { openSheet } from '../../core/sheets.js';
import { button } from '../../ui/button.js';
import { svg } from '../../ui/icon.js';
import { openScherm } from '../../ui/scherm.js';
import { fotoHtml } from '../ontdek/foto.js';
import { beeldVan, dezeWeek } from './logic.js';
import { vakHoog, grootste, kleinste, teKlein } from './maat.js';
import { tk, foutTekst, naam } from './screen.js';

const pc = n => (n * 100).toFixed(3) + '%';
const plek = (vak, f) => ({ left: pc(vak.x), top: pc(vak.y), width: pc(vak.b), height: pc(vakHoog(vak, f)) });
/** desc: {m, foto (core/beeld.openBeeld), vak, bezig} */
export function drawMakerGezicht({ foto, vak, bezig }) {
  openScherm({ titel: tk('gezicht') }, `<div class="mkrsnij" style="--vorm:${(foto.b / foto.h).toFixed(4)}"><img src="${foto.url}" alt="" draggable="false">
  <div class="mkrkader" tabindex="0" role="group" aria-label="${tk('kader')}" style="${Object.entries(plek(vak, foto)).map(([k, v]) => `${k}:${v}`).join(';')}"></div></div>
  <label class="mkrgroot"><span>${tk('grootte')}</span><input type="range" id="mkr-grootte" min="${kleinste(foto).toFixed(3)}" max="${grootste(foto).toFixed(3)}" step="0.005" value="${vak.b.toFixed(3)}"></label>
  <p class="small">${tk('gezichtUitleg')}</p>${teKlein('foto', foto) ? `<p class="small" role="status">${tk('kleineFoto', { b: foto.b, h: foto.h })}</p>` : ''}
  <div class="acts">${button({ label: tk(bezig ? 'bezig' : 'goed'), act: 'mkrGoed', variant: 'pri', attrs: bezig ? { disabled: 'disabled' } : undefined })}</div>`, { smal: true });
}
/** Alleen het kader verzetten: dit gebeurt bij elke beweging van je vinger. */
export function zetKader({ foto, vak }) { const el = $('#panel .mkrkader'); if (el) Object.assign(el.style, plek(vak, foto)) }

const weekKeuze = d => `<div class="mkrkies"><span>${t('ontdek.weekMaker')}</span>${d.eigen ? `<b>${wanneer(d.eigen)}</b>` : `<label class="mkrselect"><select id="mkr-week" aria-label="${t('ontdek.weekMaker')}">${[...d.vrij, ''].map(w => `<option value="${w}"${w === d.week ? ' selected' : ''}>${w ? wanneer(w) : tk('nietDezeKeer')}</option>`).join('')}</select>${svg('down', 2.2)}</label>`}</div>`;
const wanneer = maandag => (maandag === dezeWeek() ? tk('nu') : tk('vanaf', { dag: fmtDag(maandag) }));

/** desc: {m, week (gekozen maandag of ''), vrij (de vrije maandagen), eigen (de week die hij al heeft), bezig, fout} */
export function drawMakerPlaatsen(d) {
  const { m } = d, uit = d.bezig ? { disabled: 'disabled' } : undefined, v = m.voornaam.trim(), wie = { voornaam: v, achternaam: m.achternaam.trim(), naam: naam(m), zegt: m.citaat_nl };
  openSheet(`<div class="mkbalk"><button data-act="back" aria-label="${t('ui.terug')}">${svg('back', 2.2)}</button></div>
  <div class="makerpagina mkrvoor"><div class="foto">${fotoHtml({ maker: wie, omslag: beeldVan(m, 'foto'), loopt: false, echt: true }, { pagina: true })}</div>
  <h2 class="mkrklaar">${esc(tk(m.opOntdek ? 'zoStaat' : 'zoKomt', { naam: v }))}</h2>${weekKeuze(d)}
  <p class="poort-fout" role="alert"${d.fout ? '' : ' hidden'}>${d.fout ? foutTekst(d.fout) : ''}</p>
  <div class="acts">${button({ label: tk(d.bezig ? 'bezig' : m.opOntdek ? 'opslaan' : 'plaats'), act: 'mkrPlaats', variant: 'pri', attrs: uit })}${m.opOntdek ? '' : button({ label: tk('later'), act: 'mkrLater', attrs: uit })}</div></div>`, { kaal: true, tabs: true, smal: true });
}
