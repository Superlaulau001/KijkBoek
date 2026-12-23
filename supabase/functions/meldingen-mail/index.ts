// Edge Function meldingen-mail: zie mail.js. Hier alleen de admin-client (secret key uit de omgeving van Supabase),
// de instellingen (secrets, nooit in git of in de app) en Deno.serve. Deploy alleen met akkoord van Laurens (eerst het
// testproject). Secrets zetten: supabase secrets set --project-ref <ref> BREVO_API_KEY=… BEHEER_EMAIL=… MAIL_AFZENDER=…
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';   // vaste versie, gelijk aan die van de app (regel 9 in tools/check-regels.mjs)
import { mailMeldingen } from './mail.js';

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
const cfg = {
  brevoKey: Deno.env.get('BREVO_API_KEY') ?? '',
  naar: Deno.env.get('BEHEER_EMAIL') ?? '',
  van: Deno.env.get('MAIL_AFZENDER') ?? '',
  appNaam: Deno.env.get('APP_NAAM') ?? '',
  projectUrl: Deno.env.get('SUPABASE_URL') ?? ''   // het eigen adres, voor de dagelijkse herinnering (migratie 22)
};

Deno.serve(req => mailMeldingen(req, { admin, cfg }));
