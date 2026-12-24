// Haalt een plaatje van onze eigen site op om er in WebGL mee te tekenen (nu alleen de bioscoopzaal, een losse pagina: de app gebruikt dit niet).
// De kleuren komen er precies zo uit als ze in het bestand staan, al vermenigvuldigd met de doorzichtigheid.
import { haalMetLimiet, LIMIET } from './netwerk.js';

export async function haalPlaat(adres) {
  const r = await haalMetLimiet(adres, {}, LIMIET.plaatje);
  if (!r.ok) throw new Error(`Plaatje niet gevonden (${r.status}): ${adres}`);
  return createImageBitmap(await r.blob(), { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none' });
}
