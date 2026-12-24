// De SQL om een backup van de server terug te zetten, en de afweging of het mag. Hoort bij tools/backup-terug.mjs, dat de vragen stelt en psql
// aanroept. Los daarvan, zodat het te testen is (test/backup-terug.test.js, en met een echte Postgres in tools/backup-proef.mjs).
//
// De SQL wordt altijd opnieuw opgebouwd uit wat lees() (vorm.js) uit de kopie haalde: uit het bestand zelf komen alleen namen en rijen. Alles gaat
// in één transactie. Gaat er iets mis, dan is er niets veranderd.
import { NIET, SCHEMAS, citeer } from '../supabase/functions/backup/vorm.js';

const lit = tekst => `'${String(tekst).replaceAll("'", "''")}'`;
const heet = b => `${b.s}.${b.t}`, plek = b => `${citeer(b.s)}.${citeer(b.t)}`, ernaast = b => `herstel.${citeer(`${b.s}_${b.t}`)}`;
const VLAGGEN = 'public.app_vlaggen';
/** Bestaat het project nog, dan blijven de vlaggen zoals ze nu staan: anders gaat de noodknop halverwege uit. */
const teVervangen = (stand, k) => k.blokken.filter(b => stand === 'nieuw' || heet(b) !== VLAGGEN);

const PROJECTEN = { ozdkidllkamoddzpiedu: 'het testproject', ksqfctahbxokhbykkuwu: 'HET ECHTE PROJECT', lokaal: 'een database op deze Mac' };
/** Een project in gewone woorden, met zijn code erachter. */
export const project = ref => `${PROJECTEN[ref] || 'een project dat ik niet ken'} (${ref})`;

/** De verbinding zoals het dashboard hem geeft. → {adres (zonder wachtwoord), ref, metWachtwoord} of {fout} */
export function verbinding(tekst) {
  let u;
  try { u = new URL(tekst.trim().replace(/^["']|["']$/g, '')) } catch { return { fout: 'Dit is geen verbinding. Hij begint met postgresql://' } }
  if (!/^postgres(ql)?:$/.test(u.protocol) || !u.username) return { fout: 'Dit is geen verbinding. Hij begint met postgresql://postgres' };
  const lokaal = ['localhost', '127.0.0.1'].includes(u.hostname);
  const ref = lokaal ? 'lokaal' : /^postgres\.([a-z]{20})$/.exec(u.username)?.[1] || /^db\.([a-z]{20})\.supabase\.co$/.exec(u.hostname)?.[1];
  if (!ref) return { fout: 'Ik zie niet van welk project dit is. Neem in het dashboard: Connect, dan Direct, en dan Session pooler.' };
  // De lege plek van het dashboard is geen wachtwoord: [YOUR-PASSWORD], of [YOUR-DATABASE-PASSWORD]. Zoals het er staat: in een wachtwoord mag een los % zitten.
  const metWachtwoord = !/^$|^(\[|%5B)YOUR-([A-Z]+-)*PASSWORD(\]|%5D)$/i.test(u.password);
  return { adres: `postgresql://${u.username}@${u.host}${u.pathname || '/postgres'}?sslmode=${lokaal ? 'prefer' : 'require'}`, ref, metWachtwoord };
}

/** Hoe staat de server ervoor? Verandert niets, en lukt ook als er tabellen weg zijn. De uitkomst is één regel JSON. som: het controlegetal van het bestand. */
export function sqlKijk(k, som) {
  const body = `declare uit jsonb; x jsonb;
begin
  with recursive kopie as (select pg_catalog.to_regclass(n)::oid as oid from unnest(array[${k.blokken.map(b => lit(plek(b))).join(', ')}]) n),
  leeg as (select oid from kopie where oid is not null
    union select c.conrelid from pg_catalog.pg_constraint c join leeg l on c.confrelid = l.oid where c.contype = 'f'),
  tabel as (select c.oid, c.relkind, n.nspname, n.nspname || '.' || c.relname as naam from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace)
  select jsonb_build_object(
    'kolommen', (select coalesce(jsonb_object_agg(t.naam, (select jsonb_agg(a.attname) from pg_catalog.pg_attribute a
      where a.attrelid = t.oid and a.attnum > 0 and not a.attisdropped and a.attgenerated = '')), '{}') from tabel t join kopie on kopie.oid = t.oid),
    'ook_leeg', (select coalesce(jsonb_agg(t.naam order by t.naam), '[]') from tabel t join leeg on leeg.oid = t.oid where not exists (select 1 from kopie where kopie.oid = t.oid)),
    'blijft', (select coalesce(jsonb_agg(t.naam order by t.naam), '[]') from tabel t where t.relkind = 'r' and t.nspname in (${SCHEMAS.map(lit).join(', ')})
      and not exists (select 1 from leeg where leeg.oid = t.oid)),
    'herstel', pg_catalog.to_regnamespace('herstel') is not null) into uit;
  if to_regclass('supabase_migrations.schema_migrations') is not null then
    execute 'select jsonb_build_object(''migratie'', max(version)) from supabase_migrations.schema_migrations' into x; uit := uit || x;
  end if;
  if to_regclass('auth.users') is not null then execute 'select jsonb_build_object(''accounts'', count(*)) from auth.users' into x; uit := uit || x; end if;
  if to_regclass('intern.backups') is not null then
    execute 'select jsonb_build_object(''kopieen'', count(*), ''bekend'', coalesce(bool_or(sha256 = $1), false)) from intern.backups where klaar_at is not null' into x using ${lit(som)};
    uit := uit || x;
  end if;
  perform pg_catalog.set_config('fillem.kijk', uit::text, true);
end`;
  return `begin read only;\nset local statement_timeout = '60s';\ndo ${lit(body)};\nselect pg_catalog.current_setting('fillem.kijk');\ncommit;\n`;
}

/**
 * Mag dit, en wat moet Laurens eerst weten? server: de uitkomst van sqlKijk; ref: de code van het project; migraties: alle nummers in
 * supabase/migrations. → {nee: [], letOp: []}. Staat er iets in nee, dan gaat het niet door.
 */
export function oordeel(stand, k, server, { ref, migraties = [], toch = false }) {
  const nee = [], letOp = [], tenzij = tekst => { if (toch) letOp.push(tekst); else nee.push(`${tekst} Weet je het zeker, zet er dan --toch achter.`) };
  if (stand !== 'nieuw' && ref !== 'lokaal' && k.project !== ref) tenzij(`Deze kopie is van ${project(k.project)}, en dit is ${project(ref)}.`);
  else if (server.kopieen && !server.bekend && stand !== 'nieuw') tenzij('Dit bestand staat niet in de lijst met kopieën van deze server. Is het niet door een ander neergezet?');
  // Iedereen met de openbare sleutel kan een bestand maken dat opengaat, ook met een oude tijd erin. De tijd bij Cloudflare kan niemand kiezen.
  else if (!server.kopieen) letOp.push("Deze server heeft geen lijst met kopieën. Kijk daarom bij Cloudflare wanneer dit bestand is neergezet: dat hoort een paar minuten na 'Gemaakt' te zijn. Is het later, gebruik het dan niet, want dan kan een ander het gemaakt hebben.");
  if (stand === 'ernaast') {
    if (server.herstel) nee.push('Er staat al een kopie naast de echte tabellen. Haal die eerst weg met: node tools/backup-terug.mjs weg');
    return { nee, letOp };
  }

  if (stand === 'nieuw' && server.accounts) nee.push(`Er staan al ${server.accounts} accounts op deze server, dus dit is geen nieuw project. Neem 'alles' in plaats van 'nieuw'.`);
  else if (stand === 'nieuw' && server.kopieen) nee.push("Deze server maakte zelf al backups, dus dit is geen nieuw project, ook al staan er geen accounts op. Neem 'alles' in plaats van 'nieuw': dan blijft de noodknop zoals hij staat.");
  if (stand === 'alles' && !server.accounts && !server.kopieen) letOp.push("Er staan geen accounts op deze server. Is dit een nieuw project? Neem dan 'nieuw' in plaats van 'alles': dan komen ook de vlaggen mee.");
  if (!server.migratie) nee.push('Deze server heeft nog geen tabellen van Fillem. Zet eerst de migraties erop (npx supabase db push).');
  else if (server.migratie < k.migratie) nee.push(`Deze server loopt achter: zijn laatste migratie is ${server.migratie}, die van de kopie ${k.migratie}. Zet eerst de migraties erop (npx supabase db push).`);
  else {
    const mist = teVervangen(stand, k).flatMap(b => { const er = server.kolommen[heet(b)]; return er ? b.kolommen.filter(x => !er.includes(x)).map(x => `${heet(b)}.${x}`) : [heet(b)] });
    if (mist.length) nee.push(`Dit staat wel in de kopie, maar niet (meer) op de server: ${mist.join(', ')}. Zet de kopie er dan naast met 'ernaast', en haal het van daaruit over.`);
    if (server.migratie > k.migratie) {
      const later = migraties.filter(m => m > k.migratie && m <= server.migratie);
      letOp.push(`Na deze kopie kwamen er nog migraties bij (${later.join(', ') || server.migratie}). Kijk eerst na of die ook gegevens omzetten: dat gebeurt nu niet opnieuw.`);
    }
  }
  const vreemd = server.ook_leeg.filter(n => !SCHEMAS.concat('auth').includes(n.split('.')[0]));
  if (vreemd.length) nee.push(`Hierdoor zouden ook tabellen van Supabase zelf leeg worden: ${vreemd.join(', ')}.`);
  const leeg = server.ook_leeg.filter(n => !(n in NIET) && !n.startsWith('auth.') && !vreemd.includes(n));
  if (leeg.length) letOp.push(`Deze tabellen staan niet in de kopie en worden toch leeg: ${leeg.join(', ')}.`);
  const blijft = server.blijft.filter(n => !(n in NIET));
  if (blijft.length) letOp.push(`Deze tabellen staan niet in de kopie en blijven zoals ze zijn: ${blijft.join(', ')}.`);
  return { nee, letOp };
}

// Supabase breekt een opdracht na 2 minuten af (statement_timeout): dat kan hier te kort zijn. Wel hooguit 30 seconden wachten tot niemand een tabel bezet houdt.
const BEGIN = `begin;
set local lock_timeout = '30s';
set local statement_timeout = 0;
set local idle_in_transaction_session_timeout = 0;
set local client_min_messages = warning;
`;
const vul = (tabel, b, buf) => [`copy ${tabel} (${b.kolommen.map(citeer).join(', ')}) from stdin;\n`, buf.subarray(b.van, b.tot), '\\.\n'];
/** Staat alles er? Zo niet, dan een fout: dan gaat de hele transactie terug. paren: [tabel, naam, aantal] */
const slot = (paren, tellers = []) => `do ${lit(`declare n bigint;
begin
${paren.map(([tabel, naam, aantal]) => `  select count(*) into n from ${tabel}; if n <> ${Number(aantal)} then raise exception '%', ${lit(`${naam}: ${Number(aantal)} rijen in de kopie, in de database `)} || n; end if;`).join('\n')}
${tellers.map(t => `  perform pg_catalog.setval(${lit(plek(t))}, greatest(${BigInt(t.waarde)}, (select last_value from ${plek(t)})), true);`).join('\n')}
end`)};\ncommit;\n`;

/**
 * Een nieuw project weet zijn eigen adres nog niet, en dan belt de cron niemand: geen backups, en geen herinneringen. De regel in intern.backups zegt dat er
 * vanaf nu elke nacht een kopie hoort te komen. Vergeet je de functie backup of een geheim, dan komt daar de ochtend erna een mail over.
 */
const eersteDag = ref => `select public.zet_project_url('https://${ref}.supabase.co');
insert into intern.backups (nacht, begonnen_at, fout) values (intern.backup_nacht() - 1, pg_catalog.now() - interval '1 day', 'nieuw');\n`;

/**
 * Alles vervangen door wat er in de kopie staat. stand: 'alles' (het project bestaat nog; de vlaggen blijven) of 'nieuw' (een leeg project). ref: de code
 * van dit project. → stukken SQL
 * Een teller gaat nooit terug: krijgt een nieuw bericht een nummer dat een telefoon al kent, dan ziet die telefoon het bericht niet.
 */
export function sqlVervang(stand, k, buf, ref) {
  const er = teVervangen(stand, k);
  return [BEGIN, 'set local session_replication_role = replica;\n', `truncate ${er.map(plek).join(', ')} cascade;\n`, ...er.flatMap(b => vul(plek(b), b, buf)),
    ...(stand === 'nieuw' && ref !== 'lokaal' ? [eersteDag(ref)] : []), slot(er.map(b => [plek(b), heet(b), k.rijen[heet(b)]]), k.tellers)];
}

/**
 * De kopie naast de echte tabellen zetten, in het schema herstel (herstel."public_films"). Raakt niets aan, en de app kan er niet bij. Bestaat een tabel
 * of kolom niet meer op de server, dan wordt alles in die tabel gewoon tekst.
 */
export function sqlErnaast(k, buf, server) {
  const maak = b => {
    const er = server.kolommen[heet(b)], zelfde = er && b.kolommen.every(x => er.includes(x));
    return `create table ${ernaast(b)} ${zelfde ? `as select ${b.kolommen.map(citeer).join(', ')} from ${plek(b)} with no data` : `(${b.kolommen.map(x => `${citeer(x)} text`).join(', ')})`};
alter table ${ernaast(b)} enable row level security;\n`;
  };
  return [BEGIN, 'create schema herstel;\nrevoke all on schema herstel from public;\n', ...k.blokken.flatMap(b => [maak(b), ...vul(ernaast(b), b, buf)]),
    'revoke all on all tables in schema herstel from public, anon, authenticated, service_role;\n', slot(k.blokken.map(b => [ernaast(b), heet(b), k.rijen[heet(b)]]))];
}

/** De kopie ernaast weer weghalen. */
export const sqlWeg = () => `${BEGIN}drop schema if exists herstel cascade;\ncommit;\n`;
