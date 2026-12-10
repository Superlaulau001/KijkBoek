// Kleine caches en toestel-instellingen in localStorage (kb-*-sleutels), voor features.
// Hier staan GEEN eigen gegevens van de gebruiker (die gaan via core/store, met sync),
// alleen dingen die per toestel mogen verschillen: TMDB-lijsten van de week, zoek-id's,
// laatst gekozen filter, enzovoort. Fouten (opslag vol, privémodus) worden stil genegeerd.

/** JSON-waarde lezen; geeft `def` bij ontbreken of fout. */
export function cacheGet(key, def = null) {
  try { const v = JSON.parse(localStorage.getItem(key)); return v ?? def } catch (e) { return def }
}

/** Opslag vol: de oudste helft van de TMDB-caches (kb-t-…, met ophaaldatum `at`) weg; die zijn opnieuw op te halen.
 *  Geeft false als er niets weg kon. Andere sleutels (instellingen, keuzes) blijven altijd staan. */
function maakRuimte() {
  const l = cacheKeys('kb-t-').map(k => [k, +(cacheGet(k) || {}).at || 0]).sort((a, b) => a[1] - b[1]);
  l.slice(0, Math.ceil(l.length / 2)).forEach(([k]) => cacheDel(k));
  return l.length > 0;
}

/** JSON-waarde bewaren. Geeft false als het niet lukte (ook niet na ruimte maken). */
export function cacheSet(key, value) {
  let s; try { s = JSON.stringify(value) } catch (e) { return false }
  try { localStorage.setItem(key, s); return true } catch (e) { if (!maakRuimte()) return false }
  try { localStorage.setItem(key, s); return true } catch (e) { return false }
}

/** Ruwe tekst lezen (voor oude sleutels die geen JSON zijn). */
export function cacheRaw(key) {
  try { return localStorage.getItem(key) } catch (e) { return null }
}

/** Ruwe tekst bewaren. */
export function cacheSetRaw(key, value) {
  try { localStorage.setItem(key, String(value)); return true } catch (e) { return false }
}

export function cacheDel(key) {
  try { localStorage.removeItem(key) } catch (e) {}
}

/** Alle sleutels die met `prefix` beginnen. */
export function cacheKeys(prefix) {
  try { const l = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(prefix)) l.push(k) } return l } catch (e) { return [] }
}
