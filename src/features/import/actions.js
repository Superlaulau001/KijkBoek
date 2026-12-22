// Letterboxd-import starten, de voortgang tonen en na een pauze (geen verbinding) vanzelf verdergaan.
import { $ } from '../../core/dom.js';
import { registerActions } from '../../core/actions.js';
import { show, topS, drawTop, closeSheet } from '../../core/sheets.js';
import { render } from '../../core/shell.js';
import { wantAllDocs } from '../../core/tmdb/meta.js';
import { toast } from '../../core/toast.js';
import { t } from '../../core/i18n/index.js';
import { opOnline } from '../../core/levensloop.js';
import { voortgang } from './screen.js';

/** imp: de lopende of gepauzeerde import (logic.js nieuweImport); pauze: wacht op verbinding (gedeeld met screen.js) */
const st = { busy: false, done: 0, total: 0, res: null, imp: null, pauze: false };
/** Gepauzeerd: na zoveel ms vanzelf opnieuw proberen (en meteen als het toestel weer online komt), hooguit zo vaak. */
export const PAUZE = { opnieuw: 30e3, keer: 30 };
let pauzeT = 0, pauzes = 0, afOnline = () => {};   // afOnline: weer afmelden bij 'internet terug'
const lbBoven = () => topS() && topS().k === 'lb';
const stop = msg => { toast(msg); if (lbBoven()) closeSheet() };
const zet = tekst => { const pe = $('#lbprog'); if (pe) pe.textContent = tekst };
const stap = () => { st.done++; zet(voortgang(st.done, st.total)) };
const vanzelf = () => verder(false);

async function importLetterboxd(fileList) {
  if (st.busy) { toast(t('import.bezig')); return }
  clearTimeout(pauzeT); pauzes = 0;
  Object.assign(st, { busy: true, done: 0, total: 0, res: null, imp: null, pauze: false }); show({ k: 'lb', st }, { fresh: true });
  try {
    // het verwerken (zip lezen, films zoeken) pas laden als iemand echt importeert
    const { readFiles, collectFilms, nieuweImport } = await import('./logic.js');
    let files;
    try { files = await readFiles(fileList) } catch (e) { stop(e.message === 'inflate' ? t('import.zipInflate') : t('import.zipLezen')); return }
    const list = collectFilms(files);
    if (!list) { stop(t('import.geenGegevens')); return }
    st.imp = nieuweImport(list); st.total = list.length;
  } finally { st.busy = false }
  verder(false);
}

/** Koppelen en bewaren, of verder na een pauze. Offline (en niet zelf op Verder getikt): meteen pauzeren in plaats van een
 *  minuut proberen. Lukt het niet, dan blijft wat al bewaard is staan en gaat hij later verder waar hij was. */
async function verder(handmatig) {
  if (st.busy || !st.imp) return;
  clearTimeout(pauzeT); afOnline(); if (handmatig) pauzes = 0;
  const imp = st.imp;
  Object.assign(st, { busy: true, pauze: false, done: imp.klaar }); if (lbBoven()) drawTop();
  try {
    if (!handmatig && navigator.onLine === false) throw Object.assign(new Error('offline'), { onderbroken: true });
    const { importeer } = await import('./logic.js');
    st.res = await importeer(imp, stap, () => zet(t('import.wachten')));
    st.imp = null;
  } catch (e) {
    if (!e?.onderbroken) { console.warn('Import mislukt:', e); st.imp = null; stop(t('import.mislukt')) }
    else {
      st.pauze = true;
      afOnline = opOnline(vanzelf, { eenmalig: true });
      if (++pauzes <= PAUZE.keer) pauzeT = setTimeout(vanzelf, PAUZE.opnieuw);
    }
  } finally { st.busy = false }
  if (imp.klaar) { wantAllDocs(); render() }
  if (lbBoven()) drawTop();
  else if (st.res && !st.imp) toast(t('import.geimporteerd', { n: st.res.films }));
  else if (st.pauze && pauzes === 1) toast(t('import.gepauzeerd'));
}

registerActions({
  lbimport: () => { $('#lbfile').value = ''; $('#lbfile').click() },
  lbverder: () => verder(true)
});
$('#lbfile').addEventListener('change', e => { const f = [...(e.target.files || [])]; if (f.length) importLetterboxd(f) });
