// De filmpagina: een foto uit de film, de ronde knop die het menu opent (knop.js), de titel, waar de film over gaat en de filmstrook. Daaronder jouw
// kijkbeurten (kijkbeurten.js), je vrienden en de rest (details.js). Elk deel wordt apart gevuld: verandert alleen je cijfer, dan blijft de foto staan.
import { $, zetHtml, kern, onthoudFocus } from '../../core/dom.js';
import { esc, fmtDate, fmtDuur } from '../../core/format.js';
import { t, lijstTekst } from '../../core/i18n/index.js';
import { T } from '../../core/tmdb/client.js';
import { META, want, haalGeopend, hapert } from '../../core/tmdb/meta.js';
import { openSheet, stackSize, belowTop, noemVenster } from '../../core/sheets.js';
import { svg } from '../../ui/icon.js';
import { onthoudGezicht } from '../../ui/beweeg/teken.js';
import { pimg, laadtNog } from './parts.js';
import { cur, titelBij, soonDate, origTitle, pickHeader, eldersVeranderd, haalBij, halfTerug } from './logic.js';
import { rondeKnop, volgKnop, knopAchter, knopVrij } from './knop.js';
import { kijkbeurtenHtml } from './kijkbeurten.js';
import { plotHtml, strookHtml, doeHtml, lijktHtml, vriendenHtml, persoonLink } from './details.js';
import { veegt } from './stars.js';

/** De lege pagina: voor elke film precies dezelfde html, dus openSheet laat hem staan en alleen de delen die veranderden worden vervangen. */
const schil = dieper => `<header class="fbalk"><button class="kn" data-act="back" aria-label="${t(dieper ? 'ui.terug' : 'ui.sluiten')}">${svg('back', 2.2)}</button></header>
  <div class="fkop"><div id="fbeeld"></div><div id="fknop"></div><div id="ftekst"><h1 id="ftitel"></h1><p id="fregels"></p></div></div>
  <div class="fpag"><div id="fpick"></div><div id="fplot"></div><div id="fstrook"></div>
  <div class="fjij"><section class="fkb" id="fkb"></section><div id="fvrienden"></div></div>
  <div id="fdoen"></div><div id="flijk"></div><div id="fweg"></div></div><div class="fdok" id="fdok"></div>`;
const deel = id => $('#panel #' + id);
/** Een deel vullen, als er iets anders in moet. Of een plaatje al geladen is telt niet mee (kern). → true als het vervangen is */
const vul = (id, html) => zetHtml(deel(id), html, kern(html));

/** De foto bovenaan: een beeld uit de film, anders het affiche. Is er geen van beide (een film die je zelf toevoegde), dan is de kop laag. */
function zetBeeld(f) {
  const m = f.custom || !T.key ? null : META.get(f.id), pad = m?.b || m?.p;
  deel('fbeeld').className = pad ? (m.b ? '' : 'staand') : !f.custom && T.key && laadtNog(f.id, m) ? '' : 'zonder';
  vul('fbeeld', pad ? pimg(pad, m.b ? 'w1280' : 'w780') : '');
}
/** Een lange titel, of een lang woord, staat kleiner. */
function titelMaat(titel) {
  const woord = Math.max(...titel.split(/[\s-]+/).map(w => w.length));
  return titel.length >= 40 || woord >= 18 ? 's' : titel.length >= 24 || woord >= 13 ? 'm' : '';
}
function zetTitel(f) {
  // nog niets van bekend (een film uit een chat of link): een grijs vlak, en pas 'Onbekende film' als het ophalen echt niet lukt
  const laadt = f.t === t('ui.onbekendeFilm') && laadtNog(f.id, META.get(f.id)) && T.key && navigator.onLine && !hapert(f.id);
  deel('ftitel').className = laadt ? 'flaadt' : titelMaat(f.t);
  return vul('ftitel', laadt ? `<span class="skelet-regel"></span><span class="vo">${t('ui.laden')}</span>` : esc(f.t));
}
function regelsHtml(f) {
  if (f.custom) return t('film.zelfToegevoegd');
  const m = META.get(f.id), rd = soonDate(f.id), ol = origTitle(f);
  return [[m?.y, fmtDuur(m?.rt)].filter(Boolean).join(', '), m?.dir?.length ? t('film.van', { wie: lijstTekst(m.dir.slice(0, 3).map(persoonLink)) }) : '',
    ol && esc(t('film.origineel', { t: ol })), rd && t('film.bioscoopVanaf', { datum: fmtDate(rd) })].filter(Boolean).join('<br>');
}

/** Alles over de film: van TMDB, en wat je vrienden schreven. */
function vulFilm(c) {
  const { f } = c; zetBeeld(f); if (zetTitel(f)) noemVenster();
  vul('fregels', regelsHtml(f)); vul('fplot', plotHtml(c)); vul('fstrook', strookHtml(f));
  vul('fvrienden', vriendenHtml(f.id)); vul('fdoen', doeHtml(c)); vul('flijk', lijktHtml(f));
}
const beurten = c => kijkbeurtenHtml(c, c.herteken ||= () => hertekenAls(c));
/** Alles van jou. */
function vulJij(c) {
  const knop = rondeKnop(c.d), erna = onthoudGezicht($('#panel #fknop .frond')); vul('fknop', knop); erna($('#panel #fknop .frond')); vul('fdok', knop); knopVrij(c.d.id); vul('fpick', pickHeader(c));
  vul('fkb', beurten(c));
  vul('fweg', c.f.custom ? `<div class="acts"><button class="btn dng" data-act="rmfilm">${c.confirm === 'film' ? t('film.filmVerwijderenBevestig') : t('film.filmVerwijderen')}</button></div>` : '');
}

/** Het menu ligt over de pagina: de ronde knop en je kijkbeurten erachter laten meteen zien wat je net deed. Vulde je op de pagina iets in, dan blijft
 *  dat staan tot je terug bent. d = je record van de film, zoals het menu het kent. */
export function werkAchterBij(d) {
  knopAchter(d); const p = belowTop(), c = p?.k === 'film' ? p.cur : null, blok = c && !c.invoer && $('.achter #fkb'); if (!blok) return;
  haalBij(c); const html = beurten(c); zetHtml(blok, html, kern(html));
}

export function drawFilm() {
  const c = cur(); titelBij(c, META.get(c.f.id)); haalBij(c); halfTerug(c);
  openSheet(schil(stackSize() > 1), { kaal: true, tabs: true });
  vulFilm(c); vulJij(c); noemVenster(); volgKnop();
}

/** Het affiche groot (tik op het affiche); nog een tik = terug. */
export function drawPoster({ id, t: titel }) {
  const m = META.get(id);
  openSheet(`<h2 class="vo">${esc(titel)}</h2><button class="pgroot" data-act="back" aria-label="${t('ui.sluiten')}">${m && m.p ? pimg(m.p, 'w780') : ''}</button>`, { kaal: true });
}

/** Opnieuw tekenen met dezelfde scrollpositie. naar: waar VoiceOver verdergaat als de knop waar je op tikte daarna weg is. */
export function drawKeep(naar) { const p = $('#panel'), y = p.scrollTop, focus = onthoudFocus(p, naar); drawFilm(); p.scrollTop = y; focus?.() }
/** Opnieuw tekenen als deze filmpagina nog bovenaan staat, maar niet midden in het typen van een review. */
const hertekenAls = c => { const a = document.activeElement; if (cur() === c && !(a && a.id === 'rev')) drawKeep() };

/** Ben je nu iets aan het invullen (typen, datum kiezen, over de sterren vegen)? Dan niet onder je vandaan tekenen. */
const bezig = () => veegt() || (document.hasFocus() && ['rev', 'dt'].includes(document.activeElement?.id));
/** Opnieuw tekenen, en wat de focus had houdt die: je typte misschien nog iets toen je naar het andere tabblad ging. */
function drawMetFocus() {
  const a = document.activeElement, plek = a?.id === 'rev' && [a.selectionStart, a.selectionEnd];
  drawKeep(); const el = a?.id && !a.isConnected && $('#panel #' + a.id); if (!el) return;
  el.focus({ preventScroll: true }); if (plek) el.setSelectionRange(...plek);
}

/** Nieuwe gegevens terwijl de filmpagina open is. Van TMDB of je vrienden: alleen wat er over de film staat (je invoer blijft staan). Veranderde de film
 *  zelf ergens anders, dan alles; ben je net iets aan het invullen, dan pas daarna (bij de volgende keer tekenen). */
export function refreshFilm(desc) {
  const c = desc.cur, { f } = c, m = META.get(f.id); titelBij(c, m);
  if (eldersVeranderd(c) && !bezig()) return drawMetFocus();
  vulFilm(c);
  // geopend zonder internet: zodra het er weer is. Hooguit eens per 2 s: tijdens een import komt hier elke tel iets binnen
  if (!f.custom && !m?.full && !hapert(f.id) && !(performance.now() - c.vroeg < 2000)) { c.vroeg = performance.now(); want(f.id, true, true, true) }
}
/** 'Opnieuw' bij de melding dat de details nu niet laden. Wie VoiceOver gebruikt, blijft op dezelfde plek. */
export function filmWeer() { const c = cur(); if (!c) return; const focus = onthoudFocus($('#panel'), '#fplot'); haalGeopend(c.f.id, true); vulFilm(c); focus?.() }
