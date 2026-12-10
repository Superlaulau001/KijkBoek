// De 'nee'-lijst van snel raten (films die je niet gezien hebt): puur, zonder DOM, getest.

export const MAX_NEE = 6000;

/** Lijst uit een backup erbij: alleen geldige film-id's, geen dubbele, de nieuwste MAX_NEE.
 *  Geen lijst in de backup (oude backup) → de huidige lijst blijft zoals hij is. */
export function neeSamen(huidig, uitBackup) {
  const extra = Array.isArray(uitBackup) ? uitBackup.filter(id => Number.isInteger(id) && id > 0) : [];
  const alles = new Set([...huidig, ...extra]);
  return [...alles].slice(-MAX_NEE);
}
