// De gouden stoel: wie in één keer minstens 50 films importeert die hij echt zag, zit in elke groep op een gouden stoel (docs/plan-quiz.md). De server beslist
// (migratie 37). De app onthoudt alleen hoeveel herkende films er in je grootste import stonden, in de voorkeur import = {films, op}.
// Los van logic.js: dat bestand laadt pas als iemand echt importeert, en dit gebruiken ook Instellingen en de zaal.
import { flags } from '../../flags.js';
import { store } from '../../core/store/index.js';

/** Zoveel films zijn er nodig. De server heeft dezelfde grens (intern.goud_min; test/goud.test.js bewaakt dat ze gelijk zijn). */
export const GOUD_MIN = 50;

/** Telt deze film mee? Gezien, en herkend: een film die je zelf toevoegde kan iedereen verzinnen. */
const telt = d => !!d && !d.custom && d.logs.length > 0;
/** Hoeveel van deze films (sleutels) tellen er mee? Elke film één keer. */
export const telHerkend = sleutels => [...new Set(sleutels)].filter(k => telt(store.films.get(k))).length;

const onthouden = () => store.prefs.get('import')?.films || 0, onthoud = films => store.prefs.set('import', { films, op: new Date().toISOString() });
/** Staan er genoeg films in je account? Stopt met tellen zodra het er genoeg zijn. */
function genoegFilms() { let n = 0; for (const d of store.films.cache.values()) if (telt(d) && ++n >= GOUD_MIN) return true; return false }
/** Heb je een gouden stoel? Net als op de server: eenmaal goud blijft goud, ook als je daarna films weghaalt. Alleen met 'Alles wissen' gaat hij weg. Dat aantal staat er
 *  pas als er op dat moment genoeg films in je account stonden (onthoudImport). */
export const heeftGoud = () => onthouden() >= GOUD_MIN;

/** Zijn er groepen om die stoel in te zien? Zo niet, dan zwijgen we erover. De server bewaart hem wel. */
const metGroepen = () => flags.vriendenDemo || (flags.vrienden && flags.chat && flags.groepen);

/** Wat we vóór het importeren over de stoel zeggen: 'vooraf' (wat je ervoor krijgt), 'eerder' (ook dat je een oud bestand nog eens kunt inlezen) of ''.
 *  Eerder: je hebt al genoeg films, dus misschien importeerde je ze voordat de app het aantal onthield. */
export const goudVooraf = () => (!flags.goud || !metGroepen() || onthouden() >= GOUD_MIN ? '' : genoegFilms() ? 'eerder' : 'vooraf');

/** Na een geslaagde import. n = zoveel herkende films stonden er in het bestand, ook die er al waren. Het hoogste aantal blijft staan. Een getal onder
 *  de grens onthouden we niet: het levert niets op, en een toestel dat je vorige import nog niet kent, zou er je stoel mee kunnen weghalen.
 *  → wat we erover zeggen: 'gelukt', 'te-weinig' of '' (vlag uit, geen groepen, geen geziene films, niet bewaard, of je had de stoel al) */
export async function onthoudImport(n) {
  if (!flags.goud) return '';
  if (n >= GOUD_MIN) {
    const meest = Math.max(n, onthouden());   // ook als het niets hoger is: ging de app de vorige keer te vroeg dicht, dan krijgt de server het zo alsnog
    await onthoud(meest).catch(e => console.warn('Import onthouden mislukt:', e));
    // De server telt je films op het moment dat dit getal binnenkomt. Liep er net een sync, dan kan het getal er eerder zijn dan de films, en telt hij er te
    // weinig. Dus zodra alles verstuurd is nog een keer. Niet als er intussen iets anders staat: dan is er iemand anders ingelogd, of is alles gewist.
    store.syncNu().then(() => onthouden() === meest && onthoud(meest)).catch(() => {});
  }
  if (!metGroepen()) return '';
  if (onthouden() >= GOUD_MIN) return n >= GOUD_MIN ? 'gelukt' : '';
  return n > 0 && n < GOUD_MIN ? 'te-weinig' : '';
}
