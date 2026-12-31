// Letterboxd-import starten, de voortgang tonen en na een pauze (geen verbinding) vanzelf verdergaan.
import { $ } from '../../core/dom.js';
import { flags } from '../../flags.js';
import { registerActions } from '../../core/actions.js';
import { show, topS, drawTop, closeSheet, refreshSheet } from '../../core/sheets.js';
import { render } from '../../core/shell.js';
import { wantAllDocs } from '../../core/tmdb/meta.js';
import { toast, zeg } from '../../core/toast.js';
import { t } from '../../core/i18n/index.js';
import { opOnline } from '../../core/levensloop.js';
import { bezigMet } from '../../core/rust.js';
import { zodraLos } from '../../core/vinger.js';
import { bijUitloggen } from '../../core/sessie.js';
import { store } from '../../core/store/index.js';
import { komUitslag, sluitStap, staatVoor, zetStap } from './screen.js';

/** imp: de lopende of gepauzeerde import (logic.js nieuweImport); pauze: wacht op verbinding, met je eigen
 *  films ('films') of met de filmdatabase ('zoeken'); wacht: het zoeken lukt even niet; fout: waarom het niet lukte, een
 *  sleutel uit nl.json; sluit: alles staat erin, en je ziet de ring dichtgaan (gedeeld met screen.js); begin: hoe het was toen je het bestand koos (store.wisMerk) */
const st = { busy: false, done: 0, total: 0, res: null, imp: null, pauze: false, wacht: false, fout: '', sluit: false, begin: null };
/** Gepauzeerd: na zoveel ms vanzelf opnieuw proberen (en meteen als het toestel weer online komt), hooguit zo vaak. */
export const PAUZE = { opnieuw: 30e3, keer: 30 };
let pauzeT = 0, pauzes = 0, beurt = 0, afOnline = () => {};   // afOnline: weer afmelden bij 'internet terug'; beurt: welke import de laatste is
bezigMet(() => st.busy || !!st.imp);
const lbBoven = () => topS()?.k === 'lb', startBoven = () => topS()?.k === 'lbStart';
const vanzelf = () => verder(false);

/** Er veranderde iets zonder dat je tikte. Staat het venster er nog, dan zie je het daar (index.js, registerSheetRefresh), en hoor je het ook als je de app laat
 *  voorlezen (een fout leest hij zelf al voor). Is het dicht, dan zegt een melding het, en kan wat er nu openstaat je films of je stoel laten zien. Nooit onder je
 *  vinger: veegde je het venster net weg, dan bleef het halverwege hangen. */
function laatZien(melding = '') {
  const mijn = beurt;
  zodraLos(() => { if (mijn !== beurt) return; const was = staatVoor(); refreshSheet(); komUitslag(was); if (!melding) return; if (!lbBoven()) toast(melding); else if (!st.fout) zeg(melding) });
}

/** Vanaf de quizpagina of Instellingen: eerst de uitleg, als klein venster over die pagina. Loopt er al een import of staat er een op pauze, dan meteen die. */
function lbStart() {
  if (lbBoven() || startBoven()) return;   // twee keer getikt
  show({ ...(st.busy || st.imp ? { k: 'lb', st } : { k: 'lbStart', stoelGezien: topS()?.k === 'quizpagina' }), over: true });
}
/** De knop om je bestand te kiezen. Loopt er al een import, dan zie je die: anders koos je een bestand voor niets. */
function lbimport() { if (st.busy) return lbStart(); $('#lbfile').value = ''; $('#lbfile').click() }

async function importLetterboxd(fileList) {
  if (st.busy) { toast(t('import.bezig')); return }
  if (flags.tmdbUit) { toast(t('import.nuNiet')); return }   // noodknop: anders werd elke film een eigen film, zonder poster
  stopImport(); const mijn = beurt;
  Object.assign(st, { busy: true, done: 0, total: 0, res: null, begin: store.wisMerk() });
  // als klein venster over de pagina waar je het bestand koos (de quizpagina of Instellingen): na 'Klaar' sta je daar weer
  if (lbBoven()) drawTop(); else show({ k: 'lb', st, over: true }, { replace: startBoven() });
  // het verwerken (zip lezen, films zoeken) pas laden als iemand echt importeert
  let list = null, fout = 'geenGegevens';
  try {
    const { readFiles, collectFilms, nieuweImport } = await import('./logic.js');
    fout = 'zipLezen'; const files = await readFiles(fileList);
    fout = 'geenGegevens'; list = collectFilms(files);
    if (list && mijn === beurt) { st.imp = nieuweImport(list, st.begin); st.total = list.length }
  } catch (e) { list = null; if (e.message === 'inflate') fout = 'zipInflate' }
  if (mijn !== beurt) return;   // intussen uitgelogd, of alles gewist
  st.busy = false;
  if (list) return verder(false);
  st.fout = fout; laatZien(t('import.' + fout));   // in het venster staat waarom, met de knop voor een ander bestand
}

/** Koppelen en bewaren, of verder na een pauze. Offline (en niet zelf op Verder getikt): meteen pauzeren in plaats van een
 *  minuut proberen. Lukt het niet, dan blijft wat al bewaard is staan en gaat hij later verder waar hij was. */
async function verder(handmatig) {
  const imp = st.imp; if (st.busy || !imp) return;
  clearTimeout(pauzeT); afOnline(); if (handmatig) pauzes = 0;
  Object.assign(st, { busy: true, pauze: false, wacht: false, done: imp.klaar }); if (lbBoven()) laatZien();
  let res = null, fout = null;
  try {
    if (!handmatig && navigator.onLine === false) throw Object.assign(new Error('offline'), { onderbroken: true });
    const { importeer } = await import('./logic.js'), stap = o => { if (st.imp === imp) zetStap(Object.assign(st, o)) };
    res = await importeer(imp, () => stap({ done: st.done + 1, wacht: false }), () => stap({ wacht: true }));
  } catch (e) { fout = e }
  if (st.imp !== imp || gewistElders()) return;   // gestopt (stopImport): er is niets meer om te laten zien
  st.busy = false; let melding = '';
  if (fout?.onderbroken) {
    st.pauze = fout.films ? 'films' : 'zoeken'; afOnline = opOnline(vanzelf, { eenmalig: true });
    if (++pauzes <= PAUZE.keer) pauzeT = setTimeout(vanzelf, PAUZE.opnieuw);
    if (pauzes === 1) melding = t('import.gepauzeerd');
  } else {
    st.imp = null; st.res = res;
    if (res) melding = t(res.goud === 'gelukt' ? 'import.geimporteerdGoud' : 'import.geimporteerd', { n: res.films });
    else { console.warn('Import mislukt:', fout); st.fout = 'mislukt'; melding = t('import.mislukt') }
  }
  if (imp.klaar) { wantAllDocs(); zodraLos(render) }
  if (st.res && lbBoven()) { const mijn = beurt; st.sluit = true; await sluitStap(st); st.sluit = false; if (mijn !== beurt) return }   // eerst zie je dat het klaar is, dan de uitslag
  laatZien(melding);
}

/** Ophouden met importeren. Bij uitloggen en 'Alles wissen': anders ging een gepauzeerde import later vanzelf verder, en stonden de films er
 *  weer, of kwamen ze bij de volgende die op dit toestel inlogt. */
function stopImport() {
  clearTimeout(pauzeT); afOnline(); pauzes = 0; beurt++;
  if (st.imp) st.imp.stop = true;
  Object.assign(st, { busy: false, imp: null, pauze: false, wacht: false, fout: '' });
}
const weg = () => { stopImport(); if (lbBoven()) closeSheet() };
/** Koos je op een ander toestel (of in een ander tabblad) 'Alles wissen' nadat je hier begon? Dan ook ophouden: anders zette de import de rest van je bestand weer terug,
 *  ook op je andere toestellen. Het venster zegt waarom: hier zag je dat wissen niet. Was er al gewist vóór je begon, dan gaat de import gewoon door. → gestopt? */
function gewistElders() {
  if (!(st.busy || st.imp) || !store.gewistNa(st.begin)) return false;
  stopImport(); Object.assign(st, { res: null, fout: 'gewist' }); laatZien(t('import.gewist')); return true;
}
bijUitloggen(weg);
store.subscribe(e => { if (e.type === 'wis') weg(); else if (e.type === 'sync') gewistElders() });

registerActions({
  lbStart, lbimport,
  lbverder: () => verder(true)
}, { account: 'profiel' });
$('#lbfile').addEventListener('change', e => { const f = [...(e.target.files || [])]; if (f.length) importLetterboxd(f) });
