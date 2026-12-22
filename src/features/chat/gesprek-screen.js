// Het venster 'gesprek': de kop, de berichten en het invoervak, voor een vriend en voor een groep. Alleen tekenen.
// desc: {id, concept, film: {id, titel} (staat klaar), open (aangetikt bericht), streep}
import { esc } from '../../core/format.js';
import { $, zetHtml } from '../../core/dom.js';
import { openSheet, topS } from '../../core/sheets.js';
import { t, lijstTekst } from '../../core/i18n/index.js';
import { maskeer } from '../../core/moderatie/woordfilter.js';
import { MAX_TEKENS } from '../../core/gedeeld/chat.js';
import { avatar, groepsTeken } from '../../ui/avatar.js';
import { button } from '../../ui/button.js';
import { mascotte } from '../../ui/mascotte.js';
import { kopBalk } from '../../ui/balk.js';
import { svg } from '../../ui/icon.js';
import { bigPoster } from '../film/parts.js';
import { bron } from '../vrienden/bron.js';
import { samenStand } from '../vrienden/samen-data.js';
import { standHtml } from '../vrienden/stand.js';
import { regels, streepBij, gelezenBij } from './gesprek-logic.js';
import { regelsHtml } from './bericht-screen.js';

const tk = (k, v) => t('chat.' + k, v);
const FOUTEN = ['niet-gevonden', 'geen-vriend', 'kan-niet-sturen', 'leeg', 'te-lang', 'te-snel', 'offline', 'niet-beschikbaar'];
export const foutTekst = f => tk('fout.' + (FOUTEN.includes(f) ? f : 'anders'));

/** 'Milan, Jip, Sara en jij' */
export const ledenTekst = leden => lijstTekst([...leden.filter(p => !p.jij).map(p => p.naam), ...(leden.some(p => p.jij) ? [t('vrienden.doen.jij')] : [])]);

function kopHtml(info) {
  if (info.groep) return kopBalk({ teken: groepsTeken(info.groep.leden, 44), titel: esc(maskeer(info.groep.naam)), onder: esc(ledenTekst(info.groep.leden)), attr: 'data-act="gesprekKop"', kop: 'h1',
    rechts: { attr: `data-groep-menu="${esc(info.groep.id)}"`, label: esc(t('groepen.meer', { naam: maskeer(info.groep.naam) })) } });
  const p = info.met, s = samenStand(p.id);
  return kopBalk({ teken: avatar(p.naam, p.id, { maat: 44 }), titel: esc(p.naam), onder: s.som?.allebei ? tk('allebei', { n: s.som.allebei }) : '', attr: 'data-act="gesprekKop"', kop: 'h1',
    rechts: { attr: `data-persoon-menu="${esc(p.id)}"`, label: esc(t('vrienden.sam.menu', { naam: p.naam })) } });
}

function leegGesprek(info) {
  if (info.groep) return `<div class="bleeg">${mascotte({ staat: 'rust', maat: 132 })}<p>${tk('groepLeeg')}</p></div>`;
  const p = info.met, f = bron().laatsteFilm(p.id);
  return `<div class="bleeg">${mascotte({ staat: 'rust', maat: 132 })}<p>${esc(tk('nooit', { naam: p.naam }))}</p>${f ? `<button data-act="beginOver">${tk('beginOver', { t: `<b>${esc(f.titel)}</b>` })}</button>` : ''}</div>`;
}

function berichtenHtml(d) {
  const s = bron().gesprek(d.id), mis = s.stand === 'weg' ? `<p class="vstand">${foutTekst('niet-gevonden')}</p>` : standHtml(s, foutTekst, 'gesprekOpnieuw');
  if (mis) return mis;
  const regel = bron().voorbeeld ? `<p class="gvoorbeeld">${tk('voorbeeld')}</p>` : '';
  if (!s.berichten.length) return regel + leegGesprek(s.info);
  const meer = s.meer ? button({ label: s.laadtMeer ? tk('laden') : tk('ouder'), act: 'gesprekMeer', attrs: s.laadtMeer ? { disabled: 'disabled' } : {} }) : '';
  return regel + meer + regelsHtml(regels(s.berichten, d.streep), { groep: !!s.info.groep, open: d.open, gelezen: s.info.groep ? null : gelezenBij(s.berichten, s.gelezenTot), foutTekst });
}

/** De film die klaarstaat om mee te sturen, boven het tekstvak. */
const klaarHtml = d => (d.film ? `<div class="gklaar">${bigPoster(d.film.id, d.film.titel, 'w154')}<b>${esc(d.film.titel)}</b><button data-act="filmWeg" aria-label="${esc(tk('filmWeg', { t: d.film.titel }))}">${svg('x', 2.2)}</button></div>` : '');
const voetHtml = (d, kan) => (!kan ? `<div class="gvoet"><p class="gdicht">${tk('dicht')}</p></div>` : `<div class="gvoet"><div id="g-klaar">${klaarHtml(d)}</div><div class="ginvoer">
  <button class="gplus" data-act="filmKiezen" aria-label="${tk('filmSturen')}">${svg('filmplus', 2)}</button>
  <textarea id="ch-tekst" rows="1" maxlength="${MAX_TEKENS}" enterkeyhint="send" placeholder="${tk('plaats')}" aria-label="${tk('plaats')}">${esc(d.concept || '')}</textarea>
  <button class="gstuur" data-act="stuurBericht" aria-label="${tk('stuur')}">${svg('stuur', 2.4)}</button></div></div>`);

const isOnder = p => p.scrollHeight - p.scrollTop - p.clientHeight < 80;
let volgt = true, waakt = false;
/** Onderaan blijven als het toetsenbord opkomt of het vak groeit, zolang je onderaan stond. */
function blijfOnder() {
  if (waakt) return; waakt = true;
  const p = $('#panel');
  p.addEventListener('scroll', () => { volgt = isOnder(p) }, { passive: true });
  new ResizeObserver(() => { if (volgt && topS()?.k === 'gesprek') p.scrollTop = p.scrollHeight }).observe(p);
}
export const naarOnder = () => { const p = $('#panel'); p.scrollTop = p.scrollHeight; volgt = true };

/** Het vak groeit mee tot vijf regels (max-height in style.css); zonder tekst of film is de verstuurknop rustig. */
export function zetVoet(d) {
  const el = $('#ch-tekst'); if (!el) return;
  zetHtml($('#g-klaar'), klaarHtml(d));
  el.style.height = ''; el.style.height = el.scrollHeight + 'px';
  $('.gstuur').setAttribute('aria-disabled', String(!el.value.trim() && !d.film));
  if (volgt) naarOnder();
}
/** Alleen de berichten opnieuw tekenen (typen gaat door); onderaan blijven als je daar was. */
export function zetBerichten(d, { onder = false } = {}) {
  const el = $('#ch-berichten'), p = $('#panel'); if (!el) return;
  const was = onder || isOnder(p);
  zetHtml(el, berichtenHtml(d)); if (was) naarOnder();
}

export function drawGesprek(d) {
  const s = bron().gesprek(d.id); d.onder = true; volgt = true;
  if (d.streep === undefined && s.stand === 'ok') d.streep = streepBij(s.berichten, s.info.ongelezen);   // blijft staan tot je weggaat
  openSheet(`${s.info ? kopHtml(s.info) : kopBalk({ titel: tk('gesprek') })}<div class="gesprek" id="ch-berichten" aria-live="polite">${berichtenHtml(d)}</div>${voetHtml(d, s.kanSturen)}`, { kaal: true });
  blijfOnder(); zetVoet(d);
  if (s.info?.ongelezen) bron().gelezen(d.id);
}
