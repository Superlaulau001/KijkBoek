-- Migratie 7 (fase 2, blok S1): profielen. Zie docs/ontwerp-fase2.md (hoofdstuk 2 'profielen', 3 en 10) en
-- docs/plan-fase2.md (keuzes 1–4).
--
-- profielen     Je gebruikersnaam (uniek, a–z 0–9 _, 3–20), weergavenaam, korte bio, openbaar/privé en je persoonlijke
--               uitnodigingscode. Rechtstreeks lezen alleen je eigen rij; anderen vinden je via zoek_profiel (alleen
--               gebruikersnaam + weergavenaam). Een profiel maak je zelf (maak_profiel): zonder profiel ben je voor
--               anderen onzichtbaar.
-- woordfilter   Gereserveerde namen (admin, kijkboek…) en grove woorden. Alleen te lezen binnen de functies hieronder;
--               aanvullen via een migratie. Blok S6 (moderatie) gebruikt dezelfde lijst.
--
-- Schrijven: maak_profiel, wijzig_gebruikersnaam (hooguit 1× per 30 dagen) en nieuwe_code. Weergavenaam, bio,
-- openbaar en reviews_gevraagd mag je zelf rechtstreeks wijzigen (alleen die kolommen, alleen je eigen rij).
-- Foutmeldingen zijn vaste sleutels (naam-vorm, naam-bezet, naam-niet-toegestaan, naam-te-vroeg, al-profiel,
-- geen-profiel, weergavenaam, bio); de app vertaalt ze.

-- ---------- woordfilter ----------
create table public.woordfilter (
  woord text primary key,
  soort text not null,
  constraint woordfilter_soort check (soort in ('gereserveerd', 'grof')),
  constraint woordfilter_vorm check (woord ~ '^[a-z0-9]+$')
);
alter table public.woordfilter enable row level security;
revoke all on table public.woordfilter from anon, authenticated;
-- geen policies en geen rechten: alleen de functies hieronder (security definer) lezen hem

insert into public.woordfilter (woord, soort) values
  -- gereserveerd: precies deze naam (zonder _ en cijfers aan het eind) mag niet, zodat niemand zich als de app voordoet
  ('admin', 'gereserveerd'), ('administrator', 'gereserveerd'), ('beheer', 'gereserveerd'), ('beheerder', 'gereserveerd'),
  ('kijkboek', 'gereserveerd'), ('support', 'gereserveerd'), ('help', 'gereserveerd'), ('helpdesk', 'gereserveerd'),
  ('moderator', 'gereserveerd'), ('mod', 'gereserveerd'), ('moderatie', 'gereserveerd'), ('official', 'gereserveerd'),
  ('officieel', 'gereserveerd'), ('team', 'gereserveerd'), ('staff', 'gereserveerd'), ('root', 'gereserveerd'),
  ('system', 'gereserveerd'), ('systeem', 'gereserveerd'), ('null', 'gereserveerd'), ('undefined', 'gereserveerd'),
  ('apple', 'gereserveerd'), ('tmdb', 'gereserveerd'), ('letterboxd', 'gereserveerd'), ('justwatch', 'gereserveerd'),
  ('mizo', 'gereserveerd'), ('verwijderd', 'gereserveerd'), ('deleted', 'gereserveerd'), ('anoniem', 'gereserveerd'),
  ('anonymous', 'gereserveerd'), ('info', 'gereserveerd'), ('privacy', 'gereserveerd'), ('security', 'gereserveerd'),
  -- grof: mag nergens in een naam voorkomen (ook niet met _ of cijfers ertussen). Bewust geen korte woorden die in
  -- gewone namen zitten (zoals 'kut' of 'tering' in 'catering').
  ('kanker', 'grof'), ('tyfus', 'grof'), ('hoer', 'grof'), ('neuk', 'grof'), ('flikker', 'grof'), ('mongool', 'grof'),
  ('nikker', 'grof'), ('fuck', 'grof'), ('shit', 'grof'), ('bitch', 'grof'), ('whore', 'grof'), ('slut', 'grof'),
  ('nigger', 'grof'), ('nigga', 'grof'), ('faggot', 'grof'), ('retard', 'grof'), ('nazi', 'grof'), ('hitler', 'grof'),
  ('porn', 'grof'), ('porno', 'grof');

-- Mag deze tekst als naam? Vergelijkt zonder hoofdletters, spaties, leestekens en accenten. → 'ok' | 'niet-toegestaan'
-- gereserveerd: alleen als de hele naam (zonder _ en cijfers aan het eind) zo heet; grof: overal in de naam.
create or replace function public.naam_toegestaan(tekst text, is_gebruikersnaam boolean default true) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  plat text := pg_catalog.regexp_replace(pg_catalog.lower(pg_catalog.translate(coalesce(tekst, ''),
    'áàäâãåéèëêíìïîóòöôõúùüûýÿñç', 'aaaaaaeeeeiiiiooooouuuuyync')), '[^a-z0-9]', '', 'g');
  kern text := pg_catalog.regexp_replace(pg_catalog.regexp_replace(pg_catalog.lower(coalesce(tekst, '')), '_', '', 'g'), '[0-9]+$', '');
begin
  if exists (select 1 from public.woordfilter w where w.soort = 'grof' and pg_catalog.strpos(plat, w.woord) > 0) then
    return false;
  end if;
  if is_gebruikersnaam and exists (select 1 from public.woordfilter w where w.soort = 'gereserveerd' and w.woord = kern) then
    return false;
  end if;
  return true;
end $$;
revoke execute on function public.naam_toegestaan(text, boolean) from public, anon, authenticated;

-- ---------- profielen ----------
create table public.profielen (
  user_id           uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  gebruikersnaam    text collate "C" not null,
  weergavenaam      text not null,
  bio               text,
  openbaar          boolean not null default true,
  code              text collate "C" not null,
  reviews_gevraagd  boolean not null default false,
  naam_gewijzigd_op timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint profielen_gebruikersnaam_uniek unique (gebruikersnaam),
  constraint profielen_code_uniek unique (code),
  constraint profielen_gebruikersnaam_vorm check (gebruikersnaam ~ '^[a-z0-9_]{3,20}$'),
  constraint profielen_weergavenaam check (char_length(btrim(weergavenaam)) between 1 and 40 and weergavenaam !~ '[[:cntrl:]]'),
  constraint profielen_bio check (bio is null or (char_length(bio) <= 160 and bio !~ '[\x01-\x09\x0b-\x1f\x7f]')),
  constraint profielen_code_vorm check (code ~ '^[a-hjkmnp-z2-9]{8}$')
);
comment on table public.profielen is 'Profiel voor het sociale deel (fase 2). Zonder profiel ben je voor anderen onzichtbaar.';

alter table public.profielen enable row level security;
revoke all on table public.profielen from anon, authenticated;
grant select on table public.profielen to authenticated;
grant update (weergavenaam, bio, openbaar, reviews_gevraagd) on table public.profielen to authenticated;
create policy profielen_lezen    on public.profielen for select to authenticated using ((select auth.uid()) = user_id);
create policy profielen_wijzigen on public.profielen for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create trigger profielen_updated_at before update on public.profielen
  for each row execute function public.zet_updated_at();

-- Weergavenaam en bio: netjes (spaties eromheen weg, lege bio = null) en zonder grove woorden.
-- security definer: de gebruiker mag naam_toegestaan (en dus de lijst) zelf niet aanroepen
create or replace function public.profielen_controleer() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.weergavenaam := pg_catalog.btrim(new.weergavenaam);
  new.bio := nullif(pg_catalog.btrim(new.bio), '');
  if not public.naam_toegestaan(new.weergavenaam, false) then
    raise exception 'weergavenaam' using errcode = 'P0001';
  end if;
  if new.bio is not null and not public.naam_toegestaan(new.bio, false) then
    raise exception 'bio' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke execute on function public.profielen_controleer() from public, anon, authenticated;
create trigger profielen_controleer before insert or update on public.profielen
  for each row execute function public.profielen_controleer();

-- Een nieuwe uitnodigingscode: 8 tekens uit a–z en 2–9 zonder i, l, o (en zonder 0 en 1), sterk willekeurig.
create or replace function public.maak_code() returns text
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
revoke execute on function public.maak_code() from public, anon, authenticated;

-- Is deze gebruikersnaam vrij? → 'ok' | 'naam-vorm' | 'naam-niet-toegestaan' | 'naam-bezet' (voor 'meteen zien of hij vrij is')
create or replace function public.gebruikersnaam_vrij(naam text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  n text := pg_catalog.lower(pg_catalog.btrim(coalesce(naam, '')));
begin
  if auth.uid() is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if n !~ '^[a-z0-9_]{3,20}$' then return 'naam-vorm'; end if;
  if not public.naam_toegestaan(n) then return 'naam-niet-toegestaan'; end if;
  if exists (select 1 from public.profielen p where p.gebruikersnaam = n and p.user_id <> auth.uid()) then return 'naam-bezet'; end if;
  return 'ok';
end $$;

-- Je profiel maken (één keer). → je profiel
create or replace function public.maak_profiel(gebruikersnaam text, weergavenaam text) returns public.profielen
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  n text := pg_catalog.lower(pg_catalog.btrim(coalesce(gebruikersnaam, '')));
  status text;
  uit public.profielen;
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if exists (select 1 from public.profielen p where p.user_id = wie) then raise exception 'al-profiel' using errcode = 'P0001'; end if;
  status := public.gebruikersnaam_vrij(n);
  if status <> 'ok' then raise exception '%', status using errcode = 'P0001'; end if;
  for poging in 1..5 loop
    begin
      insert into public.profielen (user_id, gebruikersnaam, weergavenaam, code)
      values (wie, n, coalesce(weergavenaam, ''), public.maak_code())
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

-- Gebruikersnaam wijzigen: hooguit één keer per 30 dagen (anders kan iemand zich snel als een ander voordoen).
create or replace function public.wijzig_gebruikersnaam(nieuw text) returns public.profielen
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
  status := public.gebruikersnaam_vrij(n);
  if status <> 'ok' then raise exception '%', status using errcode = 'P0001'; end if;
  begin
    update public.profielen p set gebruikersnaam = n, naam_gewijzigd_op = pg_catalog.now() where p.user_id = wie returning * into uit;
  exception when unique_violation then
    raise exception 'naam-bezet' using errcode = 'P0001';
  end;
  return uit;
end $$;

-- Een nieuwe uitnodigingscode (de oude werkt daarna niet meer). → de nieuwe code
create or replace function public.nieuwe_code() returns text
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  c text;
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if not exists (select 1 from public.profielen p where p.user_id = wie) then raise exception 'geen-profiel' using errcode = 'P0001'; end if;
  for poging in 1..5 loop
    begin
      c := public.maak_code();
      update public.profielen p set code = c where p.user_id = wie;
      return c;
    exception when unique_violation then null;
    end;
  end loop;
  raise exception 'Kon geen code maken' using errcode = 'P0001';
end $$;

-- Zoeken op gebruikersnaam (begint met…, minstens 2 tekens, hooguit 20). Nooit op e-mailadres. Ook privé profielen
-- zijn te vinden (keuze 2); jezelf niet. Blok S2 voegt hier de blokkades aan toe.
create or replace function public.zoek_profiel(tekst text)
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

-- Rechten: alleen ingelogde gebruikers; nooit anon.
revoke execute on function public.gebruikersnaam_vrij(text) from public, anon;
revoke execute on function public.maak_profiel(text, text) from public, anon;
revoke execute on function public.wijzig_gebruikersnaam(text) from public, anon;
revoke execute on function public.nieuwe_code() from public, anon;
revoke execute on function public.zoek_profiel(text) from public, anon;
grant execute on function public.gebruikersnaam_vrij(text) to authenticated;
grant execute on function public.maak_profiel(text, text) to authenticated;
grant execute on function public.wijzig_gebruikersnaam(text) to authenticated;
grant execute on function public.nieuwe_code() to authenticated;
grant execute on function public.zoek_profiel(text) to authenticated;
