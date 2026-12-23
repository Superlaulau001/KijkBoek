// 'Vorige vellen': de vellen vóór dat van deze week onder elkaar, nieuwste eerst. Een zegel werkt hier hetzelfde als op Start.
// Een vel wordt pas opgehaald als het in beeld komt. Tot dan staan er lege plekken in dezelfde maat, dus er verspringt niets.
import { $ } from '../../core/dom.js';
import { t } from '../../core/i18n/index.js';
import { registerSheet } from '../../core/router.js';
import { onSheetClose, registerSheetRefresh, show, topS } from '../../core/sheets.js';
import { kalenderWeek, weekNr } from '../../core/tijd.js';
import { openScherm } from '../../ui/scherm.js';
import { velHtml, zetZegels } from './vel.js';
import { TERUG, haalVel, probeerWeer, velKan, velVan } from './vellen.js';

const SOORT = 'vellen';
let kijker = null;   // ziet welke vellen in beeld komen
const vellen = () => [...document.querySelectorAll('#panel .vel')];
const vel = week => { const naam = t('start.week', { n: kalenderWeek(week) }); return velHtml(naam, `<h2>${naam}</h2>`, '') };

/** desc = {weken: de vellen op dit scherm, gezien: de weken die in beeld zijn geweest}. Blijft bewaard als je een film opent en teruggaat. */
const nieuw = () => ({ k: SOORT, weken: Array.from({ length: TERUG }, (_, i) => weekNr() - 1 - i), gezien: new Set() });
export function openVorige() { probeerWeer(); show(nieuw()) }

function teken(desc) {
  openScherm({ titel: t('start.vorige') }, desc.weken.map(vel).join('') + `<p class="empty">${t('start.andereVellen')}</p>`);
  bij(desc);
  const els = vellen(); kijker?.disconnect();
  kijker = new IntersectionObserver(es => {
    if (topS() !== desc) return;   // er kwam net een ander scherm overheen
    for (const e of es) if (e.isIntersecting) { desc.gezien.add(desc.weken[els.indexOf(e.target)]); kijker.unobserve(e.target) }
    bij(desc);
  }, { root: $('#panel'), rootMargin: '200px 0px' });
  els.forEach(el => kijker.observe(el));
}

/** De zegels erin zetten of bijwerken, en ophalen wat er nog ontbreekt. Een vel dat nu niet kan komen, staat er niet; dan zegt een zin onderaan dat er meer zijn. */
function bij(desc) {
  let mis = false;
  vellen().forEach((el, i) => {
    const week = desc.weken[i], gezien = desc.gezien.has(week); if (gezien) haalVel(week);
    const kan = velKan(week); el.hidden = !kan; mis ||= !kan;
    if (kan) zetZegels($('.velrij', el), gezien ? velVan(week) : { films: [], laadt: true });
  });
  $('#panel .empty').hidden = !mis;
}

registerSheet(SOORT, teken, { pad: 'vellen', van: nieuw, titel: () => t('start.vorige') }); registerSheetRefresh(SOORT, bij);
onSheetClose(() => kijker?.disconnect());
