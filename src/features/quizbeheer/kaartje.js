// Een schermafbeelding van een bioscoopkaartje klaarmaken om te sturen. De code erop moet te scannen blijven, dus hij blijft op volle maat. We tekenen hem
// wel opnieuw: wat er nog meer in het bestand staat (waar de foto gemaakt is, met welk toestel) gaat zo niet mee. Alles gebeurt op het toestel.
import { openBeeld, sluitBeeld } from '../../core/beeld.js';
import { haalKaartje } from '../../core/gedeeld/quiz.js';
import { MAX_BYTES } from '../../core/gedeeld/quizbeheer.js';

/** Boven zoveel beeldpunten geeft een iPhone een leeg canvas terug. Een schermafbeelding heeft er ongeveer 4 miljoen. */
export const MAX_PUNTEN = 16_000_000;
const KWALITEIT = [.95, .88, .75];
const alsBlob = (c, soort, k) => new Promise(klaar => c.toBlob(klaar, soort, k));
/** De maat waarop we hem bewaren: zijn eigen maat, of net iets kleiner als hij niet op een canvas past. */
export function maatVan(b, h) {
  const deel = Math.min(1, Math.sqrt(MAX_PUNTEN / (b * h))), op = n => Math.max(1, Math.floor(n * deel)); return { b: op(b), h: op(h) };
}

/** bestand → {blob, url, b, h}. Gooit een fout met de sleutel 'geen-foto' of 'te-groot'. Klaar ermee: sluitBeeld. */
export async function maakKaartje(bestand) {
  let beeld; try { beeld = await openBeeld(bestand) } catch { throw new Error('geen-foto') }
  const maat = maatVan(beeld.b, beeld.h), c = document.createElement('canvas'); c.width = maat.b; c.height = maat.h;
  try {
    const x = c.getContext('2d'); x.fillStyle = 'white'; x.fillRect(0, 0, maat.b, maat.h);
    x.imageSmoothingQuality = 'high'; x.drawImage(beeld.img, 0, 0, maat.b, maat.h);
    // een schermafbeelding is een png en blijft dat: scherpe randen. Een foto, of een png die niet past, wordt jpg.
    let blob = bestand.type === 'image/png' ? await alsBlob(c, 'image/png') : null;
    for (const k of KWALITEIT) if (!blob || blob.size > MAX_BYTES) blob = await alsBlob(c, 'image/jpeg', k);
    if (!blob) throw new Error('geen-foto'); if (blob.size > MAX_BYTES) throw new Error('te-groot');
    return { blob, url: URL.createObjectURL(blob), ...maat };
  } finally { sluitBeeld(beeld); c.width = c.height = 0 }   // een iPhone geeft het geheugen van een canvas anders pas veel later terug
}

// ---------- wat er al verstuurd is ----------
/** pad → een adres van het plaatje, of '' zolang het nog onderweg is. De bak is besloten, dus het komt langs de app en staat alleen in het geheugen. */
const plaatjes = new Map(); let nieuws = () => {};
export const opPlaatje = fn => { nieuws = fn };
export function plaatje(pad) {
  if (!plaatjes.has(pad)) {
    plaatjes.set(pad, '');
    haalKaartje(pad).then(r => {
      if (!plaatjes.has(pad)) return;   // intussen uitgelogd
      if (r.ok) { plaatjes.set(pad, URL.createObjectURL(r.blob)); nieuws() } else plaatjes.delete(pad);
    });
  }
  return plaatjes.get(pad);
}
export function vergeetPlaatjes() { for (const url of plaatjes.values()) if (url) URL.revokeObjectURL(url); plaatjes.clear() }
