-- Migratie 30 (grote controle, december 2026): chat, groepen en activiteit. Zie docs/ontwerp-fase2.md (S5, S7 en S8).
--
-- 1. Volgorde               Stuurden twee mensen precies tegelijk iets in hetzelfde gesprek, dan kon het lagere nummer later zichtbaar worden dan
--                           het hogere, en sloeg de app dat bericht over. Nu één tegelijk per gesprek.
-- 2. Gelezen                Stuur je iets (of gaat een wachtend bericht vanzelf de deur uit), dan bleven berichten van de ander die je nooit zag
--                           als gelezen staan. Nu telt je eigen bericht alleen mee als je alles ervoor al las.
-- 3. Grens per dag          2.000 berichten per 24 uur en 200 wijzigingen aan groepen per dag ('te-veel-vandaag'). Elk bericht en elke wijziging
--                           geeft alle leden een seintje: één script kon zo het maandtegoed aan live berichten van de hele app opmaken.
-- 4. Onmogelijke momenten   Eén vriend met een kijklijst- of kijkmoment van ver voor 1970 maakte de activiteit voor al zijn vrienden stuk, en de
--                           zaal van een groep bleef hangen op een kijkbeurt in de toekomst. Die tellen niet meer mee.
-- 5. Vrienden vooraan       vrienden() gaf eerst alle verzoeken en dan pas je vrienden. De API geeft hooguit 1.000 rijen: met heel veel verzoeken
--                           vielen je vrienden er dus af.
-- 6. Groep zonder beheerder Wordt de enige beheerder van een groep geschorst, dan wordt wie er het langst in zit ook beheerder.
-- 7. Tegelijk weg           Gaan de laatste twee leden (of beheerders) op hetzelfde moment weg, dan bleef er een groep zonder leden (of zonder
--                           beheerder) achter. Wijzigingen aan de leden gaan nu één voor één.
-- 8. Zelf geschorst         In de lijst met gesprekken las je het nieuwste bericht van een groep nog; in de groep zelf al niet meer.
-- 9. 50 eigen groepen       Telde ook groepen die je al had verlaten; daar kon je zelf niets aan doen. Nu alleen groepen waar je nog in zit.

-- ---------- 1, 2 en 3. een bericht sturen (verder gelijk aan migratie 13) ----------
create or replace function intern.stuur(id uuid, gesprek uuid, tekst text default null, film_id bigint default null)
returns table (volgnr bigint, created_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  t text := nullif(pg_catalog.btrim(coalesce(tekst, ''), E' \t\r\n'), '');
  oud intern.berichten;
  nieuw intern.berichten;
  per_minuut int;
  per_dag int;
begin
  perform intern.moet_lid_zijn(gesprek, wie);
  if id is null then raise exception 'ongeldig' using errcode = 'P0001'; end if;
  -- al eerder aangekomen (opnieuw versturen na slecht bereik): hetzelfde antwoord, geen dubbel bericht
  select * into oud from intern.berichten b where b.id = stuur.id;
  if found then
    if oud.afzender <> wie or oud.gesprek_id <> gesprek then raise exception 'ongeldig' using errcode = 'P0001'; end if;
    return query select oud.volgnr, oud.created_at;
    return;
  end if;
  if t is null and film_id is null then raise exception 'leeg' using errcode = 'P0001'; end if;
  if t is not null and pg_catalog.char_length(t) > 2000 then raise exception 'te-lang' using errcode = 'P0001'; end if;
  if film_id is not null and film_id <= 0 then raise exception 'ongeldig' using errcode = 'P0001'; end if;
  if not intern.mag_sturen(gesprek, wie) then raise exception 'kan-niet-sturen' using errcode = 'P0001'; end if;
  -- grens: 60 per minuut en 2.000 per 24 uur (één slot per afzender, zodat gelijktijdige verzoeken de grens niet samen voorbijgaan)
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('stuur' || wie::text, 0));
  select count(*) filter (where b.created_at > pg_catalog.now() - interval '1 minute'), count(*) into per_minuut, per_dag
  from intern.berichten b where b.afzender = wie and b.created_at > pg_catalog.now() - interval '24 hours';
  if per_dag >= 2000 then raise exception 'te-veel-vandaag' using errcode = 'P0001'; end if;
  if per_minuut >= 60 then raise exception 'te-snel' using errcode = 'P0001'; end if;
  -- in één gesprek één bericht tegelijk: zo is de volgorde van de nummers ook de volgorde waarin ze zichtbaar worden
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('gesprek:' || gesprek::text, 0));
  insert into intern.berichten (id, gesprek_id, afzender, tekst, film_id)
  values (stuur.id, gesprek, wie, t, stuur.film_id)
  on conflict on constraint berichten_pkey do nothing
  returning * into nieuw;
  if nieuw.id is null then   -- precies tegelijk al aangekomen
    select * into oud from intern.berichten b where b.id = stuur.id and b.afzender = wie and b.gesprek_id = gesprek;
    if not found then raise exception 'ongeldig' using errcode = 'P0001'; end if;
    return query select oud.volgnr, oud.created_at;
    return;
  end if;
  -- je eigen bericht heb je gelezen, maar staat er nog iets van een ander dat je niet zag, dan blijft dat ongelezen
  update intern.gesprek_leden l set gelezen_tot = nieuw.volgnr
  where l.gesprek_id = gesprek and l.user_id = wie and l.gelezen_tot < nieuw.volgnr
    and not exists (select 1 from intern.berichten o where o.gesprek_id = gesprek and o.afzender <> wie and o.verwijderd_at is null
                    and o.volgnr > l.gelezen_tot and o.volgnr < nieuw.volgnr);
  perform intern.sein(gesprek, 'bericht', nieuw.volgnr);
  return query select nieuw.volgnr, nieuw.created_at;
end $$;

-- ---------- 4. activiteit (migratie 24) en de zaal ----------
create or replace function intern.activiteit_uit(ids uuid[], alles_van uuid[], voor_moment timestamptz, voor_id uuid, aantal int)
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
      where kb.user_id = vr.uid and kb.deleted_at is null and kb.created_at > 'epoch' and (kb.created_at, kb.id) < (g_moment, g_id)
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
      where vr.alles and fl.user_id = vr.uid and fl.watch and fl.watch_at > 0 and fl.deleted_at is null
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
      where li.user_id = vr.uid and li.deleted_at is null and li.created_at > 'epoch' and (li.created_at, li.id) < (g_moment, g_id)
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

create or replace function intern.groep_zaal(gesprek uuid)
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
      where kb.user_id = l.user_id and kb.deleted_at is null and kb.created_at > 'epoch' and kb.created_at < pg_catalog.now() + interval '1 day'
      order by kb.created_at desc, kb.id desc limit 1
    ) k
    left join public.films fi on fi.user_id = l.user_id and fi.key = k.film_key and fi.deleted_at is null
    where l.gesprek_id = gesprek and intern.kijkrecht(l.user_id) in ('films', 'alles')
    order by k.created_at desc, k.id desc;
end $$;

-- ---------- 5. je vrienden (migratie 9) ----------
create or replace function intern.vrienden()
returns table (gebruikersnaam text, weergavenaam text, status text, sinds timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  return query
    select p.gebruikersnaam::text, p.weergavenaam,
           case when v.status = 'vrienden' then 'vrienden'
                when v.aangevraagd_door = wie then 'verstuurd' else 'binnen' end,
           coalesce(v.geaccepteerd_at, v.created_at)
    from public.vriendschappen v
    join public.profielen p on p.user_id = case when v.a = wie then v.b else v.a end
    where (v.a = wie or v.b = wie)
      and not intern.blokkade_tussen(v.a, v.b)
    order by (v.status = 'vrienden') desc, (v.aangevraagd_door = wie), pg_catalog.lower(p.weergavenaam), p.gebruikersnaam;
end $$;

-- ---------- 3. hoeveel iemand vandaag aan groepen veranderde (net als verzoek_teller: één rij per persoon) ----------
create table intern.groep_teller (
  user_id uuid primary key references auth.users (id) on delete cascade,
  dag     date not null,
  aantal  int not null
);
comment on table intern.groep_teller is 'Hoeveel wijzigingen aan groepen iemand vandaag deed (vangnet tegen scripts). Alleen via functies.';
alter table intern.groep_teller enable row level security;
revoke all on table intern.groep_teller from public, anon, authenticated, service_role;

create function intern.tel_groepswijziging(wie uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into intern.groep_teller as t (user_id, dag, aantal) values (wie, (pg_catalog.now() at time zone 'UTC')::date, 1)
  on conflict (user_id) do update set aantal = case when t.dag = excluded.dag then t.aantal + 1 else 1 end, dag = excluded.dag
  where t.dag <> excluded.dag or t.aantal < 200;
  if not found then raise exception 'te-veel-vandaag' using errcode = 'P0001'; end if;
end $$;

-- ---------- 7. één wijziging tegelijk per groep ----------
-- Berichten sturen kan intussen gewoon door (daarom geen 'for update').
create function intern.slot_groep(gesprek uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from intern.gesprekken g where g.id = gesprek for no key update;
end $$;
revoke execute on function intern.tel_groepswijziging(uuid), intern.slot_groep(uuid) from public, anon, authenticated, service_role;

create or replace function intern.ruim_gesprek_op() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform intern.slot_groep(old.gesprek_id);   -- gaan de laatste twee tegelijk weg, dan ziet de tweede dat de eerste al weg is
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

-- ---------- 3, 7 en 9. groepen beheren (verder gelijk aan migratie 24) ----------
create or replace function intern.maak_groep(id uuid, naam text, leden text[]) returns uuid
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
  if (select count(*) from intern.gesprekken g join intern.gesprek_leden l on l.gesprek_id = g.id and l.user_id = wie
      where g.gemaakt_door = wie and g.soort = 'groep') >= intern.eigen_groepen_max()
     or (select count(*) from intern.gesprek_leden l join intern.gesprekken g on g.id = l.gesprek_id and g.soort = 'groep'
         where l.user_id = wie) >= intern.lid_max() then
    raise exception 'te-veel-groepen' using errcode = 'P0001';
  end if;
  perform intern.kunnen_samen(nieuw, array[wie]);
  perform intern.tel_groepswijziging(wie);
  insert into intern.gesprekken (id, soort, naam, naam_door, gemaakt_door) values (maak_groep.id, 'groep', n, wie, wie)
  on conflict on constraint gesprekken_pkey do nothing;
  if not found then raise exception 'ongeldig' using errcode = 'P0001'; end if;   -- precies tegelijk van iemand anders
  insert into intern.gesprek_leden (gesprek_id, user_id, rol)
  select maak_groep.id, u, case when u = wie then 'beheerder' else 'lid' end from pg_catalog.unnest(array[wie] || nieuw) u;
  perform intern.sein(maak_groep.id, 'groep', 0);
  return maak_groep.id;
end $$;

create or replace function intern.voeg_toe(gesprek uuid, namen text[]) returns int
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  al uuid[];
  nieuw uuid[];
begin
  perform intern.moet_groepslid_zijn(gesprek, wie);
  if intern.is_geschorst(wie) then raise exception 'geschorst' using errcode = 'P0001'; end if;
  -- één tegelijk per groep, zodat twee leden samen niet over de 100 gaan
  perform intern.slot_groep(gesprek);
  select pg_catalog.array_agg(l.user_id) into al from intern.gesprek_leden l where l.gesprek_id = gesprek;
  select coalesce(pg_catalog.array_agg(u), '{}') into nieuw
  from pg_catalog.unnest(intern.vrienden_van_namen(wie, namen)) u where not (u = any (al));
  if pg_catalog.cardinality(nieuw) = 0 then return 0; end if;
  if pg_catalog.cardinality(al) + pg_catalog.cardinality(nieuw) > intern.groep_max() then
    raise exception 'vol' using errcode = 'P0001';
  end if;
  perform intern.kunnen_samen(nieuw, al);
  perform intern.tel_groepswijziging(wie);
  insert into intern.gesprek_leden (gesprek_id, user_id, vanaf, gelezen_tot)
  select gesprek, u, h.hoogste, h.hoogste
  from pg_catalog.unnest(nieuw) u,
       (select coalesce(max(b.volgnr), 0) as hoogste from intern.berichten b where b.gesprek_id = gesprek) h
  on conflict do nothing;
  perform intern.sein(gesprek, 'groep', 0);
  return pg_catalog.cardinality(nieuw);
end $$;

create or replace function intern.haal_weg(gesprek uuid, naam text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  doel uuid := intern.id_van(naam);
begin
  perform intern.slot_groep(gesprek);
  perform intern.moet_beheerder_zijn(gesprek, wie);
  if doel = wie then raise exception 'jezelf' using errcode = 'P0001'; end if;   -- daarvoor is verlaat_groep
  delete from intern.gesprek_leden l where l.gesprek_id = gesprek and l.user_id = doel;
  if not found then return false; end if;
  perform intern.tel_groepswijziging(wie);
  perform intern.sein(gesprek, 'groep', 0);
  perform intern.sein_aan(doel, gesprek, 'groep', 0);
  return true;
end $$;

create or replace function intern.hernoem_groep(gesprek uuid, naam text) returns boolean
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
  perform intern.tel_groepswijziging(wie);
  perform intern.sein(gesprek, 'groep', 0);
  return true;
end $$;

create or replace function intern.maak_beheerder(gesprek uuid, naam text) returns boolean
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
  perform intern.tel_groepswijziging(wie);
  perform intern.sein(gesprek, 'groep', 0);
  return true;
end $$;

-- Weggaan telt niet mee voor de grens per dag: dat moet altijd kunnen.
create or replace function intern.verlaat_groep(gesprek uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
begin
  perform intern.slot_groep(gesprek);
  perform intern.moet_groepslid_zijn(gesprek, wie);
  delete from intern.gesprek_leden l where l.gesprek_id = gesprek and l.user_id = wie;
  perform intern.sein(gesprek, 'groep', 0);
  perform intern.sein_aan(wie, gesprek, 'groep', 0);   -- je andere toestellen
  return true;
end $$;

-- ---------- 6. de enige beheerder wordt geschorst ----------
create function intern.geef_beheer_door() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  groep uuid;
begin
  for groep in
    update intern.gesprek_leden l set rol = 'beheerder'
    from (
      select distinct on (x.gesprek_id) x.gesprek_id, x.user_id
      from intern.gesprek_leden ik
      join intern.gesprekken g on g.id = ik.gesprek_id and g.soort = 'groep'
      join intern.gesprek_leden x on x.gesprek_id = ik.gesprek_id and not intern.is_geschorst(x.user_id)
      where ik.user_id = new.user_id and ik.rol = 'beheerder'
        and not exists (select 1 from intern.gesprek_leden b
                        where b.gesprek_id = ik.gesprek_id and b.rol = 'beheerder' and not intern.is_geschorst(b.user_id))
      order by x.gesprek_id, x.created_at, x.user_id
    ) o
    where l.gesprek_id = o.gesprek_id and l.user_id = o.user_id
    returning l.gesprek_id
  loop
    perform intern.sein(groep, 'groep', 0);
  end loop;
  return null;
end $$;
revoke execute on function intern.geef_beheer_door() from public, anon, authenticated, service_role;
create trigger geschorst_beheer_door after insert on intern.geschorst
  for each row execute function intern.geef_beheer_door();

-- ---------- 8. van wie zie je niets (migratie 24) ----------
-- Ben je zelf geschorst, dan van niemand: zelfde regel als intern.blokkade_tussen, die een schorsing twee kanten op telt.
create or replace function intern.onzichtbaar_voor(wie uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select k.geblokkeerd from public.blokkades k where k.blokker = wie
  union select k.blokker from public.blokkades k where k.geblokkeerd = wie
  union select g.user_id from intern.geschorst g where g.user_id <> wie
  union select l.user_id from intern.gesprek_leden ik join intern.gesprek_leden l on l.gesprek_id = ik.gesprek_id and l.user_id <> wie
        where ik.user_id = wie and (select intern.is_geschorst(wie))
$$;
