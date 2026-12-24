// Haalt de plaatjes van de zaal op. Er zijn vier sets: bij de deur (achter) en op je stoel (zit), en van allebei een voor een staand scherm (hoog).
// Een json-bestand vertelt wat er in een set zit: waar je ogen waren (oog), en per laag het vak dat hij beslaat en zijn plaatjes (h, v en d: zie shaders.js).
import { haalPlaat } from '../../../core/plaat.js';
import achter from './beelden/loges-achter.json' with { type: 'json' };
import achterhoog from './beelden/loges-achterhoog.json' with { type: 'json' };
import zit from './beelden/loges-zit.json' with { type: 'json' };
import zithoog from './beelden/loges-zithoog.json' with { type: 'json' };

export const SETS = { achter, achterhoog, zit, zithoog };
/** Welke set hoort bij deze plek ('deur', 'stoel' of 'film') op een scherm van deze vorm? */
export const setNaam = (plek, vorm) => (plek === 'deur' ? 'achter' : 'zit') + (vorm === 'hoog' ? 'hoog' : '');

/**
 * Haal een set op en zet hem op de grafische chip. meld(deel) = hoeveel er binnen is, van 0 tot 1.
 * → { oog, vak, lagen, weg() }. Mislukt er een plaatje, dan mislukt de hele set.
 */
export async function haalSet(naam, bouwer, meld = () => {}) {
  const { oog, vak, lagen, maat } = SETS[naam], alles = Object.values(maat).reduce((a, b) => a + b), klaar = {}, plaatjes = [];
  let binnen = 0;
  const weg = () => plaatjes.splice(0).forEach(p => bouwer.weg(p));
  // De naam staat voluit in het adres, met .webp: alleen dan herkent Vite de plaatjes en neemt de build ze mee.
  const uitkomst = await Promise.allSettled(Object.entries(lagen).flatMap(([laag, { vak, beelden }]) => {
    klaar[laag] = { vak, beelden: {} };
    return Object.entries(beelden).map(async ([soort, bestand]) => {
      const bitmap = await haalPlaat(new URL(`./beelden/${bestand.replace('.webp', '')}.webp`, import.meta.url).href);
      plaatjes.push(klaar[laag].beelden[soort] = bouwer.plaatje(bitmap)); bitmap.close();
      meld((binnen += maat[bestand]) / alles);
    });
  }));
  const mis = uitkomst.find(u => u.status === 'rejected');
  if (mis) { weg(); throw mis.reason }
  return { oog, vak, lagen: klaar, weg };
}
