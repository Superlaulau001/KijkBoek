// De website zelf opnieuw laden met de nieuwste versie: er staat een gerepareerde klaar (core/dicht.js), of een stuk code kwam niet aan (core/inlogcode.js).
// Alleen als de website er ook echt is, anders stond je daarna voor een lege pagina. En nooit in een kringetje.
import { cacheGet, cacheSet } from './cache.js';
import { zodraVrij } from './rust.js';

const SLEUTEL = 'kb-herladen', DAG = 24 * 3600e3;

/** Is de website te bereiken? HEAD gaat langs de service worker. Het slot van de testversie stuurt door, en ook dat is een antwoord. */
const bereikbaar = async () => { try { const r = await fetch('/', { method: 'HEAD', redirect: 'manual', cache: 'no-store' }); return r.ok || r.type === 'opaqueredirect' } catch (e) { return false } };

/** Nu opnieuw laden met de nieuwste versie. Zonder de service worker, want die geeft weer de versie die hij bewaarde; hij komt vanzelf terug. */
export async function haalNieuwste() {
  if (await bereikbaar()) try { await (await navigator.serviceWorker?.getRegistration())?.unregister() } catch (e) {}
  location.reload();
}

/** Hooguit één keer per dag om dezelfde reden. Kan de browser dat niet onthouden, dan nooit: hij bleef zich anders maar opnieuw laden. */
function magNog(reden) {
  const nu = Date.now(), kort = Object.fromEntries(Object.entries(cacheGet(SLEUTEL, {})).filter(([, at]) => Math.abs(nu - at) < DAG));
  return !(reden in kort) && cacheSet(SLEUTEL, { ...kort, [reden]: nu }) && reden in cacheGet(SLEUTEL, {});
}
/** Vanzelf opnieuw laden, zodra dat kan zonder je te storen. opties: zie zodraVrij. */
export const straksNieuwste = (reden, opties) => zodraVrij(async () => { if (await bereikbaar() && magNog(reden)) await haalNieuwste() }, opties);
