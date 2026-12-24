// Een quiz die helemaal op het toestel draait: voor de oefenvragen en voor de voorbeeldquiz. Zelfde regels, zelfde fouten en zelfde vormen als de server
// (migratie 41), zodat het spelen precies zo gaat als in het echt.
import { shuffle } from '../../core/tijd.js';
import { MARGE, TIJD, aantalVan, beginVan, eindVan, puntenVoor } from './klok.js';

/** Van [vraag, goed antwoord, fout, fout, fout] naar {vraag, antwoorden, goed, filmId}, met de antwoorden door elkaar. */
export function hussel([vraag, ...antwoorden], filmId = null, toeval = Math.random) {
  const rij = shuffle([...antwoorden], toeval);
  return { vraag, antwoorden: rij, goed: rij.indexOf(antwoorden[0]) + 1, filmId };
}
/** De vragen uit een bestand {nl, en, vraagFilms}, in de taal van de app en door elkaar. */
export const husselAlles = (bestand, taal) => bestand[taal].map((v, i) => hussel(v, bestand.vraagFilms[i]));

/** vragen: [{vraag, antwoorden: [4], goed, filmId}]. nu(): de klok. gegeven: wat er al beantwoord is (nr → {keuze, ms, weg}), voor het voorbeeld dat dat bewaart. */
export function maakLokaal({ quiz, vragen, nu = Date.now, gegeven = new Map() }) {
  const na = nr => nu() - beginVan(quiz, nr);
  const bestaat = nr => Number.isInteger(nr) && nr >= 1 && nr <= aantalVan(quiz) && !!vragen[nr - 1];
  const punten = nr => { const a = gegeven.get(nr); return a && a.keuze === vragen[nr - 1].goed ? puntenVoor(a.ms) : 0 };
  const telling = (tot = aantalVan(quiz)) => {
    const goede = [...gegeven.keys()].filter(nr => nr <= tot && punten(nr) > 0);
    return { totaal: goede.reduce((n, nr) => n + punten(nr), 0), aantalGoed: goede.length };
  };
  const wat = nr => { const a = gegeven.get(nr); return a ? { keuze: a.keuze, weg: a.weg } : null };
  return {
    nu, telling, gegeven,
    klaar: () => nu() >= eindVan(quiz),
    async vraag(nr) {
      if (!bestaat(nr)) return { fout: 'ongeldig' };
      if (na(nr) < 0) return { fout: 'te-vroeg' };
      if (na(nr) >= TIJD) return { fout: 'te-laat' };
      const { vraag, antwoorden } = vragen[nr - 1];
      return { ok: true, nr, vraag, antwoorden, overMs: TIJD - na(nr), antwoord: wat(nr) };
    },
    async antwoord(nr, { keuze = null, weg = false }) {
      if (!bestaat(nr) || (!weg && !(keuze >= 1 && keuze <= 4))) return { fout: 'ongeldig' };
      if (na(nr) < 0) return { fout: 'te-vroeg' };
      if (na(nr) >= TIJD + MARGE) return { fout: 'te-laat' };
      if (!gegeven.has(nr)) gegeven.set(nr, { keuze: weg ? null : keuze, weg, ms: Math.min(Math.floor(na(nr)), TIJD) });
      return { ok: true, ...wat(nr) };
    },
    async uitkomst(nr) {
      if (!bestaat(nr)) return { fout: 'ongeldig' };
      if (na(nr) < TIJD + MARGE) return { fout: 'te-vroeg' };
      const { vraag, antwoorden, goed, filmId = null } = vragen[nr - 1], a = wat(nr);
      return { ok: true, nr, vraag, antwoorden, goed, keuze: a?.keuze ?? null, weg: !!a?.weg, punten: punten(nr), geschrapt: false, filmId, ...telling(nr) };
    }
  };
}
