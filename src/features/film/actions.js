// Knoppen en invoer van het filmscherm, plus 'film openen' en 'op kijklijst' vanaf elke filmkaart.
import { $ } from '../../core/dom.js';
import { registerActions, registerAttrs } from '../../core/actions.js';
import { show, back, closeSheet } from '../../core/sheets.js';
import { S, render } from '../../core/shell.js';
import { toast } from '../../core/toast.js';
import { t } from '../../core/i18n/index.js';
import { svg } from '../../ui/icon.js';
import { mascotte } from '../../ui/mascotte.js';
import { cur, filmState, bewaar, automatisch, toggleWatch, toggleWatchId, toggleFav, setRewatch, deleteLog, deleteFilm, eigenReviews } from './logic.js';
import { drawFilm, drawKeep, redrawTools } from './screen.js';
import { watchMsg } from './parts.js';
import { setRt, bijCijfer } from './stars.js';
import { addSave } from './add.js';
import { feedback } from '../../core/feedback/index.js';
import { kanOpenbaar, heeftProfiel, verversOnder } from '../reviews/logic.js';
import { chatAan } from '../chat/logic.js';
import { isTmdb } from '../../core/tmdb/client.js';

/** Open het filmscherm. opts: {pick, replace, fresh} (zie sheets.show). */
export function openFilm(id, opts = {}) { show({ k: 'film', cur: filmState(id, opts.pick || false) }, opts) }

// het maatje in de melding: klapt bij een gelogde film, juicht bij een mijlpaal (niets bij alleen bijwerken)
const maatje = r => r.soort === 'bijgewerkt' ? '' : mascotte({ actie: r.soort === 'mijlpaal' ? 'juich' : 'klap' });
const melding = r => r.soort === 'mijlpaal' ? t('film.mijlpaal', { m: r.mijlpaal.lbl.charAt(0).toLowerCase() + r.mijlpaal.lbl.slice(1) }) : t('film.melding.' + r.soort);

registerAttrs({
  open: (b, e, v) => openFilm(+v || v),
  async wadd(b, e, v) {
    const d = await toggleWatchId(+v); if (!d) return;
    feedback(d.watch ? 'toegevoegd-aan-kijklijst' : 'van-kijklijst-gehaald'); watchMsg(d); b.classList.toggle('on', d.watch); b.innerHTML = svg(d.watch ? 'check' : 'plus', 2.4); if (S.tab !== 'zoek' && S.tab !== 'browse') render();
  },
  async dl(b, e, v) {
    const c = cur(); if (!c) return; const i = +v;
    if (c.confirm !== 'log' + i) { c.confirm = 'log' + i; drawKeep(); return }
    if (await deleteLog(c, i)) { render(); toast(t('film.kijkbeurtWeg')); drawKeep() }
  }
});

registerActions({
  // de deelkaart (canvas) pas laden bij de eerste keer delen; zit wel in de offline-lijst van de service worker
  // met de chat (S7): eerst 'Stuur naar…' (een vriend), met daaronder 'Delen via…' (de deelkaart, zoals zonder chat)
  share() { const c = cur(); if (!c) return; if (chatAan() && isTmdb(c.f.id)) show({ k: 'chatKies', filmId: c.f.id }); else deelKaart(c) },
  chatDeelAnders() { back(); const c = cur(); if (c) deelKaart(c) },
  reviews: () => { const c = cur(); if (!c) return; verversOnder('m' + c.f.id); show({ k: 'reviews', id: c.f.id, t: c.f.t, eigen: eigenReviews(c.d) }) },
  async fav() {
    const c = cur(); if (!c) return;
    const r = await toggleFav(c.d);
    if (r === 'vol') toast(t('film.favVol'));
    else if (r) { toast(r === 'aan' ? t('film.favAan') : t('film.favUit')); redrawTools(); render() }
  },
  async save() {
    const c = cur(); if (!c) return;
    const r = await bewaar(c); if (!r) return;
    feedback(r.soort === 'mijlpaal' ? 'mijlpaal' : 'film-beoordeeld');
    closeSheet(); render(); toast(melding(r), { voor: maatje(r) });
  },
  seen() { const c = cur(); if (!c) return; c.seen = true; drawKeep(); const sb = $('.scorebox'); if (sb) sb.scrollIntoView({ behavior: 'smooth', block: 'center' }) },
  async watch() { const c = cur(); if (!c) return; if (await toggleWatch(c.d)) { feedback(c.d.watch ? 'toegevoegd-aan-kijklijst' : 'van-kijklijst-gehaald'); render(); watchMsg(c.d); drawKeep() } },
  async rmfilm() {
    const c = cur(); if (!c) return;
    if (c.confirm !== 'film') { c.confirm = 'film'; drawKeep(); return }
    const d = c.d; closeSheet(); await deleteFilm(d); render(); toast(t('film.filmWeg'));
  },
  ovmore(b) { const o = $('#ov'); if (o) o.classList.remove('clamp'); b.remove() },
  addsave: () => addSave(openFilm)
});

// Al gekeken film: wijzigingen bewaren zichzelf, even na de laatste verandering (geen knop 'Cijfer bijwerken').
// wat = 'cijfer' | 'datum' | 'review' (melding) of 'stil' (tijdens het typen van een review).
let uitstel = null;
function bewaarStraks(c, wat, ms) {
  if (!automatisch(c)) return;
  clearTimeout(uitstel);
  uitstel = setTimeout(async () => {
    if (!automatisch(c) || !await bewaar(c)) return;   // c blijft geldig, ook als het scherm al dicht is
    render();
    if (wat === 'stil') return;
    feedback('cijfer-bijgewerkt'); toast(t('film.melding.' + (wat === 'cijfer' ? 'bijgewerkt' : wat)));
    const a = document.activeElement;
    if (cur() === c && !(a && a.id === 'rev')) drawKeep();   // kop ('Je cijfer') bijwerken, niet midden in het typen
  }, ms);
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
});
/** Het filmscherm wordt weer getekend: kwam je net terug van 'profiel maken', bewaar dan de keuze 'openbaar'. */
export function naProfiel(c) {
  if (!c || !c.wachtOpProfiel) return;
  c.wachtOpProfiel = false;
  if (heeftProfiel()) { c.openbaar = true; if (c.rev.trim()) bewaarStraks(c, 'openbaar', 0) }
}

// invoer op het filmscherm: balk, schakelaar 'opnieuw gekeken', datum en review
document.addEventListener('input', e => {
  const el = e.target, c = cur(); if (!c) return;
  if (el.id === 'rng') setRt(+el.value, 'rng');
  else if (el.id === 'rwt') { clearTimeout(uitstel); setRewatch(c, el.checked); drawKeep() }
  else if (el.id === 'dt') { c.date = el.value; bewaarStraks(c, 'datum', 400) }
  else if (el.id === 'rev') { c.rev = el.value; bewaarStraks(c, 'stil', 1000) }
});
// review klaar (veld verlaten): meteen bewaren, met melding
document.addEventListener('change', e => { const c = cur(); if (c && e.target.id === 'rev') bewaarStraks(c, 'review', 0) });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'nt') { e.preventDefault(); addSave(openFilm) } });

async function deelKaart(c) { const { shareCard } = await import('./share.js'); shareCard(c) }
