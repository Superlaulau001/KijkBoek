// Rijen van de server ophalen, in pagina's (sync.js, onderweg.js en adopt.js). server.haal: zie sync.js.

export const PAGINA = 1000;   // rijen per keer

/** Alle rijen van een tabel na (vanaf, naId), op volgorde. Door tot een lege pagina, niet tot een korte: geeft de server minder rijen per keer dan gevraagd
 *  (max_rows in Supabase lager dan PAGINA), dan zou je anders rijen missen. Een volledige ronde haalde dan zelfs films van het toestel weg. */
export async function alleRijen(server, tabel, vanaf = null, naId = null) {
  const uit = [];
  for (;;) {
    const p = await server.haal(tabel, { vanaf, naId, limiet: PAGINA });
    if (!p.length) return uit;
    uit.push(...p);
    const z = p[p.length - 1];
    if (z.updated_at === vanaf && z.id === naId) return uit;   // geen voortgang (kan niet): niet eindeloos blijven vragen
    vanaf = z.updated_at; naId = z.id;
  }
}
