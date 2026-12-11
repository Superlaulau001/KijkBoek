// Basisadres voor posters en foto's van TMDB.
import { haalMetLimiet, LIMIET } from '../netwerk.js';

export const IMG='https://image.tmdb.org/t/p/';

/** Poster als bitmap (voor het deelkaartje op een canvas), of null als het niet lukt. */
export async function posterBitmap(path, size = 'w780') {
  try {
    const r = await haalMetLimiet(IMG + size + path + '?kaart=1', { mode: 'cors' }, LIMIET.plaatje);
    return r.ok ? await createImageBitmap(await r.blob()) : null;
  } catch (e) { return null }
}
