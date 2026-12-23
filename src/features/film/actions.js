// Knoppen en invoer van het filmscherm, plus 'film openen' en 'op kijklijst' vanaf elke filmkaart.
import { $ } from '../../core/dom.js';
import { registerActions, registerAttrs } from '../../core/actions.js';
import { show, back, closeSheet } from '../../core/sheets.js';
import { S, render } from '../../core/shell.js';
import { toast } from '../../core/toast.js';
import { t } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { mascotte } from '../../ui/mascotte.js';
import { cur, filmState, bewaar, automatisch, toggleWatch, toggleWatchId, toggleFav, openInvoer, sluitInvoer, deleteLog, deleteFilm, eigenReviews } from './logic.js';
import { drawKeep, redrawTools } from './screen.js';
import { watchMsg } from './parts.js';
import { bijCijfer } from './stars.js';
import { addSave } from './add.js';
import { feedback } from '../../core/feedback/index.js';
import { kanOpenbaar, heeftProfiel, verversOnder } from '../reviews/logic.js';
import { chatAan } from '../chat/logic.js';
import { isBezoeker } from '../../core/bezoek.js';
import { isTmdb } from '../../core/tmdb/client.js';
import { docOf } from '../../core/films.js';

/** Open het filmscherm. opts: {pick, replace, fresh} (zie sheets.show). */
export function openFilm(id, opts = {}) { show({ k: 'film', cur: filmState(id, opts.pick || false) }, opts) }
/** Het filmscherm bij een id uit een adres (tekst), of null: het is geen nummer van TMDB en ook geen film die je zelf toevoegde. */
export function filmVan(id) { const n = /^\d+$/.test(id) ? +id : id; return isTmdb(n) || docOf(n) ? { k: 'film', cur: { ...filmState(n), uitAdres: true } } : null }

const klein = s => s.charAt(0).toLowerCase() + s.slice(1);
/** Invoer open of dicht; wat je net veranderde wordt eerst bewaard. */
function wissel(c, doe) { nuBewaren(); doe(c); drawKeep() }

registerAttrs({
  open: (b, e, v) => openFilm(+v || v),
  async wadd(b, e, v) {
    const d = await toggleWatchId(+v); if (!d) return;
    feedback(d.watch ? 'toegevoegd-aan-kijklijst' : 'van-kijklijst-gehaald'); watchMsg(d); b.classList.toggle('on', d.watch); b.innerHTML = svg(d.watch ? 'check' : 'plus', 2.4); if (S.tab !== 'browse') render();
  },
  // een oudere kijkbeurt: tik op de datum toont of verbergt 'Aanpassen' en 'Verwijderen'
  kbOpen(b, e, v) { const c = cur(); if (!c) return; c.open = c.open === +v ? null : +v; c.confirm = null; drawKeep() },
  kbPas(b, e, v) { const c = cur(), l = c && c.d.logs[+v]; if (l) wissel(c, () => { c.open = null; openInvoer(c, l) }) },
  async dl(b, e, v) {
    const c = cur(); if (!c) return; const i = +v;
    if (c.confirm !== 'log' + i) { c.confirm = 'log' + i; drawKeep(); return }
    clearTimeout(uitstel); straks = null; c.open = null; c.net = false;
    if (await deleteLog(c, i)) { render(); toast(t('film.kijkbeurtWeg')); drawKeep() }
  }
}, { account: { wadd: 'kijklijst', kbOpen: 'cijfer', kbPas: 'cijfer', dl: 'cijfer' } });

registerActions({
  // de deelkaart (canvas) pas laden bij de eerste keer delen; zit wel in de offline-lijst van de service worker
  // met de chat (S7): eerst 'Stuur naar…' (een vriend), met daaronder 'Delen via…' (de deelkaart, zoals zonder chat of zonder account)
  share() { const c = cur(); if (!c) return; if (chatAan() && !isBezoeker() && isTmdb(c.f.id)) show({ k: 'chatKies', filmId: c.f.id }); else deelKaart(c) },
  chatDeelAnders() { back(); const c = cur(); if (c) deelKaart(c) },
  reviews: () => { const c = cur(); if (!c) return; verversOnder('m' + c.f.id); show({ k: 'reviews', id: c.f.id, t: c.f.t, eigen: eigenReviews(c.d) }) },
  async fav() {
    const c = cur(); if (!c) return;
    const r = await toggleFav(c.d);
    if (r === 'vol') toast(t('film.favVol'));
    else if (r) { toast(r === 'aan' ? t('film.favAan') : t('film.favUit')); redrawTools(); render() }
  },
  /** 'Opslaan': je blijft op dit scherm; de kijkbeurt staat bovenaan je tijdlijn en het maatje reageert. */
  async save() {
    const c = cur(); if (!c || c.invoer !== 'nieuw' || c.bezig) return;
    c.bezig = true; const r = await bewaar(c); c.bezig = false; if (!r) return;
    feedback(r.soort === 'mijlpaal' ? 'mijlpaal' : 'film-beoordeeld');
    sluitInvoer(c); c.net = true; render(); if (cur() === c) drawKeep();
    if (r.soort === 'mijlpaal') toast(t('film.mijlpaal', { m: klein(r.mijlpaal.lbl) }), { voor: mascotte({ actie: 'juich' }) });
  },
  seen() { const c = cur(); if (c) wissel(c, () => openInvoer(c)) },
  kbDicht() { const c = cur(); if (c) wissel(c, sluitInvoer) },
  kbAlle() { const c = cur(); if (c) { c.alle = true; drawKeep() } },
  posterGroot() { const c = cur(); if (c) show({ k: 'filmPoster', id: c.f.id, t: c.f.t }) },
  // openklappen zonder opnieuw te tekenen; c onthoudt het voor de volgende keer
  fklap(b) { const c = cur(), el = $('#' + b.getAttribute('aria-controls')); if (!c || !el) return; const open = el.hidden; el.hidden = !open; b.setAttribute('aria-expanded', open); c['open_' + el.id] = open },
  async watch() { const c = cur(); if (!c) return; if (await toggleWatch(c.d)) { feedback(c.d.watch ? 'toegevoegd-aan-kijklijst' : 'van-kijklijst-gehaald'); render(); watchMsg(c.d); redrawTools() } },
  async rmfilm() {
    const c = cur(); if (!c) return;
    if (c.confirm !== 'film') { c.confirm = 'film'; drawKeep(); return }
    const d = c.d; closeSheet(); await deleteFilm(d); render(); toast(t('film.filmWeg'));
  },
  ovmore(b) { const o = $('#ov'); if (o) o.classList.remove('clamp'); b.remove() },
  addsave: () => addSave(openFilm)
}, { account: { chatDeelAnders: 'vrienden', fav: 'favoriet', save: 'cijfer', seen: 'cijfer', kbDicht: 'cijfer', kbAlle: 'cijfer', watch: 'kijklijst', rmfilm: 'eigen', addsave: 'eigen' } });

// Een kijkbeurt aanpassen: wijzigingen bewaren zichzelf, even na de laatste verandering (de knop heet dan 'Klaar').
// wat = 'cijfer' | 'datum' | 'review' (melding) of 'stil' (tijdens het typen van een review).
let uitstel = null, straks = null;
function bewaarStraks(c, wat, ms) {
  if (!automatisch(c)) return;
  clearTimeout(uitstel); straks = { c, wat }; uitstel = setTimeout(nuBewaren, ms);
}
/** Bewaar wat nog wachtte. c blijft geldig, ook als het scherm al dicht is; de velden worden meteen gelezen, dus daarna mag de invoer dicht. */
async function nuBewaren() {
  clearTimeout(uitstel); if (!straks) return;
  const { c, wat } = straks; straks = null;
  if (!automatisch(c) || !await bewaar(c)) return;
  render(); if (wat === 'stil') return;
  if (wat !== 'cijfer') feedback('cijfer-bijgewerkt');   // bij het cijfer trilde het loslaten al
  toast(t('film.melding.' + (wat === 'cijfer' ? 'bijgewerkt' : wat)));
}
bijCijfer(() => { const c = cur(); if (c) bewaarStraks(c, 'cijfer', 250) });   // pas na loslaten (stars.js)

// Openbare review of alleen voor mij (S4). Openbaar zonder profiel: eerst een gebruikersnaam kiezen (sheet profielMaken);
// terug op het filmscherm bewaart naProfiel() de keuze. Bestaat de review al, dan meteen bewaren.
function zetKeuze(c, open) {
  c.openbaar = open; drawKeep();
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

// invoer op het filmscherm: datum en review
document.addEventListener('input', e => {
  const el = e.target, c = cur(); if (!c) return;
  if (el.id === 'dt') { c.date = el.value; bewaarStraks(c, 'datum', 400) }
  else if (el.id === 'rev') { c.rev = el.value; bewaarStraks(c, 'stil', 1000) }
});
// review klaar (veld verlaten): meteen bewaren, met melding
document.addEventListener('change', e => { const c = cur(); if (c && e.target.id === 'rev') bewaarStraks(c, 'review', 0) });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'nt') { e.preventDefault(); addSave(openFilm) } });

async function deelKaart(c) { const { shareCard } = await import('./share.js'); shareCard(c) }
