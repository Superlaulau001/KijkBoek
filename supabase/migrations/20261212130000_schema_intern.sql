-- Migratie 8 (fase 2, blok S1): functies met extra rechten naar het schema intern.
--
-- Waarom: de Security Advisor waarschuwde (lint 0029) dat de functies van migratie 7 'security definer' zijn en in het
-- schema public staan, dat via de API bereikbaar is. Supabase raadt aan zulke functies nooit in een via de API
-- bereikbaar schema te zetten. Daarom vanaf nu voor heel fase 2:
--   intern.*   de echte logica (security definer), niet via de API bereikbaar; ook hulpfuncties en tabellen die
--              alleen de server leest (woordfilter).
--   public.*   alleen een dun doorgeefluik (security invoker) dat de app aanroept, met dezelfde naam en parameters.
-- Zo ziet de app niets van de verandering, en blijft de Advisor schoon, zodat een echte waarschuwing opvalt.
-- De test 'geen security definer in public voor ingelogde gebruikers' (profielen.test.sql) bewaakt dit voortaan.

create schema if not exists intern;
revoke all on schema intern from public, anon;
grant usage on schema intern to authenticated;   -- nodig voor de doorgeefluiken; de API zelf kan er niet bij

-- ---------- woordfilter naar intern ----------
alter table public.woordfilter set schema intern;
revoke all on table intern.woordfilter from anon, authenticated;

-- ---------- oude functies weg (de trigger eerst los) ----------
drop trigger profielen_controleer on public.profielen;
drop function public.profielen_controleer();
drop function public.maak_profiel(text, text);
drop function public.wijzig_gebruikersnaam(text);
drop function public.nieuwe_code();
drop function public.zoek_profiel(text);
drop function public.gebruikersnaam_vrij(text);
drop function public.maak_code();
drop function public.naam_toegestaan(text, boolean);

-- ---------- hulpfuncties (alleen intern) ----------
-- Mag deze tekst als naam? Vergelijkt zonder hoofdletters, spaties, leestekens en accenten.
-- gereserveerd: alleen als de hele naam (zonder _ en cijfers aan het eind) zo heet; grof: overal in de tekst.
create function intern.naam_toegestaan(tekst text, is_gebruikersnaam boolean default true) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  plat text := pg_catalog.regexp_replace(pg_catalog.lower(pg_catalog.translate(coalesce(tekst, ''),
    'áàäâãåéèëêíìïîóòöôõúùüûýÿñç', 'aaaaaaeeeeiiiiooooouuuuyync')), '[^a-z0-9]', '', 'g');
  kern text := pg_catalog.regexp_replace(pg_catalog.regexp_replace(pg_catalog.lower(coalesce(tekst, '')), '_', '', 'g'), '[0-9]+$', '');
begin
  if exists (select 1 from intern.woordfilter w where w.soort = 'grof' and pg_catalog.strpos(plat, w.woord) > 0) then
    return false;
  end if;
  if is_gebruikersnaam and exists (select 1 from intern.woordfilter w where w.soort = 'gereserveerd' and w.woord = kern) then
    return false;
  end if;
  return true;
end $$;

-- Een nieuwe uitnodigingscode: 8 tekens uit a–z en 2–9 zonder i, l, o (en zonder 0 en 1), sterk willekeurig.
create function intern.maak_code() returns text
language plpgsql volatile set search_path = '' as $$
declare
  abc constant text := 'abcdefghjkmnpqrstuvwxyz23456789';
  b bytea := pg_catalog.uuid_send(pg_catalog.gen_random_uuid()) || pg_catalog.uuid_send(pg_catalog.gen_random_uuid());
  uit text := '';
begin
  for i in 0..7 loop
    uit := uit || pg_catalog.substr(abc, (pg_catalog.get_byte(b, i) % 31) + 1, 1);
  end loop;
  return uit;
end $$;

-- Weergavenaam en bio: netjes (spaties eromheen weg, lege bio = null) en zonder grove woorden.
create function intern.profielen_controleer() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.weergavenaam := pg_catalog.btrim(new.weergavenaam);
  new.bio := nullif(pg_catalog.btrim(new.bio), '');
  if not intern.naam_toegestaan(new.weergavenaam, false) then
    raise exception 'weergavenaam' using errcode = 'P0001';
  end if;
  if new.bio is not null and not intern.naam_toegestaan(new.bio, false) then
    raise exception 'bio' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger profielen_controleer before insert or update on public.profielen
  for each row execute function intern.profielen_controleer();

-- ---------- de logica (intern, security definer) ----------
create function intern.gebruikersnaam_vrij(naam text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  n text := pg_catalog.lower(pg_catalog.btrim(coalesce(naam, '')));
begin
  if auth.uid() is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if n !~ '^[a-z0-9_]{3,20}$' then return 'naam-vorm'; end if;
  if not intern.naam_toegestaan(n) then return 'naam-niet-toegestaan'; end if;
  if exists (select 1 from public.profielen p where p.gebruikersnaam = n and p.user_id <> auth.uid()) then return 'naam-bezet'; end if;
  return 'ok';
end $$;

create function intern.maak_profiel(gebruikersnaam text, weergavenaam text) returns public.profielen
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  n text := pg_catalog.lower(pg_catalog.btrim(coalesce(gebruikersnaam, '')));
  status text;
  uit public.profielen;
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if exists (select 1 from public.profielen p where p.user_id = wie) then raise exception 'al-profiel' using errcode = 'P0001'; end if;
  status := intern.gebruikersnaam_vrij(n);
  if status <> 'ok' then raise exception '%', status using errcode = 'P0001'; end if;
  for poging in 1..5 loop
    begin
      insert into public.profielen (user_id, gebruikersnaam, weergavenaam, code)
      values (wie, n, coalesce(weergavenaam, ''), intern.maak_code())
      returning * into uit;
      return uit;
    exception when unique_violation then
      -- tegelijk door een ander gekozen, of (heel zelden) een code die al bestaat: opnieuw proberen
      if exists (select 1 from public.profielen p where p.gebruikersnaam = n) then
        raise exception 'naam-bezet' using errcode = 'P0001';
      end if;
    end;
  end loop;
  raise exception 'Kon geen code maken' using errcode = 'P0001';
end $$;

create function intern.wijzig_gebruikersnaam(nieuw text) returns public.profielen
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
    update public.profielen p set gebruikersnaam = n, naam_gewijzigd_op = pg_catalog.now() where p.user_id = wie returning * into uit;
  exception when unique_violation then
    raise exception 'naam-bezet' using errcode = 'P0001';
  end;
  return uit;
end $$;

create function intern.nieuwe_code() returns text
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  c text;
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if not exists (select 1 from public.profielen p where p.user_id = wie) then raise exception 'geen-profiel' using errcode = 'P0001'; end if;
  for poging in 1..5 loop
    begin
      c := intern.maak_code();
      update public.profielen p set code = c where p.user_id = wie;
      return c;
    exception when unique_violation then null;
    end;
  end loop;
  raise exception 'Kon geen code maken' using errcode = 'P0001';
end $$;

-- Zoeken op gebruikersnaam (begint met…, minstens 2 tekens, hooguit 20). Nooit op e-mailadres. Ook privé profielen
-- zijn te vinden (keuze 2); jezelf niet. Blok S2 voegt hier de blokkades aan toe.
create function intern.zoek_profiel(tekst text)
returns table (gebruikersnaam text, weergavenaam text)
language plpgsql stable security definer set search_path = '' as $$
declare
  t text := pg_catalog.lower(pg_catalog.ltrim(pg_catalog.btrim(coalesce(tekst, '')), '@'));
begin
  if auth.uid() is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if t !~ '^[a-z0-9_]{2,20}$' then return; end if;
  return query
    select p.gebruikersnaam::text, p.weergavenaam
    from public.profielen p
    where p.gebruikersnaam like pg_catalog.replace(t, '_', '\_') || '%'
      and p.user_id <> auth.uid()
    order by p.gebruikersnaam
    limit 20;
end $$;

-- ---------- de doorgeefluiken in public (security invoker; dit roept de app aan) ----------
create function public.gebruikersnaam_vrij(naam text) returns text
language sql stable security invoker set search_path = '' as $$ select intern.gebruikersnaam_vrij(naam) $$;
create function public.maak_profiel(gebruikersnaam text, weergavenaam text) returns public.profielen
language sql security invoker set search_path = '' as $$ select * from intern.maak_profiel(gebruikersnaam, weergavenaam) $$;
create function public.wijzig_gebruikersnaam(nieuw text) returns public.profielen
language sql security invoker set search_path = '' as $$ select * from intern.wijzig_gebruikersnaam(nieuw) $$;
create function public.nieuwe_code() returns text
language sql security invoker set search_path = '' as $$ select intern.nieuwe_code() $$;
create function public.zoek_profiel(tekst text) returns table (gebruikersnaam text, weergavenaam text)
language sql stable security invoker set search_path = '' as $$ select * from intern.zoek_profiel(tekst) $$;

-- ---------- rechten ----------
-- standaard mag iedereen (public) een nieuwe functie uitvoeren: overal intrekken, dan alleen ingelogd toestaan
revoke execute on all functions in schema intern from public, anon, authenticated;
grant execute on function intern.gebruikersnaam_vrij(text), intern.maak_profiel(text, text), intern.wijzig_gebruikersnaam(text),
  intern.nieuwe_code(), intern.zoek_profiel(text) to authenticated;
revoke execute on function public.gebruikersnaam_vrij(text), public.maak_profiel(text, text), public.wijzig_gebruikersnaam(text),
  public.nieuwe_code(), public.zoek_profiel(text) from public, anon;
grant execute on function public.gebruikersnaam_vrij(text), public.maak_profiel(text, text), public.wijzig_gebruikersnaam(text),
  public.nieuwe_code(), public.zoek_profiel(text) to authenticated;
-- nieuwe functies in intern: standaard niet voor iedereen
alter default privileges in schema intern revoke execute on functions from public;
