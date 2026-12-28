// Een lijst maken of aanpassen: wat de knoppen doen en wat er gebeurt terwijl je typt (maak-screen.js, maak-logic.js).
import { $ } from '../../core/dom.js';
import { registerActions, registerAttrs } from '../../core/actions.js';
import { show, back, topS, belowTop } from '../../core/sheets.js';
import { toast } from '../../core/toast.js';
import { t } from '../../core/i18n/index.js';
import { feedback } from '../../core/feedback/index.js';
import { zoekTitel } from '../zoeken/titels.js';
import { focusNaam, tekenMaken } from './maak-screen.js';
import { bewaarNaam, filmErop, kiesBeeld, kiesKleur, maak, volgendBeeld } from './maak-logic.js';

const desc = () => (topS()?.k === 'lmake' ? topS() : null);
const id = v => (/^\d+$/.test(v) ? +v : v);
/** Een lijst die er al is aanpassen, vanuit zijn menu. naar = 'naam': meteen typen. */
const pasAan = naar => { const d = topS(); show({ k: 'lmake', lid: d.lid, naar }, { replace: d.k === 'lijstMenu' }) };

/** 'Lijst maken', of 'Klaar' bij een lijst die er al is: daarvan is alles dan al bewaard. */
function klaar() {
  const d = desc(); if (!d) return; const veld = $('#ln'); neem(d, veld.value); clearTimeout(straks);
  if (d.lid) { if (bewaarNaam(d)) back(); else bestaatAl(); return }
  const { L, mis } = maak(d); if (mis === 'leeg') { focusNaam(); return } if (mis) { bestaatAl(); return }
  feedback('lijst-gewijzigd');
  if (d.id == null) { toast(t('lijsten.gemaakt', { naam: L.name })); back(); return }
  toast(t('lijsten.toegevoegd', { naam: L.name }));
  const onder = belowTop(); if (onder?.k === 'lpick') { onder.net = L.id; back() } else show({ k: 'lpick', id: d.id, net: L.id, over: d.over }, { replace: true });
}
function bestaatAl() { feedback('fout'); toast(t('lijsten.bestaatAl')); focusNaam() }

/* ---- typen ---- */
let straks = 0;
const neem = (d, naam) => { if (d.lid) d.naam = naam; else d.m.naam = naam };
document.addEventListener('input', e => {
  const d = desc(), v = e.target; if (!d) return;
  if (v.id === 'ln') {
    if (/[\r\n]/.test(v.value)) v.value = v.value.replace(/\s*[\r\n]+\s*/g, ' ');   // geplakt uit een andere app
    neem(d, v.value); tekenMaken(d); if (d.lid) { clearTimeout(straks); straks = setTimeout(() => bewaarNaam(d), 400) }
  } else if (v.id === 'lm-zoek') { d.q = v.value; zoekTitel(d.q, () => { if (topS() === d) tekenMaken(d) }); tekenMaken(d) }
});
document.addEventListener('keydown', e => { if (e.key !== 'Enter' || e.isComposing || !desc()) return; if (e.target.id === 'ln') { e.preventDefault(); e.target.blur() } else if (e.target.id === 'lm-zoek') e.target.blur() });

registerAttrs({
  lmaak: (b, e, v) => pasAan(v),
  lmfilm(b, e, v) { const d = desc(); if (!d) return; filmErop(d, id(v)); feedback('lijst-gewijzigd'); tekenMaken(d) },
  lmkleur(b, e, v) { const d = desc(); if (!d) return; kiesKleur(d, +v); feedback('lijst-gewijzigd'); tekenMaken(d) }
}, { account: 'lijst' });
registerActions({
  lren: () => pasAan('naam'),
  lsave: klaar,
  lmbeeld() { const d = desc(), nr = d && volgendBeeld(d); if (nr == null) return; kiesBeeld(d, nr); feedback('lijst-gewijzigd'); tekenMaken(d) },
  /** Zoeken open of dicht. Heb je nog geen enkele film om uit te kiezen, dan blijft het veld staan. */
  lmzoek() {
    const d = desc(); if (!d) return; const wis = !!(d.zoekt && d.q); d.q = ''; d.zoekt = !d.zoekt || !d.rij.length; tekenMaken(d);
    if (d.zoekt) $('#lm-zoek').focus({ preventScroll: true }); else if (wis) $('#panel .lmrij')?.scrollTo(0, 0);
  }
}, { account: 'lijst' });
