// De drie pakketten van de backup, elk achter een klein stukje van onszelf: lezen uit de database (postgres), op slot doen (age-encryption) en
// bewaren bij Cloudflare R2 (aws4fetch). index.ts geeft de pakketten mee. Zo gebruikt de proef op de Mac (tools/backup-proef.mjs) precies deze code.
import { WELKE, plek } from './vorm.js';

/** Zo lang mag elk stuk duren (ms). Samen ruim onder de 150 seconden die Supabase een functie geeft. */
export const WACHT = { verbinden: 15e3, lezen: 75e3, bewaren: 25e3 };

// Vaste schrijfwijze van datums en getallen, wat er ook op de server staat ingesteld; en nooit lang op een slot wachten. row_security = off: zou deze
// rol door de beveiligingsregels (RLS) maar een deel van de rijen zien, dan komt er een fout en niet stilletjes een halve kopie.
const VOORAF = "set local row_security = off; set local lock_timeout = '10s'; set local statement_timeout = '60s'; set local timezone = 'UTC'; "
  + "set local datestyle = 'ISO, YMD'; set local intervalstyle = 'postgres'; set local extra_float_digits = 1; set local bytea_output = 'hex'; ";
/**
 * Lezen in één momentopname, zonder iets te kunnen veranderen. → werk => wat werk teruggeeft; werk krijgt {rijen(sql), vast: de tabellen die we vasthouden}.
 * De momentopname begint bij de eerste select. Dus eerst alle tabellen vasthouden (gewoon lezen en schrijven kan dan nog): wordt er net een tabel
 * leeggemaakt of verbouwd, dan lijkt hij in een oudere momentopname leeg, en telt een lege kopie als gelukt (postgresql.org/docs/17/mvcc-caveats.html).
 */
export const lezer = (postgres, adres, anders = {}) => async werk => {
  const sql = postgres(adres, {
    max: 1, prepare: false, fetch_types: false, ssl: 'require', connect_timeout: WACHT.verbinden / 1000,
    onnotice: () => {}, connection: { application_name: 'fillem-backup' }, ...anders
  });
  const klok = setTimeout(() => sql.end({ timeout: 0 }), WACHT.lezen);   // blijft er iets hangen, dan breekt dit de verbinding af
  try {
    const vast = (await sql.unsafe(WELKE)).map(plek);
    return await sql.begin('isolation level repeatable read read only', async tx => {
      await tx.unsafe(`${VOORAF}lock table ${vast.join(', ')} in access share mode`);
      return werk({ vast, rijen: q => tx.unsafe(q) });
    });
  } finally { clearTimeout(klok); await sql.end({ timeout: 5 }) }
};

/** Op slot doen met de openbare sleutel. Gooit meteen een fout als die niet klopt. → data => versleutelde data */
export function maakSlot(Encrypter, sleutel) {
  const e = new Encrypter();
  e.addRecipient(sleutel);
  return data => e.encrypt(data);
}

/** De plek bij Cloudflare R2. adres: https://<account>.eu.r2.cloudflarestorage.com/<plek> */
export function opslag(AwsClient, { adres, id, geheim }) {
  const aws = new AwsClient({ accessKeyId: id, secretAccessKey: geheim, service: 's3', region: 'auto', retries: 2 });
  const vraag = async (naam, opties) => {
    const r = await aws.fetch(`${adres.replace(/\/+$/, '')}/${naam}`, { ...opties, signal: AbortSignal.timeout(WACHT.bewaren) });
    if (!r.ok) { await r.body?.cancel(); throw Object.assign(new Error('Cloudflare'), { code: r.status }) }
    return r;
  };
  return {
    // met ons eigen controlegetal erbij: komt er onderweg iets anders aan, dan weigert R2 het bestand
    zet: async (naam, data, sha256) => { await vraag(naam, { method: 'PUT', body: data, headers: { 'X-Amz-Content-Sha256': sha256, 'Content-Type': 'application/octet-stream' } }) },
    haal: async naam => new Uint8Array(await (await vraag(naam, { method: 'GET' })).arrayBuffer())
  };
}
