// De pagina van de maker van de week. De foto loopt door tot bovenaan, met een ronde terugknop erop; rolt de naam uit beeld,
// dan komt er een balk met de naam (daarom niet openScherm, dat een vaste kop heeft).
import { $ } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { openSheet, closeSheet } from '../../core/sheets.js';
import { t } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { sectieKop } from '../../ui/balk.js';
import { posterImg } from '../../ui/poster.js';
import { bron } from './bron.js';
import { bezit } from './agenda.js';
import { fotoHtml } from './foto.js';
import { knoppen, naarBuiten, filmBeeld, dagTekst, tijdTekst, datumBlok, stuurIn } from './delen.js';
import { zetKijk } from './straat-stand.js';

const TEKENING = { b: 390, h: 372 };   // de klassenfoto is op deze maat getekend; de gezichten staan in procenten
const pct = (n, van) => (n / van * 100).toFixed(2) + '%';

const huisDeel = h => !h ? '' : `${sectieKop(t('ontdek.inFilmhuis'))}<img class="mkhuis" src="${h.licht}" alt="${esc(`${h.naam}, ${h.plaats}`)}" loading="lazy">
  <div class="mkdraait">${datumBlok(h)}<div><h3>${esc(h.naam)}, ${esc(h.plaats)}</h3><p>${t('ontdek.omUur', { dag: dagTekst(h), tijd: tijdTekst(h) })} ${esc(h.kort)}${h.erbij ? ` ${esc(h.erbij)}.` : ''}</p>
  ${naarBuiten(t('ontdek.kaartjesBij', { huis: h.naam }), h.kaartjes, 'mklink')}</div></div>`;
const vraag = q => `<li><div><h3>${esc(q.vraag)}</h3><p class="citaat">${esc(q.antwoord)}</p></div>${q.beeld ? `<img src="${q.beeld}" alt="${esc(q.alt)}" loading="lazy">` : q.tmdb ? `<span class="mkposter" data-vraag-film="${+q.tmdb}"></span>` : ''}</li>`;
const gezicht = p => `<button data-gezicht="${esc(p.id)}" aria-pressed="false" aria-label="${esc(p.naam)}" style="left:${pct(p.x - p.m / 2, TEKENING.b)};top:${pct(p.y - p.m / 2 - 2, TEKENING.h)};width:${pct(p.m, TEKENING.b)}"></button>`;
/** De echte klas: hun eigen foto's in rijen van vier. Elke maandag komt er een gezicht bij; met één gezicht is het nog geen klas. */
const raster = k => k.mensen.length < 2 ? '' : `${sectieKop(t('ontdek.klas', { jaar: k.jaar }))}<p class="zacht mkklassub">${t('ontdek.klasSub')}</p>
  <div class="mkklas raster">${k.mensen.map(p => `<button data-gezicht="${esc(p.id)}" aria-pressed="false" aria-label="${esc(p.naam)}"><img src="${p.foto}" alt="" loading="lazy"></button>`).join('')}</div>
  <div class="mkwie" aria-live="polite"></div>`;
const klasDeel = k => !k.foto ? raster(k) : `${sectieKop(t('ontdek.klas', { jaar: k.jaar }))}<p class="zacht mkklassub">${t('ontdek.klasSub')}</p>
  <div class="mkklas"><img src="${k.foto}" alt="${esc(t('ontdek.klasFoto', { n: k.mensen.length }))}" loading="lazy"><span class="spot"></span>${k.mensen.map(gezicht).join('')}</div>
  <div class="mkwie" aria-live="polite"></div>`;

export function drawMaker(desc) {
  if (!bron()) return closeSheet();   // intussen is er geen inhoud meer
  const d = bron().haal(), w = d.week, m = w.maker, f = m.film;
  openSheet(`<div class="mkbalk"><span class="mktitel" aria-hidden="true">${esc(m.naam)}</span><button data-act="back" aria-label="${t('ui.terug')}">${svg('back', 2.2)}</button></div>
  <div class="makerpagina"><div class="mkdeel cwand"><img class="cnacht" src="${d.straat.wand}" alt=""><div class="foto">${fotoHtml(w, { pagina: true })}</div><img class="cvoor" src="${d.straat.wandvoor}" alt=""></div>
  <div class="mkdeel mkopen"><p class="citaat mkzegt">${esc(m.zegt)}</p>${w.over ? `<p class="zacht">${esc(w.over)}</p>` : ''}</div>
  <div class="mkdeel mkfilmdeel">${filmBeeld(f)}<div class="mkdeel mkfilmtekst"><div class="mkfilmkop"><h2 class="mkgroot">${esc(f.titel)}</h2><span class="zacht">${t('ontdek.minuten', { n: f.min })}</span></div>${f.zin ? `<p class="mkzin">${esc(f.zin)}</p>` : ''}
  ${knoppen(f, t('ontdek.site', { wie: bezit(m.voornaam) }), m.link || f.link)}</div></div>
  <div class="mkdeel mkhuisdeel">${huisDeel(w.huis)}</div>
  <div class="mkdeel mkvraagdeel">${w.vragen.length ? `${sectieKop(esc(t(w.vragen.length === 3 ? 'ontdek.vragenAan' : 'ontdek.vragenKort', { naam: m.voornaam })))}<ul class="mkvragen">${w.vragen.map(vraag).join('')}</ul>` : ''}</div>
  <div class="mkdeel mkklasdeel">${klasDeel(d.klas)}</div>
  <div class="mkdeel mkslotdeel">  ${sectieKop(t('ontdek.jijMaandag'))}<p class="mkslot">${t('ontdek.jijMaandagSub')}</p>${stuurIn()}</div></div>`, { kaal: true, tabs: true });
  zetKijk($('#panel')); zetPosters(); zetGezicht(desc, d.klas); zetBalk($('#panel'));
}

/** De poster van een film die de maker noemt. Komt van TMDB, dus soms pas even later. */
export function zetPosters() {
  document.querySelectorAll('#panel [data-vraag-film]').forEach(el => {
    if (el.firstChild) return;
    const f = bron()?.genoemd?.(+el.dataset.vraagFilm); if (!f?.pad) return;
    el.innerHTML = posterImg(f.pad, 'w185'); el.firstChild.alt = f.titel;
  });
}

/** Het gekozen gezicht op de klassenfoto: de rest wordt donkerder, en eronder staat wie het is. */
export function zetGezicht(desc, klas = bron()?.haal().klas) {
  if (!klas) return;
  const p = klas.mensen.find(x => x.id === desc.wie), foto = $('#panel .mkklas'); if (!foto) return;
  foto.classList.toggle('kiest', !!p);
  if (p && klas.foto) { foto.style.setProperty('--kx', pct(p.x, TEKENING.b)); foto.style.setProperty('--ky', pct(p.y, TEKENING.h)) }
  foto.querySelectorAll('[data-gezicht]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.gezicht === desc.wie)));
  $('#panel .mkwie').innerHTML = p ? `<b>${esc(p.naam)}</b><span>${t('ontdek.maakte', { film: esc(p.film) })}</span>${p.zin ? `<span class="zacht">${esc(p.zin)}</span>` : ''}`
    : `<b>${esc(klas.kop)}</b><span class="zacht">${t('ontdek.klasTik')}</span>`;
}
/** De balk met de naam: zodra de grote naam op de foto onder de rand verdwijnt. */
export function zetBalk(panel) {
  const foto = panel.querySelector('.makerpagina .foto'); if (!foto) return;
  panel.querySelector('.mkbalk').classList.toggle('aan', panel.scrollTop > foto.offsetHeight - 150);
}
