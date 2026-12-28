// De nieuwe Ontdek: de foto van de maker van de week, en daaronder de andere makers met hun film (makers.js). Met
// flags.filmhuizen staat daar de filmstraat met wat er draait.
import { flags } from '../../flags.js';
import { esc, fmtDag } from '../../core/format.js';
import { appDay } from '../../core/tijd.js';
import { zetHtml, kern } from '../../core/dom.js';
import { t } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { sectieKop, titelBalk } from '../../ui/balk.js';
import { bron } from './bron.js';
import { STRAAT, straatBreed, programma } from './agenda.js';
import { fotoHtml, nogTekst } from './foto.js';
import { knoppen, filmBeeld, dagTekst, tijdTekst, datumBlok, stuurIn } from './delen.js';
import { meerMakers } from './makers.js';
import { zetGoed } from './straat-stand.js';

const links = i => `left:${STRAAT.rand + i * STRAAT.vak}px`;
function straat({ straat: s, huizen }) {
  const vakken = [...huizen.map(h => ({ naam: h.naam, licht: h.licht, donker: h.donker })), { naam: t('ontdek.legePlek'), licht: s.leeg, donker: s.leegDonker }];
  const breed = straatBreed(vakken.length);
  // het voorbeeld is één lange tekening; de echte straat heeft per huis een tekening met het licht uit
  const nacht = s.donker ? `<img src="${s.donker}" alt="" width="${breed}" height="${STRAAT.hoog}">` : vakken.map((v, i) => `<img class="gevel" src="${v.donker}" alt="" style="${links(i)}">`).join('');
  return `<section class="straatvak" aria-label="${t('ontdek.straat')}"><div class="straatkop"><h2>${t('ontdek.langs')}</h2><p>${t('ontdek.langsSub')}</p></div>
  <div class="straat" style="height:${STRAAT.hoog}px"><div style="width:${breed}px">${nacht}${vakken.map((v, i) =>
    `<img class="lamp" src="${v.licht}" alt="" style="${links(i)}"><button data-straat="${i}" style="${links(i)}" aria-label="${esc(v.naam)}"></button>`).join('')}</div></div></section>`;
}

// mkdeel: een groepje dat op een telefoon niets doet, en op een breed scherm een kolom is (groot.css)
const draait = h => `<div class="mkfilm">${filmBeeld(h.maker.film)}<img src="${h.maker.foto}" alt="" loading="lazy"></div>
  <div class="mkdeel huisfilm"><h3>${esc(h.maker.film.titel)}</h3><p class="mkvan">${t('ontdek.van', { naam: esc(h.maker.naam) })}</p>
  <p class="citaat">${esc(h.maker.zegt)}</p>
  <p class="mkwanneer"><b>${t('ontdek.wanneer', { dag: dagTekst(h), datum: fmtDag(h.datum), tijd: tijdTekst(h) })}</b>${h.erbij ? `<span class="zacht">${esc(h.erbij)}.</span>` : ''}</p>
  ${knoppen(h.maker.film, t('ontdek.kaartjes'), h.kaartjes)}</div>`;
const draaitNiets = h => `<div class="mkdeel huisfilm"><p class="zacht mkniets">${t('ontdek.draaitNiets')}</p>${knoppen({}, t('ontdek.naarSite', { huis: h.naam }), h.link)}</div>`;
const huisInfo = h => `<div class="huis" hidden><div class="mkdeel huiswat"><h2 class="mkgroot">${esc(h.naam)}</h2><p class="zacht">${esc(h.plaats)}, ${esc(h.stoelen)}</p>
  <p class="mkzin">${esc(h.zin)}</p></div>
  ${h.maker ? draait(h) : draaitNiets(h)}</div>`;
const leegInfo = () => `<div class="huis" hidden><div class="mkdeel huiswat"><h2 class="mkgroot">${t('ontdek.nogPlek')}</h2><p class="mkzin">${t('ontdek.nogPlekUitleg')}</p>
  <button class="btn pri mkin" data-act="tipHuis">${t('ontdek.tipHuis')}</button></div></div>`;
const pijl = (stap, icoon, label) => `<button class="rond" data-straat-stap="${stap}" aria-label="${label}">${svg(icoon, 2.4)}</button>`;
const huizenInfo = huizen => `<section class="huizen"><div class="pijlen">${pijl(-1, 'back', t('ontdek.vorigeDeur'))}${pijl(1, 'chev', t('ontdek.volgendeDeur'))}</div>
  <div aria-live="polite">${huizen.map(huisInfo).join('')}${leegInfo()}</div></section>`;

const AVOND = '18:00';   // eerder heet het 'vandaag'
function agenda(huizen) {
  const nu = appDay(), lijst = programma(huizen, nu); if (!lijst.length) return '';
  return `${sectieKop(t('ontdek.watDraait'))}<ul class="mkagenda">${lijst.map(h => `<li><button data-agenda-huis="${h.plek}">
    ${datumBlok(h, h.datum === nu ? t(h.tijd < AVOND ? 'ontdek.vandaag' : 'ontdek.vanavond') : undefined)}<span class="mkwat"><b>${esc(h.maker.film.titel)}</b><span>${esc(h.naam)}, ${tijdTekst(h)}</span></span>
    <img src="${h.maker.film.beeld}" alt="" loading="lazy"></button></li>`).join('')}</ul>`;
}
const makers = lijst => !lijst.length ? '' : `${sectieKop(t('ontdek.wieMaakten'))}<div class="hscroll mkmakers">${lijst.map(m => `<figure><img src="${m.foto}" alt="" loading="lazy">
  <figcaption><b>${esc(m.naam)}</b><span>${esc([m.oud, m.plaats].filter(Boolean).join(', '))}</span></figcaption></figure>`).join('')}</div>`;

const metStraat = d => `${straat(d)}${huizenInfo(d.huizen)}${agenda(d.agenda || d.huizen)}${makers(d.makers)}`;

export function viewStraat(sec) {
  const d = bron().haal(), w = d.week, over = nogTekst(w), huizen = flags.filmhuizen && d.huizen.length;
  const html = `${titelBalk(t('ontdek.titel'))}<button class="foto" data-act="makerWeek" aria-label="${esc(over ? t('ontdek.weekLabel', { naam: w.maker.naam, over }) : t('ontdek.weekLabelVorige', { naam: w.maker.naam }))}">${fotoHtml(w)}</button>
  ${huizen ? metStraat(d) : meerMakers(d)}
  <div class="mkdeel mkslotdeel">${sectieKop(t(huizen ? 'ontdek.zelfFilm' : 'ontdek.straksJij'))}<p class="mkslot">${t(huizen ? 'ontdek.zelfFilmHuis' : 'ontdek.zelfFilmSub')}</p>${stuurIn()}</div>`;
  zetHtml(sec, html, kern(html));   // een plaatje dat intussen geladen is, is geen reden om de pagina opnieuw te tekenen
  zetGoed();
}
