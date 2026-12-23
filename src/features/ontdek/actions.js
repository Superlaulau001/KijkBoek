// Knoppen en rollen op de nieuwe Ontdek (straat-screen.js en maker-screen.js).
import { registerActions, registerAttrs } from '../../core/actions.js';
import { registerSheet } from '../../core/router.js';
import { show, topS, registerSheetRefresh } from '../../core/sheets.js';
import { S, onRender, buildTab, markStale } from '../../core/shell.js';
import { opVoorgrond, opOnline, isVoorgrond } from '../../core/levensloop.js';
import { bijUitloggen } from '../../core/sessie.js';
import { toast } from '../../core/toast.js';
import { t } from '../../core/i18n/index.js';
import { bron } from './bron.js';
import { vergeet } from './demo/bron.js';
import { laadAlsNodig, misGing, nogWachten, probeerWeer, vergeetEcht, echtAan } from './echt-bron.js';
import { drawMaker, zetGezicht, zetPosters, zetBalk } from './maker-screen.js';
import { loopNaar, stap, gerold, vastgepakt, zetGoed, zetKijk, beginOpnieuw } from './straat-stand.js';

registerSheet('makerWeek', drawMaker, { pad: 'maker-van-de-week', onder: ['ontdek'], titel: () => bron()?.haal().week.maker.naam });
registerSheetRefresh('makerWeek', zetPosters);   // de poster van een genoemde film is binnen
registerActions({
  makerWeek: () => show({ k: 'makerWeek' }),
  geenSite: () => toast(t('ontdek.voorbeeldSite')),
  tipHuis: () => toast(t('ontdek.tipBinnenkort'))
});
registerAttrs({
  straat(b, e, i) { loopNaar(+i) },
  straatStap(b, e, n) { stap(+n) },
  agendaHuis(b, e, i) { loopNaar(+i, { boven: true }) },
  mkKijk(b, e, id) { if (bron()?.wissel?.(id)) toast(t('ontdek.voorbeeldLijst')); zetKijk() },
  gezicht(b, e, id) { const d = topS(); d.wie = d.wie === id ? '' : id; zetGezicht(d) }
}, { account: { mkKijk: 'kijklijst' } });
// rollen borrelt niet op, daarom 'capture'
const opt = { capture: true, passive: true };
document.addEventListener('scroll', e => {
  if (e.target.matches?.('.straat')) gerold(e.target);
  else if (e.target.id === 'panel' && topS()?.k === 'makerWeek') zetBalk(e.target);
}, opt);
for (const soort of ['pointerdown', 'wheel']) document.addEventListener(soort, e => { if (e.target.closest?.('.straat')) vastgepakt() }, opt);
// een verborgen tab onthoudt niet hoe ver de straat gerold was
onRender(() => { if (S.tab === 'ontdek') { zetGoed(); ververs() } });

// echte inhoud: ophalen als je Ontdek opent, als de app terugkomt en als er weer internet is. Een open makerpagina blijft staan
const teken = () => { if (S.tab === 'ontdek') buildTab('ontdek'); else markStale('ontdek') };
let weer = 0;
export async function ververs() {
  await laadAlsNodig(teken); if (!misGing()) return;
  clearTimeout(weer); weer = setTimeout(() => { if (S.tab === 'ontdek' && isVoorgrond()) ververs() }, nogWachten() + 100);   // mislukt: zolang je hier bent nog eens
}
opVoorgrond(() => { if (!echtAan()) return; probeerWeer(); teken(); if (S.tab === 'ontdek') ververs() });   // ook: het kan een nieuwe dag zijn
opOnline(() => { probeerWeer(); if (S.tab === 'ontdek') ververs() });
bijUitloggen(() => { vergeet(); vergeetEcht(); beginOpnieuw() });
