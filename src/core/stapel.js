// Besluiten over vensters, los van de pagina zodat ze te testen zijn. Gebruikt door core/sheets.js en core/shell.js.

/** Zijn dit twee beschrijvingen van hetzelfde scherm? Zelfde soort en zelfde id (of naam). */
export const zelfdeScherm = (a, b) => !!a && !!b && a.k === b.k && (a.id ?? a.naam) === (b.id ?? b.naam);

/** Heen en weer tussen twee schermen (gesprek en Samen, groep en groepschat): staat het gevraagde scherm net onder het
 *  bovenste, dan terug in plaats van er weer een bovenop. */
export const naarBesluit = (onder, gevraagd) => (zelfdeScherm(onder, gevraagd) ? 'terug' : 'open');

/** Tik op een tab. 'venster' = alleen het open venster sluiten, 'boven' = naar boven rollen, 'wissel' = naar de andere tab. */
export const tikOpTab = ({ zelfde, vensterOpen }) => (!zelfde ? 'wissel' : vensterOpen ? 'venster' : 'boven');
