// De opslag van het toestel is vol. Dan eerst de bewaarde posters weg: die zijn zo weer opgehaald, en je eigen films gaan altijd voor.
/** → true als er iets is weggehaald (dan is opnieuw proberen zinvol) */
export async function maakRuimte() {
  let n = 0;
  try { for (const k of await caches.keys()) if (k.startsWith('kijkboek-posters') && await caches.delete(k)) n++ } catch (e) { /* geen postercache */ }
  return n > 0;
}
