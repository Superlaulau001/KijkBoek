// Een nieuwe lijst maken en de naam van een lijst wijzigen: wat de knoppen doen en wat er gebeurt terwijl je typt (maak-screen.js, maak-logic.js).
import { $ } from '../../core/dom.js';
import { registerActions, registerAttrs } from '../../core/actions.js';
import { show, back, sluit, topS, belowTop, onShow, onSheetClose } from '../../core/sheets.js';
import { toast } from '../../core/toast.js';
import { t } from '../../core/i18n/index.js';
import { isNative } from '../../core/platform.js';
import { feedback } from '../../core/feedback/index.js';
import { registerErbij } from './erbij-actions.js';
import { focusNaam, maakPlek, tekenMaken, zetNaam } from './maak-screen.js';
import { inList } from './logic.js';
import { bewaarNaam, eraf, erbij, maak } from './maak-logic.js';

const desc = k => (topS()?.k === k ? topS() : null);
function bestaatAl() { feedback('fout'); toast(t('lijsten.bestaatAl')); focusNaam() }

/* ---- een nieuwe lijst ---- */
registerErbij('lmake', { teken: tekenMaken, zet(d, id) { erbij(d, id); tekenMaken(d) } });
registerAttrs({ lmweg(b, e, v) { const d = desc('lmake'); if (!d) return; eraf(d, v); feedback('lijst-gewijzigd'); tekenMaken(d) } }, { account: 'lijst' });
function klaar() {
  const d = desc('lmake'); if (!d) return; d.m.naam = $('#ln').value;
  const { L, mis } = maak(d); if (mis === 'leeg') { focusNaam(); return } if (mis) { bestaatAl(); return }
  feedback('lijst-gewijzigd'); toast(t(d.id != null && inList(L, d.id) ? 'lijsten.toegevoegd' : 'lijsten.gemaakt', { naam: L.name }));   // haalde je de film er weer uit, dan is hij niet toegevoegd
  if (d.id == null) { back(); return }
  if (belowTop()?.k === 'lpick') back(); else show({ k: 'lpick', id: d.id, over: d.over }, { replace: true });
}
if (!isNative()) document.addEventListener('focusin', e => { if (e.target.id === 'lerbij' && desc('lmake')) setTimeout(maakPlek, 380) });   // dan staat het toetsenbord er. In de app doet core/toetsenbord.js het meteen

/* ---- de naam van een lijst die er al is: wat je typt is meteen bewaard ---- */
let straks = 0, getypt = null;   // getypt: het venster met een naam die nog niet bewaard is (of niet kan)
/** Wat je typte is nu de naam. Hierna telt het niet meer: hernoem je de lijst daarna op een ander toestel, dan blijft dat zo. → false: die naam heb je al */
function bewaarGetypt(d) { clearTimeout(straks); const goed = bewaarNaam(d); d.getypt = !goed; getypt = goed ? null : d; return goed }
function naamKlaar() { const d = desc('lijstNaam'); if (!d) return; d.naam = $('#ln').value; if (bewaarGetypt(d)) { feedback('lijst-gewijzigd'); sluit() } else bestaatAl() }
/** Het venster gaat dicht zonder 'Klaar' (ernaast getikt, weggeveegd, het kruisje): dan meteen bewaren, voordat de pagina eronder weer getekend wordt. Kan die naam niet, dan zeggen we dat. */
function naamWeg() { const d = getypt; if (!d) return; if (!bewaarGetypt(d)) toast(t('lijsten.bestaatAl')); getypt = null }
onShow(naamWeg); onSheetClose(naamWeg);

document.addEventListener('input', e => {
  const v = e.target; if (v.id !== 'ln') return; const nieuw = desc('lmake'), d = nieuw || desc('lijstNaam'); if (!d) return;
  const naam = v.value.replace(/\s*[\r\n]+\s*/g, ' '); zetNaam(naam);   // regels kunnen meekomen als je plakt uit een andere app
  if (nieuw) { d.m.naam = naam; return }
  d.naam = naam; d.getypt = true; getypt = d; clearTimeout(straks); straks = setTimeout(() => bewaarGetypt(d), 400);
});
document.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.isComposing || e.target.id !== 'ln') return; e.preventDefault(); if (desc('lijstNaam')) naamKlaar(); else $('#lerbij')?.focus({ preventScroll: true }) });

registerActions({ lsave: klaar, lnaamKlaar: naamKlaar, lren: () => show({ k: 'lijstNaam', lid: topS().lid, over: true }, { replace: true }) }, { account: 'lijst' });
