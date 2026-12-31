// De leden van een groep: iemand zoeken, en als beheerder iemand uit de groep halen of ook beheerder maken. Alles gaat via bron().
import { registerActions, registerAttrs, zeker } from '../../core/actions.js';
import { belowTop, keepTop, show, sluit, topS } from '../../core/sheets.js';
import { toast } from '../../core/toast.js';
import { feedback } from '../../core/feedback/index.js';
import { t } from '../../core/i18n/index.js';
import { $ } from '../../core/dom.js';
import { bron, opWijziging } from '../vrienden/bron.js';
import { mis } from './actions.js';
import { zetLeden } from './leden-screen.js';

const open = k => { const d = topS(); return d?.k === k ? d : null };
const lidVan = d => bron().groep(d.id).groep?.leden.find(p => p.id === d.lid);
const rijen = () => [...$('#panel').querySelectorAll('[data-groep-lid]')];
const inBeeld = e => { const r = e.getBoundingClientRect(), p = $('#panel').getBoundingClientRect(); return r.top >= p.top && r.bottom <= p.bottom };

/** Wie je uit de groep haalt, staat daarna niet meer in de lijst; wie je beheerder maakt, staat bovenaan. Kwam je hier met VoiceOver of het toetsenbord en zie
 *  je die persoon niet meer, dan ga je verder bij wie er nu op die plek staat, of bij de terugknop als de lijst leeg is (je zocht op die naam). */
function verderOpPlek(d) {
  const onder = belowTop(), terug = onder?.focus; if (!terug) return;
  onder.focus = () => {
    if (terug() && inBeeld(document.activeElement)) return;
    const l = rijen(); (l[Math.min(d.plek, l.length - 1)] || $('#panel .kopbalk button'))?.focus({ preventScroll: true });
  };
}
/** Eerste tik: de uitleg. Tweede tik: echt doen. Pas als de server ja zei verandert de lijst; lukt het niet, dan blijft het venster staan en kun je het nog eens
 *  proberen. Ging die persoon intussen zelf weg, dan zeggen we dat, en valt er niets meer te proberen. soort = 'weg' of 'beheerder' (zie leden-screen.js). */
async function doeMet(soort, werk) {
  const d = open('groepLid'); if (!d || d.bezig) return;
  if (!zeker(d, 'zeker', soort)) { keepTop(); return }
  d.bezig = true; keepTop();
  const r = await werk(d.id, d.lid), alWeg = r.fout === 'niet-gevonden' && !!bron().groep(d.id).groep && !lidVan(d); d.bezig = false;
  if (r.fout && !alWeg) { if (topS() === d) keepTop(); return mis(r.fout) }
  feedback(alWeg ? 'fout' : 'gelukt'); toast(t(`groepen.lid.${alWeg ? 'isWeg' : soort + 'Klaar'}`, { naam: d.naam }));
  if (topS() === d) { verderOpPlek(d); sluit() }
}

// In het echt verandert de groep ook door een ander: dan klopt wat je ziet meteen. Het venster van één lid wacht zolang jouw eigen tik loopt.
opWijziging(wat => {
  const d = topS(); if (wat || !d || bron().voorbeeld) return;
  if (d.k === 'groepLeden') zetLeden(d); else if (d.k === 'groepLid' && !d.bezig) keepTop();
});

registerActions({
  groepLeden() { const d = open('groepMenu'); if (d) show({ k: 'groepLeden', id: d.id }) },
  lidWeg: () => doeMet('weg', (id, lid) => bron().haalWeg(id, lid)),
  lidBeheerder: () => doeMet('beheerder', (id, lid) => bron().maakBeheerder(id, lid))
}, { account: 'vrienden', wacht: ['lidWeg', 'lidBeheerder'] });
registerAttrs({
  /** Een beheerder tikt op iemand: een klein venster over de lijst heen. Veeg je het weg, dan sta je weer waar je was. */
  groepLid(b, e, v) {
    const d = open('groepLeden'), p = d && lidVan({ id: d.id, lid: v });
    if (p) show({ k: 'groepLid', id: d.id, lid: v, naam: p.naam, plek: rijen().indexOf(b), over: true });
  }
}, { account: 'vrienden' });

document.addEventListener('input', e => { const d = open('groepLeden'); if (d && e.target?.id === 'gl-zoek') { d.q = e.target.value; zetLeden(d) } });
