// Achtergrond-sync met Supabase (fase 1). Nu nog niets: alles staat alleen lokaal.
// Plan: records met dirty=true omhoog sturen, en alles met updated_at > laatste cursor ophalen;
// per record wint de laatste updated_at. Gedeelde live gegevens (chat e.d.) lopen NIET hier,
// maar via core/realtime.

/** Start de sync (bij inloggen en als de verbinding terugkomt). */
export function startSync() {}

/** Nu meteen synchroniseren. Geeft terug hoeveel records omhoog en omlaag gingen. */
export async function syncNow() { return { omhoog: 0, omlaag: 0 }; }
