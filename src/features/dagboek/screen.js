// Dagboek: al je kijkbeurten per maand (onderdeel van Profiel), het logboek van één jaar en het jaaroverzicht.
import { esc, fmtR, fmtDate, fmtShort, cap, maanden, maandenKort } from '../../core/format.js';
import { openScherm } from '../../ui/scherm.js';
import { vensterHtml } from '../../core/venster.js';
import { t } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { sectieKop } from '../../ui/balk.js';
import { cijferTekst } from '../../ui/stars.js';
import { affiche } from '../../ui/affiche.js';
import { pimg, phHtml, poster, card4, personRow } from '../film/parts.js';
import { kijkbeurten, yearLogs, yearStats } from './logic.js';
import { mascotte } from '../../ui/mascotte.js';
import { titelVan } from '../../core/films.js';
import { genreNaam } from '../zoeken/filters.js';

const maandVan = l => (l.d || '').slice(0, 7);
const maandKop = m => `<h2 class="dmaand">${m ? `${maanden()[+m.slice(5) - 1]} ${m.slice(0, 4)}` : t('dagboek.zonderDatum')}</h2>`;
/** Eén kijkbeurt: de dag, een kleine poster, titel, eerste regel van je tekst, en je cijfer. */
const dagRij = ({ d, l, rw }) => `<button class="drij" data-open="${d.id}"><span class="ddag" aria-hidden="true">${l.d ? +l.d.slice(8) : ''}</span>${poster(d.custom ? '' : d.id, 'w154', titelVan(d)) || phHtml(titelVan(d), true)}<span class="dt"><b>${esc(titelVan(d))}</b>${l.d ? `<span class="vo">${fmtDate(l.d)}</span>` : ''}${rw ? `<small>${t('film.herkeken')}</small>` : ''}${l.rev ? `<span class="citaat">${esc(l.rev.trim().split('\n')[0])}</span>` : ''}</span>${cijferTekst(l.r, { jij: true })}</button>`;

/** Onderdeel Dagboek van Profiel. jaren = [{y}], nieuwste eerst. */
export function dagboekDeel(jaren) {
  const ent = kijkbeurten();
  const rij = jaren.length ? `<div class="hscroll djaren"><button class="pill pri" data-wrapped="${jaren[0].y}">${t('dagboek.jouwJaar', { y: jaren[0].y })}</button>${jaren.map(({ y }) => `<button class="pill" data-ylog="${y}" aria-label="${t('dagboek.logboek', { y })}">${y}</button>`).join('')}</div>` : '';
  return rij + vensterHtml('profiel-dagboek', ent, (x, i) => (i && maandVan(ent[i - 1].l) === maandVan(x.l) ? '' : maandKop(maandVan(x.l))) + dagRij(x), { cls: 'dlijst' });
}

export function drawYLog(desc) {
  const ent = yearLogs(desc.y).reverse();   // eerst gekeken eerst
  openScherm({ titel: t('dagboek.logboek', { y: desc.y }), onder: t('dagboek.keerGekeken', { n: ent.length }) }, (ent.length ? vensterHtml('logboek-' + desc.y, ent, ({ d, l, rw }) => card4(d.id, titelVan(d), l.r, d.custom, fmtShort(l.d) + (rw ? ', ' + t('film.herkeken') : '')), { cls: 'g4grid' })
      : `<div class="empty">${mascotte({ staat: 'slapen' })}<b>${t('dagboek.nietsGelogd', { y: desc.y })}</b>${t('dagboek.nietsGelogdUitleg')}</div>`));
}

const pr = e => `<ul class="people">${personRow({ id: e.id, name: e.name, ph: e.ph, sum: e.sum, n: e.c || 1 }, t('dagboek.films', { n: e.n }))}</ul>`;
const tegel = (getal, tekst, jij) => `<li${jij ? ' class="jij"' : ''}><b>${getal}</b><span>${tekst}</span></li>`;
/** 'Jouw 2026': alles over één jaar. */
export function drawWrapped(desc) {
  const y = desc.y, s = yearStats(y), bm = s.months[s.busy], maand = maanden();
  const uren = s.known && s.known < s.n ? t('dagboek.urenVan', { n: s.known }) : t('dagboek.uren');
  openScherm({ titel: t('dagboek.jouwJaar', { y }) }, `<div class="wr">
  <p class="wgroot"><b>${s.n}</b><span>${t('dagboek.keerEenFilm', { n: s.n, films: t('dagboek.verschillend', { n: s.films }) })}</span></p>
  <ul class="ctegels drie3">${tegel(s.rated ? fmtR(s.avg) : '–', t('dagboek.gemiddeld'), true)}${tegel(s.hours ?? '–', uren)}${tegel(cap(maandenKort()[s.busy]), t('dagboek.druksteMaand', { n: bm.n }))}</ul>
  ${s.top5.length ? sectieKop(t('dagboek.besteFilms')) + `<div class="hscroll prij">${s.top5.map(x => `<button class="affk" data-open="${x.d.id}">${affiche(x.p ? `<span class="po">${pimg(x.p, 'w185')}</span>` : phHtml(titelVan(x.d), false), x.r)}<span class="vo">${esc(titelVan(x.d))}</span></button>`).join('')}</div>` : ''}
  ${sectieKop(t('dagboek.perMaand'))}<div class="months">${s.months.map((x, i) => `<div class="${x.n && i === s.busy ? 'top' : ''}" style="height:${x.h}%">${x.n ? `<em><span class="vo">${maand[i]} </span>${x.n}</em>` : ''}</div>`).join('')}</div>
  <div class="monthx" aria-hidden="true">${maand.map(n => `<span>${n[0].toUpperCase()}</span>`).join('')}</div>
  <button class="fdoe wlog" data-ylog="${y}">${svg('log', 1.9)}<span>${t('dagboek.logboek', { y })}</span>${svg('chev', 2.2)}</button>
  ${s.dir ? sectieKop(t('dagboek.favRegisseur')) + pr(s.dir) : ''}
  ${s.act ? sectieKop(t('dagboek.meesteActeur')) + pr(s.act) : ''}
  ${s.genre ? sectieKop(t('dagboek.meesteGenre'), `<span>${t('dagboek.films', { n: s.genre[1] })}</span>`) + `<p class="wgenre">${esc(genreNaam(s.genre[0]))}</p>` : ''}
  ${s.tmdb ? '' : `<p class="small">${t('dagboek.tmdbWeg')}</p>`}
  ${s.milestones.length ? sectieKop(t('dagboek.mijlpalen')) + `<ul class="mijlpalen">${s.milestones.map(x => `<li><b>${x.n}</b><span>${esc(x.lbl)}<small>${fmtDate(x.d)}</small></span></li>`).join('')}</ul>` : ''}
  </div>`, { smal: true });
}
