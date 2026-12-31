# De server terugzetten naar een backup

Voor als de database van Supabase stuk is of gegevens kwijt is. **Er zijn nu nog geen backups**, want het gratis pakket van Supabase maakt ze niet. Hoe ze er komen, staat in [plan-backup.md](plan-backup.md). Het script om zo'n kopie terug te zetten is er al (`tools/backup-terug.mjs`). Zodra we het geoefend hebben, komt het in stap 3 hieronder, naast de knop van Supabase.

**Doe dit samen met mij, en niets zonder jouw akkoord:** elke stap verandert de echte database. Oefen het één keer op het testproject, vóór de eerste tester erbij komt.

## Eerst: wat is er gebeurd?

| Wat is er gebeurd? | Wat we doen |
| --- | --- |
| **Er staan verkeerde gegevens in**, of er is van alles als verwijderd gemarkeerd. Bijvoorbeeld door een verkeerde opdracht of een fout in een migratie. | Een deel herstellen: eerst de verkeerde gegevens |
| **Er zijn gegevens echt weg** uit een paar tabellen | Een deel herstellen: wat weg is, terughalen |
| **De database is weg of helemaal kapot** | Het draaiboek verderop. Altijd in **hetzelfde project**: het adres van het project zit in de app, en een nieuwe app door de App Store krijgen duurt dagen. |

**Zet bij verkeerde gegevens nooit alles terug.** Een telefoon die ze al ophaalde, weet niet dat ze fout zijn. Na stap 6 stuurt hij ze gewoon weer op, en dan is alles opnieuw stuk. Bovendien raak je kwijt wat er sindsdien wel goed ging: berichten, vrienden en nieuwe accounts.

## Een deel herstellen

De app kan gewoon open blijven. Neem de laatste kopie van vóór het misging.

**1. Zoek op wanneer het misging.** Eén minuut met heel veel wijzigingen is meestal de verkeerde opdracht. Kijk zo nodig ook bij `kijkbeurten`, `lijsten`, `voorkeuren` en `profielen`. Zijn er gegevens echt weg, dan zie je hier niets, en is de tijd ook niet nodig.

```sql zoeken
select date_trunc('minute', updated_at) as minuut, count(*) from public.films
where updated_at > now() - interval '3 days' group by 1 order by 2 desc limit 5;
```

**2. Zet de kopie naast de echte tabellen.** Daar verandert niemand iets van.

```bash
node tools/backup-terug.mjs ernaast <bestand>
```

**3. Verkeerde gegevens: terug naar de kopie.** Alleen wat in dat stukje tijd veranderde. Neem het zo krap mogelijk: wat iemand in die minuut zelf invulde, gaat ook terug. Wat iemand na de kopie op privé zette of weghaalde, blijft privé of weg. De telefoons halen het daarna vanzelf op.

```sql herstellen
do $herstellen$
declare
  van timestamptz := '2026-12-23T09:14:00Z';
  tot timestamptz := '2026-12-23T09:15:00Z';
  t record;
begin
  for t in
    select w.tabel, w.sleutel, string_agg(format('%I', a.attname), ', ') as kolommen,
      string_agg(case a.attname when 'openbaar' then 'h.openbaar and nu.openbaar' else format('h.%I', a.attname) end, ', ') as uit_kopie,
      case when bool_or(a.attname = 'deleted_at') then ' and (nu.deleted_at is null or nu.deleted_at >= $1 or h.deleted_at is not null)' else '' end as behalve_weg
    from (values ('films', 'id'), ('kijkbeurten', 'id'), ('lijsten', 'id'), ('voorkeuren', 'id'), ('profielen', 'user_id')) w (tabel, sleutel)
    join pg_attribute a on a.attrelid = format('herstel.%I', 'public_' || w.tabel)::regclass and a.attnum > 0 and not a.attisdropped
    where a.attname not in ('id', 'user_id', 'created_at', 'updated_at') group by 1, 2
  loop
    execute format('update public.%1$I nu set (%2$s) = row(%3$s) from herstel.%4$I h where h.%5$I = nu.%5$I and nu.updated_at between $1 and $2%6$s',
      t.tabel, t.kolommen, t.uit_kopie, 'public_' || t.tabel, t.sleutel, t.behalve_weg) using van, tot;
  end loop;
end $herstellen$;
```

**4. Gegevens echt weg: terughalen.** Wat er nog staat, blijft zoals het is. Wie na de kopie zijn account verwijderde of 'Alles wissen' deed, krijgt niets terug. Vul de tijd van de kopie in, liever een paar minuten te vroeg. Dan sturen de telefoons ook op wat er na de kopie bij kwam. **Waren er ook verkeerde gegevens, laat de eerste opdracht (`teruggezet`) dan weg**: anders sturen ze die ook weer op.

```sql terughalen
do $terughalen$
declare
  t record;
begin
  insert into public.app_vlaggen (naam, aan, waarde) values ('teruggezet', true, '2026-12-23T03:00:00Z')
    on conflict (naam) do update set aan = true, waarde = excluded.waarde;
  for t in
    select w.tabel, string_agg(format('%I', a.attname), ', ') as kolommen
    from (values ('films'), ('kijkbeurten'), ('lijsten'), ('voorkeuren')) w (tabel)
    join pg_attribute a on a.attrelid = format('herstel.%I', 'public_' || w.tabel)::regclass and a.attnum > 0 and not a.attisdropped group by 1
  loop
    execute format('insert into public.%1$I (%2$s) select %2$s from herstel.%3$I h where exists (select 1 from auth.users u where u.id = h.user_id)
      and not exists (select 1 from public.account_stand s left join herstel.public_account_stand o using (user_id) where s.user_id = h.user_id and s.gewist_op is distinct from o.gewist_op)
      on conflict do nothing', t.tabel, t.kolommen, 'public_' || t.tabel);
  end loop;
end $terughalen$;
```

**5. Kijk of het klopt, en haal de kopie weer weg.** Alles staat er nu dubbel.

```bash
node tools/backup-terug.mjs weg
```

Gaat het om iets anders, zoals berichten of vrienden, dan maken we de opdracht op dat moment. Alles uit de kopie staat in het schema `herstel`, bijvoorbeeld `herstel.intern_berichten`. Wat na de kopie gemaakt is en daarna stukging, staat nergens meer goed.

## Alles terug: wat er vanzelf goed komt

- **Films, cijfers, kijkbeurten, lijsten en instellingen van na de backup** staan nog op ieders telefoon. Door stap 6 sturen de apps die één keer opnieuw op, ook wat je intussen weghaalde. Dat gaat vanzelf zodra iemand de app opent (`src/core/store/teruggezet.js`, sinds versie 13.24).
- De iPhone-app merkt niets van de noodknop van de website en werkt tijdens het terugzetten gewoon door. Dat kan geen kwaad: wat hij dan verstuurt, stuurt hij later nog een keer. Zijn eigen noodknop (`appDicht`) heb je hier niet nodig.

## Alles terug: wat er niet vanzelf goed komt

- **Accounts die na de backup verwijderd zijn, bestaan weer**, met alles erin. Ons privacybeleid belooft dat ze weg zijn. Stap 5 haalt ze opnieuw weg.
- **Accounts die na de backup gemaakt zijn, bestaan niet meer.** Meldt iemand zich dan opnieuw aan, dan krijgt hij een ander account en verdwijnen zijn films. Daarom gaan nieuwe accounts in stap 1 dicht en maken we ze in stap 4 opnieuw, met hetzelfde id.
- **'Alles wissen' van na de backup** is ongedaan gemaakt. Stap 5 doet het over.
- **Een profiel dat op privé ging, een blokkade of een schorsing** van na de backup is weg. Stap 5 zet ze terug.
- **Berichten, vriendschappen en groepen van na de backup zijn weg.** Een vriend die iemand net verwijderde, is weer zijn vriend.
- **Wachtwoorden gaan ook terug.** Wie zijn wachtwoord pas veranderde, gebruikt het oude of kiest 'Wachtwoord vergeten'. Veel mensen moeten opnieuw inloggen.
- **Beelden van makers** (Storage) zitten niet in de backup.

## Het draaiboek

### 1. Alles dicht

- De noodknop aan ([website/README.md](../website/README.md)).
- **Authentication → Sign In / Providers → Allow new users to sign up** uit.

### 2. Bewaren wat er na de backup gebeurde

Dit kan alleen als de database nog antwoordt. Anders: ga door met stap 3 en kijk bij stap 5 naar 'De database was weg'.

Vul de tijd van de backup in, in UTC en liever een paar minuten te vroeg. Voer dit uit in de **SQL Editor** en bewaar de uitkomst als `bewaard.json`, **buiten de projectmap**: er staan e-mailadressen en versleutelde wachtwoorden in. Plak hem ook niet in een chat.

```sql bewaren
with t as (select timestamptz '2026-12-23T03:00:00Z' as van)
select jsonb_build_object(
  'van',       (select van from t),
  'vlaggen',   (select coalesce(jsonb_agg(to_jsonb(v)), '[]') from public.app_vlaggen v),
  'accounts',  (select coalesce(jsonb_agg(u.id), '[]') from auth.users u),
  'nieuw',     (select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'email', u.email, 'hash', u.encrypted_password, 'meta', u.raw_user_meta_data)), '[]')
                  from auth.users u, t where u.created_at > t.van and u.email_confirmed_at is not null),
  'gewist',    (select coalesce(jsonb_agg(jsonb_build_object('id', a.user_id, 'op', a.gewist_op)), '[]') from public.account_stand a, t where a.gewist_op > t.van),
  'profielen', (select coalesce(jsonb_agg(to_jsonb(p)), '[]') from public.profielen p, t where p.updated_at > t.van),
  'blokkades', (select coalesce(jsonb_agg(to_jsonb(b)), '[]') from public.blokkades b),
  'geschorst', (select coalesce(jsonb_agg(to_jsonb(g)), '[]') from intern.geschorst g),
  'verborgen', (select coalesce(jsonb_agg(to_jsonb(w)), '[]') from intern.verborgen w)
) as bewaard;
```

### 3. Terugzetten

- **Database → Backups**, kies de backup en bevestig. Het project ligt er dan even uit.
- Zet meteen daarna de noodknop weer aan: die stand is ook teruggegaan.
- Migraties van na de backup zijn ook weg. Kijk eerst welke dat zijn met `npx supabase db push --remote=ksqfctahbxokhbykkuwu --dry-run`, en voer hetzelfde dan uit zonder `--dry-run`. (Bij het oefenen: het id van het testproject.)

### 4. Nieuwe accounts opnieuw maken

Staat er bij `nieuw` niemand, dan kun je dit overslaan.

Verwijderde iemand na de backup zijn account en begon die opnieuw met hetzelfde e-mailadres? Dan staat het oude account er nu weer, en is dat adres bezet. Haal het eerst weg, in de **SQL Editor**, met de inhoud van `bewaard.json` op de plek van `PLAK HIER`. Was er zo iemand niet, dan verandert dit niets.

```sql vrijmaken
with b as (select $bewaard$PLAK HIER$bewaard$::jsonb as j)
delete from auth.users u using b, jsonb_array_elements(b.j->'nieuw') n
where lower(u.email) = lower(n->>'email') and not (b.j->'accounts' ? u.id::text);
```

Daarna met dit scriptje, dat de geheime sleutel uit `.env` gebruikt. Het hoort niet in git en mag daarna weg. Er moet achter elk nummer 'staat er weer' komen. Zo niet, zoek dat eerst uit: stap 5 kan het niet voor je herstellen.

```js
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
for (const u of JSON.parse(readFileSync(process.argv[2], 'utf8')).nieuw || []) {
  const { error } = await sb.auth.admin.createUser({ id: u.id, email: u.email, password_hash: u.hash, email_confirm: true, user_metadata: u.meta });
  console.log(u.id, error ? error.message : 'staat er weer');
}
```

### 5. Overdoen wat mensen na de backup deden

Plak de inhoud van `bewaard.json` op de plek van `PLAK HIER`. Het gaat in één keer goed, of er verandert niets.

Zouden er meer dan twintig accounts weggaan, dan stopt het. Kijk dan eerst of `bewaard.json` wel compleet is. Klopt het toch, zet dan een hoger getal bij `hooguit`.

Het stopt ook als er meer dan twintig profielen zouden veranderen. Kijk dan in `bewaard.json` of de ramp ook in de profielen zit, want die zou je zo terugzetten. Zo ja, zet dan `true` bij `alleen_prive`: hij neemt dan alleen over wie zijn profiel op privé zette.

```sql overdoen
do $draaiboek$
declare
  b jsonb := $bewaard$PLAK HIER$bewaard$;
  hooguit int := 20;
  alleen_prive boolean := false;
  veranderd int;
  g record;
begin
  -- accounts die na de backup verwijderd zijn
  if coalesce(jsonb_array_length(b->'accounts'), 0) = 0 then raise exception 'De lijst met accounts is leeg'; end if;
  if (select count(*) from auth.users u where not (b->'accounts' ? u.id::text)) > hooguit then raise exception 'Er zouden te veel accounts weggaan'; end if;
  delete from auth.users u where not (b->'accounts' ? u.id::text);

  -- 'Alles wissen': als weggehaald markeren, niet echt wissen. Een toestel dat de films intussen ophaalde, haalt ze dan ook weg.
  for g in select (x->>'id')::uuid as id, (x->>'op')::timestamptz as op from jsonb_array_elements(b->'gewist') x where (b->'accounts') ? (x->>'id') loop
    update public.kijkbeurten set deleted_at = now(), rev = '' where user_id = g.id and updated_at <= g.op and deleted_at is null;
    update public.films       set deleted_at = now()           where user_id = g.id and updated_at <= g.op and deleted_at is null;
    update public.lijsten     set deleted_at = now()           where user_id = g.id and updated_at <= g.op and deleted_at is null;
    update public.voorkeuren  set deleted_at = now()           where user_id = g.id and updated_at <= g.op and deleted_at is null;
    insert into public.account_stand (user_id, gewist_op) values (g.id, g.op) on conflict (user_id) do update set gewist_op = excluded.gewist_op;
  end loop;

  -- profielen: privé blijft altijd privé, de rest alleen als de ramp er niet in zit. Daarna de profielen van nieuwe accounts
  update public.profielen p set openbaar = false from jsonb_populate_recordset(null::public.profielen, b->'profielen') n where n.user_id = p.user_id and not n.openbaar and p.openbaar;
  if not alleen_prive then
    update public.profielen p set gebruikersnaam = n.gebruikersnaam, weergavenaam = n.weergavenaam, bio = n.bio, openbaar = n.openbaar, code = n.code, reviews_gevraagd = n.reviews_gevraagd,
        naam_gewijzigd_op = n.naam_gewijzigd_op, oude_naam = n.oude_naam from jsonb_populate_recordset(null::public.profielen, b->'profielen') n
      where n.user_id = p.user_id and (p.gebruikersnaam, p.weergavenaam, p.bio, p.openbaar, p.code) is distinct from (n.gebruikersnaam, n.weergavenaam, n.bio, n.openbaar, n.code);
    get diagnostics veranderd = row_count;
    if veranderd > hooguit then raise exception 'Er zouden te veel profielen veranderen'; end if;
  end if;
  insert into public.profielen select n.* from jsonb_populate_recordset(null::public.profielen, b->'profielen') n where exists (select 1 from auth.users u where u.id = n.user_id)
    on conflict (user_id) do nothing;

  -- blokkades, schorsingen en verborgen teksten
  insert into public.blokkades select n.* from jsonb_populate_recordset(null::public.blokkades, b->'blokkades') n
    where (b->'accounts') ? n.blokker::text and (b->'accounts') ? n.geblokkeerd::text on conflict do nothing;
  insert into intern.geschorst select n.* from jsonb_populate_recordset(null::intern.geschorst, b->'geschorst') n on conflict do nothing;
  insert into intern.verborgen select n.* from jsonb_populate_recordset(null::intern.verborgen, b->'verborgen') n on conflict do nothing;
  -- de naam van een groep en een profiel staan in hun eigen tabel, en daar staan ze nu weer: nog eens weghalen
  for g in select w.* from intern.verborgen w where w.soort in ('groep', 'profiel') loop perform intern.verberg(g.soort, g.doel, g.doel_user, g.reden); end loop;

  -- de vlaggen zoals ze stonden (de noodknop staat dus nog aan)
  insert into public.app_vlaggen (naam, aan, waarde) select v->>'naam', (v->>'aan')::boolean, v->>'waarde' from jsonb_array_elements(b->'vlaggen') v
    on conflict (naam) do update set aan = excluded.aan, waarde = excluded.waarde;
end $draaiboek$;
```

**De database was weg?** Dan is er geen `bewaard.json`. Zoek in **Logs → Auth** op `user_deleted` en haal die accounts opnieuw weg bij **Authentication → Users**. Zet de vlaggen met de hand terug. Wie na de backup een account maakte, zie je in dezelfde logs (`user_signedup`): maak die opnieuw met hetzelfde id, zonder wachtwoord. Diegene kiest dan 'Wachtwoord vergeten'.

### 6. De apps vragen om op te sturen wat de server mist

Weer met de tijd van de backup, liever een paar minuten te vroeg. Stond er al een rij `teruggezet` van een eerdere keer, neem dan de vroegste van de twee tijden.

```sql merk
insert into public.app_vlaggen (naam, aan, waarde) values ('teruggezet', true, '2026-12-23T03:00:00Z')
on conflict (naam) do update set aan = true, waarde = excluded.waarde;
```

Laat deze rij daarna staan. Wie de app pas over een maand weer opent, heeft hem dan nog nodig.

### 7. Alles weer open

- **Allow new users to sign up** aan, en de noodknop uit.
- Kijk op je eigen telefoon of je laatste film er nog is. Kijk dan bij Supabase of hij er daar ook staat.
- Kijk naar de **Security Advisor**.
- Gooi `bewaard.json` en het scriptje weg.
- Is er toch iets voorgoed kwijt? Dat kan een datalek zijn, ook als niemand anders het zag. Schrijf het op, en kijk of je het binnen 72 uur moet melden bij de Autoriteit Persoonsgegevens.

## Hoe dit getest is

- De SQL hierboven is letterlijk uitgevoerd op een echte Postgres met alle migraties. Er waren toen vijf accounts: een gewoon account, een verwijderd account, een met 'Alles wissen' op twee toestellen, een nieuw account en een met een profiel dat op privé ging. Alle toestellen synchroniseerden er gewoon doorheen. Daarna klopte alles, op de server en op elk toestel.
- Het opnieuw opsturen is ook getest met duizenden willekeurige reeksen (`test/teruggezet.test.js` bewaakt de belangrijkste).
- **Nog niet getest:** de knop van Supabase zelf en het opnieuw maken van accounts (stap 4). Dat doen we bij het oefenen op het testproject.
