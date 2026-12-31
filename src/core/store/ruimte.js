// De opslag van het toestel is vol. Dan eerst weg wat zo weer op te halen is: je eigen films gaan altijd voor.
import { cacheKeys, cacheDel } from '../cache.js';

/** IndexedDB vol: de bewaarde posters weg. → true als er iets is weggehaald (dan is opnieuw proberen zinvol) */
export async function maakRuimte() {
  let n = 0;
  try { for (const k of await caches.keys()) if (k.startsWith('kijkboek-posters') && await caches.delete(k)) n++ } catch (e) { /* geen postercache */ }
  return n > 0;
}

/**
 * Reserve-opslag (localStorage): alles of niets. rijen: [[sleutel, tekst]]. Is hij vol, dan eerst de bewaarde filmgegevens van TMDB weg (kb-meta), dan ook de
 * lijsten van TMDB (kb-t-…), en steeds nog een keer. Lukt het dan nog niet, dan staat alles weer zoals het was: anders bleef er een film zonder zijn kijkbeurt
 * achter, die zo ook naar de server ging.
 */
export function bewaarSamen(rijen) {
  const gedaan = [];
  const zet = (k, v) => {
    const weg = [cacheKeys('kb-meta'), cacheKeys('kb-t-')].filter(l => l.length);
    for (;;) try { return localStorage.setItem(k, v) } catch (e) { if (!weg.length) throw e; weg.shift().forEach(cacheDel) }
  };
  try { for (const [k, v] of rijen) { const was = localStorage.getItem(k); zet(k, v); gedaan.push([k, was, v]) } }
  catch (e) {
    const groei = ([, was, v]) => (was ?? '').length - v.length;   // eerst wat kleiner wordt: dan past het altijd, want zo stond het er net ook
    for (const [k, was] of gedaan.sort((a, b) => groei(a) - groei(b))) if (was === null) localStorage.removeItem(k); else localStorage.setItem(k, was);
    throw e;
  }
}
