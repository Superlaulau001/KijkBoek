// Letterboxd-import starten, de voortgang tonen en na een pauze (geen verbinding) vanzelf verdergaan.
import { $ } from '../../core/dom.js';
import { flags } from '../../flags.js';
import { registerActions } from '../../core/actions.js';
import { show, topS, drawTop, sluit, closeSheet, refreshSheet } from '../../core/sheets.js';
import { render } from '../../core/shell.js';
import { wantAllDocs } from '../../core/tmdb/meta.js';
import { toast } from '../../core/toast.js';
import { t } from '../../core/i18n/index.js';
import { opOnline } from '../../core/levensloop.js';
import { bezigMet } from '../../core/rust.js';
import { zodraLos } from '../../core/vinger.js';
import { bijUitloggen } from '../../core/sessie.js';
import { store } from '../../core/store/index.js';
import { voortgang } from './screen.js';

/** imp: de lopende of gepauzeerde import (logic.js nieuweImport); pauze: wacht op verbinding (gedeeld met screen.js) */
const st = { busy: false, done: 0, total: 0, res: null, imp: null, pauze: false };
/** Gepauzeerd: na zoveel ms vanzelf opnieuw proberen (en meteen als het toestel weer online komt), hooguit zo vaak. */
export const PAUZE = { opnieuw: 30e3, keer: 30 };
let pauzeT = 0, pauzes = 0, beurt = 0, afOnline = () => {};   // afOnline: weer afmelden bij 'internet terug'; beurt: welke import de laatste is
bezigMet(() => st.busy || !!st.imp);
const lbBoven = () => topS()?.k === 'lb', startBoven = () => topS()?.k === 'lbStart';
const klaarMetFout = msg => { toast(msg); if (lbBoven()) sluit() };   // alleen dit venster: eronder ligt misschien de quizpagina
const zet = tekst => { const pe = $('#lbprog'); if (pe) pe.textContent = tekst };
const stap = () => { st.done++; zet(voortgang(st.done, st.total)) };
const vanzelf = () => verder(false);

/** Vanaf de quizpagina: eerst de uitleg, als klein venster over die pagina. Loopt er al een import of staat er een op pauze, dan meteen die. */
function lbStart() {
  if (lbBoven() || startBoven()) return;   // twee keer getikt
  show({ ...(st.busy || st.imp ? { k: 'lb', st } : { k: 'lbStart' }), over: true });
}

async function importLetterboxd(fileList) {
  if (st.busy) { toast(t('import.bezig')); return }
  if (flags.tmdbUit) { toast(t('import.nuNiet')); return }   // noodknop: anders werd elke film een eigen film, zonder poster
  stopImport(); const mijn = ++beurt;
  Object.assign(st, { busy: true, done: 0, total: 0, res: null });
  // begonnen in het kleine venster: daar gaat het ook verder, zodat je na 'Klaar' weer op de pagina staat waar je vandaan kwam
  if (startBoven()) show({ k: 'lb', st, over: true }, { replace: true }); else show({ k: 'lb', st }, { fresh: true });
  // het verwerken (zip lezen, films zoeken) pas laden als iemand echt importeert
  let list = null, fout = 'import.geenGegevens';
  try {
    const { readFiles, collectFilms, nieuweImport } = await import('./logic.js');
    fout = 'import.zipLezen'; const files = await readFiles(fileList);
    fout = 'import.geenGegevens'; list = collectFilms(files);
    if (list && mijn === beurt) { st.imp = nieuweImport(list); st.total = list.length }
  } catch (e) { list = null; if (e.message === 'inflate') fout = 'import.zipInflate' }
  if (mijn !== beurt) return;   // intussen uitgelogd
  st.busy = false;
  if (list) verder(false); else klaarMetFout(t(fout));
}

/** Koppelen en bewaren, of verder na een pauze. Offline (en niet zelf op Verder getikt): meteen pauzeren in plaats van een
 *  minuut proberen. Lukt het niet, dan blijft wat al bewaard is staan en gaat hij later verder waar hij was. */
async function verder(handmatig) {
  const imp = st.imp; if (st.busy || !imp) return;
  clearTimeout(pauzeT); afOnline(); if (handmatig) pauzes = 0;
  Object.assign(st, { busy: true, pauze: false, done: imp.klaar }); if (lbBoven()) drawTop();
  let res = null, fout = null;
  try {
    if (!handmatig && navigator.onLine === false) throw Object.assign(new Error('offline'), { onderbroken: true });
    const { importeer } = await import('./logic.js');
    res = await importeer(imp, () => { if (st.imp === imp) stap() }, () => { if (st.imp === imp) zet(t('import.wachten')) });
  } catch (e) { fout = e }
  if (st.imp !== imp) return;   // gestopt (stopImport): er is niets meer om te laten zien
  st.busy = false;
  if (fout?.onderbroken) {
    st.pauze = true;
    afOnline = opOnline(vanzelf, { eenmalig: true });
    if (++pauzes <= PAUZE.keer) pauzeT = setTimeout(vanzelf, PAUZE.opnieuw);
  } else { st.imp = null; st.res = res; if (fout || !res) { console.warn('Import mislukt:', fout); klaarMetFout(t('import.mislukt')) } }
  if (imp.klaar) { wantAllDocs(); render() }
  if (lbBoven()) { drawTop(); return }
  zodraLos(refreshSheet);   // het venster is dicht: wat er nu openstaat kan je films of je stoel laten zien
  if (st.res) toast(t(st.res.goud === 'gelukt' ? 'import.geimporteerdGoud' : 'import.geimporteerd', { n: st.res.films }));
  else if (st.pauze && pauzes === 1) toast(t('import.gepauzeerd'));
}

/** Ophouden met importeren. Bij uitloggen en 'Alles wissen': anders ging een gepauzeerde import later vanzelf verder, en stonden de films er
 *  weer, of kwamen ze bij de volgende die op dit toestel inlogt. */
function stopImport() {
  clearTimeout(pauzeT); afOnline(); pauzes = 0; beurt++;
  if (st.imp) st.imp.stop = true;
  Object.assign(st, { busy: false, imp: null, pauze: false });
}
const weg = () => { stopImport(); if (lbBoven()) closeSheet() };
bijUitloggen(weg);
store.subscribe(e => { if (e.type === 'wis') weg() });

registerActions({
  lbStart,
  lbimport: () => { $('#lbfile').value = ''; $('#lbfile').click() },
  lbverder: () => verder(true)
}, { account: 'profiel' });
$('#lbfile').addEventListener('change', e => { const f = [...(e.target.files || [])]; if (f.length) importLetterboxd(f) });
