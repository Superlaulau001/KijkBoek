// Je films in een lijst onder elkaar, om zelf op volgorde te zetten of weg te halen. Het nummer blijft staan, de film schuift: zo zie je steeds welke plek hij
// krijgt. Het slepen zelf staat in rijen-sleep.js, wat er bewaard wordt in rijen-logic.js.
import { $, zetHtml, kern } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { openSheet, topS } from '../../core/sheets.js';
import { vensterHtml } from '../../core/venster.js';
import { flags } from '../../flags.js';
import { kopBalk } from '../../ui/balk.js';
import { openScherm } from '../../ui/scherm.js';
import { svg } from '../../ui/icon.js';
import { phHtml, poster } from '../film/parts.js';
import { alsFilm, listOf } from './logic.js';
import { rijStand } from './rijen-sleep.js';
import { rijen } from './rijen-logic.js';

const greep = (id, titel, nr, tot) => `<button class="lrgreep" data-lrgreep="${id}" role="slider" aria-orientation="vertical" aria-valuemin="1" aria-valuemax="${tot}" aria-valuenow="${nr}" aria-valuetext="${t('lijsten.opPlek', { n: nr, tot })}" aria-label="${t('lijsten.versleep', { t: titel })}">${svg('greep')}</button>`;
function rij({ it, nr }, i, tot) {
  const f = alsFilm(it), titel = esc(f.t), id = esc(f.id), { cls, stijl } = rijStand(i);
  return `<li class="lrij${nr ? cls : ' weg'}" data-lr="${i}"><span class="lrnr" aria-hidden="true">${nr || ''}</span><div class="lrvak"${stijl}>${f.custom ? phHtml(f.t, true) : poster(f.id, 'w154', f.t)}<span class="lrtitel"><span>${titel}</span></span>
    ${nr ? `<button class="lrx" data-lrweg="${id}" aria-label="${t('lijsten.haalUit', { t: titel })}">${svg('x')}</button>${flags.lijstSlepen ? greep(id, titel, nr, tot) : ''}` : `<button class="lrterug" data-lrweg="${id}" aria-label="${t('lijsten.zetTitelTerug', { t: titel })}">${t('lijsten.zetTerug')}</button>`}</div></li>`;
}

/** De rijen bijwerken; de kop en de uitleg blijven staan. */
export function tekenRijen(d = topS()) {
  const rs = rijen(d), vak = $('#panel .lrijen'); if (!rs || !vak) { drawRijen(d); return }
  const tot = rs.filter(r => r.nr).length; d.op = rs.map(r => r.it.id); vak.dataset.n = rs.length; vak.dataset.cijfers = Math.min(4, String(tot).length);   // hoe groot de nummers kunnen (rijen.css)
  const html = vensterHtml('lijstrijen-' + d.lid, rs, (r, i) => rij(r, i, tot), { tag: 'ul', cls: 'lrblok' }); zetHtml(vak, html, kern(html));
}
/** Venster 'lijstRijen'. desc: {lid, weg} (rijen-logic.js) */
export function drawRijen(d) {
  const L = listOf(d.lid); if (!L) { openScherm({ titel: '' }, `<div class="empty"><b>${t('lijsten.bestaatNiet')}</b></div>`); return }
  openSheet(`${kopBalk({ titel: esc(L.name), rechts: `<button class="lrklaar" data-act="back">${t('lijsten.klaar')}</button>` })}<p class="lruitleg">${t(flags.lijstSlepen ? 'lijsten.sleepUitleg' : 'lijsten.weghaalUitleg')}</p><div class="lrijen"></div>`, { kaal: true, smal: true });
  tekenRijen(d);
}
