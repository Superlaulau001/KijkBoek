// Dagboek: logboek per jaar en het jaaroverzicht.
import { esc, fmtR, fmtDate, fmtShort, cap, maanden, maandenKort } from '../../core/format.js';
import { colorOf } from '../../core/rating-color.js';
import { openSheet } from '../../core/sheets.js';
import { vensterHtml } from '../../core/venster.js';
import { t } from '../../core/i18n/index.js';
import { svg, starI } from '../../ui/icon.js';
import { posterBadge as pbadge } from '../../ui/stars.js';
import { pimg, phHtml, card4, personRow } from '../film/parts.js';
import { yearLogs, yearStats } from './logic.js';
import { mascotte } from '../../ui/mascotte.js';

export function drawYLog(desc) {
  const ent = yearLogs(desc.y).reverse();   // eerst gekeken eerst
  openSheet(`<h3 class="mq" style="font-size:34px">${t('dagboek.logboek', { y: desc.y })}</h3><div class="sub">${t('dagboek.keerGekeken', { n: ent.length })}</div>`
    + (ent.length ? vensterHtml('logboek-' + desc.y, ent, ({ d, l, rw }) => card4(d.id, d.t, l.r, d.custom, fmtShort(l.d) + (rw ? ' · ' + t('film.herkeken') : '')), { cls: 'g4grid' })
      : `<div class="empty">${mascotte({ staat: 'slapen' })}<b>${t('dagboek.nietsGelogd', { y: desc.y })}</b>${t('dagboek.nietsGelogdUitleg')}</div>`));
}

const pr = e => e ? `<ul class="people">${personRow({ id: e.id, name: e.name, ph: e.ph, sum: e.sum, n: e.c || 1 }, t('dagboek.filmsDitJaar', { n: e.n }))}</ul>` : '';
const pijl = () => svg('back', 2.2).replace('<svg', '<svg style="transform:rotate(180deg)"');

export function drawWrapped(desc) {
  const y = desc.y, s = yearStats(y), bm = s.months[s.busy];
  const uren = s.known && s.known < s.n ? t('dagboek.urenVan', { n: s.known }) : t('dagboek.uren');
  openSheet(`<div class="wr"><h3 class="mq" style="font-size:36px">${t('dagboek.jouwJaar', { y })}</h3>
  <div class="big num" style="color:var(--straal)">${s.n}</div><div class="lbl">${t('dagboek.keerEenFilm', { films: t('dagboek.verschillend', { n: s.films }) })}</div>
  <div class="trio"><div><span class="num" style="color:${colorOf(s.avg)}">${s.rated ? starI + fmtR(s.avg) : '–'}</span><small>${t('dagboek.gemiddeld')}</small></div><div><span class="num">${s.hours ?? '–'}</span><small>${uren}</small></div><div><span class="num">${cap(maandenKort()[s.busy])}</span><small>${t('dagboek.druksteMaand', { maand: maanden()[s.busy], films: t('dagboek.films', { n: bm.n }) })}</small></div></div>
  ${s.top5.length ? `<div class="sect"><h4>${t('dagboek.besteFilms')}</h4><div class="hscroll">${s.top5.map(x => `<div class="rec"><button data-open="${x.d.id}" style="text-align:left;width:100%">${x.p ? `<span class="po">${pimg(x.p, 'w185')}</span>` : phHtml(x.d.t, false)}${pbadge(x.r)}<b>${esc(x.d.t)}</b></button></div>`).join('')}</div></div>` : ''}
  <div class="sect"><h4>${t('dagboek.perMaand')}</h4><div class="months">${s.months.map(x => `<div style="height:${x.h}%;background:${x.avg != null ? colorOf(x.avg) : 'var(--rand)'}">${x.n ? `<em>${x.n}</em>` : ''}</div>`).join('')}</div>
  <div class="monthx">${maanden().map(n => `<span>${n[0].toUpperCase()}</span>`).join('')}</div>
  <p class="small">${t('dagboek.maandUitleg')}</p>
  <button class="allppl ylog" data-ylog="${y}"><span class="l">${svg('log', 2)}${t('dagboek.logboek', { y })}</span><span class="r">${s.n}${pijl()}</span></button></div>
  ${s.dir ? `<div class="sect"><h4>${t('dagboek.favRegisseur')}</h4>${pr(s.dir)}</div>` : ''}
  ${s.act ? `<div class="sect"><h4>${t('dagboek.meesteActeur')}</h4>${pr(s.act)}</div>` : ''}
  ${s.genre ? `<div class="sect"><h4>${t('dagboek.meesteGenre')}</h4><p style="margin:0;font-size:17px;font-weight:600">${esc(s.genre[0])} <span style="color:var(--mist);font-weight:400">· ${t('dagboek.films', { n: s.genre[1] })}</span></p></div>` : ''}
  ${!s.tmdb ? `<p class="small">${t('dagboek.tmdbWeg')}</p>` : ''}
  ${s.milestones.length ? `<div class="sect"><h4>${t('dagboek.mijlpalen')}</h4>${s.milestones.map(x => `<div class="badge"><i>${x.n}</i><span><b>${esc(x.lbl)}</b><small>${fmtDate(x.d)}</small></span></div>`).join('')}</div>` : ''}
  </div>`);
}
