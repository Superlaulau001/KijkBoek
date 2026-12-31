// Netwerkverzoeken met een tijdslimiet. Op een telefoon kan een verzoek blijven hangen zonder ooit te lukken of te
// mislukken (de app ging even naar de achtergrond, ander netwerk, heel slechte verbinding). Zonder limiet loopt de sync
// dan nooit meer (hij wacht op dat ene antwoord), en blijven posters leeg: de TMDB-rij heeft maar een paar plekken, en
// een verzoek dat nooit eindigt, houdt zijn plek voor altijd bezet. Met een limiet mislukt zo'n verzoek gewoon na een
// tijd ('tijdelijk'), en de aanroeper probeert het later opnieuw.

/** Limieten in ms. Ruim: een gewoon antwoord duurt een fractie hiervan, ook op een trage verbinding. */
export const LIMIET = {
  tmdb: 25e3,        // een bundel van de functie tmdb (of rechtstreeks bij TMDB); daarna vanzelf opnieuw (meta.js)
  supabase: 60e3,    // inloggen, sync (een brok van 500 records omhoog), account verwijderen
  supabaseHaal: 25e3,   // iets ophalen (hooguit 1.000 rijen), of één klein ding doen waar iemand op wacht (een vriendverzoek, een groep)
  supabaseUit: 5e3,     // uitloggen op de server: op het toestel is de sessie dan al weg
  supabaseVers: 10e3,   // de sessie verversen: zolang wacht al het andere. Nog eens proberen kan: de server geeft dan dezelfde nieuwe sessie
  plaatje: 30e3,     // een poster voor de postercache of het deelkaartje
  kaartje: 120e3,    // een bioscoopkaartje (hooguit 10 MB): je opent het bij de deur van de bioscoop, en daar is het bereik vaak slecht
  quiz: 8e3,         // hoe de filmquiz ervoor staat, meedoen en afmelden: vol is vol, dus lang wachten kan niet
  quizSpel: 9e3      // een vraag, een antwoord of een uitkomst: een traag antwoord is vaak nog op tijd. Blijft het hangen, dan ging er al een tweede weg (quiz/spel.js)
};

/** Wacht op p, maar hooguit ms milliseconden (heel slecht netwerk). → de uitkomst van p, of 'te-laat'. p loopt daarna gewoon door. */
export function binnenTijd(p, ms) {
  let t;
  const klok = new Promise(res => { t = setTimeout(res, ms, 'te-laat'); if (t && t.unref) t.unref() });
  return Promise.race([Promise.resolve(p).finally(() => clearTimeout(t)), klok]);
}
/** Zegt het toestel zelf dat er geen internet is? */
export const zekerOffline = () => globalThis.navigator?.onLine === false;

/**
 * Zoals fetch(invoer, opties), maar na `ms` milliseconden wordt het verzoek afgebroken. Ook het lezen van het antwoord
 * (r.json()) valt eronder: de klok stopt pas als het verzoek mislukt, en afbreken na een volledig antwoord doet niets.
 * Te laat → een Error met name 'TimeoutError' en tijdelijk: true. Een signaal van de aanroeper (opties.signal) blijft werken.
 * haal: alleen voor de tests (anders de gewone fetch).
 */
export function haalMetLimiet(invoer, opties = {}, ms = LIMIET.supabase, haal = globalThis.fetch) {
  const ctrl = new AbortController(), eigen = opties && opties.signal;
  let teLaat = false;
  const klok = setTimeout(() => { teLaat = true; ctrl.abort() }, ms);
  klok.unref?.();   // alleen in Node (tests): houdt het proces niet wakker
  if (eigen) { if (eigen.aborted) ctrl.abort(); else eigen.addEventListener('abort', () => ctrl.abort(), { once: true }) }
  let p;
  try { p = Promise.resolve(haal(invoer, { ...opties, signal: ctrl.signal })) } catch (e) { p = Promise.reject(e) }
  return p.catch(e => {
    clearTimeout(klok);
    if (!teLaat) throw e;
    throw Object.assign(new Error('Geen antwoord binnen ' + ms + ' ms'), { name: 'TimeoutError', tijdelijk: true });
  });
}
