// Gedeelde hulp voor de serverlaag van core/gedeeld: een aanroep veilig uitvoeren en fouten omzetten in vaste soorten.
// Alle functies in core/gedeeld geven {ok:true, ...} of {fout:'<soort>'}; de schermen kiezen de tekst bij de soort.
import { supabase } from '../auth/index.js';

const ONTBREEKT = new Set(['PGRST202', 'PGRST205', '42P01', '42883', '42703']);   // functie, tabel of kolom bestaat (nog) niet

/**
 * Fout van Supabase → soort. bekend: de foutsleutels die de server zelf geeft (P0001 met die tekst).
 * Verder: niet-beschikbaar (nog niet op dit project), en wat foutSoort van de sessie zegt (offline, server, onbekend).
 */
export function foutVan(e, bekend, foutSoort = () => 'onbekend') {
  if (!e) return null;
  const bericht = String(e.message || '');
  if (e.code === 'P0001' && bekend.has(bericht)) return bericht;
  if (ONTBREEKT.has(e.code)) return 'niet-beschikbaar';
  return foutSoort(e);
}

/** Antwoord van Supabase → data, of de fout gooien (veilig() vangt hem). */
export const of = ({ data, error }) => { if (error) throw error; return data };

/**
 * fn(client) uitvoeren; elke fout wordt {fout}. bron: {client, foutSoort} van de sessie (core/sessie.js geeft die mee,
 * ook de nep-versie in tests); anders zelf laden.
 */
export async function veilig(fn, bekend, bron) {
  let foutSoort;
  try {
    const m = bron || await supabase(); foutSoort = m.foutSoort;
    return await fn(m.client || m.geefClient());
  } catch (e) { return { fout: foutVan(e, bekend, foutSoort) } }
}
