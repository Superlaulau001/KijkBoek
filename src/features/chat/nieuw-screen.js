// Iemand kiezen: 'nieuwGesprek' (met wie wil je praten) en 'chatKies' (naar wie stuur je deze film). Alleen tekenen.
import { esc } from '../../core/format.js';
import { $, zetHtml } from '../../core/dom.js';
import { openSheet } from '../../core/sheets.js';
import { t } from '../../core/i18n/index.js';
import { avatar, eersteLetter } from '../../ui/avatar.js';
import { kopBalk, sectieKop } from '../../ui/balk.js';
import { button } from '../../ui/button.js';
import { svg } from '../../ui/icon.js';
import { bron } from '../vrienden/bron.js';
import { standHtml } from '../vrienden/stand.js';
import { META } from '../../core/tmdb/meta.js';
import { norm } from '../../core/format.js';
import { zoekMensen } from './gesprek-logic.js';

const tk = (k, v) => t('chat.' + k, v);
/** Staan er meer mensen in een lijst dan dit, dan zetten we er letters tussen. */
export const LETTERS_VANAF = 20;
export const zoekVeld = (id, tekst, waarde = '') => `<div class="search nzoek">${svg('browse', 2.2)}<input id="${id}" type="search" placeholder="${tekst}" aria-label="${tekst}" value="${esc(waarde)}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search"></div>`;
const doeRij = (icoon, act, tekst) => `<button class="nrij" data-act="${act}"><span class="nteken">${svg(icoon, 2)}</span><b>${tekst}</b></button>`;
/** Eén persoon in een lijst. rechts = HTML aan het eind van de rij. */
export const mensRij = (p, attr, rechts = '') => `<li><button class="nrij" ${attr}="${esc(p.id)}">${avatar(p.naam, p.id, { maat: 46 })}<span><b>${esc(p.naam)}</b><small>@${esc(p.gebruikersnaam)}</small></span>${rechts}</button></li>`;

/** Mensen op naam, met boven elke nieuwe beginletter die letter. Élise staat gewoon bij de E. rij(persoon) → html */
export function metLetters(lijst, rij) {
  let vorige = '';
  return lijst.map(p => { const l = [...eersteLetter(p.naam).normalize('NFD')][0], kop = l === vorige ? '' : `<li class="nletter" aria-hidden="true">${esc(l)}</li>`; vorige = l; return kop + rij(p) }).join('');
}

const tv = (k, v) => t('vrienden.echt.' + k, v), fout = f => tv('fout.' + f);
/** Iemand aantikken: praten, of zonder chat (en bij wie nog geen vriend is) zijn profiel bekijken. */
const opent = p => (p.vriend && bron().kan().chat ? 'data-ch-met' : 'data-vriend');
/** Een rij met iemand die nog geen vriend is: tik = zijn profiel, met rechts een knop. */
const anderRij = (p, knop) => `<li class="nander">${mensRij(p, 'data-vriend').slice(4, -5)}${knop}</li>`;
const doeKnop = (attr, p, tekst, kleur = '') => `<button class="ndoe${kleur}" data-${attr}="${esc(p.id)}" aria-label="${esc(tekst + ': ' + p.naam)}">${tekst}</button>`;
const metKnop = p => anderRij(p, p.status === 'binnen' ? doeKnop('vr-ja', p, tv('accepteren'), ' pri') : p.status === 'verstuurd' ? doeKnop('vr-in', p, tv('intrekken')) : doeKnop('vr-vraag', p, tk('vraag'), ' pri'));

/** Mensen die je nog niet kent, vanaf drie letters. */
function anderenHtml(d) {
  if (d.k !== 'nieuwGesprek' || !bron().anderen || norm(d.q || '').replace(/^@/, '').length < 3) return '';
  const z = bron().anderen(), regel = z.stand === 'fout' ? fout(z.fout) : z.stand === 'ok' ? tv('zoek.geen') : tv('zoek.bezig');
  return sectieKop(tk('andereMensen')) + (z.stand === 'ok' && z.lijst.length ? `<ul class="nlijst">${z.lijst.map(metKnop).join('')}</ul>` : `<p class="nleeg" role="status">${regel}</p>`);
}
/** Wie jij vroeg en nog niet antwoordde. */
function verstuurdHtml(d) {
  const l = d.k === 'nieuwGesprek' && !d.q && bron().verstuurd?.() || [];
  return l.length ? `${sectieKop(tv('verstuurd'))}<ul class="nlijst">${l.map(metKnop).join('')}</ul>` : '';
}
function vriendenHtml(d) {
  const s = bron().vrienden(), mis = standHtml(s, fout, 'vriendenOpnieuw'); if (mis) return mis;
  if (!s.lijst.length) return `<p class="nleeg">${d.k === 'nieuwGesprek' && !bron().voorbeeld ? tk('nogGeenVrienden') : tk('geenVrienden')}</p>`;
  const lijst = zoekMensen(s.lijst, d.q); if (!lijst.length) return d.k === 'nieuwGesprek' && bron().anderen ? '' : `<p class="nleeg">${tk('niemand')}</p>`;
  const rij = p => mensRij(p, opent(p)), rijen = !d.q && lijst.length > LETTERS_VANAF ? metLetters(lijst, rij) : lijst.map(rij).join('');
  return `${sectieKop(t('vrienden.echt.jeVrienden'), `<span>${lijst.length}</span>`)}<ul class="nlijst">${rijen}</ul>`;
}
const lijstHtml = d => (d.q ? vriendenHtml(d) + anderenHtml(d) : verstuurdHtml(d) + vriendenHtml(d));
/** Tijdens het typen: alleen de lijst. */
export function zetNieuw(d) { const el = $('#n-lijst'); if (el) zetHtml(el, lijstHtml(d)) }

export function drawNieuw(d) {
  const { chat, groepen } = bron().kan(), vb = bron().voorbeeld;
  openSheet(`${kopBalk({ titel: chat ? tk('nieuwGesprek') : tv('toevoegen') })}<div class="kiesvak">${zoekVeld('n-zoek', tk('zoekVriend'), d.q)}
    <div class="ndoen">${groepen ? doeRij('groepplus', 'nieuweGroep', tk('nieuweGroep')) : ''}${vb ? doeRij('ikplus', 'invite', tk('uitnodigen')) : doeRij('ikplus', 'vriendCode', tk('metCode')) + doeRij('share', 'profielDeel', tv('deelCode'))}</div>
    <div id="n-lijst">${lijstHtml(d)}</div></div>`, { kaal: true, tabs: true, smal: true });
}
/** desc.filmId = de film die je deelt; onderaan de gewone deelknop van de telefoon. */
export function drawChatKies(d) {
  const titel = META.get(d.filmId)?.t || t('ui.onbekendeFilm');
  openSheet(`${kopBalk({ titel: esc(tk('stuurNaar', { t: titel })) })}<div class="kiesvak">${zoekVeld('n-zoek', tk('zoekVriend'), d.q)}<div id="n-lijst">${lijstHtml(d)}</div>
    <div class="acts">${button({ label: tk('anders'), act: 'chatDeelAnders' })}</div></div>`, { kaal: true, tabs: true, smal: true });
}
