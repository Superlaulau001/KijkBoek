// De bioscoopzaal op de pagina: de deur met Neem plaats, het doek en de knoppen. Wat er moet staan, bepaalt actions.js; de zaal zelf tekent zaal.js.
import { esc } from '../../../core/format.js';
import { fmtKlok, t } from '../../../core/i18n/index.js';
import { button } from '../../../ui/button.js';
import { tabbarHtml } from '../../../ui/tabbar.js';
import { aftelTijd, minuten, OPEN } from '../klok.js';
import { bronHtml, knoppenLinks, knoppenRechts, MENU, wieHtml } from '../screen.js';
import { VRIENDEN } from './vrienden.js';

const T = (sleutel, vars) => t('bioscoopavond.' + sleutel, vars);
const $ = id => document.getElementById(id);
const zetTekst = (id, tekst) => { if ($(id).textContent !== tekst) $(id).textContent = tekst };

/** Het beeld van de zaal vult het hele venster; het menu ligt er links overheen, tot je gaat zitten. De film speelt achter het canvas (beeldbouwer.js). */
export const zaalHtml = film => `<nav class="tabs" id="b-menu">${tabbarHtml(MENU, 'bioscoop')}</nav>
<main><div class="bzaal" id="b-speler" role="group" aria-label="${T('speler')}" tabindex="-1">
  <video id="b-film" data-act="bioBeeld" playsinline preload="auto" crossorigin="anonymous" aria-label="${esc(film.titel)}" aria-hidden="true"></video>
  <canvas id="b-beeld" role="img" aria-label="${T('zaalBeeld')}"></canvas>
  <div class="bsluier" id="b-sluier"></div>
  <div class="bnamen" id="b-namen" aria-hidden="true">${VRIENDEN.map(v => `<span>${esc(v.naam)}</span>`).join('')}</div>
  <div class="bmidden" id="b-midden" role="status"></div>
  <section class="bbalie" id="b-balie">
    <div>
      <h1>${esc(film.titel)}</h1>
      <p>${wieHtml(film)} <span id="b-begint"></span></p>
      <p class="bstand" id="b-stand"></p>
      <p class="bklein">${bronHtml(film)}</p>
    </div>
    ${button({ label: T('neemPlaats'), act: 'zaalNeem', variant: 'pri', attrs: { id: 'b-neem' } })}
  </section>
  <div class="bbalk" id="b-balk" hidden>
    <div class="bdeel" data-balk hidden>${knoppenLinks()}</div>
    <p class="bbron" id="b-bron" hidden>${bronHtml(film)}</p>
    <button class="bsta" id="b-sta" data-act="zaalSta">${T('staOp')}</button>
    <div class="bdeel" data-balk hidden>${knoppenRechts()}</div>
  </div>
  <div class="blader" id="b-lader" role="status"></div>
  <p class="vo" id="b-lees" role="status"></p>
</div></main>`;

const deurTekst = (a, begin) => (a.fase === 'dicht' ? T('deurDicht', { tijd: fmtKlok(begin - OPEN * 1000) }) : a.fase === 'open' ? T('deurOpen', { n: minuten(a.tot) })
  : a.sinds < 60 ? T('deurBegint') : T('deurBezig', { n: Math.floor(a.sinds / 60) }));

/** a = hoe ver de avond is (avond() in klok.js), begin = hoe laat hij begint (ms), zit = je zit op je stoel, speelt = de film is te zien, klaar = jouw film is afgelopen. */
export function toonZaal({ a, begin, zit, speelt, klaar }) {
  const stil = String(!speelt); if ($('b-film').ariaHidden !== stil) $('b-film').ariaHidden = stil;   // achter een dicht gordijn slaat VoiceOver de film over
  $('b-balie').classList.toggle('weg', zit); $('b-balie').inert = $('b-menu').inert = zit;
  $('b-balk').hidden = !zit; $('b-bron').hidden = !klaar;
  if (zit) return;
  zetTekst('b-begint', T(a.fase === 'film' ? 'begon' : 'begint', { tijd: fmtKlok(begin) })); zetTekst('b-stand', deurTekst(a, begin)); $('b-neem').hidden = a.fase === 'dicht';
}
/** De twee regels op het dichte gordijn: hoe lang het nog duurt, en na de film wie hem maakte. */
export const gordijnTekst = (film, tot) => [film.titel, tot === null ? T('van', { maker: film.maker }) : T('opGordijn', { tijd: aftelTijd(tot) })];

/** Wat VoiceOver voorleest als er in de zaal iets gebeurt. */
export function lees(wat, vars = {}) { $('b-lees').textContent = wat ? T('lees' + wat, vars) : '' }

/** De zaal laadt: deel = hoeveel er binnen is, van 0 tot 1. null = klaar. 'fout' = het lukt niet. plek = waar je heen gaat: 'deur' of 'stoel'. */
export function toonLader(deel, plek) {
  const l = $('b-lader'), stand = deel === null ? '' : deel === 'fout' ? 'fout' : 'laadt';
  l.dataset.plek = plek;
  if (l.dataset.nu !== stand) {
    l.dataset.nu = stand;
    l.innerHTML = stand === 'fout' ? `<p>${T('zaalFout')}</p>${button({ label: T('opnieuw'), act: 'zaalOpnieuw' })}` : stand ? `<p>${T('zaalLaadt')}</p><i></i>` : '';
  }
  if (stand === 'laadt') l.style.setProperty('--deel', deel.toFixed(3));
}
