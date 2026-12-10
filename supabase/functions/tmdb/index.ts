// Edge Function tmdb: zie functie.js. Hier alleen de koppeling met de database (secret key uit de omgeving van Supabase,
// nooit in git of in de app), de controle van de sessie en Deno.serve.
// Secrets: TMDB_TOKEN (de 'API Read Access Token' van TMDB) zet Laurens zelf met `supabase secrets set`.
// Deploy alleen met akkoord van Laurens (eerst het testproject).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { maakTmdbFunctie, cors } from './functie.js';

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
  async lees(sleutels: string[], nu: number) {
    const { data, error } = await admin.from('tmdb_cache').select('sleutel,data,at').in('sleutel', sleutels).gt('geldig_tot', iso(nu));
    if (error) throw error;
    return new Map((data ?? []).map(r => [r.sleutel, { data: r.data, at: Date.parse(r.at) }]));
  },
  async schrijf(rijen: Rij[]) {
    const { error } = await admin.from('tmdb_cache').upsert(rijen.map(r => ({ sleutel: r.sleutel, data: r.data, at: iso(r.at), geldig_tot: iso(r.geldig_tot) })));
    if (error) throw error;
  },
  async tel({ verzoeken, uitCache, naarTmdb }: { verzoeken: number; uitCache: number; naarTmdb: number }) {
    const { error } = await admin.rpc('tel_tmdb', { p_verzoeken: verzoeken, p_uit_cache: uitCache, p_naar_tmdb: naarTmdb });
    if (error) throw error;
  },
  async tmdbUit() {
    const { data, error } = await admin.from('app_vlaggen').select('aan').eq('naam', 'tmdbUit').maybeSingle();
    if (error) throw error;
    return !!(data && data.aan);
  }
};

/** Alleen echte, ingelogde gebruikers (geen anon-sleutel). getClaims controleert de JWT met de publieke sleutels van
 *  het project (zonder extra verzoek naar de Auth-server als het project asymmetrische sleutels heeft). */
async function wie(jwt: string): Promise<string | null> {
  const { data, error } = await admin.auth.getClaims(jwt);
  const c = data && data.claims;
  if (error || !c) return null;
  return c.role === 'authenticated' && typeof c.sub === 'string' ? c.sub : null;
}

const token = Deno.env.get('TMDB_TOKEN') ?? '';
const verwerk = maakTmdbFunctie({ token, db, wie, naAfloop: p => EdgeRuntime.waitUntil(p) });

Deno.serve(req => {
  if (!token && req.method !== 'OPTIONS') {
    console.error('Secret TMDB_TOKEN ontbreekt');
    return new Response(JSON.stringify({ fout: 'geen-token' }), { status: 503, headers: { ...cors(req.headers.get('Origin')), 'Content-Type': 'application/json' } });
  }
  return verwerk(req);
});
