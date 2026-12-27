// Een foto van het toestel openen en er een stuk uit knippen, kleiner gemaakt (Ontdek, features/makers; je profielfoto, features/profiel). Alles gebeurt op het toestel.
// Wat er in het bestand nog meer staat, zoals waar de foto is gemaakt, gaat niet mee: we tekenen hem opnieuw.

/** Zo groot mag een plaatje hooguit zijn (de bak 'ontdek', migratie 26). */
export const MAX_BYTES = 2097152;
const KWALITEIT = [.86, .72, .55, .35];

/** Een bestand openen. → {img, url, b, h}, rechtop gedraaid; gooit een fout als het geen foto is. Klaar ermee: sluitBeeld. */
export async function openBeeld(bestand) {
  const url = URL.createObjectURL(bestand), img = new Image(); img.src = url;
  try { await img.decode(); if (!img.naturalWidth) throw new Error('leeg') } catch (e) { URL.revokeObjectURL(url); throw e }
  return { img, url, b: img.naturalWidth, h: img.naturalHeight };
}
export const sluitBeeld = beeld => { if (beeld?.url) URL.revokeObjectURL(beeld.url) };

const alsBlob = (c, soort, kwaliteit) => new Promise(klaar => c.toBlob(klaar, soort, kwaliteit));
/**
 * Het vak {x, y, b, h} (in pixels van de foto) op maat {b, h}. → {blob, url}. Webp als het toestel dat kan maken; Safari kan dat niet en geeft dan
 * stil een png terug, dus daar wordt het jpg. Groter dan max (in bytes)? Dan met minder kwaliteit.
 */
export async function knip({ img }, vak, maat, { max = MAX_BYTES } = {}) {
  const c = document.createElement('canvas'); c.width = maat.b; c.height = maat.h;
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, vak.x, vak.y, vak.b, vak.h, 0, 0, maat.b, maat.h);
  let blob = null, soort = 'image/webp';
  for (const kwaliteit of KWALITEIT) {
    blob = await alsBlob(c, soort, kwaliteit);
    if (blob?.type !== soort) { soort = 'image/jpeg'; blob = await alsBlob(c, soort, kwaliteit) }
    if (blob && blob.size <= max) break;
  }
  c.width = c.height = 0;   // een iPhone geeft het geheugen van een canvas anders pas veel later terug
  if (!blob || blob.size > max) throw new Error('knippen mislukt');
  return { blob, url: URL.createObjectURL(blob) };
}

/** Een klein plaatje als tekst (data-URL), om bij je eigen gegevens te bewaren. */
export const alsTekst = blob => new Promise((klaar, mis) => {
  const lezer = new FileReader(); lezer.onload = () => klaar(lezer.result); lezer.onerror = () => mis(lezer.error); lezer.readAsDataURL(blob);
});
