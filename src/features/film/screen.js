// Het filmscherm: affiche met de strook, knoppen, invoer, eerdere kijkbeurten, streaming, cast en aanraders.
import { $ } from '../../core/dom.js';
import { esc, fmtR, fmtDate, today } from '../../core/format.js';
import { t, inLand } from '../../core/i18n/index.js';
import { isLiked } from '../persoon/logic.js';
import { T, isTmdb } from '../../core/tmdb/client.js';
import { IMG } from '../../core/tmdb/images.js';
import { META } from '../../core/tmdb/meta.js';
import { docOf, byDate } from '../../core/films.js';
import { SERV } from '../../core/diensten.js';
import { openSheet, stackSize } from '../../core/sheets.js';
import { svg } from '../../ui/icon.js';
import { scoreBadge } from '../../ui/stars.js';
import { affiche, strookHtml, plek, sterrenTekst } from '../../ui/strook.js';
import { pimg, phHtml, addwBtn } from './parts.js';
import { cur, soonDate, yearLine, origTitle, pickHeader, overOf, automatisch, reviewsMogelijk } from './logic.js';
import { applyTint } from './tint.js';
import { kaartjesLink } from './kaartjes.js';
import { sterrenMaatje } from '../mascotte/screen.js';
import { keuzeHtml, openbaarLabel } from '../reviews/screen.js';
import { reviewsAan } from '../reviews/logic.js';

const watchLabel = d => d.watch ? t('film.vanKijklijstHalen') : t('ui.zetOpKijklijst');
/** Opnieuw tekenen als dit filmscherm nog bovenaan staat, maar niet midden in het typen van een review. */
const hertekenAls = c => { const a = document.activeElement; if (cur() === c && !(a && a.id === 'rev')) drawKeep() };

function toolsHtml() {
  const { f, d } = cur(); const m = META.get(f.id) || {};
  return `<button class="tool${d.watch ? ' on' : ''}" data-act="watch" aria-pressed="${!!d.watch}" aria-label="${watchLabel(d)}">${svg(d.watch ? 'check' : 'kijk', 2)}${t('ui.kijklijst')}</button>
  <button class="tool" data-act="share">${svg('share')}${t('film.delen')}</button>
  <a class="tool" ${m.tr ? `href="https://www.youtube.com/watch?v=${esc(m.tr)}" target="_blank" rel="noopener"` : 'aria-disabled="true"'}>${svg('play')}${t('film.trailer')}</a>
  <button class="tool" data-act="reviews"${reviewsMogelijk(d, isTmdb(f.id) && (!!T.key || reviewsAan())) ? '' : ' aria-disabled="true"'}>${svg('quote', 1.9)}${t('film.reviews')}</button>`;
}

function provHtml(m) {
  const w = m.wp || { flat: [], free: [], rent: [], buy: [] };
  const rows = [[t('film.streamen'), w.flat], [t('film.gratis'), w.free], [t('film.huren'), w.rent], [t('film.kopen'), w.buy]].filter(r => r[1] && r[1].length);
  return `<div class="sect"><h4>${t('film.kijkenIn', { inLand: inLand() })}</h4>${rows.length ? rows.map(([n, a]) => `<div class="prov"><span>${n}</span><div class="logos">${a.slice(0, 8).map(p => `<img src="${IMG}w92${p[2]}" alt="${esc(p[1])}" title="${esc(p[1])}" class="${SERV.has(p[0]) ? 'mine' : ''}" loading="lazy">`).join('')}</div></div>`).join('')
    + `<p class="small">${esc(rows[0][1].slice(0, 4).map(p => p[1]).join(', '))}${rows[0][1].length > 4 ? t('film.enMeer') : ''} · ${t('film.bronJustWatch')}</p>` + (w.link ? `<a class="linkbtn" href="${esc(w.link)}" target="_blank" rel="noopener">${t('film.alleOpties')}</a>` : '')
    : `<p class="small" style="margin-top:0">${t('film.nietTeKijken', { inLand: inLand() })}</p>`}</div>`;
}

/** Nu in de bioscoop (flags.kaartjes): knop naar de speeltijden. Alleen als kaartjesLink() een link geeft. */
function bioscoopHtml(f, m) {
  const url = kaartjesLink({ id: f.id, t: m.t, y: m.y });
  return url ? `<div class="sect"><h4>${t('film.inBioscoop')}</h4><a class="linkbtn" href="${esc(url)}" target="_blank" rel="noopener">${t('film.kaartjes')}</a><p class="small">${t('film.kaartjesBron')}</p></div>` : '';
}

function detailHtml(f) {
  if (f.custom) return '<div id="fdet"></div>';
  const m = META.get(f.id);
  if (!T.key) return `<div id="fdet" data-full="false"><p class="small" style="margin-top:22px">${t('film.tmdbUit')}</p></div>`;
  if (!m || !m.full) return `<div id="fdet" data-full="false"><p class="small" style="margin-top:22px">${navigator.onLine ? t('film.detailsLaden') : t('film.detailsOffline')}</p></div>`;
  const ppl = [...m.dir.map(p => ({ id: p[0], name: p[1], ph: p[2], sub: t('film.regie') })), ...m.cast.slice(0, 8).map(p => ({ id: p[0], name: p[1], ph: p[3], sub: p[2] || t('film.acteur') }))];
  const recs = (m.rec || []).map(id => META.get(id)).filter(Boolean);
  const ov = overOf(m);
  return `<div id="fdet" data-full="true">${bioscoopHtml(f, m)}${provHtml(m)}
  ${ov ? `<div class="sect"><h4>${t('film.overDeFilm')}</h4><p class="ov clamp" id="ov">${esc(ov)}</p>${ov.length > 220 ? `<button class="linkbtn" data-act="ovmore">${t('film.meerLezen')}</button>` : ''}</div>` : ''}
  ${ppl.length ? `<div class="sect"><h4>${t('film.regieEnCast')}</h4><ul class="people">${ppl.map(p => `<li><button class="person" data-person="${p.id}" data-pname="${esc(p.name)}"><span class="ph">${p.ph ? `<img src="${IMG}w185${p.ph}" alt="" loading="lazy">` : ''}</span><span class="t"><b>${esc(p.name)}</b><small>${esc(p.sub)}</small></span>${isLiked(p.id) ? `<span class="plk">${svg('heart', 2, 'currentColor')}</span>` : ''}</button></li>`).join('')}</ul></div>` : ''}
  ${recs.length ? `<div class="sect"><h4>${t('film.vergelijkbaar')}</h4><div class="hscroll">${recs.map(r => {
    const dd = docOf(r.id);
    return `<div class="rec"><button data-open="${r.id}" style="text-align:left;width:100%">${affiche(r.p ? `<span class="po">${pimg(r.p, 'w185')}</span>` : phHtml(r.t, false), dd && dd.rating)}<b>${esc(r.t)}</b><small>${r.y || ''}</small></button>${addwBtn(r.id)}</div>`
  }).join('')}</div></div>` : ''}
  </div>`;
}

function headHtml(c) {
  const { f } = c;
  const ol = f.custom ? '' : origTitle(f), rd = f.custom ? '' : soonDate(f.id);
  return `<h3 class="mq">${esc(f.t)}</h3><div class="sub" id="fyr">${f.custom ? t('film.zelfToegevoegd') : esc(yearLine(f.id))}</div>${rd ? `<div class="sub rel">${svg('cal', 2)}${t('film.bioscoopVanaf', { datum: fmtDate(rd) })}</div>` : ''}${ol ? `<div class="sub">${esc(t('film.origineel', { t: ol }))}</div>` : ''}`;
}

const favHtml = d => `<button class="rond${d.fav ? ' aan' : ''}" id="ffav" data-act="fav" aria-pressed="${!!d.fav}" aria-label="${t('film.favoriet')}">${svg('heart', 2.2, d.fav ? 'currentColor' : 'none')}</button>`;

/** De strook over het affiche: trekken of tikken = cijfer (stars.js). Alleen als je de film gezien hebt. */
function trekHtml(c) {
  return `<div class="trek${c.roll ? ' plak' : ''}" id="srow" role="slider" tabindex="0" aria-label="${t('film.sterrenLabel')}" aria-valuemin="0.5" aria-valuemax="5" aria-valuenow="${c.rt / 20}" aria-valuetext="${sterrenTekst(c.rt)}" style="--p:${plek(c.rt).toFixed(4)}">${strookHtml(c.rt, { tekst: fmtR(c.rt), id: 'sval' })}${sterrenMaatje(c.rt)}</div>`;
}

function invoerHtml(c) {
  const { d } = c, auto = automatisch(c);
  return `${d.logs.length ? `<label class="switch"><input type="checkbox" id="rwt"${c.rewatch ? ' checked' : ''}><span class="sw"></span><span><b>${t('film.opnieuwGekeken')}</b><small>${t('film.opnieuwUitleg')}</small></span></label>` : `<p class="fhint">${t('film.strookHint')}</p>`}
  <label class="lab" for="dt">${auto ? t('film.eerderGezienOp') : t('film.gezienOpLabel')}</label><input class="field" id="dt" type="date" value="${c.date}" max="${today()}">
  <label class="lab" for="rev">${t('film.review')}</label><textarea class="field" id="rev" maxlength="1000" placeholder="${t('film.reviewPh')}">${esc(c.rev)}</textarea>
  ${keuzeHtml(c, () => hertekenAls(c))}
  ${auto ? '' : `<div class="acts"><button class="btn pri" data-act="save">${d.logs.length ? t('film.nieuweKijkbeurt') : t('film.opslaanLogboek')}</button></div>`}`;
}

function logsHtml(c) {
  const logs = c.d.logs.map((l, i) => ({ l, i })).sort((a, b) => byDate(b.l, a.l));
  if (!logs.length) return '';
  return `<div class="sect"><h4>${t('film.eerderGekeken')}</h4>` + logs.map(({ l, i }, k) => `<div class="past"><div class="h">${scoreBadge(l.r)}<small>${fmtDate(l.d) || t('film.datumOnbekend')}${k < logs.length - 1 ? ' · ' + t('film.herkeken') : ''}${openbaarLabel(l)}</small></div>${l.rev ? `<p>${esc(l.rev)}</p>` : ''}<div class="pa"><button class="dng" data-dl="${i}">${c.confirm === 'log' + i ? t('film.nogmaalsVerwijderen') : t('film.verwijderen')}</button></div></div>`).join('') + '</div>';
}

export function drawFilm() {
  const c = cur(); const { f, d } = c;
  const m = META.get(f.id), unlogged = !d.logs.length, showScore = !unlogged || c.seen, dieper = stackSize() > 1;
  const fpo = m && m.p && T.key && !f.custom ? `<span class="po" id="fpo">${pimg(m.p, 'w500')}</span>` : m || f.custom || !T.key ? `<span class="po pph" id="fpo"><i>${esc(f.t)}</i></span>` : '<span class="po" id="fpo"></span>';
  openSheet(`<div class="fknop"><button class="rond" data-act="back" aria-label="${t(dieper ? 'ui.terug' : 'ui.sluiten')}">${svg(dieper ? 'back' : 'x', 2.6)}</button></div>
  <div class="veld" id="veld">${favHtml(d)}<div class="veldin">${fpo}</div>${showScore ? trekHtml(c) : ''}</div><div class="fband"></div>
  <div class="ftekst">${pickHeader(c)}${headHtml(c)}</div>
  <div class="tools" id="ftools">${toolsHtml()}</div>
  ${unlogged && !c.seen ? `<div class="acts"><button class="btn pri" data-act="seen">${t('film.ikHebHemGezien')}</button></div>` : ''}${showScore ? invoerHtml(c) : ''}
  ${logsHtml(c)}
  ${detailHtml(f)}
  ${f.custom ? `<div class="acts"><button class="btn dng" data-act="rmfilm">${c.confirm === 'film' ? t('film.filmVerwijderenBevestig') : t('film.filmVerwijderen')}</button></div>` : ''}`, { kaal: true });
  if (!f.custom) applyTint(f.id);
  if (showScore) c.roll = false;   // de strook wordt één keer opgeplakt, niet bij elke keer opnieuw tekenen
}

/** Opnieuw tekenen met dezelfde scrollpositie. */
export function drawKeep() { const p = $('#panel'), y = p.scrollTop; drawFilm(); p.scrollTop = y }

/** Alleen de knoppen opnieuw (na favoriet of kijklijst). */
export function redrawTools() { const tl = $('#ftools'), fv = $('#ffav'); if (tl) tl.innerHTML = toolsHtml(); if (fv) fv.outerHTML = favHtml(cur().d) }

/** Nieuwe TMDB-gegevens terwijl het filmscherm open is: alleen de delen bijwerken die veranderen. */
export function refreshFilm(desc) {
  const f = desc.cur.f; const m = META.get(f.id);
  const po = $('#fpo'); if (po && m && m.p && !po.querySelector('img')) { po.className = 'po'; po.innerHTML = pimg(m.p, 'w500') }
  else if (po && m && !m.p && !po.classList.contains('pph')) { po.className = 'po pph'; po.innerHTML = `<i>${esc(f.t)}</i>` }
  if (!f.custom) applyTint(f.id);
  const y = $('#fyr'); if (y && !f.custom) y.textContent = yearLine(f.id);
  redrawTools();
  const dt = $('#fdet'); if (dt && dt.dataset.full !== String(!!(m && m.full))) dt.outerHTML = detailHtml(f);
}
