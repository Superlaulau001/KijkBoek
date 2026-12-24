// Elke nacht een versleutelde kopie van de server bij Cloudflare (docs/plan-backup.md): de logica van de Edge Function backup, los van Deno
// zodat hij in Node te testen is (test/backup.test.js). index.ts leest de geheimen en geeft de pakketten mee.
//
// - De database belt deze functie (pg_cron, migratie 34). Het adres is openbaar, maar wie hem aanroept maakt niet uit: hij luistert niet naar
//   wat er meegestuurd wordt, en de database beslist (backup_claim) of er iets te doen is. Pas daarna gaat er een eigen verbinding naar de
//   database open: anders kon een vreemde al die verbindingen opmaken.
// - Alleen in Frankfurt, waar de database ook staat. Supabase start een functie in de regio die de beller kiest, of anders dicht bij hem. Belt iemand
//   vanuit Amerika, dan zouden alle gegevens daar even leesbaar in het geheugen staan. De cron vraagt om Frankfurt.
// - Lezen in één momentopname, inpakken, op slot met de openbare sleutel, bewaren, terughalen en vergelijken. Pas dan is de nacht gelukt.
// - De sleutel om hem te openen staat nergens op de server. Die heeft alleen Laurens.
// - Gaat er iets mis, dan staat in de database en in het logboek alleen in welke stap, met een foutcode. Nooit de foutmelding van de database
//   zelf: daar kunnen gegevens van mensen in staan. Het antwoord zegt nooit hoe groot de kopie is of hoeveel mensen er zijn.
// - Ontbreekt er een geheim, dan doet de functie niets. In het logboek staat dan welk.
import { Buffer } from 'node:buffer';
import { pipeline } from 'node:stream/promises';
import { createGzip } from 'node:zlib';
import { kopie, sha256, BackupFout } from './vorm.js';

const REGIO = 'eu-central-1';
const NODIG = { slot: 'BACKUP_SLOT', adres: 'BACKUP_ADRES', id: 'BACKUP_R2_ID', geheim: 'BACKUP_R2_GEHEIM', database: 'SUPABASE_DB_URL', projectUrl: 'SUPABASE_URL' };
/** Vanaf deze grootte (ingepakt) komt er een mail dat we de kopie moeten gaan splitsen: Supabase geeft een functie 2 seconden rekentijd en 256 MB.
 *  Gemeten op het testproject (24 december 2026): 11,7 MB kost 0,73 seconde. Bij 16 MB is dus ongeveer de helft op. */
export const VOL = 16e6;

const antwoord = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
/** Een functie in de database aanroepen. → {data, error}; ook als de verbinding wegvalt. */
const rpc = async (admin, naam, args) => {
  let r;
  try { r = await admin.rpc(naam, args) } catch (e) { r = { data: null, error: { message: (e && e.name) || 'verbinding' } } }
  if (r.error) console.error(`${naam}:`, r.error.message);
  return r;
};

/** Alles lezen en inpakken. Stand 1 van gzip: 40% minder rekentijd voor een bestand dat 10% groter is. → {data, migratie, rijen, films} */
export async function pakIn(db, project) {
  const info = {}, delen = [];
  await pipeline(kopie(db, project, info), createGzip({ level: 1 }), async bron => { for await (const d of bron) delen.push(d) });
  return { data: Buffer.concat(delen), ...info };
}

/**
 * req: Request; admin: Supabase-client met de secret key; cfg: {slot, adres, id, geheim, database, projectUrl, regio};
 * lezen(werk), maakSlot(sleutel) en bak {zet, haal}: zie pakketten.js.
 */
export async function maakBackup(req, { admin, cfg, lezen, maakSlot, bak }) {
  if (req.method !== 'POST') return antwoord(405, { fout: 'methode' });
  if (cfg.projectUrl) await rpc(admin, 'zet_project_url', { url: cfg.projectUrl });   // zo weet de cron waarheen (migratie 22)
  const mist = Object.keys(NODIG).filter(k => !cfg[k]).map(k => NODIG[k]);
  if (mist.length) { console.error('Geen backup: dit geheim ontbreekt:', mist.join(', ')); return antwoord(200, { ok: true, backup: 'uit' }) }
  if (cfg.regio !== REGIO) { console.error(`Geen backup: de functie draait in ${cfg.regio || 'onbekend'}, en mag alleen in ${REGIO}`); return antwoord(403, { fout: 'regio' }) }

  const claim = await rpc(admin, 'backup_claim');
  if (claim.error) return antwoord(500, { fout: 'mislukt' });
  const poging = (claim.data || [])[0];
  if (!poging) return antwoord(200, { ok: true, nodig: false });

  let stap = 'slot';
  try {
    const opSlot = maakSlot(cfg.slot);
    stap = 'lezen';
    const { data, migratie, rijen, films } = await lezen(db => pakIn(db, new URL(cfg.projectUrl).hostname.split('.')[0]));
    stap = 'versleutelen';
    const dicht = await opSlot(data), som = sha256(dicht);
    const naam = `fillem-${poging.nacht}-${crypto.randomUUID().replaceAll('-', '').slice(0, 12)}.sql.gz.age`;
    stap = 'bewaren';
    await bak.zet(naam, dicht, som);
    stap = 'controle';
    if (sha256(await bak.haal(naam)) !== som) throw new BackupFout('wat er bij Cloudflare staat, is niet wat we stuurden');
    stap = 'afronden';
    const klaar = await rpc(admin, 'backup_klaar', { claim: poging.id, gegevens: { naam, bytes: dicht.length, sha256: som, rijen, films, migratie, slot: cfg.slot.slice(-8), vol: dicht.length > VOL } });
    if (klaar.error || klaar.data !== true) throw new BackupFout('de database wilde de kopie niet afronden');
    return antwoord(200, { ok: true, nodig: true });
  } catch (e) {
    console.error(`Backup mislukt bij ${stap}:`, e instanceof BackupFout ? e.message : (e && (e.code || e.name)) || 'onbekend');
    await rpc(admin, 'backup_mislukt', { claim: poging.id, code: stap });
    return antwoord(500, { fout: 'mislukt' });
  }
}
