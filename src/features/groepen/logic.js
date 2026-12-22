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
