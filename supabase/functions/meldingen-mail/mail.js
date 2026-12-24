// Mail aan de beheerder bij nieuwe meldingen (blok S6c), en over de backup van de server: de logica van de Edge Function meldingen-mail, los van Deno
// zodat hij in Node te testen is (test/meldingen-mail.test.js). index.ts maakt de admin-client en leest de instellingen.
//
// - De app roept deze functie aan na elke geslaagde melding (alleen POST, met de sessie van de gebruiker). Wie hem
//   aanroept maakt niet uit: de database beslist (meldingen_claim, migratie 19). Hij mailt alleen over meldingen waarover
//   nog geen mail ging, claimt ze in één stap (twee aanroepen tegelijk mailen nooit hetzelfde), en mailt niet zolang er
//   nog open meldingen zijn waarover al gemaild is: hooguit één mail per keer dat de beheerder alles afhandelde.
//   Mislukt de mail, dan geeft hij ze weer vrij (meldingen_vrijgeven) en gaan ze met de volgende aanroep mee.
// - Herinnering (migratie 22): elke ochtend belt de database (pg_cron + pg_net) deze functie zonder sessie, maar alleen
//   als er iets ligt. Zonder sessie doet de functie alleen de herinnering; de database beslist ook dan
//   (meldingen_herinnering_claim): hooguit één per 23 uur, en nog niet gemailde meldingen gaan mee. Iemand anders die
//   de functie zonder sessie aanroept, krijgt dus nooit meer mail de deur uit dan dat.
// - Backup (migratie 34): diezelfde ochtendtaak mailt ook als er vannacht geen goede kopie van de server kwam, en één keer per maand dat alles goed
//   gaat (backupmail.js). Ook hier beslist de database (backup_bericht_claim). De twee mails staan los van elkaar. Pas als de maildienst hem aanneemt,
//   is een bericht over de backup klaar (backup_bericht_klaar): tot die tijd komt het elk uur van de ochtendtaak weer terug, en de dag erna ook.
// - Het eigen adres (cfg.projectUrl, SUPABASE_URL) schrijft de functie één keer per instantie in de database
//   (zet_project_url): zo weet de cron waarheen, zonder dat iemand per project iets invult.
// - In de mail staat alleen hoeveel meldingen er zijn en van welke soort: nooit de inhoud, de reden-tekst of wie het
//   is. Die ziet de beheerder alleen in de app (Instellingen → Beheer → Meldingen afhandelen), waar de server controleert of hij beheerder is.
// - Instellingen (secrets van de functie, nooit in git): BREVO_API_KEY, BEHEER_EMAIL, MAIL_AFZENDER. Ontbreekt er
//   een, dan doet de functie niets (en blijven de meldingen 'nog te mailen'); in het log staat dan welke.
import { maakBackupMail } from './backupmail.js';

export const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const BREVO = 'https://api.brevo.com/v3/smtp/email';
const SOORT = { review: 'review', bericht: 'chatbericht', profiel: 'profiel', tmdb_review: 'TMDB-review', lijst: 'lijst', groep: 'groep' };

const NODIG = { brevoKey: 'BREVO_API_KEY', naar: 'BEHEER_EMAIL', van: 'MAIL_AFZENDER' };

const antwoord = (status, body) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

/** Onderwerp en tekst van de mail. meldingen: [{soort, reden}] */
export function maakMail(meldingen, appNaam) {
  const per = {};
  for (const m of meldingen) per[m.soort] = (per[m.soort] || 0) + 1;
  const n = meldingen.length;
  const regels = Object.entries(per).sort().map(([s, k]) => `- ${k} × ${SOORT[s] || s}`);
  return {
    onderwerp: `${appNaam || 'de app'}: ${n} nieuwe ${n === 1 ? 'melding' : 'meldingen'}`,
    tekst: [`Er ${n === 1 ? 'is' : 'zijn'} ${n} nieuwe ${n === 1 ? 'melding' : 'meldingen'}:`, ...regels, '',
      `Bekijk en handel ze af in de app: Instellingen → Beheer → Meldingen afhandelen.`,
      'Apple verwacht dat meldingen binnen ongeveer een dag worden bekeken. Na 3 meldingen van verschillende mensen is iets al automatisch verborgen.'].join('\n')
  };
}

/** De herinnering: alle open meldingen, per soort. meldingen: [{soort}] */
export function maakHerinnering(meldingen, appNaam) {
  const per = {};
  for (const m of meldingen) per[m.soort] = (per[m.soort] || 0) + 1;
  const n = meldingen.length;
  const regels = Object.entries(per).sort().map(([s, k]) => `- ${k} × ${SOORT[s] || s}`);
  return {
    onderwerp: `${appNaam || 'de app'}: nog ${n} open ${n === 1 ? 'melding' : 'meldingen'}`,
    tekst: [`Herinnering: er ${n === 1 ? 'staat' : 'staan'} nog ${n} ${n === 1 ? 'melding' : 'meldingen'} open:`, ...regels, '',
      'Bekijk en handel ze af in de app: Instellingen → Beheer → Meldingen afhandelen.',
      'Deze herinnering komt hooguit één keer per dag, zolang er meldingen open blijven staan.'].join('\n')
  };
}

let adresGezet = '';
/** Het eigen adres één keer per instantie in de database zetten (voor de cron). Mislukt het, dan de volgende keer weer. */
async function zetAdres(admin, url) {
  if (!url || adresGezet === url) return;
  try {
    const r = await admin.rpc('zet_project_url', { url });
    if (r.error) console.error('zet_project_url:', r.error.message); else adresGezet = url;
  } catch (e) { console.error('zet_project_url:', e && e.message) }
}
/** Zo lang mag de maildienst erover doen. Zonder grens stopte Supabase de functie zelf, en bleven de meldingen op 'gemaild' staan: dan kwam er
 *  ook voor de meldingen daarna geen mail, tot de herinnering een dag later. */
export const MAIL_WACHT = { ms: 15e3 };
/** Alleen voor de tests. */
export function vergeetAdres() { adresGezet = '' }

/** Eén mail naar de beheerder. → is het gelukt? */
async function stuurMail({ onderwerp, tekst }, cfg, stuur) {
  try {
    const r = await stuur(BREVO, {
      method: 'POST',
      headers: { 'api-key': cfg.brevoKey, 'Content-Type': 'application/json', Accept: 'application/json' },
      signal: AbortSignal.timeout(MAIL_WACHT.ms),
      body: JSON.stringify({ sender: { email: cfg.van, name: cfg.appNaam || cfg.van }, to: [{ email: cfg.naar }], subject: onderwerp, textContent: tekst })
    });
    if (r.ok) return true;
    console.error('Brevo:', r.status);
  } catch (e) { console.error('Brevo:', e && e.message) }
  return false;
}

/** Nieuwe meldingen, of alle open meldingen (herinnering). → het antwoord */
async function overMeldingen(herinnering, { admin, cfg, stuur }) {
  const lijst = await admin.rpc(herinnering ? 'meldingen_herinnering_claim' : 'meldingen_claim');
  if (lijst.error) { console.error(herinnering ? 'meldingen_herinnering_claim:' : 'meldingen_claim:', lijst.error.message); return antwoord(500, { fout: 'mislukt' }) }
  const meldingen = lijst.data || [];
  if (!meldingen.length) return antwoord(200, { ok: true, n: 0 });

  if (!await stuurMail(herinnering ? maakHerinnering(meldingen, cfg.appNaam) : maakMail(meldingen, cfg.appNaam), cfg, stuur)) {
    const terug = herinnering
      ? await admin.rpc('meldingen_herinnering_vrijgeven', { ids: meldingen.filter(x => x.nieuw).map(x => x.id) })
      : await admin.rpc('meldingen_vrijgeven', { ids: meldingen.map(x => x.id) });
    if (terug.error) console.error('vrijgeven:', terug.error.message);
    return antwoord(502, { fout: 'mail' });
  }
  return antwoord(200, herinnering ? { ok: true, n: meldingen.length, herinnering: true } : { ok: true, n: meldingen.length });
}

/** Is er iets over de backup te mailen? → null, of het antwoord als het misging. Gooit nooit een fout: de herinnering gaat gewoon door. */
async function overBackup({ admin, cfg, stuur }) {
  try {
    const { data: bericht, error } = await admin.rpc('backup_bericht_claim');
    if (error) { console.error('backup_bericht_claim:', error.message); return antwoord(500, { fout: 'mislukt' }) }
    if (!bericht) return null;
    if (!await stuurMail(maakBackupMail(bericht, cfg.appNaam), cfg, stuur)) return antwoord(502, { fout: 'mail' });
    const klaar = await admin.rpc('backup_bericht_klaar', { soort: bericht.soort, nacht: bericht.nacht });
    if (!klaar.error) return null;
    console.error('backup_bericht_klaar:', klaar.error.message);
    return antwoord(500, { fout: 'mislukt' });
  } catch (e) { console.error('backupmail:', e && e.message); return antwoord(500, { fout: 'mislukt' }) }
}

/** req: Request; admin: Supabase-client met de secret key; cfg: {brevoKey, naar, van, appNaam, projectUrl}; stuur: fetch. */
export async function mailMeldingen(req, { admin, cfg, stuur = fetch }) {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return antwoord(405, { fout: 'methode' });
  const kop = req.headers.get('Authorization');
  const m = /^Bearer\s+(\S+)$/i.exec(kop || '');
  if (kop && !m) return antwoord(401, { fout: 'niet-ingelogd' });
  if (m) {   // met sessie: de app, na een melding
    try {
      const { data, error } = await admin.auth.getUser(m[1]);
      if (error && (error.status === 0 || error.status === 429 || error.status >= 500)) return antwoord(503, { fout: 'auth' });   // een storing is geen verlopen sessie
      if (error || !data || !data.user) return antwoord(401, { fout: 'niet-ingelogd' });
    } catch (e) { return antwoord(503, { fout: 'auth' }) }
  }
  const herinnering = !m;   // zonder sessie: de ochtendtaak (de cron)
  await zetAdres(admin, cfg && cfg.projectUrl);
  const mist = Object.keys(NODIG).filter(k => !cfg?.[k]).map(k => NODIG[k]);
  if (mist.length) { console.error('Geen mail: dit geheim ontbreekt:', mist.join(', ')); return antwoord(200, { ok: true, mail: 'uit' }) }

  if (!herinnering) return overMeldingen(false, { admin, cfg, stuur });
  const [meldingen, backup] = await Promise.all([overMeldingen(true, { admin, cfg, stuur }), overBackup({ admin, cfg, stuur })]);
  return meldingen.ok && backup ? backup : meldingen;
}
