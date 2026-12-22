-- Migratie 24 (fase 2, blok S8a): groepen van vrienden. Zie docs/plan-fase2.md (keuze 8), docs/ontwerp-fase2.md en
-- docs/ontwerp/stappen/11-echte-groepen.md. Zoals sinds migratie 8: logica in intern (security definer), in public alleen
-- een doorgeefluik (security invoker). De tabellen zijn die van migratie 13 (chat): een groep is een gesprek van soort
-- 'groep', dus berichten, ongelezen en live werken hetzelfde.
--
-- Regels:
--   - je voegt alleen je eigen vrienden toe; leden hoeven onderling niet bevriend te zijn. Ze zijn er meteen bij;
--   - wie een blokkade heeft met een lid, komt er niet in (de fout zegt niet met wie). Zitten twee mensen al samen in een
--     groep als de een de ander blokkeert, dan blijven ze lid, maar zien ze niets meer van elkaar: niet in de ledenlijst,
--     de zaal en de activiteit, en berichten komen terug als verborgen, zonder naam;
--   - wie er later bij komt, ziet alleen de berichten vanaf dat moment (gesprek_leden.vanaf);
--   - grenzen: 100 leden, 50 groepen die je zelf maakte, lid van hooguit 500 (elk op één plek: *_max hieronder);
--   - de maker is beheerder. Gaat de laatste beheerder weg, dan wordt wie er het langst in zit beheerder; dat geldt ook als
--     zijn account verdwijnt (trigger). Is er niemand meer, dan gaat de groep weg (trigger uit migratie 13);
--   - wat je van een lid ziet, bepaalt intern.kijkrecht (migratie 10): vriend of jezelf = kijkbeurten, kijklijst en lijsten;
--     open profiel = kijkbeurten en lijsten; privé = alleen de naam; blokkade = niets.
--
-- Functies (allemaal alleen voor leden, behalve maak_groep):
--   maak_groep(id, naam, leden)     → id (het id maakt de app: nog eens hetzelfde verzoek geeft dezelfde groep)
--   voeg_toe(gesprek, namen)        → hoeveel mensen erbij kwamen
--   haal_weg(gesprek, naam), hernoem_groep(gesprek, naam), maak_beheerder(gesprek, naam)     alleen een beheerder
--   verlaat_groep(gesprek), demp(gesprek, aan)     (demp ook voor een gesprek met één vriend)
--   groep_leden(gesprek), groep_zaal(gesprek), groep_activiteit(gesprek, voor_moment, voor_id, aantal)
--   mijn_groepen()                  → voor 'Mijn gegevens downloaden' (AVG)
-- Foutsleutels: niet-gevonden, geen-vriend, geen-beheerder, naam, leeg, vol, te-veel-groepen, niet-samen, geschorst,
-- verborgen, jezelf, ongeldig.
--
-- Aangepast: mag_sturen, gesprekken (één rij per gesprek), berichten, gelezen, mijn_berichten, activiteit (zelfde
-- uitkomst, het zoeken zit nu in intern.activiteit_uit) en melden (soort 'groep').

-- ---------- grenzen: elk op één plek ----------
create function intern.groep_max() returns int language sql immutable set search_path = '' as $$ select 100 $$;
create function intern.eigen_groepen_max() returns int language sql immutable set search_path = '' as $$ select 50 $$;
create function intern.lid_max() returns int language sql immutable set search_path = '' as $$ select 500 $$;

-- ---------- tabellen ----------
-- naam_door: wie de naam het laatst zette (voor de moderatie: de naam is wat er aan een groep te melden is).
alter table intern.gesprekken
  add column naam text,
  add column naam_door uuid references auth.users (id) on delete set null,
  add constraint gesprekken_naam check (
    case when soort = 'groep'
      then naam is not null and pg_catalog.char_length(pg_catalog.btrim(naam)) between 1 and 60 and naam !~ '[[:cntrl:]]'
      else naam is null end);
create index gesprekken_naam_door on intern.gesprekken (naam_door) where naam_door is not null;
-- vanaf: alleen berichten met een hoger volgnummer zijn voor dit lid (0 = alles).
alter table intern.gesprek_leden add column vanaf bigint not null default 0;

-- ---------- hulpfuncties (alleen intern) ----------
-- Een groepsnaam klaarmaken, of een fout: 1 tot 60 tekens, zonder rare tekens, door het woordfilter voor namen.
create function intern.groep_naam(naam text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  n text := pg_catalog.btrim(coalesce(naam, ''));
begin
  if pg_catalog.char_length(n) not between 1 and 60 or n ~ '[[:cntrl:]]' or not intern.tekst_toegestaan(n, true) then
    raise exception 'naam' using errcode = 'P0001';
  end if;
  return n;
end $$;

create function intern.is_geschorst(wie uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from intern.geschorst g where g.user_id = wie)
$$;

-- Is dit een groep waar je in zit? Zo niet: 'niet-gevonden'.
create function intern.moet_groepslid_zijn(gesprek uuid, wie uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  perform intern.moet_lid_zijn(gesprek, wie);
  if not exists (select 1 from intern.gesprekken g where g.id = gesprek and g.soort = 'groep') then
    raise exception 'niet-gevonden' using errcode = 'P0001';
  end if;
end $$;

create function intern.moet_beheerder_zijn(gesprek uuid, wie uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  perform intern.moet_groepslid_zijn(gesprek, wie);
  if intern.is_geschorst(wie) then raise exception 'geschorst' using errcode = 'P0001'; end if;
  if not exists (select 1 from intern.gesprek_leden l
                 where l.gesprek_id = gesprek and l.user_id = wie and l.rol = 'beheerder') then
    raise exception 'geen-beheerder' using errcode = 'P0001';
  end if;
end $$;

-- Van wie zie je niets (blokkade in welke richting ook, of geschorst)? Als verzameling, zodat tellen over veel groepen
-- niet per persoon een vraag kost. Zelfde regel als intern.blokkade_tussen.
create function intern.onzichtbaar_voor(wie uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select k.geblokkeerd from public.blokkades k where k.blokker = wie
  union select k.blokker from public.blokkades k where k.geblokkeerd = wie
  union select g.user_id from intern.geschorst g where g.user_id <> wie
$$;

-- Namen → accounts die wie mag toevoegen: allemaal vrienden, zonder blokkade. Jezelf en dubbele namen vallen weg.
create function intern.vrienden_van_namen(wie uuid, namen text[]) returns uuid[]
language plpgsql stable security definer set search_path = '' as $$
declare
  uit uuid[] := '{}';
  n text;
  doel uuid;
begin
  if coalesce(pg_catalog.cardinality(namen), 0) > intern.groep_max() then raise exception 'vol' using errcode = 'P0001'; end if;
  foreach n in array coalesce(namen, '{}') loop
    doel := intern.id_van(n);
    if doel = wie or doel = any (uit) then continue; end if;
    if doel is null or intern.blokkade_tussen(wie, doel) or not exists (
         select 1 from public.vriendschappen v
         where v.a = least(wie, doel) and v.b = greatest(wie, doel) and v.status = 'vrienden') then
      raise exception 'geen-vriend' using errcode = 'P0001';
    end if;
    uit := uit || doel;
  end loop;
  return uit;
end $$;

-- Kunnen deze nieuwe mensen erbij? Geen blokkade tussen een nieuw iemand en wie dan ook in de groep, en niemand boven
-- de 500 groepen. De fout zegt niet om wie het gaat.
create function intern.kunnen_samen(nieuw uuid[], al uuid[]) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if exists (select 1 from public.blokkades k
             where (k.blokker = any (nieuw) and k.geblokkeerd = any (nieuw || al))
                or (k.geblokkeerd = any (nieuw) and k.blokker = any (al)))
     or exists (select 1 from intern.gesprek_leden l join intern.gesprekken g on g.id = l.gesprek_id and g.soort = 'groep'
                where l.user_id = any (nieuw) group by l.user_id having count(*) >= intern.lid_max()) then
    raise exception 'niet-samen' using errcode = 'P0001';
  end if;
end $$;

-- Een seintje naar het kanaal van één account. Gaat het over de groep zelf (naam, leden), dan is het volgnummer 0.
create function intern.sein_aan(lid uuid, gesprek uuid, soort text, volgnr bigint) returns void
language sql security definer set search_path = '' as $$
  select realtime.send(pg_catalog.jsonb_build_object('g', gesprek, 'v', volgnr), soort, 'gebruiker:' || lid::text, true)
$$;

-- Ging de laatste beheerder weg (zelf, eruit gehaald of account verwijderd), dan volgt wie er het langst in zit; iemand
-- die geschorst is alleen als er niemand anders is. Daarna, zoals eerst: niemand meer over = het gesprek weg.
create or replace function intern.ruim_gesprek_op() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from intern.gesprekken g
  where g.id = old.gesprek_id and not exists (select 1 from intern.gesprek_leden l where l.gesprek_id = g.id);
  if old.rol = 'beheerder' and not exists (select 1 from intern.gesprek_leden l
                                           where l.gesprek_id = old.gesprek_id and l.rol = 'beheerder') then
    update intern.gesprek_leden l set rol = 'beheerder'
    where l.gesprek_id = old.gesprek_id and l.user_id = (
      select x.user_id from intern.gesprek_leden x where x.gesprek_id = old.gesprek_id
      order by intern.is_geschorst(x.user_id), x.created_at, x.user_id limit 1);
  end if;
  return null;
end $$;

-- ---------- groepen beheren ----------
create function intern.maak_groep(id uuid, naam text, leden text[]) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  n text;
  nieuw uuid[];
  oud intern.gesprekken;
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if id is null then raise exception 'ongeldig' using errcode = 'P0001'; end if;
  -- één tegelijk per maker, zodat de grens van 50 klopt en hetzelfde verzoek twee keer één groep geeft
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('groep:' || wie::text, 0));
  select * into oud from intern.gesprekken g where g.id = maak_groep.id;
  if found then
    if oud.soort <> 'groep' or oud.gemaakt_door is distinct from wie then raise exception 'ongeldig' using errcode = 'P0001'; end if;
    return oud.id;
  end if;
  if intern.is_geschorst(wie) then raise exception 'geschorst' using errcode = 'P0001'; end if;
  n := intern.groep_naam(naam);
  nieuw := intern.vrienden_van_namen(wie, leden);
  if pg_catalog.cardinality(nieuw) = 0 then raise exception 'leeg' using errcode = 'P0001'; end if;
  if pg_catalog.cardinality(nieuw) + 1 > intern.groep_max() then raise exception 'vol' using errcode = 'P0001'; end if;
  if (select count(*) from intern.gesprekken g where g.gemaakt_door = wie and g.soort = 'groep') >= intern.eigen_groepen_max()
     or (select count(*) from intern.gesprek_leden l join intern.gesprekken g on g.id = l.gesprek_id and g.soort = 'groep'
         where l.user_id = wie) >= intern.lid_max() then
    raise exception 'te-veel-groepen' using errcode = 'P0001';
  end if;
  perform intern.kunnen_samen(nieuw, array[wie]);
  insert into intern.gesprekken (id, soort, naam, naam_door, gemaakt_door) values (maak_groep.id, 'groep', n, wie, wie)
  on conflict on constraint gesprekken_pkey do nothing;
  if not found then raise exception 'ongeldig' using errcode = 'P0001'; end if;   -- precies tegelijk van iemand anders
  insert into intern.gesprek_leden (gesprek_id, user_id, rol)
  select maak_groep.id, u, case when u = wie then 'beheerder' else 'lid' end from pg_catalog.unnest(array[wie] || nieuw) u;
  perform intern.sein(maak_groep.id, 'groep', 0);
  return maak_groep.id;
end $$;

create function intern.voeg_toe(gesprek uuid, namen text[]) returns int
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  al uuid[];
  nieuw uuid[];
begin
  perform intern.moet_groepslid_zijn(gesprek, wie);
  if intern.is_geschorst(wie) then raise exception 'geschorst' using errcode = 'P0001'; end if;
  -- één tegelijk per groep, zodat twee leden samen niet over de 100 gaan
  perform 1 from intern.gesprekken g where g.id = gesprek for update;
  select pg_catalog.array_agg(l.user_id) into al from intern.gesprek_leden l where l.gesprek_id = gesprek;
  select coalesce(pg_catalog.array_agg(u), '{}') into nieuw
  from pg_catalog.unnest(intern.vrienden_van_namen(wie, namen)) u where not (u = any (al));
  if pg_catalog.cardinality(nieuw) = 0 then return 0; end if;
  if pg_catalog.cardinality(al) + pg_catalog.cardinality(nieuw) > intern.groep_max() then
    raise exception 'vol' using errcode = 'P0001';
  end if;
  perform intern.kunnen_samen(nieuw, al);
  insert into intern.gesprek_leden (gesprek_id, user_id, vanaf, gelezen_tot)
  select gesprek, u, h.hoogste, h.hoogste
  from pg_catalog.unnest(nieuw) u,
       (select coalesce(max(b.volgnr), 0) as hoogste from intern.berichten b where b.gesprek_id = gesprek) h
  on conflict do nothing;
  perform intern.sein(gesprek, 'groep', 0);
  return pg_catalog.cardinality(nieuw);
end $$;

create function intern.haal_weg(gesprek uuid, naam text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  doel uuid := intern.id_van(naam);
begin
  perform intern.moet_beheerder_zijn(gesprek, wie);
  if doel = wie then raise exception 'jezelf' using errcode = 'P0001'; end if;   -- daarvoor is verlaat_groep
  delete from intern.gesprek_leden l where l.gesprek_id = gesprek and l.user_id = doel;
  if not found then return false; end if;
  perform intern.sein(gesprek, 'groep', 0);
  perform intern.sein_aan(doel, gesprek, 'groep', 0);
  return true;
end $$;

create function intern.hernoem_groep(gesprek uuid, naam text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  n text;
begin
  perform intern.moet_beheerder_zijn(gesprek, wie);
  -- door de moderatie verborgen: niet zelf terug te zetten (net als een profielnaam)
  if intern.is_verborgen('groep', gesprek) then raise exception 'verborgen' using errcode = 'P0001'; end if;
  n := intern.groep_naam(naam);
  update intern.gesprekken g set naam = n, naam_door = wie where g.id = gesprek and g.naam <> n;
  if not found then return false; end if;
  perform intern.sein(gesprek, 'groep', 0);
  return true;
end $$;

create function intern.maak_beheerder(gesprek uuid, naam text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  doel uuid := intern.id_van(naam);
begin
  perform intern.moet_beheerder_zijn(gesprek, wie);
  if not exists (select 1 from intern.gesprek_leden l where l.gesprek_id = gesprek and l.user_id = doel) then
    raise exception 'niet-gevonden' using errcode = 'P0001';
  end if;
  update intern.gesprek_leden l set rol = 'beheerder' where l.gesprek_id = gesprek and l.user_id = doel and l.rol <> 'beheerder';
  if not found then return false; end if;
  perform intern.sein(gesprek, 'groep', 0);
  return true;
end $$;

create function intern.verlaat_groep(gesprek uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
begin
  perform intern.moet_groepslid_zijn(gesprek, wie);
  delete from intern.gesprek_leden l where l.gesprek_id = gesprek and l.user_id = wie;
  perform intern.sein(gesprek, 'groep', 0);
  perform intern.sein_aan(wie, gesprek, 'groep', 0);   -- je andere toestellen
  return true;
end $$;

create function intern.demp(gesprek uuid, aan boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
begin
  perform intern.moet_lid_zijn(gesprek, wie);
  update intern.gesprek_leden l set gedempt = coalesce(aan, false) where l.gesprek_id = gesprek and l.user_id = wie;
  return coalesce(aan, false);
end $$;

-- ---------- een groep lezen ----------
create function intern.groep_leden(gesprek uuid)
returns table (gebruikersnaam text, weergavenaam text, rol text, relatie text, films_zichtbaar boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
begin
  perform intern.moet_groepslid_zijn(gesprek, wie);
  return query
    select p.gebruikersnaam::text, p.weergavenaam, l.rol,
           case when l.user_id = wie then 'jezelf'
                when v.status = 'vrienden' then 'vrienden'
                when v.aangevraagd_door = wie then 'verstuurd'
                when v.status = 'verzoek' then 'binnen' end,
           r.recht in ('films', 'alles')
    from intern.gesprek_leden l
    join public.profielen p on p.user_id = l.user_id
    cross join lateral (select intern.kijkrecht(l.user_id) as recht) r
    left join public.vriendschappen v on v.a = least(wie, l.user_id) and v.b = greatest(wie, l.user_id) and l.user_id <> wie
    where l.gesprek_id = gesprek and r.recht <> 'geen'
    order by l.created_at, p.gebruikersnaam;
end $$;

-- De laatste kijkbeurt van elk lid van wie je de films mag zien (wie nog niets logde, staat er niet in).
create function intern.groep_zaal(gesprek uuid)
returns table (id uuid, gebruikersnaam text, weergavenaam text, moment timestamptz, film_key text, film_id bigint,
               custom boolean, t text, r smallint, d date, rev text)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform intern.moet_groepslid_zijn(gesprek, auth.uid());
  return query
    select k.id, p.gebruikersnaam::text, p.weergavenaam, k.created_at, k.film_key,
           coalesce(fi.film_id, case when length(k.film_key) <= 16 then substring(k.film_key from 2)::bigint end),
           coalesce(fi.custom, false), case when fi.custom then fi.t end, k.r, k.d,
           case when k.openbaar and k.rev <> '' and not intern.is_verborgen('review', k.id) then k.rev end
    from intern.gesprek_leden l
    join public.profielen p on p.user_id = l.user_id
    cross join lateral (
      select kb.* from public.kijkbeurten kb
      where kb.user_id = l.user_id and kb.deleted_at is null
      order by kb.created_at desc, kb.id desc limit 1
    ) k
    left join public.films fi on fi.user_id = l.user_id and fi.key = k.film_key and fi.deleted_at is null
    where l.gesprek_id = gesprek and intern.kijkrecht(l.user_id) in ('films', 'alles')
    order by k.created_at desc, k.id desc;
end $$;

-- Wat deze accounts deden, nieuwste eerst, per pagina. ids = van wie je kijkbeurten en lijsten mag zien; van wie in
-- 'alles' staat ook de kijklijst. Wie dat zijn, bepaalt de functie die dit aanroept (activiteit, groep_activiteit).
-- Dit is het zoekwerk van activiteit (migratie 23), ongewijzigd.
create function intern.activiteit_uit(ids uuid[], alles_van uuid[], voor_moment timestamptz, voor_id uuid, aantal int)
returns table (soort text, id uuid, gebruikersnaam text, weergavenaam text, moment timestamptz,
               film_key text, film_id bigint, custom boolean, t text, r smallint, d date, rev text,
               lijst_naam text, lijst_aantal int, lijst_items jsonb)
language plpgsql stable security definer set search_path = '' as $$
declare
  n int := least(greatest(coalesce(aantal, 30), 1), 50);
  max_id constant uuid := 'ffffffff-ffff-ffff-ffff-ffffffffffff';
  toekomst timestamptz := now() + interval '1 day';
  g_moment timestamptz := least(coalesce(voor_moment, toekomst), toekomst);
  g_id uuid := case when voor_moment is null or voor_moment > toekomst then max_id else coalesce(voor_id, max_id) end;
  g_ms_exact numeric := pg_catalog.date_part('epoch', g_moment)::numeric * 1000;
  g_ms bigint := pg_catalog.floor(g_ms_exact)::bigint;
  g_id_ms uuid := case when g_ms_exact = g_ms then g_id else max_id end;
begin
  return query
  with vr as (
    select p.user_id as uid, p.gebruikersnaam::text as naam, p.weergavenaam as wnaam, p.user_id = any (alles_van) as alles
    from public.profielen p where p.user_id = any (ids)
  ),
  alles as (
    select 'kijkbeurt'::text as soort, k.id, vr.naam, vr.wnaam, k.created_at as moment,
           k.film_key, coalesce(fi.film_id, case when length(k.film_key) <= 16 then substring(k.film_key from 2)::bigint end) as film_id,
           coalesce(fi.custom, false) as custom, case when fi.custom then fi.t end as t,
           k.r, k.d, case when k.openbaar and k.rev <> '' and not intern.is_verborgen('review', k.id) then k.rev end as rev,
           null::text as lijst_naam, null::int as lijst_aantal, null::jsonb as lijst_items
    from vr
    cross join lateral (
      select kb.* from public.kijkbeurten kb
      where kb.user_id = vr.uid and kb.deleted_at is null and (kb.created_at, kb.id) < (g_moment, g_id)
      order by kb.created_at desc, kb.id desc limit n
    ) k
    left join public.films fi on fi.user_id = vr.uid and fi.key = k.film_key and fi.deleted_at is null
    union all
    select 'kijklijst', f.id, vr.naam, vr.wnaam, pg_catalog.to_timestamp(f.watch_at / 1000.0),
           f.key, f.film_id, f.custom, case when f.custom then f.t end,
           null, null, null, null, null, null
    from vr
    cross join lateral (
      select fl.* from public.films fl
      where vr.alles and fl.user_id = vr.uid and fl.watch and fl.watch_at is not null and fl.deleted_at is null
        and (fl.watch_at, fl.id) < (g_ms, g_id_ms)
      order by fl.watch_at desc, fl.id desc limit n
    ) f
    union all
    select 'lijst', l.id, vr.naam, vr.wnaam, l.created_at,
           null, null, null, null, null, null, null,
           l.name, pg_catalog.jsonb_array_length(l.items), pg_catalog.jsonb_path_query_array(l.items, '$[0 to 3]')
    from vr
    cross join lateral (
      select li.* from public.lijsten li
      where li.user_id = vr.uid and li.deleted_at is null and (li.created_at, li.id) < (g_moment, g_id)
        and not intern.is_verborgen('lijst', li.id)
      order by li.created_at desc, li.id desc limit n
    ) l
  )
  select a.soort, a.id, a.naam, a.wnaam, a.moment, a.film_key, a.film_id, a.custom, a.t, a.r, a.d, a.rev,
         a.lijst_naam, a.lijst_aantal, a.lijst_items
  from alles a
  order by a.moment desc, a.id desc
  limit n;
end $$;

create or replace function intern.activiteit(voor_moment timestamptz default null, voor_id uuid default null, aantal int default 30)
returns table (soort text, id uuid, gebruikersnaam text, weergavenaam text, moment timestamptz,
               film_key text, film_id bigint, custom boolean, t text, r smallint, d date, rev text,
               lijst_naam text, lijst_aantal int, lijst_items jsonb)
language plpgsql stable security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  ids uuid[];
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  select coalesce(pg_catalog.array_agg(x.ander), '{}') into ids
  from (select case when v.a = wie then v.b else v.a end as ander from public.vriendschappen v
        where (v.a = wie or v.b = wie) and v.status = 'vrienden') x
  where not intern.blokkade_tussen(wie, x.ander);
  return query select * from intern.activiteit_uit(ids, ids, voor_moment, voor_id, aantal);
end $$;

create function intern.groep_activiteit(gesprek uuid, voor_moment timestamptz default null, voor_id uuid default null,
                                        aantal int default 30)
returns table (soort text, id uuid, gebruikersnaam text, weergavenaam text, moment timestamptz,
               film_key text, film_id bigint, custom boolean, t text, r smallint, d date, rev text,
               lijst_naam text, lijst_aantal int, lijst_items jsonb)
language plpgsql stable security definer set search_path = '' as $$
declare
  films uuid[];
  alles uuid[];
begin
  perform intern.moet_groepslid_zijn(gesprek, auth.uid());
  select coalesce(pg_catalog.array_agg(x.user_id) filter (where x.recht in ('films', 'alles')), '{}'),
         coalesce(pg_catalog.array_agg(x.user_id) filter (where x.recht = 'alles'), '{}')
  into films, alles
  from (select l.user_id, intern.kijkrecht(l.user_id) as recht from intern.gesprek_leden l where l.gesprek_id = gesprek) x;
  return query select * from intern.activiteit_uit(films, alles, voor_moment, voor_id, aantal);
end $$;

create function intern.mijn_groepen()
returns table (id uuid, naam text, rol text, gedempt boolean, zelf_gemaakt boolean, lid_sinds timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  return query
    select g.id, g.naam, l.rol, l.gedempt, g.gemaakt_door is not distinct from wie, l.created_at
    from intern.gesprek_leden l join intern.gesprekken g on g.id = l.gesprek_id
    where l.user_id = wie and g.soort = 'groep'
    order by l.created_at, g.id;
end $$;

-- ---------- de chat: ook voor groepen ----------
-- 1-op-1 zoals eerst; in een groep mag elk lid dat niet geschorst is.
create or replace function intern.mag_sturen(gesprek uuid, wie uuid) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  s text;
  ander uuid;
begin
  select g.soort into s from intern.gesprekken g
  join intern.gesprek_leden l on l.gesprek_id = g.id and l.user_id = wie
  where g.id = gesprek;
  if not found then return false; end if;
  if s = 'groep' then return not intern.is_geschorst(wie); end if;
  if s <> 'twee' then return false; end if;
  ander := intern.ander_in(gesprek, wie);
  return ander is not null
    and not intern.blokkade_tussen(wie, ander)
    and exists (select 1 from public.vriendschappen v
                where v.a = least(wie, ander) and v.b = greatest(wie, ander) and v.status = 'vrienden');
end $$;

-- In een groep gaat het seintje 'gelezen' alleen naar je eigen toestellen: wie wat las, staat daar niet in beeld, en bij
-- 100 leden zou elke keer lezen 100 seintjes kosten.
create or replace function intern.gelezen(gesprek uuid, volgnr bigint) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  hoogste bigint;
begin
  perform intern.moet_lid_zijn(gesprek, wie);
  select max(b.volgnr) into hoogste from intern.berichten b where b.gesprek_id = gesprek;
  update intern.gesprek_leden l set gelezen_tot = least(gelezen.volgnr, coalesce(hoogste, 0))
  where l.gesprek_id = gesprek and l.user_id = wie and l.gelezen_tot < least(gelezen.volgnr, coalesce(hoogste, 0));
  if not found then return false; end if;
  if exists (select 1 from intern.gesprekken g where g.id = gesprek and g.soort = 'groep') then
    perform intern.sein_aan(wie, gesprek, 'gelezen', least(gelezen.volgnr, hoogste));
  else
    perform intern.sein(gesprek, 'gelezen', least(gelezen.volgnr, hoogste));
  end if;
  return true;
end $$;

-- Eén rij per eigen bericht, ook in een groep; 'aan' is dan de naam van de groep.
create or replace function intern.mijn_berichten(na_volgnr bigint default null, aantal int default 1000)
returns table (id uuid, volgnr bigint, gesprek_id uuid, aan text, tekst text, film_id bigint, created_at timestamptz,
               verwijderd boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  return query
    select b.id, b.volgnr, b.gesprek_id,
           case when g.soort = 'groep' then g.naam
                else (select p.gebruikersnaam::text from public.profielen p where p.user_id = intern.ander_in(g.id, wie)) end,
           b.tekst, b.film_id, b.created_at, b.verwijderd_at is not null
    from intern.berichten b
    join intern.gesprekken g on g.id = b.gesprek_id
    where b.afzender = wie and (na_volgnr is null or b.volgnr > na_volgnr)
    order by b.volgnr
    limit greatest(1, least(coalesce(aantal, 1000), 1000));
end $$;

-- gesprekken: één rij per gesprek. Nieuw: naam, leden (hoeveel je er ziet), gezichten (de eerste zeven, met jou voorop, voor
-- het teken en de kaart van de groep), gedempt en van wie het laatste bericht is. Een groep zonder bericht staat er ook in, met de tijd waarop
-- jij erbij kwam en laatste_volgnr null. De kolommen van migratie 14 blijven staan. De uitvoer verandert: eerst weg.
drop function public.gesprekken();
drop function intern.gesprekken();
create function intern.gesprekken()
returns table (id uuid, soort text, gebruikersnaam text, weergavenaam text, kan_sturen boolean,
               laatste_volgnr bigint, laatste_van_mij boolean, laatste_tekst text, laatste_film_id bigint,
               laatste_verwijderd boolean, laatste_moment timestamptz, ongelezen int, gelezen_tot bigint,
               ander_gelezen_tot bigint, laatste_verborgen boolean,
               naam text, leden int, gezichten jsonb, gedempt boolean, laatste_van text, laatste_van_naam text)
language plpgsql stable security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  weg uuid[];
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  select coalesce(pg_catalog.array_agg(x), '{}') into weg from intern.onzichtbaar_voor(wie) x;
  return query
    select g.id, g.soort, p.gebruikersnaam::text, p.weergavenaam, intern.mag_sturen(g.id, wie),
           b.volgnr, coalesce(b.afzender = wie, false), case when not b.dicht then b.tekst end, case when not b.dicht then b.film_id end,
           coalesce(b.verwijderd_at is not null, false), coalesce(b.created_at, ik.created_at),
           (select count(*)::int from intern.berichten o
            where o.gesprek_id = g.id and o.volgnr > ik.gelezen_tot and o.afzender <> wie and o.verwijderd_at is null
              and (g.soort <> 'groep' or not (o.afzender = any (weg)))),
           ik.gelezen_tot, ander.gelezen_tot, coalesce(b.dicht, false),
           g.naam, gr.leden, gr.gezichten, ik.gedempt,
           case when not b.vreemd then pb.gebruikersnaam::text end, case when not b.vreemd then pb.weergavenaam end
    from intern.gesprek_leden ik
    join intern.gesprekken g on g.id = ik.gesprek_id
    left join lateral (
      select x.*, g.soort = 'groep' and x.afzender = any (weg) as vreemd,
             intern.is_verborgen('bericht', x.id) or (g.soort = 'groep' and x.afzender = any (weg)) as dicht
      from intern.berichten x where x.gesprek_id = g.id and x.volgnr > ik.vanaf order by x.volgnr desc limit 1) b on true
    left join public.profielen pb on pb.user_id = b.afzender
    left join intern.gesprek_leden ander on g.soort = 'twee' and ander.gesprek_id = g.id and ander.user_id <> wie
    left join public.profielen p on p.user_id = ander.user_id
    left join lateral (
      select count(*)::int as leden,
             pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('gebruikersnaam', m.gebruikersnaam, 'weergavenaam', m.weergavenaam)
                                  order by m.nr) filter (where m.nr <= 7) as gezichten
      from (select pl.gebruikersnaam, pl.weergavenaam, pg_catalog.row_number() over (order by l.user_id <> wie, l.created_at, pl.gebruikersnaam) as nr
            from intern.gesprek_leden l join public.profielen pl on pl.user_id = l.user_id
            where l.gesprek_id = g.id and not (l.user_id = any (weg))) m
      where g.soort = 'groep') gr on g.soort = 'groep'
    where ik.user_id = wie and (g.soort = 'groep' or b.volgnr is not null)
    order by coalesce(b.created_at, ik.created_at) desc, b.volgnr desc nulls last, g.id
    limit 500;
end $$;
create function public.gesprekken()
returns table (id uuid, soort text, gebruikersnaam text, weergavenaam text, kan_sturen boolean,
               laatste_volgnr bigint, laatste_van_mij boolean, laatste_tekst text, laatste_film_id bigint,
               laatste_verwijderd boolean, laatste_moment timestamptz, ongelezen int, gelezen_tot bigint,
               ander_gelezen_tot bigint, laatste_verborgen boolean,
               naam text, leden int, gezichten jsonb, gedempt boolean, laatste_van text, laatste_van_naam text)
language sql stable security invoker set search_path = '' as $$ select * from intern.gesprekken() $$;

-- berichten: in een groep alleen vanaf het moment dat je erbij kwam, en van iemand met wie je een blokkade hebt alleen
-- 'verborgen', zonder naam. 1-op-1 blijft een oud gesprek leesbaar, ook na een blokkade (keuze 6).
create or replace function intern.berichten(gesprek uuid, voor_volgnr bigint default null, na_volgnr bigint default null,
                                            aantal int default 50)
returns table (id uuid, volgnr bigint, van_mij boolean, gebruikersnaam text, weergavenaam text, tekst text,
               film_id bigint, created_at timestamptz, verwijderd boolean, verborgen boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  n int := greatest(1, least(coalesce(aantal, 50), 100));
  groep boolean;
  vanaf bigint;
begin
  perform intern.moet_lid_zijn(gesprek, wie);
  if voor_volgnr is not null and na_volgnr is not null then raise exception 'ongeldig' using errcode = 'P0001'; end if;
  select g.soort = 'groep', l.vanaf into groep, vanaf
  from intern.gesprekken g join intern.gesprek_leden l on l.gesprek_id = g.id and l.user_id = wie where g.id = gesprek;
  return query
    select z.id, z.volgnr, z.afzender = wie, p.gebruikersnaam::text, p.weergavenaam,
           case when z.weg or z.vreemd then '' else z.tekst end, case when not (z.weg or z.vreemd) then z.film_id end, z.created_at,
           z.verwijderd_at is not null, z.weg or z.vreemd
    from (
      select y.*, intern.is_verborgen('bericht', y.id) as weg,
             groep and y.afzender <> wie and intern.blokkade_tussen(wie, y.afzender) as vreemd
      from (
        (select * from intern.berichten b
         where b.gesprek_id = gesprek and na_volgnr is null and b.volgnr > vanaf and (voor_volgnr is null or b.volgnr < voor_volgnr)
         order by b.volgnr desc limit n)
        union all
        (select * from intern.berichten b
         where b.gesprek_id = gesprek and na_volgnr is not null and b.volgnr > greatest(na_volgnr, vanaf)
         order by b.volgnr limit n)
      ) y
    ) z
    left join public.profielen p on p.user_id = z.afzender and not z.vreemd
    order by z.volgnr;
end $$;

-- ---------- moderatie: soort 'groep' (doel = id van de groep, gemeld wordt de naam) ----------
alter table intern.meldingen drop constraint meldingen_soort_check;
alter table intern.meldingen add constraint meldingen_soort_check
  check (soort in ('review', 'bericht', 'profiel', 'tmdb_review', 'lijst', 'groep'));
alter table intern.verborgen drop constraint verborgen_soort_check;
alter table intern.verborgen add constraint verborgen_soort_check
  check (soort in ('review', 'bericht', 'profiel', 'tmdb_review', 'lijst', 'groep'));

-- De echte naam van een groep, ook als hij verborgen is (alleen voor de beheerder en de kopie bij een melding).
create function intern.groep_tekst(id uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(v.oud->>'naam', g.naam) from intern.gesprekken g
  left join intern.verborgen v on v.soort = 'groep' and v.doel = g.id::text
  where g.id = groep_tekst.id and g.soort = 'groep'
$$;

-- verberg (migratie 17): een groep heet daarna 'Groep'; de oude naam blijft bewaard, zoals bij een profiel.
create or replace function intern.verberg(soort text, doel text, doel_user uuid, reden text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  oud jsonb;
  b intern.berichten;
begin
  if soort = 'profiel' then
    select pg_catalog.jsonb_build_object('weergavenaam', p.weergavenaam, 'bio', p.bio) into oud
    from public.profielen p where p.user_id = doel::uuid;
  elsif soort = 'groep' then
    select pg_catalog.jsonb_build_object('naam', g.naam) into oud from intern.gesprekken g where g.id = doel::uuid;
  end if;
  -- eerst de rij: komt een tweede melder tegelijk, dan wint de eerste en blijft zijn 'oud' (de echte oude naam en bio)
  insert into intern.verborgen (soort, doel, doel_user, reden, oud) values (soort, doel, doel_user, reden, oud)
  on conflict on constraint verborgen_pkey do nothing;
  if not found then
    if reden = 'beheer' then
      update intern.verborgen v set reden = 'beheer' where v.soort = verberg.soort and v.doel = verberg.doel;
    end if;
    return;
  end if;
  if soort = 'profiel' then
    update public.profielen p set weergavenaam = p.gebruikersnaam, bio = null where p.user_id = doel::uuid;
  end if;
  if soort = 'groep' then
    update intern.gesprekken g set naam = 'Groep' where g.id = doel::uuid and g.soort = 'groep';
    perform intern.sein(doel::uuid, 'groep', 0);
  end if;
  if soort = 'bericht' then
    -- open schermen halen het bericht opnieuw op (alleen een seintje, nooit tekst)
    select * into b from intern.berichten x where x.id = doel::uuid;
    if found then perform intern.sein(b.gesprek_id, 'verborgen', b.volgnr); end if;
  end if;
end $$;

create or replace function intern.zet_terug(soort text, doel text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  oud jsonb;
begin
  delete from intern.verborgen v where v.soort = zet_terug.soort and v.doel = zet_terug.doel returning v.oud into oud;
  if soort = 'profiel' and oud is not null then
    begin
      update public.profielen p set weergavenaam = oud->>'weergavenaam', bio = oud->>'bio'
      where p.user_id = doel::uuid and p.weergavenaam = p.gebruikersnaam and p.bio is null;
    exception when others then null;
    end;
  end if;
  if soort = 'groep' and oud->>'naam' is not null then
    update intern.gesprekken g set naam = oud->>'naam' where g.id = doel::uuid and g.soort = 'groep';
    perform intern.sein(doel::uuid, 'groep', 0);
  end if;
end $$;

-- meld (migratie 23): + groep. Alleen leden; van wie de naam is, is wie hem het laatst zette (null als dat account weg is).
create or replace function intern.meld(soort text, doel text, reden text, toelichting text default null, film_id bigint default null)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  sleutel text := pg_catalog.lower(pg_catalog.btrim(coalesce(doel, '')));
  t text := nullif(pg_catalog.btrim(coalesce(toelichting, '')), '');
  eigenaar uuid;
  rij_id uuid;
  uuid_vorm constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if exists (select 1 from intern.geschorst g where g.user_id = wie) then raise exception 'geschorst' using errcode = 'P0001'; end if;
  if reden is null or reden not in ('spam', 'haat', 'seksueel', 'geweld', 'anders') then
    raise exception 'ongeldig' using errcode = 'P0001';
  end if;
  if t is not null and (char_length(t) > 500 or t ~ '[\x01-\x09\x0b-\x1f\x7f]') then
    raise exception 'te-lang' using errcode = 'P0001';
  end if;

  if soort = 'review' then
    if sleutel !~ uuid_vorm then raise exception 'ongeldig' using errcode = 'P0001'; end if;
    select k.user_id into eigenaar from public.kijkbeurten k
    join public.profielen p on p.user_id = k.user_id
    where k.id = sleutel::uuid and k.openbaar and k.rev is not null and k.rev <> '' and k.deleted_at is null;
  elsif soort = 'bericht' then
    if sleutel !~ uuid_vorm then raise exception 'ongeldig' using errcode = 'P0001'; end if;
    select b.afzender into eigenaar from intern.berichten b
    join intern.gesprek_leden l on l.gesprek_id = b.gesprek_id and l.user_id = wie
    where b.id = sleutel::uuid and b.verwijderd_at is null and b.volgnr > l.vanaf;
  elsif soort = 'profiel' then
    eigenaar := intern.id_van(sleutel);
    sleutel := eigenaar::text;
  elsif soort = 'lijst' then
    -- alleen een lijst die je kunt zien (zelfde regel als lijsten_van); je eigen geeft 'jezelf'
    if sleutel !~ uuid_vorm then raise exception 'ongeldig' using errcode = 'P0001'; end if;
    select l.user_id into eigenaar from public.lijsten l
    where l.id = sleutel::uuid and l.deleted_at is null and intern.kijkrecht(l.user_id) in ('films', 'alles');
  elsif soort = 'groep' then
    if sleutel !~ uuid_vorm then raise exception 'ongeldig' using errcode = 'P0001'; end if;
    perform intern.moet_groepslid_zijn(sleutel::uuid, wie);
    select g.naam_door into eigenaar from intern.gesprekken g where g.id = sleutel::uuid;
  elsif soort = 'tmdb_review' then
    if sleutel !~ '^[0-9a-f]{24}$' or film_id is null or film_id <= 0 then raise exception 'ongeldig' using errcode = 'P0001'; end if;
  else
    raise exception 'ongeldig' using errcode = 'P0001';
  end if;
  if eigenaar is null and soort not in ('tmdb_review', 'groep') then raise exception 'niet-gevonden' using errcode = 'P0001'; end if;
  if eigenaar = wie then raise exception 'jezelf' using errcode = 'P0001'; end if;

  -- één tegelijk per melder, zodat de grens per 24 uur klopt
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('meld:' || wie::text, 0));
  if exists (select 1 from intern.meldingen m where m.melder = wie and m.soort = meld.soort and m.doel = sleutel) then
    return false;
  end if;
  if (select count(*) from intern.meldingen m where m.melder = wie and m.created_at > pg_catalog.now() - interval '24 hours') >= 20 then
    raise exception 'te-veel-vandaag' using errcode = 'P0001';
  end if;
  insert into intern.meldingen (melder, soort, doel, doel_user, film_id, reden, toelichting)
  values (wie, soort, sleutel, eigenaar, case when soort = 'tmdb_review' then meld.film_id end, reden, t)
  returning id into rij_id;

  -- 3 verschillende mensen (profiel ≥ 7 dagen) met een open melding: meteen verbergen. Een TMDB-review alleen beheer.
  if soort <> 'tmdb_review' and (select count(distinct m.melder) from intern.meldingen m
                                 join public.profielen pm on pm.user_id = m.melder
                                 where m.soort = meld.soort and m.doel = sleutel and m.status = 'open'
                                   and pm.created_at <= pg_catalog.now() - interval '7 days') >= 3 then
    perform intern.verberg(soort, sleutel, eigenaar, 'automatisch');
  end if;
  return true;
end $$;

create or replace function intern.meldingen_kopie() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  uuid_vorm constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if new.inhoud is null and new.doel ~ uuid_vorm then
    if new.soort = 'review' then
      select k.rev into new.inhoud from public.kijkbeurten k where k.id = new.doel::uuid;
    elsif new.soort = 'bericht' then
      select coalesce(nullif(b.tekst, ''), case when b.film_id is not null then 'film ' || b.film_id end) into new.inhoud
      from intern.berichten b where b.id = new.doel::uuid;
    elsif new.soort = 'profiel' then
      select coalesce(v.oud->>'weergavenaam', p.weergavenaam) || coalesce(' · ' || coalesce(v.oud->>'bio', p.bio), '')
      into new.inhoud
      from public.profielen p
      left join intern.verborgen v on v.soort = 'profiel' and v.doel = p.user_id::text
      where p.user_id = new.doel::uuid;
    elsif new.soort = 'lijst' then
      new.inhoud := intern.lijst_tekst(new.doel::uuid);
    elsif new.soort = 'groep' then
      new.inhoud := intern.groep_tekst(new.doel::uuid);
    end if;
    new.inhoud := pg_catalog.left(new.inhoud, 2000);
  end if;
  return new;
end $$;

create or replace function intern.open_meldingen()
returns table (soort text, doel text, film_id bigint, gebruikersnaam text, aantal int, redenen text[],
               toelichtingen text[], eerste timestamptz, verborgen boolean, geschorst boolean, inhoud text, gemeld text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if not intern.is_beheerder() then raise exception 'geen-toegang' using errcode = 'P0001'; end if;
  return query
    with open as (
      select m.soort, m.doel, max(m.film_id) as film_id, max(m.doel_user::text)::uuid as doel_user, count(*)::int as aantal,
             pg_catalog.array_agg(distinct m.reden) as redenen,
             pg_catalog.array_agg(m.toelichting order by m.created_at) filter (where m.toelichting is not null) as toelichtingen,
             min(m.created_at) as eerste,
             (pg_catalog.array_agg(m.inhoud order by m.created_at) filter (where m.inhoud is not null))[1] as gemeld
      from intern.meldingen m where m.status = 'open'
      group by m.soort, m.doel
    )
    select o.soort, o.doel, o.film_id, p.gebruikersnaam::text, o.aantal, o.redenen, coalesce(o.toelichtingen, '{}'),
           o.eerste, v.doel is not null, exists (select 1 from intern.geschorst g where g.user_id = o.doel_user),
           case o.soort
             when 'review' then (select k.rev from public.kijkbeurten k where k.id = o.doel::uuid)
             when 'bericht' then (select coalesce(nullif(b.tekst, ''), case when b.film_id is not null then 'film ' || b.film_id end)
                                  from intern.berichten b where b.id = o.doel::uuid)
             when 'profiel' then coalesce(v.oud->>'weergavenaam', p.weergavenaam)
                                 || coalesce(' · ' || coalesce(v.oud->>'bio', p.bio), '')
             when 'lijst' then intern.lijst_tekst(o.doel::uuid)
             when 'groep' then intern.groep_tekst(o.doel::uuid)
           end,
           o.gemeld
    from open o
    left join public.profielen p on p.user_id = o.doel_user
    left join intern.verborgen v on v.soort = o.soort and v.doel = o.doel
    order by o.eerste
    limit 200;
end $$;

create or replace function intern.moderatie_overzicht()
returns table (soort text, doel text, gebruikersnaam text, sinds timestamptz, reden text, inhoud text, film_id bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if not intern.is_beheerder() then raise exception 'geen-toegang' using errcode = 'P0001'; end if;
  return query
    select x.soort, x.doel, x.gebruikersnaam, x.sinds, x.reden, x.inhoud, x.film_id
    from (
      select 'schorsing'::text as soort, g.user_id::text as doel, p.gebruikersnaam::text as gebruikersnaam, g.created_at as sinds,
             null::text as reden, p.weergavenaam as inhoud, null::bigint as film_id
      from intern.geschorst g
      left join public.profielen p on p.user_id = g.user_id
      union all
      select v.soort, v.doel, p.gebruikersnaam::text, v.created_at, v.reden,
             case v.soort
               when 'review' then (select k.rev from public.kijkbeurten k where k.id::text = v.doel)
               when 'bericht' then (select coalesce(nullif(b.tekst, ''), case when b.film_id is not null then 'film ' || b.film_id end)
                                    from intern.berichten b where b.id::text = v.doel)
               when 'profiel' then coalesce(v.oud->>'weergavenaam', p.weergavenaam) || coalesce(' · ' || (v.oud->>'bio'), '')
               when 'lijst' then (select intern.lijst_tekst(l.id) from public.lijsten l where l.id::text = v.doel)
               when 'groep' then v.oud->>'naam'
             end,
             (select max(m.film_id) from intern.meldingen m where m.soort = v.soort and m.doel = v.doel)
      from intern.verborgen v
      left join public.profielen p on p.user_id = v.doel_user
      where not exists (select 1 from intern.meldingen m where m.soort = v.soort and m.doel = v.doel and m.status = 'open')
    ) x
    order by x.sinds desc
    limit 200;
end $$;

-- ---------- doorgeefluiken in public (security invoker; dit roept de app aan) ----------
create function public.maak_groep(id uuid, naam text, leden text[]) returns uuid
language sql security invoker set search_path = '' as $$ select intern.maak_groep(id, naam, leden) $$;
create function public.voeg_toe(gesprek uuid, namen text[]) returns int
language sql security invoker set search_path = '' as $$ select intern.voeg_toe(gesprek, namen) $$;
create function public.haal_weg(gesprek uuid, naam text) returns boolean
language sql security invoker set search_path = '' as $$ select intern.haal_weg(gesprek, naam) $$;
create function public.hernoem_groep(gesprek uuid, naam text) returns boolean
language sql security invoker set search_path = '' as $$ select intern.hernoem_groep(gesprek, naam) $$;
create function public.maak_beheerder(gesprek uuid, naam text) returns boolean
language sql security invoker set search_path = '' as $$ select intern.maak_beheerder(gesprek, naam) $$;
create function public.verlaat_groep(gesprek uuid) returns boolean
language sql security invoker set search_path = '' as $$ select intern.verlaat_groep(gesprek) $$;
create function public.demp(gesprek uuid, aan boolean) returns boolean
language sql security invoker set search_path = '' as $$ select intern.demp(gesprek, aan) $$;
create function public.groep_leden(gesprek uuid)
returns table (gebruikersnaam text, weergavenaam text, rol text, relatie text, films_zichtbaar boolean)
language sql stable security invoker set search_path = '' as $$ select * from intern.groep_leden(gesprek) $$;
create function public.groep_zaal(gesprek uuid)
returns table (id uuid, gebruikersnaam text, weergavenaam text, moment timestamptz, film_key text, film_id bigint,
               custom boolean, t text, r smallint, d date, rev text)
language sql stable security invoker set search_path = '' as $$ select * from intern.groep_zaal(gesprek) $$;
create function public.groep_activiteit(gesprek uuid, voor_moment timestamptz default null, voor_id uuid default null,
                                        aantal int default 30)
returns table (soort text, id uuid, gebruikersnaam text, weergavenaam text, moment timestamptz,
               film_key text, film_id bigint, custom boolean, t text, r smallint, d date, rev text,
               lijst_naam text, lijst_aantal int, lijst_items jsonb)
language sql stable security invoker set search_path = '' as $$
  select * from intern.groep_activiteit(gesprek, voor_moment, voor_id, aantal) $$;
create function public.mijn_groepen()
returns table (id uuid, naam text, rol text, gedempt boolean, zelf_gemaakt boolean, lid_sinds timestamptz)
language sql stable security invoker set search_path = '' as $$ select * from intern.mijn_groepen() $$;

-- ---------- rechten ----------
revoke execute on function intern.groep_max(), intern.eigen_groepen_max(), intern.lid_max(), intern.groep_naam(text),
  intern.is_geschorst(uuid), intern.moet_groepslid_zijn(uuid, uuid), intern.moet_beheerder_zijn(uuid, uuid),
  intern.onzichtbaar_voor(uuid), intern.vrienden_van_namen(uuid, text[]), intern.kunnen_samen(uuid[], uuid[]),
  intern.sein_aan(uuid, uuid, text, bigint), intern.activiteit_uit(uuid[], uuid[], timestamptz, uuid, int), intern.groep_tekst(uuid),
  intern.maak_groep(uuid, text, text[]), intern.voeg_toe(uuid, text[]), intern.haal_weg(uuid, text),
  intern.hernoem_groep(uuid, text), intern.maak_beheerder(uuid, text), intern.verlaat_groep(uuid), intern.demp(uuid, boolean),
  intern.groep_leden(uuid), intern.groep_zaal(uuid), intern.groep_activiteit(uuid, timestamptz, uuid, int),
  intern.mijn_groepen(), intern.gesprekken()
  from public, anon, authenticated, service_role;
grant execute on function intern.maak_groep(uuid, text, text[]), intern.voeg_toe(uuid, text[]), intern.haal_weg(uuid, text),
  intern.hernoem_groep(uuid, text), intern.maak_beheerder(uuid, text), intern.verlaat_groep(uuid), intern.demp(uuid, boolean),
  intern.groep_leden(uuid), intern.groep_zaal(uuid), intern.groep_activiteit(uuid, timestamptz, uuid, int),
  intern.mijn_groepen(), intern.gesprekken()
  to authenticated;
revoke execute on function public.maak_groep(uuid, text, text[]), public.voeg_toe(uuid, text[]), public.haal_weg(uuid, text),
  public.hernoem_groep(uuid, text), public.maak_beheerder(uuid, text), public.verlaat_groep(uuid), public.demp(uuid, boolean),
  public.groep_leden(uuid), public.groep_zaal(uuid), public.groep_activiteit(uuid, timestamptz, uuid, int),
  public.mijn_groepen(), public.gesprekken()
  from public, anon;
grant execute on function public.maak_groep(uuid, text, text[]), public.voeg_toe(uuid, text[]), public.haal_weg(uuid, text),
  public.hernoem_groep(uuid, text), public.maak_beheerder(uuid, text), public.verlaat_groep(uuid), public.demp(uuid, boolean),
  public.groep_leden(uuid), public.groep_zaal(uuid), public.groep_activiteit(uuid, timestamptz, uuid, int),
  public.mijn_groepen(), public.gesprekken()
  to authenticated;

-- ---------- opruimen (dagelijks): ook verborgen groepen die niet meer bestaan ----------
select cron.schedule('kijkboek-meldingen', '37 3 * * *', $cron$
  delete from intern.meldingen where status = 'afgehandeld' and afgehandeld_at < now() - interval '180 days';
  delete from intern.verborgen v where v.soort = 'review'
    and not exists (select 1 from public.kijkbeurten k where k.id::text = v.doel);
  delete from intern.verborgen v where v.soort = 'bericht'
    and not exists (select 1 from intern.berichten b where b.id::text = v.doel);
  delete from intern.verborgen v where v.soort = 'lijst'
    and not exists (select 1 from public.lijsten l where l.id::text = v.doel);
  delete from intern.verborgen v where v.soort = 'groep'
    and not exists (select 1 from intern.gesprekken g where g.id::text = v.doel);
$cron$);
