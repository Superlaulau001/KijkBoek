// De nieuwe Ontdek: de foto van de maker van de week, en daaronder de filmstraat met wat er draait.
import { esc, today, fmtDag } from '../../core/format.js';
import { zetHtml } from '../../core/dom.js';
import { t } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { sectieKop } from '../../ui/balk.js';
import { bron } from './bron.js';
import { STRAAT, straatBreed, programma } from './agenda.js';
import { fotoHtml, nogTekst } from './foto.js';
import { kijkKnop, siteKnop, filmBeeld, dagTekst, tijdTekst, datumBlok, stuurIn } from './delen.js';
import { zetGoed } from './straat-stand.js';

const links = i => `left:${STRAAT.rand + i * STRAAT.vak}px`;
function straat({ straat: s, huizen }) {
  const vakken = [...huizen.map(h => ({ naam: h.naam, licht: h.licht })), { naam: t('ontdek.legePlek'), licht: s.leeg }];
  const breed = straatBreed(vakken.length);
  return `<section class="straatvak" aria-label="${t('ontdek.straat')}"><div class="straatkop"><h2>${t('ontdek.langs')}</h2><p>${t('ontdek.langsSub')}</p></div>
  <div class="straat" style="height:${STRAAT.hoog}px"><div style="width:${breed}px"><img src="${s.donker}" alt="" width="${breed}" height="${STRAAT.hoog}">${vakken.map((v, i) =>
    `<img class="lamp" src="${v.licht}" alt="" style="${links(i)}"><button data-straat="${i}" style="${links(i)}" aria-label="${esc(v.naam)}"></button>`).join('')}</div></div></section>`;
}

const huisInfo = h => `<div class="huis" hidden><h2 class="mkgroot">${esc(h.naam)}</h2><p class="zacht">${esc(h.plaats)}, ${esc(h.stoelen)}</p>
  <p class="mkzin">${esc(h.zin)}</p>
  <div class="mkfilm">${filmBeeld(h.maker.film)}<img src="${h.maker.foto}" alt="" loading="lazy"></div>
  <h3>${esc(h.maker.film.titel)}</h3><p class="mkvan">${t('ontdek.van', { naam: esc(h.maker.naam) })}</p>
  <p class="citaat">${esc(h.maker.zegt)}</p>
  <p class="mkwanneer"><b>${t('ontdek.wanneer', { dag: dagTekst(h), datum: fmtDag(h.datum), tijd: tijdTekst(h) })}</b><span class="zacht">${esc(h.erbij)}.</span></p>
  <div class="mkknop">${kijkKnop(h.maker.film)}${siteKnop(t('ontdek.kaartjes'))}</div></div>`;
const leegInfo = () => `<div class="huis" hidden><h2 class="mkgroot">${t('ontdek.nogPlek')}</h2><p class="mkzin">${t('ontdek.nogPlekUitleg')}</p>
  <button class="btn pri mkin" data-act="tipHuis">${t('ontdek.tipHuis')}</button></div>`;
const pijl = (stap, icoon, label) => `<button class="rond" data-straat-stap="${stap}" aria-label="${label}">${svg(icoon, 2.4)}</button>`;
const huizenInfo = huizen => `<section class="huizen"><div class="pijlen">${pijl(-1, 'back', t('ontdek.vorigeDeur'))}${pijl(1, 'chev', t('ontdek.volgendeDeur'))}</div>
  <div aria-live="polite">${huizen.map(huisInfo).join('')}${leegInfo()}</div></section>`;

function agenda(huizen) {
  const nu = today();
  return `${sectieKop(t('ontdek.watDraait'))}<ul class="mkagenda">${programma(huizen, nu).map(h => `<li><button data-agenda-huis="${h.plek}">
    ${datumBlok(h, h.datum === nu ? t('ontdek.vanavond') : undefined)}<span class="mkwat"><b>${esc(h.maker.film.titel)}</b><span>${esc(h.naam)}, ${tijdTekst(h)}</span></span>
    <img src="${h.maker.film.beeld}" alt="" loading="lazy"></button></li>`).join('')}</ul>`;
}
const makers = lijst => `${sectieKop(t('ontdek.wieMaakten'))}<div class="hscroll mkmakers">${lijst.map(m => `<figure><img src="${m.foto}" alt="" loading="lazy">
  <figcaption><b>${esc(m.naam)}</b><span>${m.oud}, ${esc(m.plaats)}</span></figcaption></figure>`).join('')}</div>`;

export function viewStraat(sec) {
  const d = bron().haal(), w = d.week;
  zetHtml(sec, `<button class="foto" data-act="makerWeek" aria-label="${esc(t('ontdek.weekLabel', { naam: w.maker.naam, over: nogTekst() }))}">${fotoHtml(w)}</button>
  ${straat(d)}${huizenInfo(d.huizen)}${agenda(d.huizen)}${makers(d.makers)}
  ${sectieKop(t('ontdek.zelfFilm'))}<p class="mkslot">${t('ontdek.zelfFilmSub')}</p>${stuurIn()}`);
  zetGoed();
}
