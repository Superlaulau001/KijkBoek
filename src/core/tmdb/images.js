// Basisadres voor posters en foto's van TMDB.
export const IMG='https://image.tmdb.org/t/p/';

/** Poster als bitmap (voor het deelkaartje op een canvas), of null als het niet lukt. */
export async function posterBitmap(path, size = 'w780') {
  try {
    const r = await fetch(IMG + size + path + '?kaart=1', { mode: 'cors' });
    return r.ok ? await createImageBitmap(await r.blob()) : null;
  } catch (e) { return null }
}
