// Zoeken: typen, filters kiezen en weghalen, bladeren, en 'Raad een film aan'.
import { $, stopScroll, focusKnop } from '../../core/dom.js';
import { registerActions, registerAttrs } from '../../core/actions.js';
import { show, topS, drawTop, closeSheet, stackSize } from '../../core/sheets.js';
import { S, render, goTab } from '../../core/shell.js';
import { genavigeerd } from '../../core/router.js';
import { resolveId } from '../../core/tmdb/resolve.js';
import { vasteId } from './snelkeuzes.js';
import { toast } from '../../core/toast.js';
import { werk } from '../../core/meting/index.js';
import { t } from '../../core/i18n/index.js';
import { gloed } from '../../ui/beweeg/gloed.js';
import { openFilm } from '../film/actions.js';
import { meerZoeken, resetQuery, brErbij, fSearch, suggestFilm, toggleSugMine } from './logic.js';
import { setF, removeF, toggleF, pickF, toggleGenre } from './filters.js';
import { renderResults, brDone, zoekBinnen } from './screen.js';
import { kprof } from './open.js';
import { verlaatVeld } from './veld.js';
import { zetWaar, zoekGetypt, zoekNogEens, zoekWie } from './waar-actions.js';
import { fresHtml } from './sheets.js';
import { zodraLos } from '../../core/vinger.js';
import { opOnline } from '../../core/levensloop.js';

/** Ander zoekwoord terwijl je naar beneden gerold was: de beste resultaten staan bovenaan. */
const naarBoven = () => { const sc = $('#scroller'); if (sc.scrollTop) stopScroll(sc, 0) };
/** Filter veranderd: naar Zoeken, opnieuw tekenen, naar boven. */
function brChanged() { if (S.tab !== 'browse') { S.tab = 'browse'; render(false) } verlaatVeld(); renderResults(); stopScroll($('#scroller'), 0); genavigeerd() }
const zet = f => { S.flt = f; brChanged() };

let sugBusy = false;
async function suggest() {
  if (sugBusy) return; sugBusy = true;
  const waar = () => JSON.stringify([S.tab, S.q, S.flt]), btn = $('.raad'), was = waar(), scherm = topS(), gloedUit = gloed({ kort: true }); if (btn) btn.setAttribute('aria-busy', 'true');
  try {
    const r = await suggestFilm();
    if (waar() !== was || topS() !== scherm) return;   // je bent intussen ergens anders mee bezig
    if (r.id) {
      const replace = !$('#sheet').hidden && stackSize() && topS().k === 'film' && topS().cur.pick === 'suggest';
      openFilm(r.id, { pick: 'suggest', replace, fresh: !replace });
    } else if (r.fout !== 'stil') toast(t('zoeken.sug.' + r.fout));
  } finally { sugBusy = false; gloedUit(); const b = $('.raad'); if (b) b.removeAttribute('aria-busy') }
}

registerAttrs({
  fcat(b, e, k) { const inSheet = !$('#sheet').hidden; if (toggleF(k)) { if (inSheet) closeSheet(); brChanged(); return } show({ k: 'fpick', cat: k }) },
  kp(b, e, v) { const p = kprof(+v); if (p) zet(JSON.parse(JSON.stringify(p.f))) },
  qg: (b, e, v) => zet(+v === 16 ? { anim: 'only' } : { genres: [+v] }),   // animatie is een eigen filter
  qt: (b, e, v) => zet(/^\d+$/.test(v) ? { decade: +v } : { time: v }),
  fset(b, e, v) { const [k, val] = v.split('|'); pickF(k, val); closeSheet(); brChanged() },
  fgen(b, e, v) { toggleGenre(+v); const y = $('#panel').scrollTop; drawTop(); $('#panel').scrollTop = y; brChanged() },
  frm(b, e, v) { removeF(v); if (!$('#sheet').hidden) closeSheet(); brChanged() },
  /** Een studio uit de lijst met makers: zijn films, als filter. uit = wat je typte: met de pijl kom je weer bij die lijst. */
  studio(b, e, v) { const [id, ...naam] = v.split('|'), uit = S.q; zetWaar('films', ''); zet({ studio: { id: +id, name: naam.join('|'), uit } }) },
  fpick(b, e, v) { const [k, id, ...rest] = v.split('|'); setF(k, { id: +id, name: rest.join('|') }); closeSheet(); brChanged() },
  async fpre(b, e, v) {
    const [k, q, l] = v.split('|'), scherm = topS(); b.disabled = true;
    try {
      const type = { theme: 'keyword', studio: 'company', coll: 'collection' }[k], id = vasteId(q) || (type ? await resolveId(type, q) : null);
      if (topS() !== scherm) return;   // je sloot het venster al: dan geen filter meer zetten, en niet sluiten wat er nu open is
      if (!id) { toast(t('zoeken.nietBijTmdb')); b.disabled = false; return }
      setF(k, { id, name: l }); closeSheet(); brChanged();
    } catch (err) { toast(navigator.onLine ? t('zoeken.lukteNiet') : t('zoeken.internetNodig')); b.disabled = false }
  }
});
registerActions({
  more() {
    const rijen = () => document.querySelectorAll('#res [data-open]'), n = rijen().length; let vo = !!focusKnop();
    const verder = () => {   // stond VoiceOver op de knop, dan gaat het verder bij de eerste nieuwe film
      renderResults(); const op = focusKnop(), rij = rijen()[n];
      if (vo && rij && (!op || op.dataset.act === 'more')) { vo = false; rij.focus({ preventScroll: true }) }
    };
    meerZoeken(() => zodraLos(verder)); verder();
  },
  zoekopnieuw: () => zoekNogEens(zoekBinnen),
  fcats: () => show({ k: 'fcats' }),
  fclear: () => zet({}),
  zelftoe: () => show({ k: 'add', titel: S.q.trim() }),
  fhome() { const uit = S.flt.studio?.uit; S.flt = {}; if (uit == null) zetWaar('films', ''); else zetWaar('makers', uit); brChanged() },
  bretry: () => brErbij(brDone),
  clearq() { $('#q').focus(); resetQuery(); $('#q').value = ''; zoekWie(); renderResults(); naarBoven(); genavigeerd() },   // eerst weer in het veld, anders gaat de kop dicht
  fopnieuw: () => zoekInFilter(topS()),
  suggest,
  sugmine(b) { if (sugBusy) return; toggleSugMine(); b.classList.toggle('on', S.sugMine); b.setAttribute('aria-pressed', S.sugMine); suggest() }
}, { account: { zelftoe: 'eigen', sugmine: 'diensten' } });

let qT = 0, fqT = 0;
const zoekTekenen = () => { const klaar = werk('zoekresultaten'); try { renderResults() } finally { klaar() } };   // werk: opstartmeting
document.addEventListener('input', e => {
  const el = e.target;
  if (el.id === 'q') { S.q = el.value; cancelAnimationFrame(qT); qT = requestAnimationFrame(() => { zoekTekenen(); naarBoven() }); zoekGetypt(() => zodraLos(zoekTekenen)); genavigeerd(); return }
  if (el.id === 'fq') {
    const desc = topS(); if (!desc || desc.k !== 'fpick') return; desc.q = el.value; desc.res = null; const pre = $('#fpre'); if (pre) pre.hidden = !!desc.q;
    tekenF(desc); clearTimeout(fqT); fqT = setTimeout(() => zoekInFilter(desc), 350);
  }
});
/** De resultaten in het venster van één filter (desc), als dat nog open is. */
const tekenF = desc => { const fr = topS() === desc && $('#fres'); if (fr) fr.innerHTML = fresHtml(desc) };
async function zoekInFilter(desc) { if (desc?.k !== 'fpick') return; desc.res = null; tekenF(desc); await fSearch(desc); zodraLos(() => tekenF(desc)) }
opOnline(() => { const d = topS(); if (d?.k === 'fpick' && (d.res === 'offline' || d.res === 'fout')) zoekInFilter(d) });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.target.id === 'q' || e.target.id === 'fq')) e.target.blur() });
// Rol je met je vinger door de resultaten, dan zakt het toetsenbord. Anders liggen de laatste films erachter, en daar kun je niet naartoe rollen.
// Alleen omhoog of omlaag: veeg je een rij opzij of tik je iets aan, dan blijft het toetsenbord staan. Zo gaat het in elk zoekveld op een tab, ook dat van de loep (ui/loep.js).
const zoekveld = () => { const a = document.activeElement; return a?.matches?.('#scroller input[type="search"]') ? a : null };
let van = null;
const vinger = e => { const v = e.touches[0]; return { x: v.clientX, y: v.clientY } };
document.addEventListener('touchstart', e => { const a = zoekveld(); van = a && !a.parentElement.contains(e.target) ? vinger(e) : null }, { passive: true });
document.addEventListener('touchmove', e => {
  if (!van) return; const nu = vinger(e), hoog = Math.abs(nu.y - van.y), breed = Math.abs(nu.x - van.x);
  if (Math.max(hoog, breed) < 10) return;   // nog geen veeg
  van = null; if (hoog > breed) zoekveld()?.blur();
}, { passive: true });
