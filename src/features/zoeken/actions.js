// Zoeken: typen, filters kiezen en weghalen, bladeren, en 'Raad een film aan'.
import { $, stopScroll } from '../../core/dom.js';
import { registerActions, registerAttrs } from '../../core/actions.js';
import { show, topS, drawTop, closeSheet, stackSize } from '../../core/sheets.js';
import { S, render, goTab } from '../../core/shell.js';
import { resolveId } from '../../core/tmdb/resolve.js';
import { vasteId } from './snelkeuzes.js';
import { toast } from '../../core/toast.js';
import { werk } from '../../core/meting/index.js';
import { t } from '../../core/i18n/index.js';
import { openFilm } from '../film/actions.js';
import { onlineSearch, meerZoeken, zoekOpnieuw, resetQuery, brErbij, fSearch, suggestFilm, toggleSugMine } from './logic.js';
import { setF, removeF, toggleF, pickF, toggleGenre } from './filters.js';
import { renderResults, brDone, zoekBinnen } from './screen.js';
import { kprof } from './open.js';
import { fresHtml } from './sheets.js';
import { zodraLos } from '../../core/vinger.js';

/** Filter veranderd: naar Zoeken, opnieuw tekenen, naar boven. */
function brChanged() { if (S.tab !== 'browse') { S.tab = 'browse'; render(false) } renderResults(); stopScroll($('#scroller'), 0) }
const zet = f => { S.flt = f; brChanged() };

let sugBusy = false;
async function suggest() {
  if (sugBusy) return; sugBusy = true;
  const btn = $('.raad'), tab = S.tab, scherm = topS(); if (btn) btn.setAttribute('aria-busy', 'true');
  try {
    const r = await suggestFilm();
    if (S.tab !== tab || topS() !== scherm) return;   // je bent intussen ergens anders mee bezig
    if (r.id) {
      const replace = !$('#sheet').hidden && stackSize() && topS().k === 'film' && topS().cur.pick === 'suggest';
      openFilm(r.id, { pick: 'suggest', replace, fresh: !replace });
    } else if (r.fout !== 'stil') toast(t('zoeken.sug.' + r.fout));
  } finally { sugBusy = false; const b = $('.raad'); if (b) b.removeAttribute('aria-busy') }
}

registerAttrs({
  fcat(b, e, k) { const inSheet = !$('#sheet').hidden; if (toggleF(k)) { if (inSheet) closeSheet(); brChanged(); return } show({ k: 'fpick', cat: k }) },
  kp(b, e, v) { const p = kprof(+v); if (p) zet(JSON.parse(JSON.stringify(p.f))) },
  qg: (b, e, v) => zet(+v === 16 ? { anim: 'only' } : { genres: [+v] }),   // animatie is een eigen filter
  qt: (b, e, v) => zet(/^\d+$/.test(v) ? { decade: +v } : { time: v }),
  fset(b, e, v) { const [k, val] = v.split('|'); pickF(k, val); closeSheet(); brChanged() },
  fgen(b, e, v) { toggleGenre(+v); const y = $('#panel').scrollTop; drawTop(); $('#panel').scrollTop = y; brChanged() },
  frm(b, e, v) { removeF(v); if (!$('#sheet').hidden) closeSheet(); brChanged() },
  fpick(b, e, v) { const [k, id, ...rest] = v.split('|'); setF(k, { id: +id, name: rest.join('|') }); closeSheet(); brChanged() },
  async fpre(b, e, v) {
    const [k, q, l] = v.split('|'); b.disabled = true;
    try {
      const type = { theme: 'keyword', studio: 'company', coll: 'collection' }[k], id = vasteId(q) || (type ? await resolveId(type, q) : null);
      if (!id) { toast(t('zoeken.nietBijTmdb')); b.disabled = false; return }
      setF(k, { id, name: l }); closeSheet(); brChanged();
    } catch (err) { toast(navigator.onLine ? t('zoeken.lukteNiet') : t('zoeken.internetNodig')); b.disabled = false }
  }
});
registerActions({
  more() { meerZoeken(zoekBinnen); renderResults() },
  zoekopnieuw() { zoekOpnieuw(zoekBinnen) },
  fcats: () => show({ k: 'fcats' }),
  fclear: () => zet({}),
  zelftoe: () => show({ k: 'add', titel: S.q.trim() }),
  fhome() { S.flt = {}; resetQuery(); const q = $('#q'); if (q) q.value = ''; brChanged() },
  bretry: () => brErbij(brDone),
  clearq() { resetQuery(); $('#q').value = ''; renderResults(); $('#q').focus() },
  suggest,
  sugmine() { toggleSugMine(); suggest() }
});

let qT = 0, fqT = 0;
const zoekTekenen = () => { const klaar = werk('zoekresultaten'); try { renderResults() } finally { klaar() } };   // werk: opstartmeting
document.addEventListener('input', e => {
  const el = e.target;
  if (el.id === 'q') { S.q = el.value; cancelAnimationFrame(qT); qT = requestAnimationFrame(zoekTekenen); onlineSearch(() => zodraLos(zoekTekenen)); return }
  if (el.id === 'fq') {
    const desc = topS(); if (!desc || desc.k !== 'fpick') return; desc.q = el.value; desc.res = null; const pre = $('#fpre'); if (pre) pre.hidden = !!desc.q;
    $('#fres').innerHTML = fresHtml(desc); clearTimeout(fqT);
    fqT = setTimeout(async () => { await fSearch(desc); if (topS() === desc) { const fr = $('#fres'); if (fr) fr.innerHTML = fresHtml(desc) } }, 350);
  }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.target.id === 'q' || e.target.id === 'fq')) e.target.blur() });
