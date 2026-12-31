// De pagina van de maker van de week. De foto loopt door tot bovenaan, met een ronde terugknop erop; rolt de naam uit beeld,
// dan komt er een balk met de naam (daarom niet openScherm, dat een vaste kop heeft).
import { flags } from '../../flags.js';
import { $ } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { isGroot } from '../../core/groot.js';
import { openSheet, closeSheet } from '../../core/sheets.js';
import { t } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { sectieKop } from '../../ui/balk.js';
import { posterImg } from '../../ui/poster.js';
import { bron, onderweg } from './bron.js';
import { drawWacht } from './wacht.js';
import { bezit, bijElkaar } from './agenda.js';
import { fotoHtml } from './foto.js';
import { knoppen, naarBuiten, filmBeeld, dagTekst, tijdTekst, datumBlok, stuurIn } from './delen.js';
import { crewDeel, ookDeel, zetGezicht } from './crew.js';
import { filmRij, filmKnop, allesKnop, voorbeeldTekst } from './films.js';
import { zetKijk } from './straat-stand.js';

const huisDeel = h => !h ? '' : `${sectieKop(t('ontdek.inFilmhuis'))}<img class="mkhuis" src="${h.licht}" alt="${esc(`${h.naam}, ${h.plaats}`)}" loading="lazy">
  <div class="mkdraait">${datumBlok(h)}<div><h3>${esc(h.naam)}, ${esc(h.plaats)}</h3><p>${t('ontdek.omUur', { dag: dagTekst(h), tijd: tijdTekst(h) })} ${esc(h.kort)}${h.erbij ? ` ${esc(h.erbij)}.` : ''}</p>
  ${naarBuiten(t('ontdek.kaartjesBij', { huis: h.naam }), h.kaartjes, 'mklink')}</div></div>`;
const vraag = q => `<li><div><h3>${esc(q.vraag)}</h3><p class="citaat">${esc(q.antwoord)}</p></div>${q.beeld ? `<img src="${q.beeld}" alt="${esc(q.alt)}" loading="lazy">` : q.tmdb ? `<span class="mkposter" data-vraag-film="${+q.tmdb}"></span>` : ''}</li>`;

/** Een film uit het voorbeeld met bekende regisseurs staat bij TMDB (f.open): het beeld en de knop openen het filmscherm. Een film van een maker heeft een eigen site. */
const filmDeel = (m, f) => `<div class="mkdeel mkfilmdeel">${f.open ? `<button class="mkbeeldknop" data-open="${+f.open}" tabindex="-1" aria-hidden="true">${filmBeeld(f)}</button>` : filmBeeld(f)}
  <div class="mkdeel mkfilmtekst"><div class="mkfilmkop"><h2 class="mkgroot">${esc(f.titel)}</h2><span class="zacht">${f.min ? t('ontdek.minuten', { n: f.min }) : esc(f.jaar || '')}</span></div>${f.zin ? `<p class="mkzin">${esc(f.zin)}</p>` : ''}
  ${f.open ? `<div class="mkknop">${filmKnop(f)}${allesKnop(m)}</div>` : knoppen(f, t('ontdek.site', { wie: bezit(m.voornaam) }), m.link || f.link)}</div></div>`;

export function drawMaker(desc) {
  desc.wacht = !bron() && onderweg(); if (desc.wacht) return drawWacht();   // je kwam binnen via een link, en de inhoud is nog onderweg (actions.js)
  if (!bron()) return closeSheet();   // er is geen maker (meer)
  const w = bron().haal().week, m = w.maker;
  openSheet(`<div class="mkbalk"><span class="mktitel" aria-hidden="true">${esc(m.naam)}</span><button data-act="back" aria-label="${t('ui.terug')}">${svg('back', 2.2)}</button></div>
  <div class="makerpagina"><div class="foto">${fotoHtml(w, { pagina: true })}</div>
  ${m.zegt ? `<div class="mkdeel mkopen"><p class="citaat mkzegt">${esc(isGroot() ? bijElkaar(m.zegt) : m.zegt)}</p>${w.over ? `<p class="zacht">${esc(w.over)}</p>` : ''}</div>` : ''}
  ${filmDeel(m, m.film)}
  ${m.persoon ? filmRij(t('ontdek.ookVan', { naam: esc(m.naam) }), m.films.slice(1)) + voorbeeldTekst() : ''}
  ${crewDeel(m, { kop: true })}
  <div class="mkdeel mkhuisdeel">${huisDeel(flags.filmhuizen && w.huis)}</div>
  ${w.vragen.length ? `${sectieKop(esc(t(w.vragen.length === 3 ? 'ontdek.vragenAan' : 'ontdek.vragenKort', { naam: m.voornaam })))}<ul class="mkvragen">${w.vragen.map(vraag).join('')}</ul>` : ''}
  ${ookDeel(m)}
  <div class="mkdeel mkslotdeel">${sectieKop(t('ontdek.jijMaandag'))}<p class="mkslot">${t('ontdek.jijMaandagSub')}</p>${stuurIn()}</div></div>`, { kaal: true, tabs: true });
  zetKijk($('#panel')); zetPosters(); zetGezicht($('#panel .mkmee'), desc.wie); zetBalk($('#panel'));
}

/** De poster van een film die de maker noemt. Komt van TMDB, dus soms pas even later. */
export function zetPosters() {
  document.querySelectorAll('#panel [data-vraag-film]').forEach(el => {
    if (el.firstChild) return;
    const f = bron()?.genoemd?.(+el.dataset.vraagFilm); if (!f?.pad) return;
    el.innerHTML = posterImg(f.pad, 'w185'); el.firstChild.alt = f.titel;
  });
}

/** De balk met de naam: zodra de grote naam op de foto onder de rand verdwijnt. */
export function zetBalk(panel) {
  const foto = panel.querySelector('.makerpagina .foto'); if (!foto) return;
  panel.querySelector('.mkbalk').classList.toggle('aan', panel.scrollTop > foto.offsetHeight - 150);
}
