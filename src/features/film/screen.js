// Het filmscherm: de knoppen bovenaan, affiche met titel, en de volgorde van de rest. Je kijkbeurten staan in kijkbeurten.js,
// alles over de film zelf in details.js.
import { $, zetHtml, onthoudFocus } from '../../core/dom.js';
import { esc, fmtDate, fmtDuur } from '../../core/format.js';
import { t, lijstTekst } from '../../core/i18n/index.js';
import { T } from '../../core/tmdb/client.js';
import { META, want, hasFailed } from '../../core/tmdb/meta.js';
import { openSheet, stackSize, noemVenster } from '../../core/sheets.js';
import { svg } from '../../ui/icon.js';
import { pimg, laadtNog } from './parts.js';
import { cur, titelBij, soonDate, origTitle, pickHeader, eldersVeranderd, haalBij, halfTerug } from './logic.js';
import { kijkbeurtenHtml, kijklijstKnop } from './kijkbeurten.js';
import { detailHtml, detailStaat, vriendenHtml } from './details.js';
import { veegt } from './stars.js';

const knop = (icoon, act, label, { aan, vul = 'none', klasse = '' } = {}) => `<button class="kn ${klasse}${aan ? ' aan' : ''}" data-act="${act}"${aan === undefined ? '' : ` aria-pressed="${!!aan}"`} aria-label="${label}">${svg(icoon, 2, aan ? 'currentColor' : vul)}</button>`;
/** Rechtsboven: kijklijst (alleen als je de film al zag; anders staat er een knop met tekst), favoriet en delen. */
const knoppenHtml = d => `${d.logs.length ? knop('kijk', 'watch', t('ui.kijklijst'), { aan: !!d.watch, klasse: 'lijst' }) : ''}${knop('heart', 'fav', t('film.favoriet'), { aan: !!d.fav, klasse: 'fav' })}${knop('share', 'share', t('film.delen'))}`;

const persoon = p => `<button class="flink" data-person="${p[0]}" data-pname="${esc(p[1])}">${esc(p[1])}</button>`;
/** Een lange titel (of een lang woord) staat kleiner, zodat hij naast het affiche past. */
function titelMaat(titel) {
  const woord = Math.max(...titel.split(/[\s-]+/).map(w => w.length));
  return titel.length >= 34 || woord >= 14 ? ' s' : titel.length >= 18 || woord >= 9 ? ' m' : '';
}
function kopTekst(f) {
  const m = f.custom ? null : META.get(f.id), rd = f.custom ? '' : soonDate(f.id), ol = f.custom ? '' : origTitle(f);
  const regels = f.custom ? [t('film.zelfToegevoegd')] : [m?.y, fmtDuur(m?.rt), m?.dir?.length ? t('film.van', { wie: lijstTekst(m.dir.slice(0, 3).map(persoon)) }) : '',
    ol && esc(t('film.origineel', { t: ol })), rd && t('film.bioscoopVanaf', { datum: fmtDate(rd) })].filter(Boolean);
  // nog niets van bekend (een film uit een chat of link): een grijs vlak, en pas 'Onbekende film' als het ophalen echt niet lukt
  if (f.t === t('ui.onbekendeFilm') && laadtNog(f.id, m) && T.key && navigator.onLine) return `<h1 class="flaadt"><span class="skelet-regel"></span><span class="skelet-regel kort"></span><span class="vo">${t('ui.laden')}</span></h1>`;
  return `<h1 class="${titelMaat(f.t)}">${esc(f.t)}</h1><p>${regels.join('<br>')}</p>`;
}
function posterHtml(f) {
  const m = META.get(f.id);
  if (m && m.p && T.key && !f.custom) return `<button data-act="posterGroot" aria-label="${t('film.posterGroot')}"><span class="po">${pimg(m.p, 'w500')}</span></button>`;
  return m || f.custom || !T.key || hasFailed(f.id) ? `<span class="po pph"><i>${esc(f.t)}</i></span>` : '<span class="po"></span>';
}

export function drawFilm() {
  const c = cur(); titelBij(c, META.get(c.f.id)); haalBij(c); halfTerug(c); const { f, d } = c, dieper = stackSize() > 1;
  openSheet(`<header class="fbalk"><button class="kn" data-act="back" aria-label="${t(dieper ? 'ui.terug' : 'ui.sluiten')}">${svg('back', 2.2)}</button><span id="ftools">${knoppenHtml(d)}</span></header>
  <div class="fkop"><div id="fpo">${posterHtml(f)}</div><div id="ftekst">${kopTekst(f)}</div></div>
  <div class="fjij">${kijkbeurtenHtml(c, pickHeader(c), c.herteken ||= () => hertekenAls(c))}
  <div id="fvrienden">${vriendenHtml(f.id)}</div></div>
  ${detailHtml(c)}
  ${f.custom ? `<div class="acts"><button class="btn dng" data-act="rmfilm">${c.confirm === 'film' ? t('film.filmVerwijderenBevestig') : t('film.filmVerwijderen')}</button></div>` : ''}`, { kaal: true, tabs: true });
}

/** Het affiche groot (tik op het affiche); nog een tik = terug. */
export function drawPoster({ id, t: titel }) {
  const m = META.get(id);
  openSheet(`<h2 class="vo">${esc(titel)}</h2><button class="pgroot" data-act="back" aria-label="${t('ui.sluiten')}">${m && m.p ? pimg(m.p, 'w780') : ''}</button>`, { kaal: true });
}

/** Opnieuw tekenen met dezelfde scrollpositie. naar: waar VoiceOver verdergaat als de knop waar je op tikte daarna weg is. */
export function drawKeep(naar) { const p = $('#panel'), y = p.scrollTop, focus = onthoudFocus(p, naar); drawFilm(); p.scrollTop = y; focus?.() }
/** Opnieuw tekenen als dit filmscherm nog bovenaan staat, maar niet midden in het typen van een review. */
const hertekenAls = c => { const a = document.activeElement; if (cur() === c && !(a && a.id === 'rev')) drawKeep() };

/** Ben je nu iets aan het invullen (typen, datum kiezen, over de sterren vegen)? Dan niet onder je vandaan tekenen. */
const bezig = () => veegt() || (document.hasFocus() && ['rev', 'dt'].includes(document.activeElement?.id));
/** Opnieuw tekenen, en wat de focus had houdt die: je typte misschien nog iets toen je naar het andere tabblad ging. */
function drawMetFocus() {
  const a = document.activeElement, plek = a?.id === 'rev' && [a.selectionStart, a.selectionEnd];
  drawKeep(); const el = a?.id && !a.isConnected && $('#panel #' + a.id); if (!el) return;
  el.focus({ preventScroll: true }); if (plek) el.setSelectionRange(...plek);
}

/** Alleen de knoppen opnieuw (na favoriet of kijklijst). */
export function redrawTools() {
  const { d } = cur() || {}, kl = $('#fkl'), focus = onthoudFocus($('#panel')); if (!d) return;
  zetHtml($('#ftools'), knoppenHtml(d)); if (kl) kl.outerHTML = kijklijstKnop(d); focus?.();
}

/** Nieuwe gegevens terwijl het filmscherm open is. Van TMDB: alleen de delen bijwerken die veranderen (je invoer blijft staan). Veranderde de film
 *  zelf ergens anders, dan alles; ben je net iets aan het invullen, dan pas daarna (bij de volgende keer tekenen). */
export function refreshFilm(desc) {
  const c = desc.cur, { f } = c, m = META.get(f.id); titelBij(c, m);
  if (eldersVeranderd(c) && !bezig()) return drawMetFocus();
  const po = $('#fpo'), dt = $('#fdet');
  if (po && !po.querySelector('img')) zetHtml(po, posterHtml(f));
  if ($('#ftekst') && zetHtml($('#ftekst'), kopTekst(f))) noemVenster();
  zetHtml($('#fvrienden'), vriendenHtml(f.id));   // wat je vrienden schreven kan later binnenkomen
  if (dt && !f.custom && dt.dataset.full !== detailStaat(f.id)) dt.outerHTML = detailHtml(c);
  // geopend zonder internet: zodra het er weer is. Hooguit eens per 2 s: tijdens een import komt hier elke tel iets binnen
  if (!f.custom && !m?.full && !(performance.now() - c.vroeg < 2000)) { c.vroeg = performance.now(); want(f.id, true, true, true) }
}
