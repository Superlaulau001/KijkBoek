// Eenmalige herstelacties op de filmrecords (draaien bij opstart, elk precies één keer per toestel).
// Elke actie bewaart vooraf een kopie van de oude records (kb-voor-*), zodat niets verloren gaat.
import { store } from './index.js';
import { recompute, byDate } from '../films.js';
import { toStep } from '../format.js';
import { toast } from '../toast.js';
import { t } from '../i18n/index.js';

const vlag = k => { try { return localStorage.getItem(k) } catch (e) { return '1' } };
const zet = (k, v) => { try { localStorage.setItem(k, v) } catch (e) {} };
const kopie = d => JSON.parse(JSON.stringify(d));

/* Opnieuw beoordeelde Letterboxd-films (3 december 2026). Kijkbeurten uit de Letterboxd-import herken
   je aan hun vaste tijdstempel. Heb je zo'n film op 3 december opnieuw opgeslagen, dan worden die
   kijkbeurten samengevoegd: nieuw cijfer en review, oorspronkelijke datum. */
async function fixLetterboxdOnce() {
  if (vlag('kb-fix-lb1')) return 0;
  const A = 1796256890466, B = 1796256890612, isImp = l => (l.at || 0) >= A && (l.at || 0) <= B;
  const changed = [], before = [];
  for (const d of store.films.all()) {
    const imp = d.logs.filter(isImp); if (imp.length !== 1) continue;
    const redo = d.logs.filter(l => !isImp(l) && l.d === '2026-12-03' && (l.at || 0) > B); if (!redo.length) continue;
    before.push(kopie(d));
    redo.sort((a, b) => (a.at || 0) - (b.at || 0));
    const last = redo[redo.length - 1];
    const rev = [...redo].reverse().map(l => l.rev).find(Boolean) || imp[0].rev || '';
    const merged = { d: imp[0].d, r: last.r || imp[0].r, rev, at: imp[0].at };
    d.logs = d.logs.filter(l => l !== imp[0] && !redo.includes(l)); d.logs.push(merged); recompute(d); d.upd = Date.now(); changed.push(d);
  }
  if (changed.length) {
    zet('kb-voor-herstel', JSON.stringify(before));
    try { await store.films.putMany(changed) } catch (e) { toast(t('ui.herstelMislukt')); return 0 }
  }
  zet('kb-fix-lb1', '1');
  return changed.length;
}

/* Cijfers van 1 tot 100 naar sterren (naar boven afgerond op 0,1 ster); de oude cijfers blijven bewaard. */
async function starsOnce() {
  if (vlag('kb-fix-sterren1')) return 0;
  const changed = [], before = [];
  for (const d of store.films.all()) {
    const nr = d.rating ? toStep(d.rating) : null; let diff = nr !== (d.rating || null);
    const logs = d.logs.map(l => { const r = l.r ? toStep(l.r) : null; if (r !== (l.r || null)) diff = true; return { ...l, r } });
    if (!diff) continue;
    before.push(kopie(d)); d.logs = logs; d.rating = nr; changed.push(d);
  }
  if (changed.length) {
    zet('kb-voor-sterren', JSON.stringify(before));
    try { await store.films.putMany(changed) } catch (e) { return 0 }
  }
  zet('kb-fix-sterren1', '1');
  return changed.length;
}

/* Alle 'herkeken' films terug naar één kijkbeurt (eerste kijkdatum, laatste beoordeling). */
async function mergeRewatchesOnce() {
  if (vlag('kb-fix-rw1')) return 0;
  const changed = [], before = [];
  for (const d of store.films.all()) {
    if (d.logs.length < 2) continue;
    before.push(kopie(d));
    const byAt = [...d.logs].sort((a, b) => (a.at || 0) - (b.at || 0) || (a.d || '').localeCompare(b.d || ''));
    const last = byAt[byAt.length - 1], first = [...d.logs].sort(byDate)[0];
    const rev = [...byAt].reverse().map(l => l.rev).find(Boolean) || '';
    d.logs = [{ d: first.d, r: last.r || first.r, rev, at: first.at || last.at || Date.now() }];
    recompute(d); d.upd = Date.now(); changed.push(d);
  }
  if (changed.length) {
    zet('kb-voor-herstel2', JSON.stringify(before));
    try { await store.films.putMany(changed) } catch (e) { toast(t('ui.opruimenMislukt')); return 0 }
  }
  zet('kb-fix-rw1', '1');
  return changed.length;
}

/** Draai alle herstelacties en meld wat er gebeurde (met dezelfde vertraging als altijd). */
export async function runFixes() {
  const n1 = await fixLetterboxdOnce(), n2 = await mergeRewatchesOnce(), n4 = await starsOnce();
  if (n4) setTimeout(() => toast(t('ui.cijfersInSterren')), 3200);
  if (n1 || n2) setTimeout(() => toast(t('ui.filmsOpgeruimd', { n: n1 + n2 })), 2700);
}
