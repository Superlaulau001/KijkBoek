-- Vrienden die kloppen met wat er net gebeurde (keuring van 29 december 2026):
-- 1. Een seintje (nummer 3). Vraagt iemand je als vriend, of zegt iemand ja, dan hoort je open app dat meteen, op hetzelfde privé kanaal als de chat. Er staat niet
--    in wie het was: de app haalt daarna zelf de lijst op. Ontvrienden, weigeren en intrekken geven geen seintje. Hooguit 100 per persoon per dag, want met een
--    code kun je zo vaak vragen als je wilt; daarna gaat vragen gewoon door, zonder seintje.
-- 2. Intrekken of weigeren (nummer 4). De app zegt er nu bij wat hij op het scherm heeft staan ('verstuurd' of 'binnen'). Zijn jullie intussen vrienden, dan blijft dat
--    zo ('al-vrienden'). Een oudere app zegt niets: dan gaat alles weg, zoals eerst.
-- 3. Een oude gebruikersnaam (nummer 30). Die blijft 30 dagen van jou. Anders kon een ander hem meteen nemen, en trof een scherm dat nog open stond de verkeerde
--    persoon bij het blokkeren. Heeft iemand die je kent net een andere naam, dan werkt zijn oude naam nog wel om hem te blokkeren, te verwijderen of te accepteren.
-- 4. Hooguit 300 keer per dag naar mensen zoeken (nummer 65). Zonder grens kon een script zo de namen van iedereen opvragen. Je telt elke zoekopdracht van twee
--    tekens of meer; de app wacht al even tot je klaar bent met typen. Iemand toevoegen met een code kan daarna gewoon.

-- ---------- 1. het seintje ----------
alter table intern.verzoek_teller add column seintjes int not null default 0, add column gezocht int not null default 0;

create function intern.sein_vriend(van uuid, naar uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  n int;
begin
  insert into intern.verzoek_teller as t (user_id, dag, aantal, seintjes) values (van, (pg_catalog.now() at time zone 'UTC')::date, 0, 1)
  on conflict (user_id) do update
    set aantal = case when t.dag = excluded.dag then t.aantal else 0 end,
        seintjes = case when t.dag = excluded.dag then t.seintjes + 1 else 1 end,
        gezocht = case when t.dag = excluded.dag then t.gezocht else 0 end, dag = excluded.dag
  returning t.seintjes into n;
  if n <= 100 then perform intern.sein_aan(naar, null, 'vriend', 0); end if;
end $$;

-- ---------- 4. zoeken: gelijk aan 20261212140000_vriendschappen.sql, met een teller erbij ----------
create or replace function intern.zoek_profiel(tekst text)
returns table (gebruikersnaam text, weergavenaam text)
language plpgsql volatile security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  t text := pg_catalog.lower(pg_catalog.ltrim(pg_catalog.btrim(coalesce(tekst, '')), '@'));
  n int;
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if t !~ '^[a-z0-9_]{2,20}$' then return; end if;
  insert into intern.verzoek_teller as v (user_id, dag, aantal, gezocht) values (wie, (pg_catalog.now() at time zone 'UTC')::date, 0, 1)
  on conflict (user_id) do update
    set aantal = case when v.dag = excluded.dag then v.aantal else 0 end,
        seintjes = case when v.dag = excluded.dag then v.seintjes else 0 end,
        gezocht = case when v.dag = excluded.dag then v.gezocht + 1 else 1 end, dag = excluded.dag
  returning v.gezocht into n;
  if n > 300 then raise exception 'te-veel-gezocht' using errcode = 'P0001'; end if;
  return query
    select p.gebruikersnaam::text, p.weergavenaam
    from public.profielen p
    where p.gebruikersnaam like pg_catalog.replace(t, '_', '\_') || '%'
      and p.user_id <> wie
      and not intern.blokkade_tussen(wie, p.user_id)
    order by p.gebruikersnaam
    limit 20;
end $$;
create or replace function public.zoek_profiel(tekst text) returns table (gebruikersnaam text, weergavenaam text)
language sql volatile security invoker set search_path = '' as $$ select * from intern.zoek_profiel(tekst) $$;

-- ---------- 3. de oude naam ----------
alter table public.profielen add column oude_naam text collate "C";
comment on column public.profielen.oude_naam is 'Je vorige gebruikersnaam: tot 30 dagen na naam_gewijzigd_op kan niemand anders hem nemen. Daarna gaat hij weg.';
create index profielen_oude_naam on public.profielen (oude_naam) where oude_naam is not null;

create or replace function intern.gebruikersnaam_vrij(naam text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  n text := pg_catalog.lower(pg_catalog.btrim(coalesce(naam, '')));
begin
  if auth.uid() is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if n !~ '^[a-z0-9_]{3,20}$' then return 'naam-vorm'; end if;
  if not intern.naam_toegestaan(n) then return 'naam-niet-toegestaan'; end if;
  if exists (select 1 from public.profielen p where p.gebruikersnaam = n and p.user_id <> auth.uid())
     or exists (select 1 from public.profielen p where p.oude_naam = n and p.user_id <> auth.uid() and p.naam_gewijzigd_op > pg_catalog.now() - interval '30 days') then
    return 'naam-bezet';
  end if;
  return 'ok';
end $$;

create or replace function intern.wijzig_gebruikersnaam(nieuw text) returns public.profielen
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  n text := pg_catalog.lower(pg_catalog.btrim(coalesce(nieuw, '')));
  oud public.profielen;
  status text;
  uit public.profielen;
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  select * into oud from public.profielen p where p.user_id = wie for update;
  if not found then raise exception 'geen-profiel' using errcode = 'P0001'; end if;
  if oud.gebruikersnaam = n then return oud; end if;
  if oud.naam_gewijzigd_op is not null and oud.naam_gewijzigd_op > pg_catalog.now() - interval '30 days' then
    raise exception 'naam-te-vroeg' using errcode = 'P0001';
  end if;
  status := intern.gebruikersnaam_vrij(n);
  if status <> 'ok' then raise exception '%', status using errcode = 'P0001'; end if;
  begin
    update public.profielen p set gebruikersnaam = n, oude_naam = oud.gebruikersnaam, naam_gewijzigd_op = pg_catalog.now() where p.user_id = wie returning * into uit;
  exception when unique_violation then
    raise exception 'naam-bezet' using errcode = 'P0001';
  end;
  return uit;
end $$;

-- Wie heet zo, of heette net nog zo? Dat tweede alleen van iemand die je al kent (vriend, verzoek of door jou geblokkeerd): wie zijn naam verandert om niet meer gevonden te
-- worden, moet niet via zijn oude naam te vinden zijn.
create function intern.id_van_bekende(naam text) returns uuid
language sql stable security definer set search_path = '' as $$
  select coalesce(intern.id_van(naam), (
    select p.user_id from public.profielen p
    where p.oude_naam = pg_catalog.lower(pg_catalog.ltrim(pg_catalog.btrim(coalesce(naam, '')), '@')) and p.naam_gewijzigd_op > pg_catalog.now() - interval '30 days'
      and (exists (select 1 from public.vriendschappen v where v.a = least(auth.uid(), p.user_id) and v.b = greatest(auth.uid(), p.user_id))
        or exists (select 1 from public.blokkades k where k.blokker = auth.uid() and k.geblokkeerd = p.user_id))
    order by p.naam_gewijzigd_op desc limit 1))
$$;

select cron.schedule('kijkboek-oude-namen', '7 4 * * *', $cron$
  update public.profielen set oude_naam = null where oude_naam is not null and naam_gewijzigd_op < now() - interval '30 days';
$cron$);

-- ---------- de functies zelf (verder gelijk aan migratie vriendschappen en moderatie_gaten) ----------
create or replace function intern.vraag_vriend(naam text default null, code text default null)
returns table (gebruikersnaam text, weergavenaam text, status text)
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  ander uuid;
  via boolean := code is not null;
  c text := pg_catalog.regexp_replace(pg_catalog.lower(coalesce(code, '')), '[^a-z0-9]', '', 'g');
  rij public.vriendschappen;
  vandaag date := (pg_catalog.now() at time zone 'UTC')::date;
  teller intern.verzoek_teller;
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if (naam is null) = (code is null) then raise exception 'naam-of-code' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.profielen p where p.user_id = wie) then raise exception 'geen-profiel' using errcode = 'P0001'; end if;
  if exists (select 1 from intern.geschorst g where g.user_id = wie) then raise exception 'geschorst' using errcode = 'P0001'; end if;
  if via then
    select p.user_id into ander from public.profielen p where p.code = c;
  else
    ander := intern.id_van(naam);
  end if;
  if ander is null then raise exception 'niet-gevonden' using errcode = 'P0001'; end if;
  if ander = wie then raise exception 'jezelf' using errcode = 'P0001'; end if;
  -- een geschorst account bestaat voor anderen niet (zelfde antwoord als een onbekende naam)
  if exists (select 1 from intern.geschorst g where g.user_id = ander) then raise exception 'niet-gevonden' using errcode = 'P0001'; end if;
  perform intern.slot_paar(wie, ander);
  -- eerst je eigen blokkade (die ken je al), daarna die van de ander als 'niet-gevonden' (die mag je niet merken)
  if exists (select 1 from public.blokkades k where k.blokker = wie and k.geblokkeerd = ander) then
    raise exception 'geblokkeerd' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.blokkades k where k.blokker = ander and k.geblokkeerd = wie) then
    raise exception 'niet-gevonden' using errcode = 'P0001';
  end if;

  select * into rij from public.vriendschappen v where v.a = least(wie, ander) and v.b = greatest(wie, ander) for update;
  if found and (rij.status = 'vrienden' or rij.aangevraagd_door = wie) then
    null;  -- al vrienden of al gevraagd: niets doen, niets tellen, geen seintje
  elsif found then
    -- de ander vroeg jou al: dan zijn jullie nu vrienden
    update public.vriendschappen v set status = 'vrienden', geaccepteerd_at = pg_catalog.now()
    where v.a = rij.a and v.b = rij.b;
    perform intern.sein_vriend(wie, ander);
  else
    if not via then
      select * into teller from intern.verzoek_teller t where t.user_id = wie for update;
      if found and teller.dag = vandaag and teller.aantal >= 1000 then
        raise exception 'te-veel-vandaag' using errcode = 'P0001';
      end if;
      if (select count(*) from public.vriendschappen v
          where v.aangevraagd_door = wie and v.status = 'verzoek' and not v.via_code) >= 500 then
        raise exception 'te-veel-open' using errcode = 'P0001';
      end if;
      insert into intern.verzoek_teller as t (user_id, dag, aantal) values (wie, vandaag, 1)
      on conflict (user_id) do update
        set aantal = case when t.dag = excluded.dag then t.aantal + 1 else 1 end,
            seintjes = case when t.dag = excluded.dag then t.seintjes else 0 end,
            gezocht = case when t.dag = excluded.dag then t.gezocht else 0 end, dag = excluded.dag;
    end if;
    insert into public.vriendschappen (a, b, aangevraagd_door, via_code)
    values (least(wie, ander), greatest(wie, ander), wie, via);
    perform intern.sein_vriend(wie, ander);
  end if;

  return query
    select p.gebruikersnaam::text, p.weergavenaam,
           case when v.status = 'vrienden' then 'vrienden' else 'verstuurd' end
    from public.profielen p
    join public.vriendschappen v on v.a = least(wie, ander) and v.b = greatest(wie, ander)
    where p.user_id = ander;
end $$;

create or replace function intern.accepteer_vriend(naam text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  ander uuid := intern.id_van_bekende(naam);
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if exists (select 1 from intern.geschorst g where g.user_id = wie) then raise exception 'geschorst' using errcode = 'P0001'; end if;
  if ander is null or ander = wie or exists (select 1 from intern.geschorst g where g.user_id = ander) then
    raise exception 'geen-verzoek' using errcode = 'P0001';
  end if;
  perform intern.slot_paar(wie, ander);
  update public.vriendschappen v set status = 'vrienden', geaccepteerd_at = pg_catalog.now()
  where v.a = least(wie, ander) and v.b = greatest(wie, ander) and v.status = 'verzoek' and v.aangevraagd_door = ander;
  if not found then raise exception 'geen-verzoek' using errcode = 'P0001'; end if;
  perform intern.sein_vriend(wie, ander);
  return true;
end $$;

-- ---------- 2. intrekken, weigeren en ontvrienden ----------
-- oude apps: zelfde naam en zelfde antwoord, er komt alleen een veld bij dat je mag weglaten
drop function public.verwijder_vriend(text);
drop function intern.verwijder_vriend(text);
create function intern.verwijder_vriend(naam text, verwacht text default null) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  ander uuid := intern.id_van_bekende(naam);
  rij public.vriendschappen;
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if ander is null or ander = wie then return false; end if;
  perform intern.slot_paar(wie, ander);
  select * into rij from public.vriendschappen v where v.a = least(wie, ander) and v.b = greatest(wie, ander) for update;
  if not found then return false; end if;
  if verwacht in ('verstuurd', 'binnen') then
    if rij.status = 'vrienden' then raise exception 'al-vrienden' using errcode = 'P0001'; end if;
    if (verwacht = 'verstuurd') is distinct from (rij.aangevraagd_door = wie) then raise exception 'geen-verzoek' using errcode = 'P0001'; end if;
  end if;
  delete from public.vriendschappen v where v.a = rij.a and v.b = rij.b;
  return true;
end $$;
create function public.verwijder_vriend(naam text, verwacht text default null) returns boolean
language sql security invoker set search_path = '' as $$ select intern.verwijder_vriend(naam, verwacht) $$;

create or replace function intern.blokkeer(naam text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  ander uuid := intern.id_van_bekende(naam);
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if ander is null then raise exception 'niet-gevonden' using errcode = 'P0001'; end if;
  if ander = wie then raise exception 'jezelf' using errcode = 'P0001'; end if;
  perform intern.slot_paar(wie, ander);
  insert into public.blokkades (blokker, geblokkeerd) values (wie, ander) on conflict do nothing;
  delete from public.vriendschappen v where v.a = least(wie, ander) and v.b = greatest(wie, ander);
  return true;
end $$;

create or replace function intern.deblokkeer(naam text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  ander uuid := intern.id_van_bekende(naam);
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  delete from public.blokkades k where k.blokker = wie and k.geblokkeerd = ander;
  return found;
end $$;

-- ---------- rechten ----------
revoke execute on function intern.sein_vriend(uuid, uuid), intern.id_van_bekende(text), intern.verwijder_vriend(text, text) from public, anon, authenticated, service_role;
grant execute on function intern.verwijder_vriend(text, text) to authenticated;
revoke execute on function public.verwijder_vriend(text, text) from public, anon, authenticated, service_role;
grant execute on function public.verwijder_vriend(text, text) to authenticated;
