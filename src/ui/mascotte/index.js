// Mascotte: de motor-API. Wordt pas geladen als er een poppetje op het scherm komt (zie ../mascotte.js,
// dat schermen gebruiken). Elk element met data-mascotte krijgt vanzelf een poppetje en ruimt het zelf op.
import { NS } from './hulp.js';
import { zorgVoorDefs } from './rig.js';
import { Poppetje, alle, keuze } from './motor.js';
import { FIGUREN } from './figuren/index.js';
import { werk } from '../../core/meting/index.js';

const opties = el => { const d = el.dataset; return { staat: d.mascotte, actie: d.mascotteActie, kader: d.mascotteKader, klein: d.mascotteKlein == null ? undefined : d.mascotteKlein === '1', volg: d.mascotteVolg != null, label: d.mascotteLabel, figuur: d.mascotteFiguur } };
const plaats = el => el._mascotte || (zorgVoorDefs(), new Poppetje(el, opties(el)));

let gestart = false;
/** Eén keer: elk [data-mascotte] verschijnt vanaf nu vanzelf en ruimt zichzelf op. */
export function startMascottes() {
  if (gestart) return; gestart = true;
  zorgVoorDefs();
  document.querySelectorAll('[data-mascotte]').forEach(plaats);
  new MutationObserver(lijst => {
    const klaar = werk('kijker maatje');   // opstartmeting
    for (const m of lijst) {
      if (m.type === 'attributes') { const p = m.target._mascotte; if (!p) continue; if (m.attributeName === 'data-mascotte') p.zet(m.target.dataset.mascotte); else herbouw(p); continue }
      for (const n of m.removedNodes) {
        if (n.nodeType !== 1 || n.namespaceURI === NS) continue;
        n._mascotte?.stop(); n.querySelectorAll('[data-mascotte]').forEach(e => e._mascotte?.stop());
      }
      for (const n of m.addedNodes) {
        if (n.nodeType !== 1 || n.namespaceURI === NS || !n.isConnected) continue;
        if (n.matches('[data-mascotte]')) plaats(n);
        n.querySelectorAll('[data-mascotte]').forEach(plaats);
      }
    }
    klaar();
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-mascotte', 'data-mascotte-figuur'] });
}

/** Het poppetje van dit element (en plaatst hem meteen als dat nog niet gebeurd was). */
export const mascotteVan = el => (el && (el._mascotte || (el.matches?.('[data-mascotte]') ? plaats(el) : null))) || null;
/** Speel een actie bij alle poppetjes die nu in beeld zijn. */
export const speelAlle = actie => Promise.all([...alle].filter(p => p.zichtbaar).map(p => p.speel(actie)));

/* Wisselen van maatje: alleen dit toestel tekent opnieuw. De poppetjes die nu bestaan (meestal 1 tot 3) worden in
   een paar milliseconden vervangen, in dezelfde stemming, met een hupje. Geen server, geen gedeelde staat. */
function herbouw(p, hupje) {
  const staat = p.staat, houder = p.houder; p.stop();
  const nieuw = new Poppetje(houder, { ...opties(houder), staat, actie: null });
  if (hupje) nieuw.speel('wissel');
  return nieuw;
}
/** Kies het maatje voor de hele app (behalve elementen met een eigen data-mascotte-figuur). */
export function kiesFiguur(naam) {
  if (!FIGUREN[naam] || naam === keuze.figuur) return;
  keuze.figuur = naam;
  for (const p of [...alle]) if (!p.o.figuur) herbouw(p, true);
}
