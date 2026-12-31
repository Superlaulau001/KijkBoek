// Knoppen en rollen op de nieuwe Ontdek (straat-screen.js en maker-screen.js).
import { registerActions, registerAttrs } from '../../core/actions.js';
import { registerSheet } from '../../core/router.js';
import { show, topS, keepTop, registerSheetRefresh } from '../../core/sheets.js';
import { S, onRender, render, markStale } from '../../core/shell.js';
import { isGroot } from '../../core/groot.js';
import { opVoorgrond, opOnline, isVoorgrond } from '../../core/levensloop.js';
import { bijUitloggen } from '../../core/sessie.js';
import { isDicht } from '../../core/dicht.js';
import { opRustigMoment } from '../../core/rust.js';
import { zodraLos } from '../../core/vinger.js';
import { toast } from '../../core/toast.js';
import { t } from '../../core/i18n/index.js';
import { onthoudTeken } from '../../ui/beweeg/teken.js';
import { bron, laad, opnieuwOver, probeerWeer, teZien, vanInternet } from './bron.js';
import { vergeet } from './demo/bron.js';
import { vergeetEcht } from './echt-bron.js';
import { drawMaker, zetPosters, zetBalk } from './maker-screen.js';
import { zetGezicht } from './crew.js';
import { klap } from './banen.js';
import { loopNaar, stap, gerold, vastgepakt, zetGoed, zetKijk, beginOpnieuw } from './straat-stand.js';

registerSheet('makerWeek', drawMaker, { pad: 'maker-van-de-week', onder: ['ontdek'], titel: () => bron()?.haal().week.maker.naam });
registerSheetRefresh('makerWeek', zetPosters);   // de poster van een genoemde film is binnen
registerActions({
  makerWeek: () => show({ k: 'makerWeek' }),
  geenSite: () => toast(t('ontdek.voorbeeldSite')),
  ontdekWeer: () => { probeerWeer(); teken(); ververs() },
  tipHuis: () => toast(t('ontdek.tipBinnenkort'))
});
registerAttrs({
  straat(b, e, i) { loopNaar(+i) },
  straatStap(b, e, n) { stap(+n) },
  agendaHuis(b, e, i) { loopNaar(+i, { boven: true }) },
  mkKijk(b, e, id) { const erna = onthoudTeken(b); if (bron()?.wissel?.(id)) toast(t('ontdek.voorbeeldLijst')); zetKijk(); erna(b) },
  baan(b, e, id) { klap(id) },
  gezicht(b, e, id) { const wie = b.getAttribute('aria-pressed') === 'true' ? '' : id; if (b.closest('#panel')) topS().wie = wie; zetGezicht(b.closest('.mkmee'), wie) }
}, { account: { mkKijk: 'kijklijst' } });
// rollen borrelt niet op, daarom 'capture'
const opt = { capture: true, passive: true };
document.addEventListener('scroll', e => {
  if (e.target.matches?.('.straat')) gerold(e.target);
  else if (e.target.id === 'panel' && topS()?.k === 'makerWeek') zetBalk(e.target);
}, opt);
const opStraat = e => e.target.closest?.('.straat');
document.addEventListener('pointerdown', e => { if (opStraat(e)) vastgepakt() }, opt);
document.addEventListener('wheel', e => { if (opStraat(e) && (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY))) vastgepakt() }, opt);   // naar beneden rollen telt niet
// breed scherm: met Tab langs de deuren lopen kiest nog niets (Enter wel), en maak je het venster breder, dan blijf je bij hetzelfde huis
document.addEventListener('focusin', e => { if (isGroot() && opStraat(e) && e.target.matches(':focus-visible')) vastgepakt(false) });
window.addEventListener('resize', () => { if (isGroot() && S.tab === 'ontdek') zetGoed() });
// een verborgen tab onthoudt niet hoe ver de straat gerold was
onRender(() => { if (S.tab === 'ontdek') { zetGoed(); ververs() } else kijkOfErMakersZijn() });

// wat van internet komt: ophalen als je Ontdek opent, als de app terugkomt en als er weer internet is. Een open makerpagina blijft staan
// (alleen niet als hij nog leeg was: je kwam binnen via de link ernaartoe, en ziet dan wacht.js)
const hertekenen = () => { render(false); if (topS()?.k === 'makerWeek' && topS().wacht) keepTop() };
const teken = () => { markStale('ontdek'); zodraLos(hertekenen) };   // ook het menu: de knop van Ontdek kan erbij komen of weggaan
let weer = 0, gepland = false;
export async function ververs() {
  await laad(teken); const ms = opnieuwOver(); if (!ms) return;
  clearTimeout(weer); weer = setTimeout(() => { if (S.tab === 'ontdek' && isVoorgrond()) ververs() }, ms);   // mislukt: zolang je hier bent nog eens
}
/** Is de tab er niet omdat er te weinig makers waren, dan kan dat intussen anders zijn. Op een rustig moment, en hooguit eens per 10 minuten (echt-bron.js). */
function kijkOfErMakersZijn() {
  if (gepland || teZien() || !vanInternet()) return;
  gepland = true; opRustigMoment(() => { gepland = false; return ververs() });
}
opVoorgrond(() => { if (vanInternet() && !isDicht()) { probeerWeer(); teken() } });   // ook: het kan een nieuwe dag zijn. Het tekenen haalt zo nodig op (onRender hierboven)
opOnline(() => { probeerWeer(); if (S.tab === 'ontdek' && !isDicht()) ververs() });   // isDicht: met de noodknop aan is de app niet opgestart, dan niets tekenen of vragen
bijUitloggen(() => { vergeet(); vergeetEcht(); beginOpnieuw() });
