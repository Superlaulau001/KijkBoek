// Edge Function ontdek-opruimen: zie ruim.js. Hier alleen de admin-client (secret key uit de omgeving van Supabase, nooit
// in git of in de app) en Deno.serve. Deploy alleen met akkoord van Laurens (eerst het testproject), met --no-verify-jwt:
// de cron belt zonder sessie.
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';   // vaste versie, gelijk aan die van de app (regel 9 in tools/check-regels.mjs)
import { ruimOp } from './ruim.js';

function geheimeSleutel(): string {
  try {
    const k = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default;
    if (k) return k;
  } catch (_e) { /* valt terug op de oude sleutel */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
}

const projectUrl = Deno.env.get('SUPABASE_URL') ?? '';
const admin = createClient(projectUrl, geheimeSleutel(), {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
});

Deno.serve(req => ruimOp(req, { admin, projectUrl }));
