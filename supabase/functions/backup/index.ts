// Edge Function backup: zie backup.js. Hier alleen de pakketten, de geheimen (nooit in git of in de app) en Deno.serve. Deploy alleen met
// akkoord van Laurens (eerst het testproject), met --no-verify-jwt: de cron belt zonder sessie.
// Geheimen: BACKUP_SLOT (de openbare sleutel, age1pq1…), BACKUP_ADRES (https://<account>.eu.r2.cloudflarestorage.com/<plek>), BACKUP_R2_ID en
// BACKUP_R2_GEHEIM (een API-token voor alleen die plek). SUPABASE_URL, SUPABASE_DB_URL en SB_REGION (waar deze functie draait) geeft Supabase zelf mee.
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';   // vaste versie, gelijk aan die van de app (regel 9 in tools/check-regels.mjs)
import postgres from 'npm:postgres@3.4.11';
import { AwsClient } from 'npm:aws4fetch@1.0.20';
import { Encrypter } from './vast/age.js';
import { maakBackup } from './backup.js';
import { lezer, maakSlot, opslag } from './pakketten.js';

function geheimeSleutel(): string {
  try {
    const k = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default;
    if (k) return k;
  } catch (_e) { /* valt terug op de oude sleutel */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
}

const geheim = (naam: string) => (Deno.env.get(naam) ?? '').trim();
const cfg = {
  slot: geheim('BACKUP_SLOT'),
  adres: geheim('BACKUP_ADRES'),
  id: geheim('BACKUP_R2_ID'),
  geheim: geheim('BACKUP_R2_GEHEIM'),
  database: geheim('SUPABASE_DB_URL'),
  projectUrl: geheim('SUPABASE_URL'),
  regio: geheim('SB_REGION')
};
const admin = createClient(cfg.projectUrl, geheimeSleutel(), {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
});

Deno.serve(req => maakBackup(req, {
  admin, cfg,
  lezen: lezer(postgres, cfg.database),
  maakSlot: (sleutel: string) => maakSlot(Encrypter, sleutel),
  bak: opslag(AwsClient, cfg)
}));
