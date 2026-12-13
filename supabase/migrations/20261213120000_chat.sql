-- Migratie 13 (fase 2, blok S7a): chat 1-op-1. Zie docs/ontwerp-fase2.md (hoofdstuk 2, 3, 4 en 10) en
-- docs/plan-fase2.md (keuze 6). Zoals sinds migratie 8: logica in intern (security definer), in public alleen een
-- doorgeefluik (security invoker).
--
-- De tabellen staan in het schema intern: niet via de API te lezen of te schrijven, alleen via de functies hieronder.
-- Zo kan niemand om de regels heen (vrienden, blokkades, grenzen) en staat de privacyregel op één plek.
--
-- intern.gesprekken     soort 'twee' (1-op-1; 'groep' komt in blok S8). Per paar hooguit één gesprek (paar_a < paar_b).
-- intern.gesprek_leden  wie in een gesprek zit, met gelezen_tot (volgnummer van het laatst gelezen bericht).
-- intern.berichten      id maakt de app (crypto.randomUUID(): nog een keer versturen geeft geen dubbel bericht);
--                       volgnr en created_at zet de server (nooit de klok van het toestel). Tekst hooguit 2.000 tekens
--                       en/of een film (alleen het TMDB-id). Verwijderen maakt tekst en film meteen leeg.
--
-- Regels (keuze 6, ontwerp hoofdstuk 10):
--   - chatten alleen met vrienden, zonder blokkade (in welke richting ook). Na ontvrienden of blokkeren blijft het
--     gesprek leesbaar, maar sturen kan niet meer;
--   - hooguit 60 berichten per minuut per account;
--   - account weg (cascade): je berichten en je lidmaatschap verdwijnen; de ander ziet 'verwijderd account'. Is er
--     niemand meer in een gesprek, dan gaat het gesprek ook weg;
--   - alles wissen (wis_alles) raakt de chat niet (keuze 7).
--
-- Live (ontwerp hoofdstuk 4): na elk nieuw, gelezen of verwijderd bericht krijgt elk lid een seintje op zijn eigen privé
-- kanaal 'gebruiker:<user_id>' (realtime.send, private). In het seintje staan alleen het gesprek en het volgnummer,
-- nooit tekst: Supabase bewaart broadcasts 3 dagen in realtime.messages, en zo blijft daar geen kopie van een bericht
-- staan (ook niet van een verwijderd bericht). De app haalt het bericht daarna zelf op. Live is alleen een versneller:
-- bij openen haalt de app gesprekken() en de nieuwe berichten op.
-- Lezen van kanalen: alleen je eigen kanaal (policy op realtime.messages). Zelf versturen op een kanaal kan niemand
-- (geen policy voor insert; 'typt…' komt later).
--
-- Functies:
--   open_gesprek(naam)                          → id van het gesprek met deze vriend (maakt het als het er nog niet is)
--   gesprekken()                                → je gesprekken met een bericht, nieuwste eerst, met het laatste bericht,
--                                                 het aantal ongelezen en of je (nog) kunt sturen
--   berichten(gesprek, voor_volgnr, na_volgnr, aantal)
--                                               → berichten op volgorde (oud → nieuw): de nieuwste 'aantal', of die van
--                                                 vóór voor_volgnr (ouder), of die van ná na_volgnr (bijwerken)
--   stuur(id, gesprek, tekst, film_id)          → volgnr en created_at van het bericht
--   gelezen(gesprek, volgnr), verwijder_bericht(id)
--   mijn_berichten(na_volgnr, aantal)           → je eigen berichten, voor 'Mijn gegevens downloaden' (AVG)
-- Foutsleutels: niet-gevonden, jezelf, geen-vriend, kan-niet-sturen, leeg, te-lang, te-snel, ongeldig.

-- ---------- tabellen ----------
create table intern.gesprekken (
  id           uuid primary key default gen_random_uuid(),
  soort        text not null default 'twee',
  paar_a       uuid references auth.users (id) on delete set null,
  paar_b       uuid references auth.users (id) on delete set null,
  gemaakt_door uuid references auth.users (id) on delete set null,
  created_at   timestamptz not null default now(),
  constraint gesprekken_soort check (soort in ('twee', 'groep')),
  constraint gesprekken_paar check (paar_a is null or paar_b is null or paar_a < paar_b)
);
comment on table intern.gesprekken is 'Gesprekken (fase 2, S7). Alleen via functies. Per paar hooguit één 1-op-1-gesprek.';
create unique index gesprekken_twee on intern.gesprekken (paar_a, paar_b) where soort = 'twee';

create table intern.gesprek_leden (
  gesprek_id  uuid not null references intern.gesprekken (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  rol         text not null default 'lid',
  gelezen_tot bigint not null default 0,
  gedempt     boolean not null default false,
  created_at  timestamptz not null default now(),
  primary key (gesprek_id, user_id),
  constraint gesprek_leden_rol check (rol in ('lid', 'beheerder'))
);
comment on table intern.gesprek_leden is 'Wie in een gesprek zit (fase 2, S7), met gelezen_tot. Alleen via functies.';
create index gesprek_leden_user on intern.gesprek_leden (user_id);

create table intern.berichten (
  id            uuid primary key,
  gesprek_id    uuid not null references intern.gesprekken (id) on delete cascade,
  afzender      uuid not null references auth.users (id) on delete cascade,
  volgnr        bigint generated always as identity,
  tekst         text,
  film_id       bigint,
  created_at    timestamptz not null default now(),
  verwijderd_at timestamptz,
  constraint berichten_tekst check (tekst is null or pg_catalog.char_length(tekst) between 1 and 2000),
  constraint berichten_film check (film_id is null or film_id > 0),
  constraint berichten_inhoud check (verwijderd_at is not null or tekst is not null or film_id is not null),
  constraint berichten_leeg_na_verwijderen check (verwijderd_at is null or (tekst is null and film_id is null))
);
comment on table intern.berichten is 'Chatberichten (fase 2, S7). id van de app, volgnr en tijd van de server. Alleen via functies.';
create unique index berichten_gesprek_volgnr on intern.berichten (gesprek_id, volgnr);
create index berichten_afzender_tijd on intern.berichten (afzender, created_at);

alter table intern.gesprekken enable row level security;
alter table intern.gesprek_leden enable row level security;
alter table intern.berichten enable row level security;
revoke all on table intern.gesprekken, intern.gesprek_leden, intern.berichten from public, anon, authenticated;
-- geen policies en geen rechten: alleen de functies hieronder (security definer)

-- Is er niemand meer in een gesprek (beide accounts weg), dan gaat het gesprek ook weg (met zijn berichten).
create function intern.ruim_gesprek_op() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from intern.gesprekken g
  where g.id = old.gesprek_id and not exists (select 1 from intern.gesprek_leden l where l.gesprek_id = g.id);
  return null;
end $$;
create trigger gesprek_leden_opruimen after delete on intern.gesprek_leden
  for each row execute function intern.ruim_gesprek_op();

-- ---------- live: alleen je eigen kanaal lezen ----------
create policy gedeeld_eigen_kanaal on realtime.messages for select to authenticated
  using (realtime.messages.extension = 'broadcast'
         and (select realtime.topic()) = 'gebruiker:' || (select auth.uid())::text);

-- ---------- hulpfuncties (alleen intern) ----------
-- Een seintje (zonder tekst) naar het privé kanaal van elk lid van het gesprek.
create function intern.sein(gesprek uuid, soort text, volgnr bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare
  lid uuid;
begin
  for lid in select l.user_id from intern.gesprek_leden l where l.gesprek_id = gesprek loop
    perform realtime.send(pg_catalog.jsonb_build_object('g', gesprek, 'v', volgnr), soort, 'gebruiker:' || lid::text, true);
  end loop;
end $$;

-- De ander in een 1-op-1-gesprek (null als zijn account weg is).
create function intern.ander_in(gesprek uuid, wie uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select l.user_id from intern.gesprek_leden l where l.gesprek_id = gesprek and l.user_id <> wie limit 1
$$;

-- Mag wie (nu) een bericht sturen in dit gesprek? 1-op-1: alleen als jullie vrienden zijn en niemand blokkeert.
-- Groepen (S8): nog niet.
create function intern.mag_sturen(gesprek uuid, wie uuid) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  s text;
  ander uuid;
begin
  select g.soort into s from intern.gesprekken g
  join intern.gesprek_leden l on l.gesprek_id = g.id and l.user_id = wie
  where g.id = gesprek;
  if not found or s <> 'twee' then return false; end if;
  ander := intern.ander_in(gesprek, wie);
  return ander is not null
    and not intern.blokkade_tussen(wie, ander)
    and exists (select 1 from public.vriendschappen v
                where v.a = least(wie, ander) and v.b = greatest(wie, ander) and v.status = 'vrienden');
end $$;

-- Ben je lid? Zo niet: 'niet-gevonden' (een gesprek van anderen bestaat voor jou niet).
create function intern.moet_lid_zijn(gesprek uuid, wie uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if not exists (select 1 from intern.gesprek_leden l where l.gesprek_id = gesprek and l.user_id = wie) then
    raise exception 'niet-gevonden' using errcode = 'P0001';
  end if;
end $$;

-- ---------- de logica (intern, security definer) ----------
create function intern.open_gesprek(naam text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  ander uuid := intern.id_van(naam);
  gid uuid;
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if ander is null then raise exception 'niet-gevonden' using errcode = 'P0001'; end if;
  if ander = wie then raise exception 'jezelf' using errcode = 'P0001'; end if;
  perform intern.slot_paar(wie, ander);
  -- een bestaand gesprek blijft te openen (lezen), ook na ontvrienden of een blokkade
  select g.id into gid from intern.gesprekken g
  where g.soort = 'twee' and g.paar_a = least(wie, ander) and g.paar_b = greatest(wie, ander);
  if found then return gid; end if;
  -- een nieuw gesprek alleen met een vriend (een blokkade van de ander voelt als 'geen vriend', net als ontvrienden)
  if intern.blokkade_tussen(wie, ander) or not exists (
       select 1 from public.vriendschappen v
       where v.a = least(wie, ander) and v.b = greatest(wie, ander) and v.status = 'vrienden') then
    raise exception 'geen-vriend' using errcode = 'P0001';
  end if;
  insert into intern.gesprekken (soort, paar_a, paar_b, gemaakt_door)
  values ('twee', least(wie, ander), greatest(wie, ander), wie) returning id into gid;
  insert into intern.gesprek_leden (gesprek_id, user_id) values (gid, wie), (gid, ander);
  return gid;
end $$;

create function intern.gesprekken()
returns table (id uuid, soort text, gebruikersnaam text, weergavenaam text, kan_sturen boolean,
               laatste_volgnr bigint, laatste_van_mij boolean, laatste_tekst text, laatste_film_id bigint,
               laatste_verwijderd boolean, laatste_moment timestamptz, ongelezen int, gelezen_tot bigint,
               ander_gelezen_tot bigint)
language plpgsql stable security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  return query
    select g.id, g.soort, p.gebruikersnaam::text, p.weergavenaam, intern.mag_sturen(g.id, wie),
           b.volgnr, b.afzender = wie, b.tekst, b.film_id, b.verwijderd_at is not null, b.created_at,
           (select count(*)::int from intern.berichten o
            where o.gesprek_id = g.id and o.volgnr > ik.gelezen_tot and o.afzender <> wie and o.verwijderd_at is null),
           ik.gelezen_tot, ander.gelezen_tot
    from intern.gesprek_leden ik
    join intern.gesprekken g on g.id = ik.gesprek_id
    join lateral (select * from intern.berichten x where x.gesprek_id = g.id order by x.volgnr desc limit 1) b on true
    left join intern.gesprek_leden ander on ander.gesprek_id = g.id and ander.user_id <> wie
    left join public.profielen p on p.user_id = ander.user_id
    where ik.user_id = wie
    order by b.volgnr desc
    limit 500;
end $$;

create function intern.berichten(gesprek uuid, voor_volgnr bigint default null, na_volgnr bigint default null,
                                 aantal int default 50)
returns table (id uuid, volgnr bigint, van_mij boolean, gebruikersnaam text, weergavenaam text, tekst text,
               film_id bigint, created_at timestamptz, verwijderd boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  n int := greatest(1, least(coalesce(aantal, 50), 100));
begin
  perform intern.moet_lid_zijn(gesprek, wie);
  if voor_volgnr is not null and na_volgnr is not null then raise exception 'ongeldig' using errcode = 'P0001'; end if;
  return query
    select x.id, x.volgnr, x.afzender = wie, p.gebruikersnaam::text, p.weergavenaam, x.tekst, x.film_id, x.created_at,
           x.verwijderd_at is not null
    from (
      select * from intern.berichten b
      where b.gesprek_id = gesprek and na_volgnr is null and (voor_volgnr is null or b.volgnr < voor_volgnr)
      order by b.volgnr desc limit n
    ) x
    left join public.profielen p on p.user_id = x.afzender
    union all
    select x.id, x.volgnr, x.afzender = wie, p.gebruikersnaam::text, p.weergavenaam, x.tekst, x.film_id, x.created_at,
           x.verwijderd_at is not null
    from (
      select * from intern.berichten b
      where b.gesprek_id = gesprek and na_volgnr is not null and b.volgnr > na_volgnr
      order by b.volgnr limit n
    ) x
    left join public.profielen p on p.user_id = x.afzender
    order by 2;
end $$;

create function intern.stuur(id uuid, gesprek uuid, tekst text default null, film_id bigint default null)
returns table (volgnr bigint, created_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  t text := nullif(pg_catalog.btrim(coalesce(tekst, ''), E' \t\r\n'), '');
  oud intern.berichten;
  nieuw intern.berichten;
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
  -- grens: 60 per minuut (één slot per afzender, zodat gelijktijdige verzoeken de grens niet samen voorbijgaan)
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('stuur' || wie::text, 0));
  if (select count(*) from intern.berichten b
      where b.afzender = wie and b.created_at > pg_catalog.now() - interval '1 minute') >= 60 then
    raise exception 'te-snel' using errcode = 'P0001';
  end if;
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
  -- je eigen bericht heb je gelezen
  update intern.gesprek_leden l set gelezen_tot = greatest(l.gelezen_tot, nieuw.volgnr)
  where l.gesprek_id = gesprek and l.user_id = wie;
  perform intern.sein(gesprek, 'bericht', nieuw.volgnr);
  return query select nieuw.volgnr, nieuw.created_at;
end $$;

create function intern.gelezen(gesprek uuid, volgnr bigint) returns boolean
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
  perform intern.sein(gesprek, 'gelezen', least(gelezen.volgnr, hoogste));
  return true;
end $$;

create function intern.verwijder_bericht(id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  b intern.berichten;
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  update intern.berichten x set tekst = null, film_id = null, verwijderd_at = pg_catalog.now()
  where x.id = verwijder_bericht.id and x.afzender = wie and x.verwijderd_at is null
  returning * into b;
  if not found then return false; end if;
  perform intern.sein(b.gesprek_id, 'verwijderd', b.volgnr);
  return true;
end $$;

create function intern.mijn_berichten(na_volgnr bigint default null, aantal int default 1000)
returns table (id uuid, volgnr bigint, gesprek_id uuid, aan text, tekst text, film_id bigint, created_at timestamptz,
               verwijderd boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  return query
    select b.id, b.volgnr, b.gesprek_id, p.gebruikersnaam::text, b.tekst, b.film_id, b.created_at, b.verwijderd_at is not null
    from intern.berichten b
    left join intern.gesprek_leden l on l.gesprek_id = b.gesprek_id and l.user_id <> wie
    left join public.profielen p on p.user_id = l.user_id
    where b.afzender = wie and (na_volgnr is null or b.volgnr > na_volgnr)
    order by b.volgnr
    limit greatest(1, least(coalesce(aantal, 1000), 1000));
end $$;

-- ---------- de doorgeefluiken in public (security invoker; dit roept de app aan) ----------
create function public.open_gesprek(naam text) returns uuid
language sql security invoker set search_path = '' as $$ select intern.open_gesprek(naam) $$;
create function public.gesprekken()
returns table (id uuid, soort text, gebruikersnaam text, weergavenaam text, kan_sturen boolean,
               laatste_volgnr bigint, laatste_van_mij boolean, laatste_tekst text, laatste_film_id bigint,
               laatste_verwijderd boolean, laatste_moment timestamptz, ongelezen int, gelezen_tot bigint,
               ander_gelezen_tot bigint)
language sql stable security invoker set search_path = '' as $$ select * from intern.gesprekken() $$;
create function public.berichten(gesprek uuid, voor_volgnr bigint default null, na_volgnr bigint default null,
                                 aantal int default 50)
returns table (id uuid, volgnr bigint, van_mij boolean, gebruikersnaam text, weergavenaam text, tekst text,
               film_id bigint, created_at timestamptz, verwijderd boolean)
language sql stable security invoker set search_path = '' as $$
  select * from intern.berichten(gesprek, voor_volgnr, na_volgnr, aantal) $$;
create function public.stuur(id uuid, gesprek uuid, tekst text default null, film_id bigint default null)
returns table (volgnr bigint, created_at timestamptz)
language sql security invoker set search_path = '' as $$ select * from intern.stuur(id, gesprek, tekst, film_id) $$;
create function public.gelezen(gesprek uuid, volgnr bigint) returns boolean
language sql security invoker set search_path = '' as $$ select intern.gelezen(gesprek, volgnr) $$;
create function public.verwijder_bericht(id uuid) returns boolean
language sql security invoker set search_path = '' as $$ select intern.verwijder_bericht(id) $$;
create function public.mijn_berichten(na_volgnr bigint default null, aantal int default 1000)
returns table (id uuid, volgnr bigint, gesprek_id uuid, aan text, tekst text, film_id bigint, created_at timestamptz,
               verwijderd boolean)
language sql stable security invoker set search_path = '' as $$ select * from intern.mijn_berichten(na_volgnr, aantal) $$;

-- ---------- rechten ----------
revoke execute on function intern.ruim_gesprek_op(), intern.sein(uuid, text, bigint), intern.ander_in(uuid, uuid),
  intern.mag_sturen(uuid, uuid), intern.moet_lid_zijn(uuid, uuid),
  intern.open_gesprek(text), intern.gesprekken(), intern.berichten(uuid, bigint, bigint, int),
  intern.stuur(uuid, uuid, text, bigint), intern.gelezen(uuid, bigint), intern.verwijder_bericht(uuid),
  intern.mijn_berichten(bigint, int)
  from public, anon, authenticated;
grant execute on function intern.open_gesprek(text), intern.gesprekken(), intern.berichten(uuid, bigint, bigint, int),
  intern.stuur(uuid, uuid, text, bigint), intern.gelezen(uuid, bigint), intern.verwijder_bericht(uuid),
  intern.mijn_berichten(bigint, int) to authenticated;
revoke execute on function public.open_gesprek(text), public.gesprekken(), public.berichten(uuid, bigint, bigint, int),
  public.stuur(uuid, uuid, text, bigint), public.gelezen(uuid, bigint), public.verwijder_bericht(uuid),
  public.mijn_berichten(bigint, int) from public, anon;
grant execute on function public.open_gesprek(text), public.gesprekken(), public.berichten(uuid, bigint, bigint, int),
  public.stuur(uuid, uuid, text, bigint), public.gelezen(uuid, bigint), public.verwijder_bericht(uuid),
  public.mijn_berichten(bigint, int) to authenticated;
