// De afbeeldingen van de echte bioscoopkaartjes: ophalen, en een adres maken om ze te tonen (blob:…). Zo'n adres houdt de afbeelding vast tot je het
// intrekt, dus dat doet elk scherm bij het sluiten (ruimOp). De afbeelding zelf blijft in het geheugen zolang de app openstaat: bij de deur van een bioscoop
// is het bereik vaak slecht. Op het toestel bewaren we ze niet; dat kan iemand zelf, met de knop om te bewaren.
import { prijsBron as bron } from '../quiz/bron.js';
import { perAccount, prijsBij } from './logic.js';

const gehaald = perAccount(() => new Map());   // sleutel → belofte van {blob} of {fout}; wat mislukte, gaat er weer uit
const adressen = new Set();

/** Hoe breed de afbeelding is voor zijn hoogte (1 = vierkant), of 0 als dit geen afbeelding is die dit toestel kent. */
const vormVan = url => new Promise(klaar => {
  const i = new Image(); i.addEventListener('load', () => klaar(i.naturalWidth / i.naturalHeight || 0)); i.addEventListener('error', () => klaar(0)); i.src = url;
});
function trekIn(url) { if (adressen.delete(url)) URL.revokeObjectURL(url) }
/** Alle adressen intrekken. */
export const ruimOp = () => { for (const url of adressen) trekIn(url) };

/** De paden van de kaartjes bij het nieuwste bericht. opnieuw: vraag het hoe dan ook nog eens. → {paden} of {fout} */
export async function haalPaden(gesprek, opnieuw = false) {
  const { prijs: p, fout } = await prijsBij(gesprek, { opnieuw }); if (fout) return { fout };
  return p.beelden.length ? { paden: p.beelden.map(pad => ({ pad, sleutel: `${p.gestuurdOp} ${pad}` })) } : { fout: 'niet-gevonden' };
}
/** De afbeelding zelf. Gaat het scherm dicht, dan komt hij toch binnen: met weinig bereik was wat er al was anders voor niets. */
function haalBlob({ pad, sleutel }) {
  const doos = gehaald(); if (doos.has(sleutel)) return doos.get(sleutel);
  const r = bron().kaartje(pad); doos.set(sleutel, r); r.then(x => { if (!x.blob) doos.delete(sleutel) }); return r;
}
/** Eén kaartje. nog() → false als het niet meer hoeft (het scherm is intussen dicht). → {url, vorm, blob} of {fout}, of null als het niet meer hoeft */
export async function haalPlaatje(b, nog) {
  const doos = gehaald(), { blob, fout } = await haalBlob(b); if (!nog()) return null;
  if (!blob) return { fout };
  const url = URL.createObjectURL(blob); adressen.add(url); const vorm = await vormVan(url);
  if (nog() && vorm) return { url, vorm, blob };
  trekIn(url); if (vorm) return null;
  doos.delete(b.sleutel); return nog() ? { fout: 'onbekend' } : null;
}
export const vergeetPlaatjes = () => { ruimOp(); gehaald.weg() };
