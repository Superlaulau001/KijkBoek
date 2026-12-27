// Sheets van Zoeken: 'Filter toevoegen' (fcats) en één filter kiezen (fpick).
import { IMG } from '../../core/tmdb/images.js';
import { esc } from '../../core/format.js';
import { S } from '../../core/shell.js';
import { openSheet } from '../../core/sheets.js';
import { seasons } from '../../core/seizoenen.js';
import { t } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { melding } from './melding.js';
import { genres, themes, runtimes, certs, langs, STUDIOS, COLLS, FGROUPS, TOGGLES, filterName, decLabel, chipFor, fAvail } from './filters.js';

function catRows() {
  return FGROUPS.map(([g, all]) => {
    const ks = all.filter(fAvail); if (!ks.length) return '';
    return `<div class="bgrp">${t('zoeken.groep.' + g)}</div>` + ks.map(k => {
      const v = k === 'genre' ? chipFor(k) : TOGGLES[k] ? '' : chipFor(k), on = TOGGLES[k] && chipFor(k);
      return `<button class="brow${on ? ' on' : ''}" data-fcat="${k}"${TOGGLES[k] ? ` aria-pressed="${!!on}"` : ''}><span>${esc(filterName(k))}</span>${v ? `<small>${esc(v)}</small>` : ''}${on ? svg('check', 2.4) : TOGGLES[k] ? '' : svg('chev', 2)}</button>`;
    }).join('');
  }).join('');
}
export function drawFCats() { openSheet(`<h3 class="mq">${t('zoeken.filterToevoegen')}</h3>${catRows()}`) }

const afd = d => d === 'Directing' ? t('zoeken.regisseur') : d === 'Acting' ? t('film.acteur') : '';   // de rest geeft TMDB alleen in het Engels
export function fresHtml(desc) {
  const r = desc.res; if (!desc.q) return ''; if (!r) return `<p class="small">${t('zoeken.zoeken')}</p>`;
  if (r === 'offline' || r === 'fout') return melding(t(r === 'offline' ? 'zoeken.geenInternet' : 'zoeken.zoekFout'), 'fopnieuw');
  if (!r.length) return `<p class="small">${t('zoeken.nietsGevondenKort')}</p>`;
  const k = desc.cat;
  return `<ul class="people" style="margin-top:8px">${r.map(x => {
    let img = '', sub = '';
    if (k === 'crew' || k === 'cast') { img = x.profile_path ? `<img src="${IMG}w185${x.profile_path}" alt="">` : ''; sub = [afd(x.known_for_department), (x.known_for || []).map(f => f.title || f.name).filter(Boolean).slice(0, 2).join(', ')].filter(Boolean).join(', ') }
    else if (k === 'like') { img = x.p ? `<img src="${IMG}w92${x.p}" alt="">` : ''; sub = x.y || '' }
    else if (k === 'coll') { img = x.poster_path ? `<img src="${IMG}w92${x.poster_path}" alt="">` : '' }
    else if (k === 'studio') { sub = x.origin_country || '' }
    const label = x.name || x.t || x.title || '';
    return `<li><button class="person" data-fpick="${k}|${x.id}|${esc(label)}">${k === 'theme' || k === 'studio' ? '' : `<span class="ph">${img}</span>`}<span class="t"><b>${esc(label)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span></button></li>`;
  }).join('')}</ul>`;
}

export function drawFPick(desc) {
  const k = desc.cat, F = S.flt; let body = '';
  const pills = (arr, cur, key) => `<div class="pills">${arr.map(([v, l]) => `<button class="pill${String(cur) === String(v) ? ' on' : ''}" aria-pressed="${String(cur) === String(v)}" data-fset="${key}|${esc(v)}">${esc(l)}</button>`).join('')}</div>`;
  const uitleg = s => `<p class="small">${t('zoeken.uitleg.' + s)}</p>`;
  if (k === 'year') { const y = new Date().getFullYear() + 1; body = pills(Array.from({ length: y - 1929 }, (_, i) => [y - i, y - i]), F.year, 'year') }
  else if (k === 'decade') body = pills([2020, 2010, 2000, 1990, 1980, 1970, 1960, 1950, 1940, 1930, 1920].map(d => [d, decLabel(d)]), F.decade, 'decade');
  else if (k === 'genre') body = `<div class="pills">${genres().map(([id, l]) => `<button class="pill${(F.genres || []).includes(id) ? ' on' : ''}" aria-pressed="${(F.genres || []).includes(id)}" data-fgen="${id}">${l}</button>`).join('')}</div>${uitleg('genre')}<div class="acts"><button class="btn pri" data-act="close">${t('lijsten.klaar')}</button></div>`;
  else if (k === 'anim') body = pills([['only', t('zoeken.chip.anim.only')], ['none', t('zoeken.chip.anim.none')]], F.anim, 'anim') + uitleg('anim');
  else if (k === 'season') body = pills(seasons().map(x => [x[0], x[1]]), F.season, 'season');
  else if (k === 'runtime') body = pills(runtimes(), F.runtime, 'runtime');
  else if (k === 'cert') body = pills(certs(), F.cert, 'cert') + uitleg('cert');
  else if (k === 'lang') body = pills(langs(), F.lang, 'lang');
  else {
    const pre = k === 'theme' ? themes().map(([l, q]) => [q, l]) : k === 'studio' ? STUDIOS.map(([n, id]) => [id, n]) : k === 'coll' ? COLLS.map(([n, id]) => [id, n]) : [];
    body = `<div class="search" style="margin-top:14px">${svg('browse')}<input id="fq" type="search" placeholder="${t('zoeken.zoekIn.' + k)}" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search" value="${esc(desc.q || '')}"></div><div id="fres">${fresHtml(desc)}</div>`
      + (pre.length ? `<div id="fpre"${desc.q ? ' hidden' : ''}><div class="pills">${pre.map(([q, l]) => `<button class="pill" data-fpre="${k}|${esc(q)}|${esc(l)}">${esc(l)}</button>`).join('')}</div></div>` : '');
  }
  const cur = chipFor(k);
  openSheet(`<h3 class="mq">${esc(filterName(k))}</h3>${cur ? `<div class="sub">${t('zoeken.gekozen', { l: esc(cur) })} <button class="linkbtn" style="margin:0" data-frm="${k === 'genre' ? 'genre:*' : k}">${t('zoeken.weghalen')}</button></div>` : ''}${body}`);
}
