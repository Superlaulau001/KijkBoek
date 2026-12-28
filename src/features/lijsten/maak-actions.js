// Een nieuwe lijst maken en de naam van een lijst wijzigen: wat de knoppen doen en wat er gebeurt terwijl je typt (maak-screen.js, maak-logic.js).
import { $ } from '../../core/dom.js';
import { registerActions, registerAttrs } from '../../core/actions.js';
import { show, back, sluit, topS, belowTop } from '../../core/sheets.js';
import { toast } from '../../core/toast.js';
import { t } from '../../core/i18n/index.js';
import { feedback } from '../../core/feedback/index.js';
import { registerErbij } from './erbij-actions.js';
import { focusNaam, maakPlek, tekenMaken, zetNaam } from './maak-screen.js';
import { bewaarNaam, eraf, erbij, maak } from './maak-logic.js';

const desc = k => (topS()?.k === k ? topS() : null);
function bestaatAl() { feedback('fout'); toast(t('lijsten.bestaatAl')); focusNaam() }

/* ---- een nieuwe lijst ---- */
registerErbij('lmake', { teken: tekenMaken, zet(d, id) { erbij(d, id); tekenMaken(d) } });
registerAttrs({ lmweg(b, e, v) { const d = desc('lmake'); if (!d) return; eraf(d, v); feedback('lijst-gewijzigd'); tekenMaken(d) } }, { account: 'lijst' });
function klaar() {
  const d = desc('lmake'); if (!d) return; d.m.naam = $('#ln').value;
  const { L, mis } = maak(d); if (mis === 'leeg') { focusNaam(); return } if (mis) { bestaatAl(); return }
  feedback('lijst-gewijzigd');
  if (d.id == null) { toast(t('lijsten.gemaakt', { naam: L.name })); back(); return }
  toast(t('lijsten.toegevoegd', { naam: L.name }));
  const onder = belowTop(); if (onder?.k === 'lpick') { onder.net = L.id; back() } else show({ k: 'lpick', id: d.id, net: L.id, over: d.over }, { replace: true });
}
document.addEventListener('focusin', e => { if (e.target.id === 'lerbij' && desc('lmake')) setTimeout(maakPlek, 380) });   // dan staat het toetsenbord er

/* ---- de naam van een lijst die er al is: wat je typt is meteen bewaard ---- */
let straks = 0;
function naamKlaar() { const d = desc('lijstNaam'); if (!d) return; clearTimeout(straks); d.naam = $('#ln').value; if (bewaarNaam(d)) { feedback('lijst-gewijzigd'); sluit() } else bestaatAl() }

document.addEventListener('input', e => {
  const v = e.target; if (v.id !== 'ln') return; const nieuw = desc('lmake'), d = nieuw || desc('lijstNaam'); if (!d) return;
  const naam = v.value.replace(/\s*[\r\n]+\s*/g, ' '); zetNaam(naam);   // regels kunnen meekomen als je plakt uit een andere app
  if (nieuw) { d.m.naam = naam; return }
  d.naam = naam; clearTimeout(straks); straks = setTimeout(() => bewaarNaam(d), 400);
});
document.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.isComposing || e.target.id !== 'ln') return; e.preventDefault(); if (desc('lijstNaam')) naamKlaar(); else $('#lerbij')?.focus({ preventScroll: true }) });

registerActions({ lsave: klaar, lnaamKlaar: naamKlaar, lren: () => show({ k: 'lijstNaam', lid: topS().lid, over: true }, { replace: true }) }, { account: 'lijst' });
