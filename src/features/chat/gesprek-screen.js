// Het venster 'gesprek': de kop, de berichten en het invoervak, voor een vriend, een groep, de quizgroep en Fillem zelf. Alleen tekenen.
// desc: {id, film: {id, titel} (staat klaar), open (aangetikt bericht), las (tot waar je las toen je hem opende), tot (het nieuwste van toen), streep, volgt (je
// staat onderaan, dus nieuwe berichten schuiven in beeld), vanaf (het eerste bericht dat er staat, als er boven iets af is)}. Wat je typte: concept.js.
import { esc } from '../../core/format.js';
import { $, focusKnop, maakVolger, onthoudFocus, zetHtml } from '../../core/dom.js';
import { openSheet, topS } from '../../core/sheets.js';
import { metMuis } from '../../core/groot.js';
import { t } from '../../core/i18n/index.js';
import { maskeer } from '../../core/moderatie/woordfilter.js';
import { MAX_TEKENS } from '../../core/gedeeld/chat.js';
import { gezicht, groepsTeken } from '../../ui/avatar.js';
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
import { bron as quizBron, quizAan } from '../quiz/bron.js';
import { wanneer } from '../quiz/tijden.js';
import { regels, streepBij, gelezenBij } from './gesprek-logic.js';
import { regelsHtml } from './bericht-screen.js';
import { voorproef } from './lijst-screen.js';
import { DRUK } from './drukte.js';
import { conceptVan } from './concept.js';

const tk = (k, v) => t('chat.' + k, v);
const FOUTEN = ['niet-gevonden', 'geen-vriend', 'kan-niet-sturen', 'leeg', 'te-lang', 'te-snel', 'te-veel-vandaag', 'offline', 'niet-beschikbaar'];
export const foutTekst = f => tk(f === 'geschorst' ? f : 'fout.' + (FOUTEN.includes(f) ? f : 'anders'));

/** De quizgroep: hoeveel mensen, en tot wanneer hij er is. Na een dag is hij weer weg, dus dat staat waar je het altijd ziet. Past het niet naast elkaar (grote
 *  letters), dan onder elkaar. dicht: hij is net gesloten. */
function kopQuiz({ info, dicht }) {
  const g = info.groep, mensen = t('groepen.mensen', { n: g.aantal }), tot = !dicht && info.quiz?.sluitOp;
  const heel = delen => `<span class="gheel">${delen.map(x => `<span>${esc(x)}</span>`).join(' ')}</span>`;
  // een tik gaat naar de quizpagina; aan deze groep valt niets te veranderen, dus geen menu
  return kopBalk({ teken: groepsTeken(g.leden, 44), titel: heel([maskeer(g.naam)]), kop: 'h1', attr: quizAan() ? 'data-act="gesprekKop"' : '',
    onder: heel(tot ? [mensen + ',', tk('sluit', { w: wanneer(tot, quizAan() ? quizBron().nu() : Date.now()) })] : [mensen]) });
}
function kopHtml(s) {
  const { info } = s; if (!info) return kopBalk({ titel: tk('gesprek') });
  if (info.soort === 'quiz') return kopQuiz(s);
  if (info.groep) {
    const g = info.groep, kop = { teken: groepsTeken(g.leden, 44), titel: esc(maskeer(g.naam)), kop: 'h1' };
    if (s.eruit) return kopBalk(kop);   // je zit er niet meer in: er valt niets te openen
    return kopBalk({ ...kop, onder: esc(ledenTekst(g.leden, g.aantal)), attr: 'data-act="gesprekKop"',
      rechts: { attr: `data-groep-menu="${esc(g.id)}"`, label: esc(t('groepen.meer', { naam: maskeer(g.naam) })) } });
  }
  const p = info.met; if (p.id === WEG || p.fillem) return kopBalk({ teken: gezicht(p, 44), titel: esc(p.naam) });   // geen profiel om te openen
  const samen = samenStand(p.id);   // haalt niets op: hoeveel films jullie allebei zagen staat er alleen als dat al bekend is
  return kopBalk({ teken: gezicht(p, 44), titel: esc(p.naam), onder: samen.som?.allebei ? tk('allebei', { n: samen.som.allebei }) : bron().voorbeeld ? '' : '@' + esc(p.gebruikersnaam), attr: 'data-act="gesprekKop"', kop: 'h1',
    rechts: { attr: `data-persoon-menu="${esc(p.id)}"`, label: esc(t('vrienden.sam.menu', { naam: p.naam })) } });
}

/** De rustige regel bovenaan: wie er bij Fillem leest en antwoordt. In het voorbeeld ook dat er niets verstuurd wordt. */
function regelHtml(info) {
  const boven = info.soort === 'fillem', uit = [boven && tk('leestMee'), bron().voorbeeld && tk('voorbeeld')].filter(Boolean);
  return uit.length ? `<p class="guitleg${boven ? ' boven' : ''}">${uit.map(esc).join('<br>')}</p>` : '';
}

function leegGesprek(info) {
  if (info.soort === 'fillem') return '';
  if (info.groep) return `<div class="bleeg">${mascotte({ staat: 'rust', maat: 132 })}<p>${tk('groepLeeg')}</p></div>`;
  const p = info.met, f = bron().laatsteFilm(p.id);
  return `<div class="bleeg">${mascotte({ staat: 'rust', maat: 132 })}<p>${esc(tk('nooit', { naam: p.naam }))}</p>${f ? `<button data-act="beginOver">${tk('beginOver', { t: `<b>${esc(f.titel)}</b>` })}</button>` : ''}</div>`;
}

/** Zoveel berichten staan er hooguit als je onderaan bent; komt er nog een bij, dan blijven de laatste STUK over. In een drukke groep komen er op een avond
 *  honderden, en bij elk nieuw bericht tekenen we alles opnieuw: dat zou een oudere telefoon laten haperen. De rest staat onder 'Eerdere berichten'. */
const HOOGUIT = 200, STUK = 100;
/** Bij welk bericht het scherm begint. knip: boven mag er iets af. */
function begin(d, alle, knip) {
  const i = Math.max(0, alle.findIndex(b => b.id === d.vanaf)); if (!knip || alle.length - i <= HOOGUIT) return i;
  d.vanaf = alle[alle.length - STUK].id; return alle.length - STUK;
}
/** 'Eerdere berichten': eerst wat er alleen niet meer stond. → false als alles er al staat. */
export function toonEerder(d) {
  const alle = bron().gesprek(d.id).berichten, i = begin(d, alle); d.vanaf = i > STUK ? alle[i - STUK].id : null;
  if (i) zetBerichten(d); return i > 0;
}

/** Waar de streep 'nieuw' komt: tot waar je las toen je het gesprek opende, want daarna staat de teller op nul. Hoeveel het er zijn ligt vast zodra alles binnen is:
 *  wat daarna komt zie je komen. Las je zo lang niet dat de streep boven het geladen stuk valt, dan staat hij er zodra je zo ver terug bent. */
function zetStreep(d, s) {
  if (!s.info || s.stand === 'weg') return;
  d.las ??= s.info.las; if (s.stand !== 'ok' || d.las == null || (d.tot != null && d.streep !== undefined)) return;
  const tot = d.tot ?? s.berichten.findLast(b => b.nr != null)?.nr ?? 0;
  d.streep = streepBij(s.berichten, d.las, tot, s.meer); if (!s.laadt) d.tot = tot;
}
function berichtenHtml(d, s, knip) {
  const mis = s.stand === 'weg' ? `<p class="vstand" role="status">${s.dicht ? tk('groepDicht') : s.eruit ? t('groepen.eruit') : foutTekst('niet-gevonden')}</p>` : standHtml(s, laadFout, 'gesprekOpnieuw');
  // nog niet geladen, geen verbinding, of het gesprek is weg: dan staat wat jij typte er wel onder
  if (mis) return mis + (s.berichten.length ? regelsHtml(regels(s.berichten, null), { groep: !!s.info?.groep, open: d.open, gelezen: null, foutTekst: s.stand === 'weg' ? () => foutTekst('anders') : foutTekst, gesprek: d.id, dicht: !s.kanSturen }) : '');
  const regel = regelHtml(s.info);
  if (!s.berichten.length) return regel + leegGesprek(s.info);
  const i = begin(d, s.berichten, knip), meer = i || s.meer ? button({ label: s.laadtMeer ? tk('laden') : tk('ouder'), act: 'gesprekMeer', attrs: s.laadtMeer ? { disabled: 'disabled' } : {} }) : '';
  return regel + meer + regelsHtml(regels(s.berichten.slice(i), d.streep), { groep: !!s.info.groep, open: d.open, gelezen: s.info.groep ? null : gelezenBij(s.berichten, s.gelezenTot), foutTekst, gesprek: d.id, dicht: !s.kanSturen });
}

/** De film die klaarstaat om mee te sturen, boven het tekstvak. */
const klaarHtml = d => (d.film ? `<div class="gklaar">${bigPoster(d.film.id, d.film.titel, 'w154')}<b>${esc(d.film.titel)}</b><button data-act="filmWeg" aria-label="${esc(tk('filmWeg', { t: d.film.titel }))}">${svg('x', 2.2)}</button></div>` : '');
const nieuwKnop = `<button class="gomlaag" data-act="gesprekOnder" hidden>${svg('down', 2.4)}<span></span></button>`;
/** Je kunt hier niet meer schrijven, maar je was al aan het typen: dat blijft staan, dan kun je het nog kopiëren. */
const restHtml = d => { const tekst = conceptVan(d.id).trim(); return tekst ? `<p class="grest"><span class="vo">${tk('fout.anders')} </span>${esc(tekst)}</p>` : '' };
/** kan: true = invoervak, null = er is geen gesprek (meer), en anders alleen lezen: 'geschorst', of 'dicht' (jullie zijn geen vrienden meer, of er is iemand geblokkeerd). */
function voetHtml(d, kan) {
  if (kan === null) return `<div class="gvoet">${restHtml(d)}</div>`;
  if (kan !== true) return `<div class="gvoet">${nieuwKnop}${restHtml(d)}<p class="gdicht">${tk(kan)}</p></div>`;
  return `<div class="gvoet">${nieuwKnop}<div id="g-klaar">${klaarHtml(d)}</div><div class="ginvoer">
  <button class="gplus" data-act="filmKiezen" aria-label="${tk('filmSturen')}">${svg('filmplus', 2)}</button>
  <textarea id="ch-tekst" rows="1" maxlength="${MAX_TEKENS}" enterkeyhint="send" placeholder="${tk('plaats')}" aria-label="${tk('plaats')}">${esc(conceptVan(d.id))}</textarea>
  <button class="gstuur" data-act="stuurBericht" aria-label="${tk('stuur')}">${svg('stuur', 2.4)}</button></div></div>`;
}

const isOnder = p => p.scrollHeight - p.scrollTop - p.clientHeight < 80;
/** Zie voetHtml. In een groep en bij Fillem mag iedereen schrijven, behalve als je geschorst bent. */
const kanVan = s => (s.stand === 'weg' ? null : s.kanSturen || (s.geschorst || (s.info && s.info.soort !== 'twee') ? 'geschorst' : 'dicht'));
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
/** VoiceOver: alleen het nieuwste bericht van een ander voorlezen. Op de hele lijst las hij bij elke wijziging alles opnieuw voor. In een grote groep hooguit
 *  eens per tien seconden, anders praat hij door alles heen wat je verder doet. */
function leesVoor(d, b, groep) {
  const el = $('#ch-nieuw'), nu = Date.now(); if (!el || !b || (groep?.aantal > DRUK.vanaf && nu - d.voorgelezen < 10_000)) return;
  d.voorgelezen = nu; el.textContent = voorproef(b, true);
}

/** Het vak groeit mee tot vijf regels (max-height in style.css); zonder tekst of film is de verstuurknop rustig. */
export function zetVoet(d) {
  const el = $('#ch-tekst'); if (!el) return;
  zetHtml($('#g-klaar'), klaarHtml(d));
  el.style.height = ''; el.style.height = el.scrollHeight + 'px';
  $('.gstuur').setAttribute('aria-disabled', String(!el.value.trim() && !d.film));
  if (d.volgt) naarOnder();
}
/** De kop en het invoervak, alleen als die veranderden. */
function zetRand(d, s) {
  const kop = kopHtml(s), kan = kanVan(s);
  if (kop !== d.kop) { const el = $('#panel .kopbalk'), focus = onthoudFocus($('#panel')); d.kop = kop; el.outerHTML = kop; focus?.() }
  if (kan !== d.kan) { d.kan = kan; $('.gvoet').outerHTML = voetHtml(d, kan); zetVoet(d) }
}
const volg = maakVolger();
/** Alleen de berichten opnieuw tekenen (typen gaat door). Stond je onderaan, dan blijf je daar; anders blijft je plek staan, ook als er
 *  oudere berichten boven komen. */
export function zetBerichten(d, { onder = false } = {}) {
  const el = $('#ch-berichten'), p = $('#panel'); if (!el) return;
  const was = onder || isOnder(p), vanOnder = p.scrollHeight - p.scrollTop, eerste = d.eerste, laatste = d.laatste, typte = p.contains(document.activeElement) && !focusKnop(), weer = volg(p);
  const s = bron().gesprek(d.id); zetStreep(d, s);
  if (zetHtml(el, berichtenHtml(d, s, was))) { onthoud(d, s); if (!was && eerste !== d.eerste) p.scrollTop = p.scrollHeight - vanOnder }
  const bij = isErbij(laatste, d);
  if (was) naarOnder(); else if (bij) zetNieuwKnop(true);
  if (bij) leesVoor(d, vanAnder(s), s.info?.groep);
  zetRand(d, s);
  weer(naarKop); if (typte && !p.contains(document.activeElement)) naarKop();
}
/** Wat je net gebruikte is er niet meer (de groep ging dicht terwijl je typte): VoiceOver en het toetsenbord gaan verder bij de kop, niet weer bovenaan de app. */
function naarKop() { const h = $('#panel .kopbalk h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }) } }
/** Het nieuwste bericht van een ander. Niet gewoon het onderste: wat van jou niet weg wil, blijft daar staan. */
const vanAnder = s => s.berichten.findLast(b => !b.van.jij);
/** Het oudste bericht dat er staat, en het nieuwste van een ander ('' = nog geen). */
function onthoud(d, s) { d.eerste = s.berichten[begin(d, s.berichten)]?.id; if (s.stand === 'ok') d.laatste = vanAnder(s)?.id ?? '' }
/** Kwam er iets binnen sinds laatste? */
const isErbij = (laatste, d) => laatste !== undefined && !!d.laatste && laatste !== d.laatste;

export function drawGesprek(d) {
  bron().laadGesprek?.(d.id);
  const s = bron().gesprek(d.id), laatste = d.laatste; zetStreep(d, s);
  d.onder = true; d.volgt ??= true; if (d.volgt) delete d.sc;   // stond je onderaan, dan daar weer: er kan intussen iets bij gekomen zijn
  const berichten = berichtenHtml(d, s, d.volgt); onthoud(d, s); d.kop = kopHtml(s); d.kan = kanVan(s);
  openSheet(`${d.kop}<div class="gesprek" id="ch-berichten">${berichten}</div><p class="vo" id="ch-nieuw" role="status"></p>${voetHtml(d, d.kan)}`, { kaal: true, smal: true });
  blijfOnder(); zetVoet(d); if (!d.volgt && isErbij(laatste, d)) zetNieuwKnop(true);
  if (!d.gezien && metMuis()) $('#ch-tekst')?.focus({ preventScroll: true });   // meteen kunnen typen
  d.gezien = true;
  if (s.info?.ongelezen) bron().gelezen(d.id);
}
