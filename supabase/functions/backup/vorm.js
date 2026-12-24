// De vorm van de server-backup (docs/plan-backup.md): welke tabellen erin gaan, hoe het bestand eruitziet, en hoe je het weer leest.
// Schrijven doet de Edge Function backup, lezen doet tools/backup-terug.mjs. Los van Deno en van elk pakket, dus in Node te testen.
//
// Het is gewone SQL met COPY-blokken, zoals pg_dump --data-only hem maakt. Terugzetten kan dus ook zonder onze code, met psql (hoe: docs/plan-backup.md).
// Er staat niets in dat iets wist: in een database waar al iets staat, stopt hij met een fout.
//
//   -- Fillem-backup vorm 1, project abcdefghijklmnopqrst, migratie 20261224124539, gemaakt 2026-12-25T04:10:03Z
//   -- rijen {"auth.users":12,"public.films":3400}
//   SET …                                                        (VOORAF)
//   COPY "public"."films" ("id", "user_id") FROM stdin;
//   …één regel per rij…
//   \.
//   SELECT pg_catalog.setval('"intern"."berichten_volgnr_seq"', 812, true);
//   -- einde <sha256 van alles hierboven>
import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';

export const VORM = 1;
/** Alles uit deze schema's gaat vanzelf mee, ook een nieuwe tabel. Behalve wat in NIET staat. */
export const SCHEMAS = ['public', 'intern'];
/** Wat er niet in gaat, met de reden. */
export const NIET = {
  'public.tmdb_cache': 'haalt de server zelf weer op, en TMDB-gegevens bewaren we niet lang',
  'public.tmdb_teller': 'teller van vandaag',
  'intern.verzoek_teller': 'teller van vandaag',
  'intern.groep_teller': 'teller van vandaag',
  'intern.instellingen': 'het adres van dit project: een nieuw project zou anders het oude bellen (het terugzetscript vult het nieuwe in). Ook of de filmquiz aan staat: op een nieuw project begint die uit',
  'intern.mail_stand': 'waarover dit project al mailde: een nieuw project zou anders denken dat de mail van deze maand al weg is',
  'intern.backups': 'de lijst van gemaakte kopieën hoort bij het project zelf'
};
/** Van Supabase zelf alleen wat bij een account hoort en blijft: de accounts, hoe je inlogt, en inloggen in twee stappen. Niet wie er is ingelogd. */
export const AUTH = ['users', 'identities', 'mfa_factors', 'mfa_recovery_code_sets', 'mfa_recovery_codes', 'webauthn_credentials'];

/** Een fout waarvan de tekst in het logboek mag: er staan nooit gegevens van mensen in. */
export class BackupFout extends Error {}
export const citeer = naam => '"' + naam.replaceAll('"', '""') + '"';
const heet = r => `${r.s}.${r.t}`;
export const plek = r => `${citeer(r.s)}.${citeer(r.t)}`;
export const sha256 = data => createHash('sha256').update(data).digest('hex');

const inLijst = namen => namen.map(n => `'${n}'`).join(', ');
const VAN = `from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where c.relkind = 'r' and (n.nspname in (${inLijst(SCHEMAS)}) or (n.nspname = 'auth' and c.relname in (${inLijst(AUTH)})))
  order by n.nspname, c.relname`;
/** Welke tabellen er zijn: die houdt pakketten.js vast, nog vóór de momentopname. */
export const WELKE = `select n.nspname::text as s, c.relname::text as t ${VAN}`;
// Kolommen die de database zelf uitrekent (attgenerated) kun je niet invullen, dus die gaan niet mee. bladen: zoveel bladzijden heeft de tabel op
// de schijf van de database; bytes: hoe groot hij is, met alles wat er los bij bewaard wordt.
const TABELLEN = `select n.nspname::text as s, c.relname::text as t,
    (select pg_catalog.json_agg(pg_catalog.json_build_object('naam', a.attname, 'type', y.typname) order by a.attnum)::text
      from pg_catalog.pg_attribute a join pg_catalog.pg_type y on y.oid = a.atttypid
      where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped and a.attgenerated = '') as kolommen,
    (pg_catalog.pg_relation_size(c.oid) / pg_catalog.current_setting('block_size')::int)::text as bladen, pg_catalog.pg_table_size(c.oid)::text as bytes
  ${VAN}`;
const TELLERS = `select schemaname::text as s, sequencename::text as t, last_value::text as waarde from pg_catalog.pg_sequences
  where schemaname in (${inLijst(SCHEMAS)}) and last_value is not null order by 1, 2`;
// now() is het begin van de transactie, net vóór de momentopname: alles van vóór die tijd zit er dus in. Bij het terugzetten heb je hem nodig.
const STAND = `select max(version)::text as migratie, pg_catalog.to_char(pg_catalog.now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as gemaakt
  from supabase_migrations.schema_migrations`;

// Voor wie het bestand rechtstreeks in psql zet: de goede tekens, en geen triggers of controles op volgorde tijdens het vullen.
const VOORAF = ["SET client_encoding = 'UTF8';", 'SET standard_conforming_strings = on;', 'SET session_replication_role = replica;'];

// De regels zelf maakt de database, zoals COPY ze zou schrijven (alleen \b, \f en \v in een tekst blijven staan zoals ze zijn; COPY leest ze zo ook
// goed terug). COPY zelf kan hier niet: een grote tabel lezen gaat dan met horten en stoten, en bij Supabase raken de gegevens beschadigd als een
// beveiligde verbinding even pauzeert (github.com/porsager/postgres/issues/1346). Dus vragen we steeds een brok van ongeveer 1 MB op (BROK), als
// één stuk tekst. Dat kost de functie ook het minste rekentijd.
const BROK = 1e6;
const KAAL = ['uuid', 'int2', 'int4', 'int8', 'float4', 'float8', 'numeric', 'date', 'timestamp', 'timestamptz'];   // hier zit nooit een tab, enter of \ in
const veld = ({ naam, type }) => {
  const k = citeer(naam);
  if (KAAL.includes(type)) return `coalesce(${k}::text, '\\N')`;
  if (type === 'bool') return `coalesce(pg_catalog.left(${k}::text, 1), '\\N')`;
  // 'is not distinct from null' en niet 'is null': die laatste is ook waar voor een samengestelde waarde met alleen lege velden
  return `case when ${k} is not distinct from null then '\\N' else pg_catalog.replace(pg_catalog.replace(pg_catalog.replace(pg_catalog.replace(`
    + `pg_catalog.format('%s', ${k}), '\\', '\\\\'), E'\\n', '\\n'), E'\\r', '\\r'), E'\\t', '\\t') end`;
};
const brok = (r, van, tot) => `select coalesce(pg_catalog.string_agg(${r.kolommen.map(veld).join(" || E'\\t' || ")} || E'\\n', ''), '') as regels
  from ${plek(r)} where ctid >= '(${van},0)' and ctid < '(${tot},0)'`;

const PROJECT = '[a-z0-9]{1,40}';
/**
 * De hele kopie, stuk voor stuk. db.rijen(sql) → rijen, alles binnen dezelfde momentopname; db.vast: de tabellen die worden vastgehouden.
 * project: de code van het Supabase-project. info krijgt: migratie, gemaakt (de tijd, UTC), rijen (per tabel het aantal) en films (zonder de verwijderde).
 */
export async function* kopie(db, project, info = {}) {
  if (!new RegExp(`^${PROJECT}$`).test(project ?? '')) throw new BackupFout('de code van het project klopt niet');
  const tabellen = (await db.rijen(TABELLEN)).filter(r => !NIET[heet(r)]).map(r => ({ ...r, kolommen: JSON.parse(r.kolommen) }));
  if (!tabellen.some(r => heet(r) === 'auth.users') || !tabellen.some(r => heet(r) === 'public.films')) throw new BackupFout('de tabellen met accounts en films zijn er niet');
  const los = tabellen.find(r => !db.vast.includes(plek(r)));
  if (los) throw new BackupFout(`${heet(los)} kwam er net bij`);   // tussen het opzoeken van de tabellen en de momentopname
  Object.assign(info, (await db.rijen(STAND))[0]);
  if (!/^\d{14}$/.test(info.migratie || '')) throw new BackupFout('de laatste migratie is niet bekend');
  const [aantal] = await db.rijen(`select ${tabellen.map((r, i) => `(select pg_catalog.count(*) from ${plek(r)})::text as n${i}`).join(', ')},
    (select pg_catalog.count(*) from public.films where deleted_at is null)::text as films`);
  info.rijen = Object.fromEntries(tabellen.map((r, i) => [heet(r), Number(aantal['n' + i])]));
  info.films = Number(aantal.films);

  const som = createHash('sha256'), uit = x => { const b = typeof x === 'string' ? Buffer.from(x) : x; som.update(b); return b };
  yield uit([`-- Fillem-backup vorm ${VORM}, project ${project}, migratie ${info.migratie}, gemaakt ${info.gemaakt}`, `-- rijen ${JSON.stringify(info.rijen)}`, ...VOORAF, '', ''].join('\n'));
  for (const r of tabellen) {
    yield uit(`COPY ${plek(r)} (${r.kolommen.map(k => citeer(k.naam)).join(', ')}) FROM stdin;\n`);
    const bladen = Number(r.bladen), per = Math.max(1, Math.floor(bladen * BROK / Math.max(1, Number(r.bytes))));
    let n = 0;
    for (let van = 0; van < bladen; van += per) {
      const d = Buffer.from((await db.rijen(brok(r, van, van + per)))[0].regels);
      for (let p = d.indexOf(10); p !== -1; p = d.indexOf(10, p + 1)) n++;   // elke regel is een rij: een enter ín een tekst staat er als \n
      if (d.length) yield uit(d);
    }
    if (n !== info.rijen[heet(r)]) throw new BackupFout(`${heet(r)}: ${n} rijen gelezen, ${info.rijen[heet(r)]} geteld`);
    yield uit('\\.\n\n');
  }
  for (const r of await db.rijen(TELLERS)) yield uit(`SELECT pg_catalog.setval('${plek(r).replaceAll("'", "''")}', ${BigInt(r.waarde)}, true);\n`);
  yield Buffer.from(`-- einde ${som.digest('hex')}\n`);
}

const NAAM = '"((?:[^"\\x00-\\x1f\\x7f-\\x9f]|"")+)"', ont = x => x.replaceAll('""', '"');
const SLOT = '-- einde '.length + 64 + 1;
/**
 * Een kopie lezen en helemaal nakijken, nog vóór er iets in een database gebeurt. Streng: iedereen met de openbare sleutel kan een bestand maken
 * dat opengaat, dus alles wat hier niet herkend wordt, is een fout. Wie terugzet, bouwt de SQL zelf opnieuw op uit wat hier uitkomt.
 * → {project, migratie, gemaakt, rijen, blokken: [{s, t, kolommen: ['id'], van, tot}], tellers: [{s, t, waarde}]}; van en tot: waar de rijen staan in buf.
 */
export function lees(buf) {
  const slot = /^-- einde ([0-9a-f]{64})\n$/.exec(buf.subarray(-SLOT).toString('latin1'));
  if (!slot) throw new BackupFout('de kopie is niet compleet: het einde ontbreekt');
  const eind = buf.length - SLOT;
  if (sha256(buf.subarray(0, eind)) !== slot[1]) throw new BackupFout('de kopie is beschadigd: het controlegetal klopt niet');
  // Deze twee tekens schrijft Postgres nooit zo in een kopie. Het eerste is ook gevaarlijk: na '\\.' met een regelterugloop denkt psql dat de rijen
  // op zijn, en voert hij de rest uit als opdracht.
  if (buf.includes(13) || buf.includes(0)) throw new BackupFout('er staan tekens in de kopie die er niet in horen');
  let p = 0, nr = 0;
  const regel = () => { const e = buf.indexOf(10, p), r = buf.subarray(p, e).toString(); p = e + 1; nr++; return r };
  const raar = () => new BackupFout(`regel ${nr} van de kopie is niet wat hij hoort te zijn`);

  const kop = /^-- Fillem-backup vorm (\d+), (.*)$/.exec(regel());
  if (!kop) throw new BackupFout('dit is geen backup van Fillem');
  if (Number(kop[1]) !== VORM) throw new BackupFout(`deze kopie heeft vorm ${kop[1]}, dit script kent alleen vorm ${VORM}: neem het script uit git van de dag van de kopie`);
  const stand = new RegExp(`^project (${PROJECT}), migratie (\\d{14}), gemaakt (\\d{4}-\\d\\d-\\d\\dT\\d\\d:\\d\\d:\\d\\dZ)$`).exec(kop[2]);
  if (!stand) throw raar();
  const telling = /^-- rijen (\{.*\})$/.exec(regel());
  let geteld;
  try { geteld = JSON.parse(telling[1]) } catch { throw raar() }
  const uit = { project: stand[1], migratie: stand[2], gemaakt: stand[3], rijen: {}, blokken: [], tellers: [] }, gezien = new Set();
  for (const v of VOORAF) if (regel() !== v) throw raar();

  while (p < eind) {
    const r = regel();
    let m;
    if (r === '') continue;
    if ((m = new RegExp(`^COPY ${NAAM}\\.${NAAM} \\((${NAAM}(?:, ${NAAM})*)\\) FROM stdin;$`).exec(r))) {
      const b = { s: ont(m[1]), t: ont(m[2]), kolommen: [...m[3].matchAll(new RegExp(NAAM, 'g'))].map(k => ont(k[1])), van: p };
      if (!SCHEMAS.includes(b.s) && !(b.s === 'auth' && AUTH.includes(b.t))) throw new BackupFout(`${heet(b)} hoort niet in een backup`);
      if (gezien.has(heet(b))) throw new BackupFout(`${heet(b)} staat er twee keer in`);
      gezien.add(heet(b));
      let n = 0;
      while (buf[p] !== 92 || buf[p + 1] !== 46 || buf[p + 2] !== 10) {   // tot de regel \.
        const e = buf.indexOf(10, p);
        if (e === -1 || e >= eind) throw raar();
        p = e + 1; n++; nr++;
      }
      b.tot = p; regel();
      if (n !== geteld[heet(b)]) throw new BackupFout(`${heet(b)}: ${n} rijen, maar bovenaan staat ${geteld[heet(b)] ?? 'niets'}`);
      if (!NIET[heet(b)]) { uit.blokken.push(b); uit.rijen[heet(b)] = n }   // een oude kopie kan een tabel hebben die er nu buiten blijft
    } else if ((m = new RegExp(`^SELECT pg_catalog\\.setval\\('${NAAM}\\.${NAAM}', (\\d{1,19}), true\\);$`).exec(r))) {
      const t = { s: ont(m[1]), t: ont(m[2]), waarde: m[3] };
      if (!SCHEMAS.includes(t.s) || t.t.includes("'")) throw raar();
      uit.tellers.push(t);
    } else throw raar();
  }
  for (const naam of Object.keys(geteld)) if (!gezien.has(naam)) throw new BackupFout(`${naam} ontbreekt in de kopie`);
  return uit;
}
