// Welke films er op Start staan (puur, los te testen).
/** Bovenaan: één grote, vier kleine ernaast en twee rijen van drie. */
export const POPULAIR = 11;
/** De eerste n populaire films die niet al ergens anders op Start staan. */
export function kiesPopulair(items, alGetoond, n = POPULAIR) { const ids = new Set(alGetoond.map(x => String(x.id))); return items.filter(x => !ids.has(String(x.id))).slice(0, n) }

/** Schuifrijen: hoeveel films er eerst staan, en hoe vaak er een portie bij komt als je aan het einde verder veegt. */
export const RIJ = { eerst: { laatst: 12, omdat: 12, fresh: 15, cinema: 15, soon: 15 }, keer: 4 };
/** Hoeveel films een rij laat zien nadat hij `keer` keer is aangevuld (nooit vaker dan RIJ.keer). */
export const hoeveel = (soort, keer = 0) => RIJ.eerst[soort] * (1 + Math.min(keer, RIJ.keer));
/** Een nieuwe pagina films achter de lijst, zonder dubbele. */
export function voegToe(items, erbij) { const ids = new Set(items.map(x => String(x.id))); return [...items, ...erbij.filter(x => !ids.has(String(x.id)) && ids.add(String(x.id)))] }
/** 'Binnenkort' op datum, maar wat al in beeld staat (tot en met de film met id `laatste`) blijft op zijn plek. */
export function opDatum(items, laatste) {
  const n = items.findIndex(x => x.id === laatste) + 1;
  return [...items.slice(0, n), ...items.slice(n).sort((a, b) => a.d.localeCompare(b.d))];
}
