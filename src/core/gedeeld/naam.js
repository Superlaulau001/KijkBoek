// Regels voor gebruikersnaam, weergavenaam, bio en uitnodigingscode (fase 2, blok S1). Puur (geen DOM, geen server):
// de app controleert hiermee vooraf, de server (migratie 7/8) beslist. Dezelfde grenzen als in de database.

export const NAAM_MAX = 20, WEERGAVE_MAX = 40, BIO_MAX = 160;
const NAAM_VORM = /^[a-z0-9_]{3,20}$/;

/** Zoals de server hem opslaat: zonder spaties eromheen, zonder @ vooraan, in kleine letters. */
export const normaliseerNaam = s => String(s ?? '').trim().replace(/^@/, '').toLowerCase();

/** Zo wordt wat je typt een gebruikersnaam: kleine letters, zonder accenten en spaties. */
export const alsGebruikersnaam = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[^a-z0-9_]/g, '').slice(0, NAAM_MAX);

/** Klopt de vorm (3–20 tekens: a–z, 0–9 en _)? Of hij vrij en toegestaan is, weet alleen de server. */
export const naamVormGoed = s => NAAM_VORM.test(normaliseerNaam(s));

/** Weergavenaam: 1–40 tekens na het weghalen van spaties eromheen. */
export const weergaveGoed = s => { const n = String(s ?? '').trim().length; return n >= 1 && n <= WEERGAVE_MAX };

/** Code zoals je hem ziet en doorgeeft: ABCD-EFGH. */
export const toonCode = c => (c ? String(c).toUpperCase().replace(/^(.{4})(.{4})$/, '$1-$2') : '');

/** Code zoals iemand hem intypt (met streepje, spaties of hoofdletters) → zoals de server hem kent. Plakte hij het hele bericht van 'Code delen'
 *  ('Voeg me toe … Mijn code is ABCD-EFGH.'), dan de code die daarin staat. */
export function leesCode(s) {
  const tekst = String(s ?? '').toLowerCase(), los = tekst.replace(/[^a-z0-9]/g, '');
  const erin = los.length > 8 && /(?:^|[^a-z0-9])([a-z0-9]{4})[-–—]([a-z0-9]{4})(?![a-z0-9])/.exec(tekst);
  return erin ? erin[1] + erin[2] : los;
}
