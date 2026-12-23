// Edge Function tmdb: zie functie.js. Hier alleen de koppeling met de database (secret key uit de omgeving van Supabase,
// nooit in git of in de app), de controle van de sessie en Deno.serve.
// Secrets: TMDB_TOKEN (de 'API Read Access Token' van TMDB) zet Laurens zelf met `supabase secrets set`.
// Deploy alleen met akkoord van Laurens (eerst het testproject), en pas als migratie 5 (tel_tmdb met p_aanroepen) op
// dat project staat; zonder die migratie lukt alleen het tellen niet (de rest werkt gewoon).
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';   // vaste versie, gelijk aan die van de app (regel 9 in tools/check-regels.mjs)
import { maakTmdbFunctie, cors } from './functie.js';
import { inGroepjes } from './regels.js';

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void };

function geheimeSleutel(): string {
  try {
    const k = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default;
    if (k) return k;
  } catch (_e) { /* valt terug op de oude sleutel */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
}

const admin = createClient(Deno.env.get('SUPABASE_URL') ?? '', geheimeSleutel(), {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
});
const iso = (ms: number) => new Date(ms).toISOString();

type Rij = { sleutel: string; data: unknown; at: number; geldig_tot: number };
const db = {
  // in groepjes (tegelijk): de vraag gaat als URL naar de database, en een te lange URL weigert de server
  async lees(sleutels: string[], nu: number) {
    const delen = await Promise.all(inGroepjes(sleutels).map(async deel => {
      const { data, error } = await admin.from('tmdb_cache').select('sleutel,data,at,geldig_tot').in('sleutel', deel).gt('geldig_tot', iso(nu));
      if (error) throw error;
      return data ?? [];
    }));
    return new Map(delen.flat().map(r => [r.sleutel, { data: r.data, at: Date.parse(r.at), tot: Date.parse(r.geldig_tot) }]));
  },
  async schrijf(rijen: Rij[]) {
    const { error } = await admin.from('tmdb_cache').upsert(rijen.map(r => ({ sleutel: r.sleutel, data: r.data, at: iso(r.at), geldig_tot: iso(r.geldig_tot) })));
    if (error) throw error;
  },
  // de functie telt per instantie bij elkaar (functie.js); p_aanroepen sinds migratie 5
  async tel({ aanroepen, verzoeken, uitCache, naarTmdb }: { aanroepen: number; verzoeken: number; uitCache: number; naarTmdb: number }) {
    const { error } = await admin.rpc('tel_tmdb', { p_verzoeken: verzoeken, p_uit_cache: uitCache, p_naar_tmdb: naarTmdb, p_aanroepen: aanroepen });
    if (error) throw error;
  },
  async tmdbUit() {
    const { data, error } = await admin.from('app_vlaggen').select('aan').eq('naam', 'tmdbUit').maybeSingle();
    if (error) throw error;
    return !!(data && data.aan);
  }
};

// De publieke sleutels van het project (om sessies te controleren) geeft Supabase al mee in SUPABASE_JWKS: dan hoeft een
// nieuwe instantie ze niet eerst op te halen (scheelt een rondje bij elke koude start). Een nieuwe sleutel (rotatie) die
// er nog niet in staat, haalt getClaims zelf op.
type ClaimOpties = Parameters<typeof admin.auth.getClaims>[1];
function claimOpties(): ClaimOpties {
  try {
    const j = JSON.parse(Deno.env.get('SUPABASE_JWKS') ?? '');
    if (j && Array.isArray(j.keys) && j.keys.length) return { jwks: j } as ClaimOpties;
  } catch (_e) { /* dan haalt getClaims ze op */ }
  return undefined;
}
const OPTIES = claimOpties();

/** Alleen echte, ingelogde gebruikers (geen anon-sleutel). getClaims controleert de JWT met de publieke sleutels van
 *  het project (lokaal, zonder verzoek naar de Auth-server: het project heeft asymmetrische sleutels). */
async function wie(jwt: string): Promise<string | null> {
  const { data, error } = await admin.auth.getClaims(jwt, OPTIES);
  const c = data && data.claims;
  if (error || !c) return null;
  return c.role === 'authenticated' && typeof c.sub === 'string' ? c.sub : null;
}

const token = Deno.env.get('TMDB_TOKEN') ?? '';
const verwerk = maakTmdbFunctie({ token, db, wie, naAfloop: p => EdgeRuntime.waitUntil(p) });
// stopt de instantie (na hooguit een paar minuten), dan de tellingen die nog niet weggeschreven zijn alsnog proberen
addEventListener('beforeunload', () => { (verwerk as unknown as { telNu?: () => unknown }).telNu?.() });

Deno.serve(req => {
  if (!token && req.method !== 'OPTIONS') {
    console.error('Secret TMDB_TOKEN ontbreekt');
    return new Response(JSON.stringify({ fout: 'geen-token' }), { status: 503, headers: { ...cors(req.headers.get('Origin')), 'Content-Type': 'application/json' } });
  }
  return verwerk(req);
});
