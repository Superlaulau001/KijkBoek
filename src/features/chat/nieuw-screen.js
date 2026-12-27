// Iemand kiezen: 'nieuwGesprek' (met wie wil je praten) en 'chatKies' (naar wie stuur je deze film). Alleen tekenen.
// Hier kies je uit je vrienden. Iemand vinden die nog geen vriend is, doe je in Zoeken (features/zoeken/vrienden-screen.js).
import { esc } from '../../core/format.js';
import { $, zetHtml } from '../../core/dom.js';
import { openSheet } from '../../core/sheets.js';
import { t } from '../../core/i18n/index.js';
import { eersteLetter } from '../../ui/avatar.js';
import { kopBalk, sectieKop } from '../../ui/balk.js';
import { button } from '../../ui/button.js';
import { svg } from '../../ui/icon.js';
import { bron } from '../vrienden/bron.js';
import { codeRijen, doeRij, mensen, mensRij, metKnop, verstuurdHtml } from '../vrienden/mensrij.js';
import { standHtml } from '../vrienden/stand.js';
import { toevoegActie } from '../zoeken/waar.js';
import { META } from '../../core/tmdb/meta.js';
import { zoekMensen } from './gesprek-logic.js';

const tk = (k, v) => t('chat.' + k, v);
/** Staan er meer mensen in een lijst dan dit, dan zetten we er letters tussen. */
export const LETTERS_VANAF = 20;
export const zoekVeld = (id, tekst, waarde = '') => `<div class="search nzoek">${svg('browse', 2.2)}<input id="${id}" type="search" placeholder="${tekst}" aria-label="${tekst}" value="${esc(waarde)}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search"></div>`;
/** Zoek je hier ook mensen die nog geen vriend zijn? Alleen als dat in Zoeken niet kan (vlag zoekVrienden uit). */
export const metAnderen = d => d.k === 'nieuwGesprek' && toevoegActie() === 'nieuwGesprek';

/** Mensen op naam, met boven elke nieuwe beginletter die letter. Élise staat gewoon bij de E. rij(persoon) → html */
export function metLetters(lijst, rij) {
  let vorige = '';
  return lijst.map(p => { const l = [...eersteLetter(p.naam).normalize('NFD')][0], kop = l === vorige ? '' : `<li class="nletter" aria-hidden="true">${esc(l)}</li>`; vorige = l; return kop + rij(p) }).join('');
}

const tv = (k, v) => t('vrienden.echt.' + k, v), fout = f => tv('fout.' + f);
/** Iemand aantikken: praten, of zonder chat (en bij wie nog geen vriend is) zijn profiel bekijken. */
const opent = p => (p.vriend && bron().kan().chat ? 'data-ch-met' : 'data-vriend');

/** Mensen die je nog niet kent, vanaf drie letters. */
function anderenHtml() {
  const z = bron().anderen(); if (z.stand === 'leeg' || z.stand === 'kort') return '';
  const regel = z.stand === 'fout' ? fout(z.fout) : z.stand === 'ok' ? tv('zoek.geen') : tv('zoek.bezig');
  return mensen(tk('andereMensen'), z.lijst, metKnop) || `${sectieKop(tk('andereMensen'))}<p class="nleeg" role="status">${regel}</p>`;
}
function vriendenHtml(d) {
  const s = bron().vrienden(), mis = standHtml(s, fout, 'vriendenOpnieuw'); if (mis) return mis;
  if (!s.lijst.length) return `<p class="nleeg">${metAnderen(d) && !bron().voorbeeld ? tk('nogGeenVrienden') : tk('geenVrienden')}</p>`;
  const lijst = zoekMensen(s.lijst, d.q); if (!lijst.length) return metAnderen(d) ? '' : `<p class="nleeg">${tk('niemand')}</p>`;
  const rij = p => mensRij(p, opent(p)), rijen = !d.q && lijst.length > LETTERS_VANAF ? metLetters(lijst, rij) : lijst.map(rij).join('');
  return `${sectieKop(t('vrienden.echt.jeVrienden'), `<span>${lijst.length}</span>`)}<ul class="nlijst">${rijen}</ul>`;
}
const lijstHtml = d => (!metAnderen(d) ? vriendenHtml(d) : d.q ? vriendenHtml(d) + anderenHtml() : verstuurdHtml() + vriendenHtml(d));
/** Tijdens het typen: alleen de lijst. */
export function zetNieuw(d) { const el = $('#n-lijst'); if (el) zetHtml(el, lijstHtml(d)) }

export function drawNieuw(d) {
  const { chat, groepen } = bron().kan();
  openSheet(`${kopBalk({ titel: chat ? tk('nieuwGesprek') : tv('toevoegen') })}<div class="kiesvak">${zoekVeld('n-zoek', tk(metAnderen(d) ? 'zoekVriend' : 'zoekInVrienden'), d.q)}
    <div class="ndoen">${groepen ? doeRij('groepplus', 'nieuweGroep', tk('nieuweGroep')) : ''}${metAnderen(d) ? codeRijen() : doeRij('ikplus', 'zoekVrienden', tv('toevoegen'))}</div>
    <div id="n-lijst">${lijstHtml(d)}</div></div>`, { kaal: true, tabs: true, smal: true });
}
/** desc.filmId = de film die je deelt; onderaan de gewone deelknop van de telefoon. */
export function drawChatKies(d) {
  const titel = META.get(d.filmId)?.t || t('ui.onbekendeFilm');
  openSheet(`${kopBalk({ titel: esc(tk('stuurNaar', { t: titel })) })}<div class="kiesvak">${zoekVeld('n-zoek', tk('zoekInVrienden'), d.q)}<div id="n-lijst">${lijstHtml(d)}</div>
    <div class="acts">${button({ label: tk('anders'), act: 'chatDeelAnders' })}</div></div>`, { kaal: true, tabs: true, smal: true });
}
