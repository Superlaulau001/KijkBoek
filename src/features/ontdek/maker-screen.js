// De pagina van de maker van de week. De foto loopt door tot bovenaan, met een ronde terugknop erop; rolt de naam uit beeld,
// dan komt er een balk met de naam (daarom niet openScherm, dat een vaste kop heeft).
import { $ } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { openSheet } from '../../core/sheets.js';
import { t } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { sectieKop } from '../../ui/balk.js';
import { bron } from './bron.js';
import { bezit } from './agenda.js';
import { fotoHtml } from './foto.js';
import { kijkKnop, siteKnop, filmBeeld, dagTekst, tijdTekst, datumBlok, stuurIn } from './delen.js';
import { zetKijk } from './straat-stand.js';

const TEKENING = { b: 390, h: 372 };   // de klassenfoto is op deze maat getekend; de gezichten staan in procenten
const pct = (n, van) => (n / van * 100).toFixed(2) + '%';

const huisDeel = h => !h ? '' : `${sectieKop(t('ontdek.inFilmhuis'))}<img class="mkhuis" src="${h.licht}" alt="${esc(`${h.naam}, ${h.plaats}`)}" loading="lazy">
  <div class="mkdraait">${datumBlok(h)}<div><h3>${esc(h.naam)}, ${esc(h.plaats)}</h3><p>${t('ontdek.omUur', { dag: dagTekst(h), tijd: tijdTekst(h) })} ${esc(h.kort)} ${esc(h.erbij)}.</p>
  <button class="mklink" data-act="geenSite">${esc(t('ontdek.kaartjesBij', { huis: h.naam }))}</button></div></div>`;
const vraag = q => `<li><div><h3>${esc(q.vraag)}</h3><p class="citaat">${esc(q.antwoord)}</p></div>${q.beeld ? `<img src="${q.beeld}" alt="${esc(q.alt)}" loading="lazy">` : ''}</li>`;
const gezicht = p => `<button data-gezicht="${esc(p.id)}" aria-pressed="false" aria-label="${esc(p.naam)}" style="left:${pct(p.x - p.m / 2, TEKENING.b)};top:${pct(p.y - p.m / 2 - 2, TEKENING.h)};width:${pct(p.m, TEKENING.b)}"></button>`;
const klasDeel = k => `${sectieKop(t('ontdek.klas', { jaar: k.jaar }))}<p class="zacht mkklassub">${t('ontdek.klasSub')}</p>
  <div class="mkklas"><img src="${k.foto}" alt="${esc(t('ontdek.klasFoto', { n: k.mensen.length }))}" loading="lazy"><span class="spot"></span>${k.mensen.map(gezicht).join('')}</div>
  <div class="mkwie" aria-live="polite"></div>`;

export function drawMaker(desc) {
  const d = bron().haal(), w = d.week, m = w.maker, f = m.film;
  openSheet(`<div class="mkbalk"><span class="mktitel" aria-hidden="true">${esc(m.naam)}</span><button data-act="back" aria-label="${t('ui.terug')}">${svg('back', 2.2)}</button></div>
  <div class="makerpagina"><div class="foto">${fotoHtml(w, { pagina: true })}</div>
  <p class="citaat mkzegt">${esc(m.zegt)}</p><p class="zacht">${esc(w.over)}</p>
  ${filmBeeld(f)}<div class="mkfilmkop"><h2 class="mkgroot">${esc(f.titel)}</h2><span class="zacht">${t('ontdek.minuten', { n: f.min })}</span></div><p class="mkzin">${esc(f.zin)}</p>
  <div class="mkknop">${kijkKnop(f)}${siteKnop(t('ontdek.site', { wie: bezit(m.voornaam) }))}</div>
  ${huisDeel(w.huis)}
  ${sectieKop(esc(t('ontdek.vragenAan', { naam: m.voornaam })))}<ul class="mkvragen">${w.vragen.map(vraag).join('')}</ul>
  ${klasDeel(d.klas)}
  ${sectieKop(t('ontdek.jijMaandag'))}<p class="mkslot">${t('ontdek.jijMaandagSub')}</p>${stuurIn()}</div>`, { kaal: true, tabs: true });
  zetKijk($('#panel')); zetGezicht(desc, d.klas); zetBalk($('#panel'));
}

/** Het gekozen gezicht op de klassenfoto: de rest wordt donkerder, en eronder staat wie het is. */
export function zetGezicht(desc, klas = bron().haal().klas) {
  const p = klas.mensen.find(x => x.id === desc.wie), foto = $('#panel .mkklas');
  foto.classList.toggle('kiest', !!p);
  if (p) { foto.style.setProperty('--kx', pct(p.x, TEKENING.b)); foto.style.setProperty('--ky', pct(p.y, TEKENING.h)) }
  foto.querySelectorAll('[data-gezicht]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.gezicht === desc.wie)));
  $('#panel .mkwie').innerHTML = p ? `<b>${esc(p.naam)}</b><span>${t('ontdek.maakte', { film: esc(p.film) })}</span><span class="zacht">${esc(p.zin)}</span>`
    : `<b>${esc(klas.kop)}</b><span class="zacht">${t('ontdek.klasTik')}</span>`;
}
/** De balk met de naam: zodra de grote naam op de foto onder de rand verdwijnt. */
export function zetBalk(panel) {
  const foto = panel.querySelector('.makerpagina .foto'); if (!foto) return;
  panel.querySelector('.mkbalk').classList.toggle('aan', panel.scrollTop > foto.offsetHeight - 150);
}
