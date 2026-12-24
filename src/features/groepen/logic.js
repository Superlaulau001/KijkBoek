// Groepen: wie waar zit in de zaal. Puur rekenwerk, zonder gegevens op te halen.

const rang = s => (s.prive ? 2 : s.film ? 0 : 1);
/**
 * De zaal van een groep. Wie het laatst een film keek, zit vooraan (zelfde moment: op naam); daarna wie nog niets logde, en als
 * laatste mensen met een privé profiel. leden = [Persoon], laatsteVan(persoon) → zijn laatste film (Activiteit) of null.
 * → [Stoel] = [{wie, film, prive}]
 */
export const zaalVan = (leden, laatsteVan) => leden
  .map(wie => { const prive = !!wie.prive && !wie.jij; return { wie, prive, film: prive ? null : laatsteVan(wie) || null } })
  .sort((a, b) => rang(a) - rang(b) || (b.film?.moment || 0) - (a.film?.moment || 0) || a.wie.naam.localeCompare(b.wie.naam));

/** LEDEN_MAX: hetzelfde getal als intern.groep_max() op de server (groepen.test.js bewaakt dat). */
export const PER_RIJ = 5, RIJEN_IN_BEELD = 3, NAAM_MAX = 60, LEDEN_MAX = 250;
const STOEL = 114, STAP = 72, BOVEN = 24, ONDER = 18;
/** Stoelen in volle rijen van vijf: na de laatste persoon de plus-stoel, dan lege tot de rij vol is. → [[Stoel | 'plus' | null]] */
export function zaalRijen(stoelen) {
  const alle = [...stoelen, 'plus'], uit = [];
  while (alle.length % PER_RIJ) alle.push(null);
  for (let i = 0; i < alle.length; i += PER_RIJ) uit.push(alle.slice(i, i + PER_RIJ));
  return uit;
}
/** Hoogte van de zaal in pixels, of null als hij binnen zichzelf rolt (meer dan drie rijen). */
export const zaalHoogte = rijen => (rijen > RIJEN_IN_BEELD ? null : BOVEN + STOEL + STAP * (rijen - 1) - ONDER);
/** Kan deze groep gemaakt worden: een naam van 1 tot 60 tekens en minstens één ander. */
export const magMaken = (naam, leden) => { const n = (naam || '').trim().length; return n > 0 && n <= NAAM_MAX && leden.length > 0 && leden.length < LEDEN_MAX };
