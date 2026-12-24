// De afbeeldingen van de echte bioscoopkaartjes: ophalen, en een adres maken om ze te tonen (blob:…). Zo'n adres houdt de afbeelding vast tot je het
// intrekt, dus dat doet elk scherm bij het sluiten (ruimOp). De afbeelding zelf blijft in het geheugen zolang de app openstaat: bij de deur van een bioscoop
// is het bereik vaak slecht. Op het toestel bewaren we ze niet; dat kan iemand zelf, met de knop om te bewaren.
import { bron } from '../quiz/bron.js';
import { kaartStand, perAccount } from './logic.js';

const gehaald = perAccount(() => new Map());   // sleutel → blob
const adressen = new Set();

/** Hoe breed de afbeelding is voor zijn hoogte (1 = vierkant), of 0 als dit geen afbeelding is die dit toestel kent. */
const vormVan = url => new Promise(klaar => {
  const i = new Image(); i.addEventListener('load', () => klaar(i.naturalWidth / i.naturalHeight || 0)); i.addEventListener('error', () => klaar(0)); i.src = url;
});
function trekIn(url) { if (adressen.delete(url)) URL.revokeObjectURL(url) }
/** Alle adressen intrekken. */
export const ruimOp = () => { for (const url of adressen) trekIn(url) };

/** De paden van de kaartjes bij dit gesprek. Weten we ze nog niet, dan vragen we ze eerst. → {paden} of {fout} */
export async function haalPaden(gesprek) {
  let p = kaartStand(gesprek).prijs; if (!p?.beelden.length) { const r = await bron().laadPrijs(gesprek); if (r.fout) return { fout: r.fout }; p = r.prijs }
  return p.beelden.length ? { paden: p.beelden.map(pad => ({ pad, sleutel: `${p.gestuurdOp} ${pad}` })) } : { fout: 'niet-gevonden' };
}
/** Eén kaartje. nog() → false als het niet meer hoeft (het scherm is intussen dicht). → {url, vorm, blob} of {fout}, of null als het niet meer hoeft */
export async function haalPlaatje({ pad, sleutel }, nog) {
  const doos = gehaald(), r = doos.has(sleutel) ? { blob: doos.get(sleutel) } : await bron().kaartje(pad);
  if (!nog()) return null;
  if (!r.blob) return { fout: r.fout };
  const url = URL.createObjectURL(r.blob); adressen.add(url); const vorm = await vormVan(url);
  if (!nog() || !vorm) { trekIn(url); return nog() ? { fout: 'onbekend' } : null }
  doos.set(sleutel, r.blob); return { url, vorm, blob: r.blob };
}
export const vergeetPlaatjes = () => { ruimOp(); gehaald.weg() };
