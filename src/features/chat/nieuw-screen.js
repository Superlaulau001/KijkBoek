// Iemand kiezen: 'nieuwGesprek' (met wie wil je praten) en 'chatKies' (naar wie stuur je deze film). Alleen tekenen.
import { esc } from '../../core/format.js';
import { $, zetHtml } from '../../core/dom.js';
import { openSheet } from '../../core/sheets.js';
import { t } from '../../core/i18n/index.js';
import { avatar } from '../../ui/avatar.js';
import { kopBalk, sectieKop } from '../../ui/balk.js';
import { button } from '../../ui/button.js';
import { svg } from '../../ui/icon.js';
import { bron } from '../vrienden/bron.js';
import { standHtml } from '../vrienden/stand.js';
import { META } from '../../core/tmdb/meta.js';
import { foutTekst } from './gesprek-screen.js';
import { zoekMensen } from './gesprek-logic.js';

const tk = (k, v) => t('chat.' + k, v), LETTERS_VANAF = 20;
export const zoekVeld = (id, tekst, waarde = '') => `<div class="search nzoek">${svg('browse', 2.2)}<input id="${id}" type="search" placeholder="${tekst}" aria-label="${tekst}" value="${esc(waarde)}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search"></div>`;
const doeRij = (icoon, act, tekst) => `<button class="nrij" data-act="${act}"><span class="nteken">${svg(icoon, 2)}</span><b>${tekst}</b></button>`;
/** Eén persoon in een lijst. rechts = HTML aan het eind van de rij. */
export const mensRij = (p, attr, rechts = '') => `<li><button class="nrij" ${attr}="${esc(p.id)}">${avatar(p.naam, p.id, { maat: 46 })}<span><b>${esc(p.naam)}</b><small>@${esc(p.gebruikersnaam)}</small></span>${rechts}</button></li>`;

function lijstHtml(d) {
  const s = bron().vrienden(), mis = standHtml(s, foutTekst, 'vriendenOpnieuw'); if (mis) return mis;
  if (!s.lijst.length) return `<p class="nleeg">${tk('geenVrienden')}</p>`;
  const lijst = zoekMensen(s.lijst, d.q); if (!lijst.length) return `<p class="nleeg">${tk('niemand')}</p>`;
  const letters = !d.q && lijst.length > LETTERS_VANAF; let l = '';
  const rijen = lijst.map(p => { const n = p.naam.charAt(0).toUpperCase(), kop = letters && n !== l ? `<li class="nletter" aria-hidden="true">${esc(n)}</li>` : ''; l = n; return kop + mensRij(p, 'data-ch-met') });
  return `${sectieKop(t('vrienden.echt.jeVrienden'), `<span>${lijst.length}</span>`)}<ul class="nlijst">${rijen.join('')}</ul>`;
}
/** Tijdens het typen: alleen de lijst. */
export function zetNieuw(d) { const el = $('#n-lijst'); if (el) zetHtml(el, lijstHtml(d)) }

export function drawNieuw(d) {
  openSheet(`${kopBalk({ titel: tk('nieuwGesprek') })}<div class="kiesvak">${zoekVeld('n-zoek', tk('zoekVriend'), d.q)}
    <div class="ndoen">${doeRij('groepplus', 'nieuweGroep', tk('nieuweGroep'))}${bron().voorbeeld ? doeRij('ikplus', 'invite', tk('uitnodigen')) : doeRij('ikplus', 'vriendCode', tk('metCode'))}</div>
    <div id="n-lijst">${lijstHtml(d)}</div></div>`, { kaal: true, tabs: true });
}
/** desc.filmId = de film die je deelt; onderaan de gewone deelknop van de telefoon. */
export function drawChatKies(d) {
  const titel = META.get(d.filmId)?.t || t('ui.onbekendeFilm');
  openSheet(`${kopBalk({ titel: esc(tk('stuurNaar', { t: titel })) })}<div class="kiesvak">${zoekVeld('n-zoek', tk('zoekVriend'), d.q)}<div id="n-lijst">${lijstHtml(d)}</div>
    <div class="acts">${button({ label: tk('anders'), act: 'chatDeelAnders' })}</div></div>`, { kaal: true, tabs: true });
}
