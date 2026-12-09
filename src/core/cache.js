// Kleine caches en toestel-instellingen in localStorage (kb-*-sleutels), voor features.
// Hier staan GEEN eigen gegevens van de gebruiker (die gaan via core/store, met sync),
// alleen dingen die per toestel mogen verschillen: TMDB-lijsten van de week, zoek-id's,
// laatst gekozen filter, enzovoort. Fouten (opslag vol, privémodus) worden stil genegeerd.

/** JSON-waarde lezen; geeft `def` bij ontbreken of fout. */
export function cacheGet(key, def = null) {
  try { const v = JSON.parse(localStorage.getItem(key)); return v ?? def } catch (e) { return def }
}

/** JSON-waarde bewaren. Geeft false als het niet lukte. */
export function cacheSet(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true } catch (e) { return false }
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
