// Knoppen en invoer van het filmscherm, plus 'film openen' en 'op kijklijst' vanaf elke filmkaart. Het menu van een film: menu-actions.js en delen.js.
import { $, onthoudFocus } from '../../core/dom.js';
import { registerActions, registerAttrs, zeker } from '../../core/actions.js';
import { show, closeSheet } from '../../core/sheets.js';
import { S, render } from '../../core/shell.js';
import { toast } from '../../core/toast.js';
import { t } from '../../core/i18n/index.js';
import { mascotte } from '../../ui/mascotte.js';
import { zelfde } from '../../ui/beweeg/basis.js';
import { onthoudTeken } from '../../ui/beweeg/teken.js';
import { onthoudVak } from '../../ui/beweeg/vak.js';
import { cur, filmState, bewaar, automatisch, aanpasVelden, toggleWatchId, openInvoer, sluitInvoer, deleteLog, deleteFilm, eigenReviews } from './logic.js';
import { drawKeep, filmWeer, werkAchterBij } from './screen.js';
import { werkMenuBij } from './menu.js';
import { watchMsg, zetWadd } from './parts.js';
import { onthoudVlucht } from './vlucht.js';
import { EERST } from './tijdlijn.js';
import { bijCijfer } from './stars.js';
import { addSave } from './add.js';
import { conceptStraks, noteerAanpassing } from './concept.js';
import { opAchtergrond } from '../../core/levensloop.js';
import { reviewsOpnieuw } from './reviews.js';
import { geldigeDag } from '../../core/format.js';
import { feedback } from '../../core/feedback/index.js';
import { kanOpenbaar, heeftProfiel } from '../reviews/logic.js';
import { isTmdb } from '../../core/tmdb/client.js';
import { docOf } from '../../core/films.js';

/** Open het filmscherm. opts: {pick, replace, fresh} (zie sheets.show). */
export function openFilm(id, opts = {}) { show({ k: 'film', cur: filmState(id, opts.pick || false) }, opts) }
/** Het filmscherm bij een id uit een adres (tekst), of null: het is geen nummer van TMDB en ook geen film die je zelf toevoegde. */
export function filmVan(id) { const n = /^\d+$/.test(id) ? +id : id; return isTmdb(n) || docOf(n) ? { k: 'film', cur: Object.assign(filmState(n), { uitAdres: true }) } : null }

const klein = s => s.charAt(0).toLowerCase() + s.slice(1);
/** Waar VoiceOver of het toetsenbord verdergaat als de invoer opengaat: op de sterren. Klikte je met de muis, dan niet: pijl omlaag moet dan de pagina rollen en
 *  niet je cijfer veranderen. */
const naarInvoer = e => (e?.pointerType === 'mouse' ? '.finvoer' : '#srow');
/** Waar het verdergaat als de invoer dichtgaat: bij je kijkbeurten, en anders op de ronde knop. */
const naarBeurt = c => (c.d.logs.length ? '#fkb .fpas button' : '#fknop button');
/** Invoer open of dicht; wat je net veranderde wordt eerst bewaard. naar: waar VoiceOver verdergaat. */
function wissel(c, doe, naar) { nuBewaren(); doe(c); drawKeep(naar || naarBeurt(c)) }
/** 'Mijlpaal: 100 films gezien'. */
export const meldMijlpaal = m => toast(t('film.mijlpaal', { m: klein(m.lbl) }), { voor: mascotte({ actie: 'juich' }) });

registerAttrs({
  open: (b, e, v) => openFilm(+v || v),
  async wadd(b, e, v) {
    const vertrek = onthoudVlucht(b, +v), d = await toggleWatchId(+v); if (!d) return; const weer = zelfde(b, `[data-wadd="${+v}"]`), erna = onthoudTeken(b);
    feedback(d.watch ? 'toegevoegd-aan-kijklijst' : 'van-kijklijst-gehaald'); watchMsg(d); zetWadd(b, !!d.watch); if (S.tab !== 'browse') render(); erna(weer()); if (d.watch) vertrek();
  },
  // een oudere kijkbeurt: tik op de datum toont of verbergt 'Aanpassen' en 'Verwijderen'
  kbOpen(b, e, v) { const c = cur(); if (!c) return; c.open = c.open === +v ? null : +v; c.confirm = null; drawKeep() },
  kbPas(b, e, v) { const c = cur(), l = c && c.d.logs[+v]; if (l) wissel(c, () => { c.open = null; openInvoer(c, l) }, naarInvoer(e)) },
  async dl(b, e, v) {
    const c = cur(); if (!c) return; const i = +v;
    if (!zeker(c, 'confirm', 'log' + i)) { drawKeep(); return }
    clearTimeout(uitstel); straks = null; c.open = null; c.net = false;
    if (await deleteLog(c, i)) { render(); toast(t('film.kijkbeurtWeg')) }
    if (cur() === c) drawKeep(naarBeurt(c));
  }
}, { account: { wadd: 'kijklijst', kbOpen: 'cijfer', kbPas: 'cijfer', dl: 'cijfer' } });

registerActions({
  reviews: () => { const c = cur(); if (!c) return; reviewsOpnieuw(c.f.id); show({ k: 'reviews', id: c.f.id, t: c.f.t, eigen: eigenReviews(c.d) }) },
  /** 'Opslaan': je blijft op dit scherm; de kijkbeurt staat bovenaan je tijdlijn en het maatje reageert. */
  async save() {
    const c = cur(); if (!c || c.invoer !== 'nieuw' || c.bezig) return;
    c.bezig = true; const r = await bewaar(c); c.bezig = false; if (!r) return;
    feedback(r.soort === 'mijlpaal' ? 'mijlpaal' : 'film-beoordeeld');
    sluitInvoer(c); c.net = true; render(); if (cur() === c) drawKeep('.ftijd .fdag');
    if (r.soort === 'mijlpaal') meldMijlpaal(r.mijlpaal);
  },
  filmWeer,
  kbDicht() { const c = cur(); if (c) wissel(c, sluitInvoer) },
  kbAlle() { const c = cur(); if (c) { c.alle = true; drawKeep(`.ftijd li:nth-child(${EERST + 1}) .fdag`) } },
  posterGroot() { const c = cur(); if (c) show({ k: 'filmPoster', id: c.f.id, t: c.f.t }) },
  // openklappen zonder opnieuw te tekenen; c onthoudt het voor de volgende keer
  fklap(b) { const c = cur(), el = $('#' + b.getAttribute('aria-controls')); if (!c || !el) return; const open = el.hidden; el.hidden = !open; b.setAttribute('aria-expanded', open); c['open_' + el.id] = open },
  async rmfilm() {
    const c = cur(); if (!c) return;
    if (!zeker(c, 'confirm', 'film')) { drawKeep(); return }
    clearTimeout(uitstel); straks = null; sluitInvoer(c);
    const d = c.d; closeSheet(); if (await deleteFilm(d)) { render(); toast(t('film.filmWeg')) }
  },
  ovmore(b) { const o = $('#ov'), c = cur(), focus = onthoudFocus($('#panel'), '#ov'); if (c) c.meer = true; if (o) o.classList.remove('clamp'); b.remove(); focus?.() },
  addsave: () => addSave(openFilm)
}, { account: { save: 'cijfer', kbDicht: 'cijfer', kbAlle: 'cijfer', rmfilm: 'eigen', addsave: 'eigen' } });

// Een kijkbeurt aanpassen: wijzigingen bewaren zichzelf, even na de laatste verandering (de knop heet dan 'Klaar'). Wie aan één stuk doortypt, raakt hooguit
// DOORTYPEN kwijt, en gaat de app weg, dan gebeurt het meteen. Een nieuwe kijkbeurt bewaart pas bij Opslaan; tot die tijd staat hij als concept op het toestel.
// wat = 'cijfer' | 'datum' | 'review' (melding) of 'stil' (tijdens het typen van een review).
const DOORTYPEN = 3000;
let uitstel = null, straks = null, sinds = 0;
function bewaarStraks(c, wat, ms) {
  if (c.invoer === 'nieuw') conceptStraks(); if (!automatisch(c)) return;
  if (!straks) sinds = Date.now();
  clearTimeout(uitstel); straks = { c, wat }; uitstel = setTimeout(() => nuBewaren(), Math.min(ms, Math.max(0, sinds + DOORTYPEN - Date.now())));
}
/** Bewaar wat nog wachtte. c blijft geldig, ook als het scherm al dicht is; de velden worden meteen gelezen, dus daarna mag de invoer dicht. klaar(): gelukt */
export async function nuBewaren(klaar) {
  clearTimeout(uitstel); if (!straks) return;
  const { c, wat } = straks; straks = null;
  if (!automatisch(c) || !await bewaar(c)) return;
  klaar?.(); render(); if (c.menu && cur() === c) werkAchterBij(c.d);
  if (wat === 'stil' || (c.menu && wat === 'cijfer')) return;   // in het menu zie je je cijfer groot boven de sterren staan
  if (wat !== 'cijfer') feedback('cijfer-bijgewerkt');   // bij het cijfer trilde het loslaten al
  toast(t('film.melding.' + (wat === 'cijfer' ? 'bijgewerkt' : wat)));
}
bijCijfer(() => {   // pas na loslaten (stars.js)
  const c = cur(); if (!c) return; bewaarStraks(c, 'cijfer', 250);
  if (c.menu) { c.confirm = null; werkMenuBij(c) }   // 'Hoeveel sterren?' is beantwoord, ook voor VoiceOver, en 'nog een keer op Gezien' is van de baan
});
opAchtergrond(() => { const c = straks?.c; if (c && automatisch(c)) nuBewaren(noteerAanpassing(c.d, c.log, aanpasVelden(c))) });

// Openbare review of alleen voor mij (S4). Openbaar zonder profiel: eerst een gebruikersnaam kiezen (sheet profielMaken);
// terug op het filmscherm bewaart naProfiel() de keuze. Bestaat de review al, dan meteen bewaren.
const KEUZE = '#panel .rv-keuze .on';
function zetKeuze(c, open) {
  const erna = onthoudVak($(KEUZE)); c.openbaar = open; c.gekozen = true; drawKeep(); erna($(KEUZE));
  if (c.rev.trim()) bewaarStraks(c, open ? 'openbaar' : 'prive', 0);
}
registerAttrs({
  async rvOpen(b, e, v) {
    const c = cur(); if (!c) return;
    const open = v === '1';
    if (!open) { zetKeuze(c, false); return }
    const k = await kanOpenbaar(); if (cur() !== c) return;
    if (k === 'geen-profiel') { c.wachtOpProfiel = true; show({ k: 'profielMaken' }); return }
    if (k !== 'ja') { feedback('fout'); toast(t('reviews.profielFout')); return }
    zetKeuze(c, true);
  }
}, { account: 'cijfer' });
/** Het filmscherm wordt weer getekend: kwam je net terug van 'profiel maken', bewaar dan de keuze 'openbaar'. */
export function naProfiel(c) {
  if (!c || !c.wachtOpProfiel) return;
  c.wachtOpProfiel = false;
  if (heeftProfiel()) { c.openbaar = true; if (c.rev.trim()) bewaarStraks(c, 'openbaar', 0) }
}

// invoer op het filmscherm: datum en review. Een datum in de toekomst (de kiezer laat hem soms toch toe) of een half getypt jaartal
// (0202) telt niet: de vorige blijft staan.
document.addEventListener('input', e => {
  const el = e.target, c = cur(); if (!c) return;
  if (el.id === 'dt') { if (el.value && !geldigeDag(el.value)) return; c.date = el.value; bewaarStraks(c, 'datum', 400) }
  else if (el.id === 'rev') { c.rev = el.value; bewaarStraks(c, 'stil', 1000) }
});
// review klaar (veld verlaten): meteen bewaren, met melding
document.addEventListener('change', e => { const c = cur(); if (c && e.target.id === 'rev') bewaarStraks(c, 'review', 0) });
// leeggemaakt: dan geldt de datum van toen je begon weer (logic.js bewaar), dus laat het veld die ook zien
document.addEventListener('focusout', e => { const c = cur(); if (!c?.invoer || e.target.id !== 'dt') return; c.date ||= c.begin.date; if (e.target.value !== c.date) e.target.value = c.date });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'nt') { e.preventDefault(); addSave(openFilm) } });
