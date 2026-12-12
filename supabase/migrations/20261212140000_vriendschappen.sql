-- Migratie 9 (fase 2, blok S2): vriendschappen en blokkades. Zie docs/ontwerp-fase2.md (hoofdstuk 2, 3 en 10) en
-- docs/plan-fase2.md (keuzes 2 en 3). Zoals sinds migratie 8: logica in intern (security definer), in public alleen
-- een doorgeefluik (security invoker).
--
-- vriendschappen      Eén rij per paar (a < b): status 'verzoek' of 'vrienden'. Wederzijds, geen eenzijdig volgen.
--                     Lezen alleen rijen waarin je zelf a of b bent; schrijven alleen via de functies hieronder.
-- blokkades           Wie jij hebt geblokkeerd. Lezen alleen je eigen blokkades: de ander ziet nooit dat hij
--                     geblokkeerd is (hij krijgt 'niet-gevonden', net als bij een naam die niet bestaat).
-- intern.verzoek_teller  Hoeveel verzoeken je vandaag stuurde (vangnet tegen spam-accounts, niet via de API).
--
-- Functies (de app gebruikt gebruikersnamen, nooit user_id's van anderen):
--   vraag_vriend(naam, code)   verzoek sturen op gebruikersnaam óf persoonlijke code (twee aparte parameters: een
--                              naam van 8 tekens kan op een code lijken). Had de ander jou al gevraagd, dan zijn
--                              jullie meteen vrienden. → gebruikersnaam, weergavenaam, status ('verstuurd'|'vrienden')
--   accepteer_vriend(naam)     een binnengekomen verzoek accepteren
--   verwijder_vriend(naam)     weigeren, intrekken of ontvrienden (wat er ook is: weg). → of er iets was
--   vrienden()                 je vrienden en open verzoeken ('vrienden', 'binnen', 'verstuurd')
--   blokkeer(naam)             blokkeren; haalt meteen de vriendschap of het verzoek weg, in beide richtingen
--   deblokkeer(naam), geblokkeerden()
-- Vangnet (ontwerp hoofdstuk 10): hooguit 1.000 verzoeken per dag en 500 open verzoeken die jij stuurde; verzoeken via
-- een code tellen niet mee. Foutsleutels: geen-profiel, niet-gevonden, jezelf, geblokkeerd, te-veel-vandaag,
-- te-veel-open, geen-verzoek, naam-of-code.

-- ---------- tabellen ----------
create table public.vriendschappen (
  a                uuid not null references auth.users (id) on delete cascade,
  b                uuid not null references auth.users (id) on delete cascade,
  aangevraagd_door uuid not null,
  status           text not null default 'verzoek',
  via_code         boolean not null default false,
  created_at       timestamptz not null default now(),
  geaccepteerd_at  timestamptz,
  primary key (a, b),
  constraint vriendschappen_volgorde check (a < b),
  constraint vriendschappen_aanvrager check (aangevraagd_door = a or aangevraagd_door = b),
  constraint vriendschappen_status check (status in ('verzoek', 'vrienden')),
  constraint vriendschappen_geaccepteerd check ((status = 'vrienden') = (geaccepteerd_at is not null))
);
comment on table public.vriendschappen is 'Vriendschappen en verzoeken (fase 2). Eén rij per paar, a < b. Schrijven alleen via functies.';
create index vriendschappen_b on public.vriendschappen (b);
create index vriendschappen_open on public.vriendschappen (aangevraagd_door) where status = 'verzoek' and not via_code;

create table public.blokkades (
  blokker     uuid not null references auth.users (id) on delete cascade,
  geblokkeerd uuid not null references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (blokker, geblokkeerd),
  constraint blokkades_niet_jezelf check (blokker <> geblokkeerd)
);
comment on table public.blokkades is 'Wie je hebt geblokkeerd (fase 2). De ander ziet dit nooit. Schrijven alleen via functies.';
create index blokkades_geblokkeerd on public.blokkades (geblokkeerd);

create table intern.verzoek_teller (
  user_id uuid primary key references auth.users (id) on delete cascade,
  dag     date not null,
  aantal  int not null default 0
);

alter table public.vriendschappen enable row level security;
alter table public.blokkades enable row level security;
alter table intern.verzoek_teller enable row level security;
revoke all on table public.vriendschappen, public.blokkades, intern.verzoek_teller from anon, authenticated;
grant select on table public.vriendschappen, public.blokkades to authenticated;
create policy vriendschappen_lezen on public.vriendschappen for select to authenticated
  using ((select auth.uid()) = a or (select auth.uid()) = b);
create policy blokkades_lezen on public.blokkades for select to authenticated
  using ((select auth.uid()) = blokker);
-- geen policies voor schrijven en geen rechten op verzoek_teller: alleen de functies hieronder (security definer)

-- ---------- hulpfuncties (alleen intern) ----------
-- Blokkeert een van beiden de ander?
create function intern.blokkade_tussen(x uuid, y uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blokkades k
                 where (k.blokker = x and k.geblokkeerd = y) or (k.blokker = y and k.geblokkeerd = x))
$$;

-- Eén slot per paar tot het eind van de transactie, zodat blokkeren en een verzoek tegelijk elkaar niet kruisen.
create function intern.slot_paar(x uuid, y uuid) returns void
language sql volatile set search_path = '' as $$
  select pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(
    least(x, y)::text || greatest(x, y)::text, 0))
$$;

-- user_id bij een gebruikersnaam (null als die niet bestaat).
create function intern.id_van(naam text) returns uuid
language sql stable security definer set search_path = '' as $$
  select p.user_id from public.profielen p
  where p.gebruikersnaam = pg_catalog.lower(pg_catalog.ltrim(pg_catalog.btrim(coalesce(naam, '')), '@'))
$$;

-- ---------- de logica (intern, security definer) ----------
create function intern.vraag_vriend(naam text default null, code text default null)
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
  if via then
    select p.user_id into ander from public.profielen p where p.code = c;
  else
    ander := intern.id_van(naam);
  end if;
  if ander is null then raise exception 'niet-gevonden' using errcode = 'P0001'; end if;
  if ander = wie then raise exception 'jezelf' using errcode = 'P0001'; end if;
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
    null;  -- al vrienden of al gevraagd: niets doen, niets tellen
  elsif found then
    -- de ander vroeg jou al: dan zijn jullie nu vrienden
    update public.vriendschappen v set status = 'vrienden', geaccepteerd_at = pg_catalog.now()
    where v.a = rij.a and v.b = rij.b;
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
        set aantal = case when t.dag = excluded.dag then t.aantal + 1 else 1 end, dag = excluded.dag;
    end if;
    insert into public.vriendschappen (a, b, aangevraagd_door, via_code)
    values (least(wie, ander), greatest(wie, ander), wie, via);
  end if;

  return query
    select p.gebruikersnaam::text, p.weergavenaam,
           case when v.status = 'vrienden' then 'vrienden' else 'verstuurd' end
    from public.profielen p
    join public.vriendschappen v on v.a = least(wie, ander) and v.b = greatest(wie, ander)
    where p.user_id = ander;
end $$;

create function intern.accepteer_vriend(naam text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  ander uuid := intern.id_van(naam);
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if ander is null or ander = wie then raise exception 'geen-verzoek' using errcode = 'P0001'; end if;
  perform intern.slot_paar(wie, ander);
  update public.vriendschappen v set status = 'vrienden', geaccepteerd_at = pg_catalog.now()
  where v.a = least(wie, ander) and v.b = greatest(wie, ander) and v.status = 'verzoek' and v.aangevraagd_door = ander;
  if not found then raise exception 'geen-verzoek' using errcode = 'P0001'; end if;
  return true;
end $$;

create function intern.verwijder_vriend(naam text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  ander uuid := intern.id_van(naam);
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if ander is null or ander = wie then return false; end if;
  perform intern.slot_paar(wie, ander);
  delete from public.vriendschappen v where v.a = least(wie, ander) and v.b = greatest(wie, ander);
  return found;
end $$;

create function intern.vrienden()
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
    order by 3, pg_catalog.lower(p.weergavenaam), p.gebruikersnaam;
end $$;

create function intern.blokkeer(naam text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  ander uuid := intern.id_van(naam);
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if ander is null then raise exception 'niet-gevonden' using errcode = 'P0001'; end if;
  if ander = wie then raise exception 'jezelf' using errcode = 'P0001'; end if;
  perform intern.slot_paar(wie, ander);
  insert into public.blokkades (blokker, geblokkeerd) values (wie, ander) on conflict do nothing;
  delete from public.vriendschappen v where v.a = least(wie, ander) and v.b = greatest(wie, ander);
  return true;
end $$;

create function intern.deblokkeer(naam text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  ander uuid := intern.id_van(naam);
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  delete from public.blokkades k where k.blokker = wie and k.geblokkeerd = ander;
  return found;
end $$;

create function intern.geblokkeerden()
returns table (gebruikersnaam text, weergavenaam text, sinds timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  return query
    select p.gebruikersnaam::text, p.weergavenaam, k.created_at
    from public.blokkades k join public.profielen p on p.user_id = k.geblokkeerd
    where k.blokker = auth.uid()
    order by k.created_at desc;
end $$;

-- Zoeken (migratie 8) slaat nu ook blokkades over, in beide richtingen.
create or replace function intern.zoek_profiel(tekst text)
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
      and not intern.blokkade_tussen(auth.uid(), p.user_id)
    order by p.gebruikersnaam
    limit 20;
end $$;

-- ---------- de doorgeefluiken in public (security invoker; dit roept de app aan) ----------
create function public.vraag_vriend(naam text default null, code text default null)
returns table (gebruikersnaam text, weergavenaam text, status text)
language sql security invoker set search_path = '' as $$ select * from intern.vraag_vriend(naam, code) $$;
create function public.accepteer_vriend(naam text) returns boolean
language sql security invoker set search_path = '' as $$ select intern.accepteer_vriend(naam) $$;
create function public.verwijder_vriend(naam text) returns boolean
language sql security invoker set search_path = '' as $$ select intern.verwijder_vriend(naam) $$;
create function public.vrienden() returns table (gebruikersnaam text, weergavenaam text, status text, sinds timestamptz)
language sql stable security invoker set search_path = '' as $$ select * from intern.vrienden() $$;
create function public.blokkeer(naam text) returns boolean
language sql security invoker set search_path = '' as $$ select intern.blokkeer(naam) $$;
create function public.deblokkeer(naam text) returns boolean
language sql security invoker set search_path = '' as $$ select intern.deblokkeer(naam) $$;
create function public.geblokkeerden() returns table (gebruikersnaam text, weergavenaam text, sinds timestamptz)
language sql stable security invoker set search_path = '' as $$ select * from intern.geblokkeerden() $$;

-- ---------- rechten ----------
revoke execute on function intern.blokkade_tussen(uuid, uuid), intern.slot_paar(uuid, uuid), intern.id_van(text),
  intern.vraag_vriend(text, text), intern.accepteer_vriend(text), intern.verwijder_vriend(text), intern.vrienden(),
  intern.blokkeer(text), intern.deblokkeer(text), intern.geblokkeerden()
  from public, anon, authenticated;
grant execute on function intern.vraag_vriend(text, text), intern.accepteer_vriend(text), intern.verwijder_vriend(text),
  intern.vrienden(), intern.blokkeer(text), intern.deblokkeer(text), intern.geblokkeerden() to authenticated;
revoke execute on function public.vraag_vriend(text, text), public.accepteer_vriend(text), public.verwijder_vriend(text),
  public.vrienden(), public.blokkeer(text), public.deblokkeer(text), public.geblokkeerden() from public, anon;
grant execute on function public.vraag_vriend(text, text), public.accepteer_vriend(text), public.verwijder_vriend(text),
  public.vrienden(), public.blokkeer(text), public.deblokkeer(text), public.geblokkeerden() to authenticated;
