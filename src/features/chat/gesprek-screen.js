// Het venster 'gesprek': de kop, de berichten en het invoervak, voor een vriend en voor een groep. Alleen tekenen.
// desc: {id, film: {id, titel} (staat klaar), open (aangetikt bericht), nieuw (zoveel ongelezen toen je hem opende), streep, volgt (je staat
// onderaan, dus nieuwe berichten schuiven in beeld)}. Wat je typte: concept.js.
import { esc } from '../../core/format.js';
import { $, zetHtml } from '../../core/dom.js';
import { openSheet, topS } from '../../core/sheets.js';
import { metMuis } from '../../core/groot.js';
import { t } from '../../core/i18n/index.js';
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
import { standHtml, laadFout } from '../vrienden/stand.js';
import { WEG } from '../vrienden/echt-vormen.js';
import { ledenTekst } from '../groepen/leden.js';
import { regels, streepBij, gelezenBij } from './gesprek-logic.js';
import { regelsHtml } from './bericht-screen.js';
import { voorproef } from './lijst-screen.js';
import { conceptVan } from './concept.js';

const tk = (k, v) => t('chat.' + k, v);
const FOUTEN = ['niet-gevonden', 'geen-vriend', 'kan-niet-sturen', 'leeg', 'te-lang', 'te-snel', 'te-veel-vandaag', 'offline', 'niet-beschikbaar'];
export const foutTekst = f => tk('fout.' + (FOUTEN.includes(f) ? f : 'anders'));

function kopHtml(info) {
  if (!info) return kopBalk({ titel: tk('gesprek') });
  if (info.groep) return kopBalk({ teken: groepsTeken(info.groep.leden, 44), titel: esc(maskeer(info.groep.naam)), onder: esc(ledenTekst(info.groep.leden, info.groep.aantal)), attr: 'data-act="gesprekKop"', kop: 'h1',
    rechts: { attr: `data-groep-menu="${esc(info.groep.id)}"`, label: esc(t('groepen.meer', { naam: maskeer(info.groep.naam) })) } });
  const p = info.met; if (p.id === WEG) return kopBalk({ teken: avatar(p.naam, p.id, { maat: 44 }), titel: esc(p.naam) });
  const s = samenStand(p.id);   // haalt niets op: hoeveel films jullie allebei zagen staat er alleen als dat al bekend is
  return kopBalk({ teken: avatar(p.naam, p.id, { maat: 44 }), titel: esc(p.naam), onder: s.som?.allebei ? tk('allebei', { n: s.som.allebei }) : bron().voorbeeld ? '' : '@' + esc(p.gebruikersnaam), attr: 'data-act="gesprekKop"', kop: 'h1',
    rechts: { attr: `data-persoon-menu="${esc(p.id)}"`, label: esc(t('vrienden.sam.menu', { naam: p.naam })) } });
}

function leegGesprek(info) {
  if (info.groep) return `<div class="bleeg">${mascotte({ staat: 'rust', maat: 132 })}<p>${tk('groepLeeg')}</p></div>`;
  const p = info.met, f = bron().laatsteFilm(p.id);
  return `<div class="bleeg">${mascotte({ staat: 'rust', maat: 132 })}<p>${esc(tk('nooit', { naam: p.naam }))}</p>${f ? `<button data-act="beginOver">${tk('beginOver', { t: `<b>${esc(f.titel)}</b>` })}</button>` : ''}</div>`;
}

function berichtenHtml(d) {
  const s = bron().gesprek(d.id), mis = s.stand === 'weg' ? `<p class="vstand">${foutTekst('niet-gevonden')}</p>` : standHtml(s, laadFout, 'gesprekOpnieuw');
  if (mis) return mis;
  if (d.streep === undefined && d.nieuw != null && !s.laadt) d.streep = streepBij(s.berichten, d.nieuw);   // blijft staan tot je weggaat
  const regel = bron().voorbeeld ? `<p class="gvoorbeeld">${tk('voorbeeld')}</p>` : '';
  if (!s.berichten.length) return regel + leegGesprek(s.info);
  const meer = s.meer ? button({ label: s.laadtMeer ? tk('laden') : tk('ouder'), act: 'gesprekMeer', attrs: s.laadtMeer ? { disabled: 'disabled' } : {} }) : '';
  return regel + meer + regelsHtml(regels(s.berichten, d.streep), { groep: !!s.info.groep, open: d.open, gelezen: s.info.groep ? null : gelezenBij(s.berichten, s.gelezenTot), foutTekst, gesprek: d.id });
}

/** De film die klaarstaat om mee te sturen, boven het tekstvak. */
const klaarHtml = d => (d.film ? `<div class="gklaar">${bigPoster(d.film.id, d.film.titel, 'w154')}<b>${esc(d.film.titel)}</b><button data-act="filmWeg" aria-label="${esc(tk('filmWeg', { t: d.film.titel }))}">${svg('x', 2.2)}</button></div>` : '');
const nieuwKnop = `<button class="gomlaag" data-act="gesprekOnder" hidden>${svg('down', 2.4)}<span></span></button>`;
/** kan: true = invoervak, false = alleen lezen, null = er is geen gesprek (meer), of we weten nog niet met wie. */
const voetHtml = (d, kan) => (kan === null ? '<div class="gvoet"></div>' : !kan ? `<div class="gvoet">${nieuwKnop}<p class="gdicht">${tk('dicht')}</p></div>` : `<div class="gvoet">${nieuwKnop}<div id="g-klaar">${klaarHtml(d)}</div><div class="ginvoer">
  <button class="gplus" data-act="filmKiezen" aria-label="${tk('filmSturen')}">${svg('filmplus', 2)}</button>
  <textarea id="ch-tekst" rows="1" maxlength="${MAX_TEKENS}" enterkeyhint="send" placeholder="${tk('plaats')}" aria-label="${tk('plaats')}">${esc(conceptVan(d.id))}</textarea>
  <button class="gstuur" data-act="stuurBericht" aria-label="${tk('stuur')}">${svg('stuur', 2.4)}</button></div></div>`);

const isOnder = p => p.scrollHeight - p.scrollTop - p.clientHeight < 80;
const kanVan = s => (s.stand === 'weg' ? null : s.kanSturen);
let waakt = false;
/** Onderaan blijven als het toetsenbord opkomt of het vak groeit, zolang je onderaan stond. */
function blijfOnder() {
  if (waakt) return; waakt = true;
  const p = $('#panel');
  p.addEventListener('scroll', () => { const d = topS(); if (d?.k === 'gesprek') { d.volgt = isOnder(p); if (d.volgt) zetNieuwKnop(false) } }, { passive: true });
  new ResizeObserver(() => { const d = topS(); if (d?.k === 'gesprek' && d.volgt) p.scrollTop = p.scrollHeight }).observe(p);
}
/** Er kwam iets binnen terwijl je verderop las: een knop, want de pagina springt niet. */
function zetNieuwKnop(aan) { const b = $('.gomlaag'); if (b && b.hidden === aan) { b.hidden = !aan; b.lastElementChild.textContent = aan ? tk('nieuwBericht') : '' } }
export const naarOnder = () => { const p = $('#panel'), d = topS(); p.scrollTop = p.scrollHeight; if (d) d.volgt = true };
/** VoiceOver: alleen het nieuwste bericht van een ander voorlezen. Op de hele lijst las hij bij elke wijziging alles opnieuw voor. */
function leesVoor(b) { const el = $('#ch-nieuw'); if (el && b && !b.van.jij) el.textContent = voorproef(b, true) }

/** Het vak groeit mee tot vijf regels (max-height in style.css); zonder tekst of film is de verstuurknop rustig. */
export function zetVoet(d) {
  const el = $('#ch-tekst'); if (!el) return;
  zetHtml($('#g-klaar'), klaarHtml(d));
  el.style.height = ''; el.style.height = el.scrollHeight + 'px';
  $('.gstuur').setAttribute('aria-disabled', String(!el.value.trim() && !d.film));
  if (d.volgt) naarOnder();
}
/** Alleen de berichten opnieuw tekenen (typen gaat door). Stond je onderaan, dan blijf je daar; anders blijft je plek staan, ook als er
 *  oudere berichten boven komen. De kop en het invoervak alleen als die veranderden. */
export function zetBerichten(d, { onder = false } = {}) {
  const el = $('#ch-berichten'), p = $('#panel'); if (!el) return;
  const was = onder || isOnder(p), vanOnder = p.scrollHeight - p.scrollTop, eerste = d.eerste, laatste = d.laatste;
  const s = bron().gesprek(d.id); telNieuw(d, s);
  if (zetHtml(el, berichtenHtml(d))) { onthoud(d); if (!was && eerste !== d.eerste) p.scrollTop = p.scrollHeight - vanOnder }
  const bij = laatste && laatste !== d.laatste;
  if (was) naarOnder(); else if (bij) zetNieuwKnop(true);
  if (bij) leesVoor(s.berichten[s.berichten.length - 1]);
  const kop = kopHtml(s.info), kan = kanVan(s);
  if (kop !== d.kop) { d.kop = kop; $('#panel .kopbalk').outerHTML = kop }
  if (kan !== d.kan) { d.kan = kan; $('.gvoet').outerHTML = voetHtml(d, kan); zetVoet(d) }
}
/** Het oudste en het nieuwste bericht dat er staat. */
function onthoud(d) { const b = bron().gesprek(d.id).berichten; d.eerste = b[0]?.id; d.laatste = b[b.length - 1]?.id }
/** Hoeveel er ongelezen waren toen je het gesprek opende: daarna staat de teller op nul, en de streep komt pas als alles binnen is. */
function telNieuw(d, s) { if (d.nieuw == null && s.info && s.stand !== 'weg') d.nieuw = s.info.ongelezen }

export function drawGesprek(d) {
  bron().laadGesprek?.(d.id);
  const s = bron().gesprek(d.id), laatste = d.laatste; telNieuw(d, s);
  d.onder = true; d.volgt ??= true; if (d.volgt) delete d.sc;   // stond je onderaan, dan daar weer: er kan intussen iets bij gekomen zijn
  const berichten = berichtenHtml(d); onthoud(d); d.kop = kopHtml(s.info); d.kan = kanVan(s);
  openSheet(`${d.kop}<div class="gesprek" id="ch-berichten">${berichten}</div><p class="vo" id="ch-nieuw" role="status"></p>${voetHtml(d, d.kan)}`, { kaal: true, smal: true });
  blijfOnder(); zetVoet(d); if (!d.volgt && laatste && laatste !== d.laatste) zetNieuwKnop(true);
  if (!d.gezien && metMuis()) $('#ch-tekst')?.focus({ preventScroll: true });   // meteen kunnen typen
  d.gezien = true;
  if (s.info?.ongelezen) bron().gelezen(d.id);
}
