-- Migratie 29 (grote controle, december 2026): melden, beheer en namen die kloppen. Zie docs/ontwerp-fase2.md (S6).
--
-- 1. Grove gebruikersnaam   Een profiel als @klootzak was niet te verbergen of te schorsen: verbergen zet de weergavenaam op de gebruikersnaam, en
--                           die werd dan afgekeurd. Een naam wordt nu alleen gekeurd als je hem zelf kiest. En zo'n gebruikersnaam kun je niet
--                           meer nemen (ook langs de gewone lijst).
-- 2. Voordoen als de app    @fillem_support met de naam 'Fillem Support' mocht. Nu niet meer, net als 'Beheerder' of een naam zonder iets
--                           zichtbaars. Wie al zo heet, merkt het pas als hij zijn naam wijzigt. Een groep mag 'Fillem-fans' heten, maar niet
--                           alleen 'Fillem' of 'Fillem support'.
-- 3. Woordfilter            'Knikkers' en 'Mongools' zijn gewone woorden; 'kút' is er geen. Zelfde lijsten in src/core/moderatie/woordfilter.js.
-- 4. De juiste persoon      Een groepsnaam kan steeds door iemand anders gezet zijn. De beheerder ziet en schorst nu wie bij de nieuwste melding hoort.
-- 5. Privé blijft privé     Zet je een gemelde review op 'Alleen voor mij' of verwijder je hem, dan leest de beheerder de nieuwe tekst niet. Wat er
--                           gemeld is, stond al apart.
-- 6. Opnieuw melden         Is je melding afgehandeld en staat er daarna iets anders, dan kun je dat weer melden. Hetzelfde nog eens melden niet.
-- 7. Wie meldde             In 'Mijn gegevens downloaden' stond een open melding over een bericht: in een gesprek met zijn tweeën weet je dan wie het
--                           was. Een bericht, een groepsnaam of een lijst die alleen je vrienden zien, staat er nu pas in als de beheerder er
--                           iets mee deed.
-- 8. Groepsnaam             Verwijdert de naamgever zijn account, dan blijft de melding over de naam staan, want de naam blijft ook staan.
-- 9. Sneller                Het overzicht en het opruimen zochten in de hele tabel met kijkbeurten; nu op de sleutel.

-- ---------- 3. woordfilter ----------
create or replace function intern.tekst_toegestaan(tekst text, naam boolean default false) returns boolean
language plpgsql immutable security definer set search_path = '' as $$
declare
  gewoon constant text[] := array['knikker', 'snigger'];
  overal constant text[] := array['fuck', 'nigger', 'nigga', 'nikker', 'faggot'];
  heel constant text[] := array['hoer', 'flikker', 'mongool', 'shit', 'bitch', 'whore', 'slut', 'retard', 'kut', 'klootzak',
    'klootzakken', 'cunt', 'twat'];
  voor constant text[] := array['kanker', 'tyfus', 'tering', 'klere', 'kut'];
  achter constant text[] := array['lijer', 'lijers', 'hond', 'honden', 'hoer', 'hoeren', 'jood', 'joden', 'zooi', 'film', 'films',
    'wijf', 'wijven', 'mongool', 'mongolen', 'zak', 'zakken', 'kop', 'homo', 'flikker', 'herrie', 'weer'];
  uitgang constant text[] := array['s', 'en', 'e', 'je', 'jes', 'ing', 'ed', 'er', 'ers'];
  uitzondering constant text[] := array['flikkeren', 'flikkering', 'mongools'];
  naam_extra constant text[] := array['kanker', 'tyfus', 'tering', 'neuk', 'nazi', 'hitler', 'porn', 'porno'];
  -- kleine letters, accenten eraf (ook een accent dat als los teken achter de letter staat), en de gewone woorden eruit
  t text := pg_catalog.regexp_replace(pg_catalog.regexp_replace(pg_catalog.normalize(pg_catalog.lower(coalesce(tekst, '')), 'NFD'),
    '[\u0300-\u036f]', '', 'g'), pg_catalog.array_to_string(gewoon, '|'), '', 'g');
  of_ text := '(?:' || pg_catalog.array_to_string(uitgang, '|') || ')?';
  woorden text := pg_catalog.array_to_string(heel, '|') || case when naam then '|' || pg_catalog.array_to_string(naam_extra, '|') else '' end;
  patroon text;
begin
  if t = '' then return true; end if;
  if exists (select 1 from pg_catalog.unnest(overal) o where pg_catalog.strpos(t, o) > 0) then return false; end if;
  -- een heel woord: geen letter of cijfer ervoor of erna
  patroon := '(?<![[:alnum:]])(?:(?:' || pg_catalog.array_to_string(voor, '|') || ')(?:' || pg_catalog.array_to_string(achter, '|')
    || ')|(?:' || woorden || ')' || of_ || ')(?![[:alnum:]])';
  return not exists (select 1 from pg_catalog.regexp_matches(t, patroon, 'g') m where not (m[1] = any(uitzondering)));
end $$;

-- ---------- 1 en 2. namen ----------
insert into intern.woordfilter (woord, soort) values ('app', 'gereserveerd'), ('klantenservice', 'gereserveerd') on conflict (woord) do nothing;

-- Een naam netjes maken: onzichtbare stuurtekens eruit (ook die de leesrichting omdraaien: 'mellif' leest dan als 'fillem') en geen spaties
-- eromheen. Is er niets zichtbaars, dan is de uitkomst leeg. Het teken dat emoji aan elkaar plakt, blijft staan.
create function intern.nette_naam(tekst text) returns text
language plpgsql immutable set search_path = '' as $$
declare
  n text := pg_catalog.btrim(pg_catalog.regexp_replace(coalesce(tekst, ''),
    '[\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180e\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\u3164\ufeff\uffa0]', '', 'g'));
begin
  if pg_catalog.regexp_replace(n, '[\s\u2000-\u200f\u2028\u2029\u202f\u205f\u2800\u3000\ufe00-\ufe0f]', '', 'g') = '' then return ''; end if;
  return n;
end $$;
revoke execute on function intern.nette_naam(text) from public, anon, authenticated, service_role;

-- Lijkt het alsof de app of de beheerder dit is? Bij een mens: als de naam van de app erin staat (ook als f1llem; Fillemon is een gewone voornaam)
-- of als de naam alleen uit gereserveerde woorden bestaat (Beheerder, Support Team, a_d_m_i_n). Bij een groep alleen als er niets anders staat dan
-- de naam van de app, met of zonder gereserveerde woorden: 'Team' en 'Fillem-fans' zijn gewone groepsnamen.
create function intern.lijkt_op_de_app(tekst text, groep boolean default false) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  app constant text := 'f[i1l|!]{3,}[e3]+m(?!on)';
  t text := pg_catalog.regexp_replace(pg_catalog.normalize(pg_catalog.lower(coalesce(tekst, '')), 'NFD'), '[\u0300-\u036f]', '', 'g');
  woorden int;
  gewoon int;
begin
  if groep <> (t ~ app) then return not groep; end if;   -- een mens met de naam van de app erin: ja; een groep zonder: nee
  select count(*), count(*) filter (where not exists (select 1 from intern.woordfilter w where w.soort = 'gereserveerd' and w.woord = d.deel))
  into woorden, gewoon
  from pg_catalog.regexp_split_to_table(pg_catalog.regexp_replace(t, app, ' ', 'g'), '[^[:alpha:]]+') as d(deel) where d.deel <> '';
  if gewoon = 0 then return groep or woorden > 0; end if;
  -- los geschreven (A d m i n); alleen langere woorden, want 'Mo D.' is een gewone naam
  return not groep and exists (select 1 from intern.woordfilter w where w.soort = 'gereserveerd' and pg_catalog.char_length(w.woord) >= 5
                               and w.woord = pg_catalog.regexp_replace(t, '[^[:alpha:]]', '', 'g'));
end $$;
revoke execute on function intern.lijkt_op_de_app(text, boolean) from public, anon, authenticated, service_role;

-- Een gebruikersnaam: streng (een grof woord ergens in de naam), en nu ook langs de gewone lijst, met _ en cijfers als spatie.
create or replace function intern.naam_toegestaan(tekst text, is_gebruikersnaam boolean default true) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  plat text := pg_catalog.regexp_replace(pg_catalog.regexp_replace(pg_catalog.lower(pg_catalog.translate(coalesce(tekst, ''),
    'áàäâãåéèëêíìïîóòöôõúùüûýÿñç', 'aaaaaaeeeeiiiiooooouuuuyync')), '[^a-z0-9]', '', 'g'), 'knikker|snigger', '', 'g');
  kern text := pg_catalog.regexp_replace(pg_catalog.regexp_replace(pg_catalog.lower(coalesce(tekst, '')), '_', '', 'g'), '[0-9]+$', '');
begin
  if not is_gebruikersnaam then return intern.tekst_toegestaan(tekst, true); end if;
  return not exists (select 1 from intern.woordfilter w where w.soort = 'grof' and pg_catalog.strpos(plat, w.woord) > 0)
    and not exists (select 1 from intern.woordfilter w where w.soort = 'gereserveerd' and w.woord = kern)
    and intern.tekst_toegestaan(pg_catalog.regexp_replace(coalesce(tekst, ''), '[_0-9]+', ' ', 'g'), true)
    and not intern.lijkt_op_de_app(tekst);
end $$;

-- De trigger op profielen. Alleen keuren wat iemand zelf verandert: verbergen en terugzetten (na meldingen of door de beheerder) moet altijd lukken,
-- en een bestaand profiel mag niet vastlopen zodra een lijst langer wordt.
create or replace function intern.profielen_controleer() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  naam_nieuw boolean := tg_op = 'INSERT' or new.weergavenaam is distinct from old.weergavenaam;
  bio_nieuw boolean;
begin
  if naam_nieuw then new.weergavenaam := intern.nette_naam(new.weergavenaam); end if;
  new.bio := nullif(pg_catalog.btrim(new.bio), '');
  bio_nieuw := tg_op = 'INSERT' or new.bio is distinct from old.bio;
  if auth.uid() is distinct from new.user_id then return new; end if;
  if tg_op = 'UPDATE' and (naam_nieuw or bio_nieuw or new.gebruikersnaam is distinct from old.gebruikersnaam)
     and exists (select 1 from intern.verborgen v where v.soort = 'profiel' and v.doel = new.user_id::text) then
    raise exception 'verborgen' using errcode = 'P0001';
  end if;
  if naam_nieuw and (new.weergavenaam = '' or not intern.tekst_toegestaan(new.weergavenaam, true) or intern.lijkt_op_de_app(new.weergavenaam)) then
    raise exception 'weergavenaam' using errcode = 'P0001';
  end if;
  if bio_nieuw and new.bio is not null and not intern.tekst_toegestaan(new.bio, false) then
    raise exception 'bio' using errcode = 'P0001';
  end if;
  return new;
end $$;

-- Een groepsnaam klaarmaken, of een fout (migratie 24): nu ook niet onzichtbaar en niet alsof het de app is.
create or replace function intern.groep_naam(naam text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  n text := intern.nette_naam(naam);
begin
  if pg_catalog.char_length(n) not between 1 and 60 or n ~ '[[:cntrl:]]' or not intern.tekst_toegestaan(n, true) or intern.lijkt_op_de_app(n, true) then
    raise exception 'naam' using errcode = 'P0001';
  end if;
  return n;
end $$;

-- ---------- 5 en 6. wat er staat bij iets dat gemeld is (op één plek) ----------
-- Voor de kopie bij het melden, voor 'Nu:' in het beheerscherm en om te zien of er sinds de vorige melding iets veranderde.
create or replace function intern.lijst_tekst(id uuid) returns text
language sql stable security definer set search_path = '' as $$
  select pg_catalog.left(l.name || coalesce(' · ' || (
           select pg_catalog.string_agg(it->>'t', ', ' order by o)
           from pg_catalog.jsonb_array_elements(l.items) with ordinality as x(it, o)
           where it->>'t' is not null and it->>'t' <> ''), ''), 2000)
  from public.lijsten l where l.id = lijst_tekst.id and l.deleted_at is null
$$;

create function intern.meld_inhoud(soort text, doel text) returns text
language plpgsql stable security definer set search_path = '' as $$
begin
  if doel !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return null; end if;   -- een TMDB-review: staat niet bij ons
  return case meld_inhoud.soort
    -- 'Alleen voor mij' of verwijderd: dan leest niemand hem meer, ook de beheerder niet
    when 'review' then (select k.rev from public.kijkbeurten k where k.id = meld_inhoud.doel::uuid and k.openbaar and k.deleted_at is null)
    when 'bericht' then (select coalesce(nullif(b.tekst, ''), case when b.film_id is not null then 'film ' || b.film_id end)
                         from intern.berichten b where b.id = meld_inhoud.doel::uuid)
    when 'profiel' then (select coalesce(v.oud->>'weergavenaam', p.weergavenaam) || coalesce(' · ' || coalesce(v.oud->>'bio', p.bio), '')
                         from public.profielen p
                         left join intern.verborgen v on v.soort = 'profiel' and v.doel = p.user_id::text
                         where p.user_id = meld_inhoud.doel::uuid)
    when 'lijst' then intern.lijst_tekst(meld_inhoud.doel::uuid)
    when 'groep' then intern.groep_tekst(meld_inhoud.doel::uuid)
  end;
end $$;
revoke execute on function intern.meld_inhoud(text, text) from public, anon, authenticated, service_role;

create or replace function intern.meldingen_kopie() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.inhoud := pg_catalog.left(coalesce(new.inhoud, intern.meld_inhoud(new.soort, new.doel)), 2000);
  return new;
end $$;

-- Eén open melding per persoon over hetzelfde; een afgehandelde blijft staan (180 dagen).
drop index intern.meldingen_eenmaal;
create unique index meldingen_eenmaal on intern.meldingen (melder, soort, doel) where status = 'open';
create index meldingen_melder_doel on intern.meldingen (melder, soort, doel);

-- meld (migratie 24): alleen het stuk 'had je al gemeld' is anders.
create or replace function intern.meld(soort text, doel text, reden text, toelichting text default null, film_id bigint default null)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  sleutel text := pg_catalog.lower(pg_catalog.btrim(coalesce(doel, '')));
  t text := nullif(pg_catalog.btrim(coalesce(toelichting, '')), '');
  eigenaar uuid;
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
  -- je melding ligt er nog, of je meldde precies deze tekst al eens
  if exists (select 1 from intern.meldingen m where m.melder = wie and m.soort = meld.soort and m.doel = sleutel
             and (m.status = 'open' or m.inhoud is not distinct from pg_catalog.left(intern.meld_inhoud(meld.soort, sleutel), 2000))) then
    return false;
  end if;
  if (select count(*) from intern.meldingen m where m.melder = wie and m.created_at > pg_catalog.now() - interval '24 hours') >= 20 then
    raise exception 'te-veel-vandaag' using errcode = 'P0001';
  end if;
  insert into intern.meldingen (melder, soort, doel, doel_user, film_id, reden, toelichting)
  values (wie, soort, sleutel, eigenaar, case when soort = 'tmdb_review' then meld.film_id end, reden, t);

  -- 3 verschillende mensen (profiel ≥ 7 dagen) met een open melding: meteen verbergen. Een TMDB-review alleen beheer.
  if soort <> 'tmdb_review' and (select count(distinct m.melder) from intern.meldingen m
                                 join public.profielen pm on pm.user_id = m.melder
                                 where m.soort = meld.soort and m.doel = sleutel and m.status = 'open'
                                   and pm.created_at <= pg_catalog.now() - interval '7 days') >= 3 then
    perform intern.verberg(soort, sleutel, eigenaar, 'automatisch');
  end if;
  return true;
end $$;

-- ---------- 4. beheer: persoon en tekst van de nieuwste open melding ----------
create or replace function intern.open_meldingen()
returns table (soort text, doel text, film_id bigint, gebruikersnaam text, aantal int, redenen text[],
               toelichtingen text[], eerste timestamptz, verborgen boolean, geschorst boolean, inhoud text, gemeld text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if not intern.is_beheerder() then raise exception 'geen-toegang' using errcode = 'P0001'; end if;
  return query
    with open as (
      select m.soort, m.doel, max(m.film_id) as film_id,
             (pg_catalog.array_agg(m.doel_user order by m.created_at desc, m.id desc))[1] as doel_user, count(*)::int as aantal,
             pg_catalog.array_agg(distinct m.reden) as redenen,
             pg_catalog.array_agg(m.toelichting order by m.created_at) filter (where m.toelichting is not null) as toelichtingen,
             min(m.created_at) as eerste,
             (pg_catalog.array_agg(m.inhoud order by m.created_at desc, m.id desc) filter (where m.inhoud is not null))[1] as gemeld
      from intern.meldingen m where m.status = 'open'
      group by m.soort, m.doel
    )
    select o.soort, o.doel, o.film_id, p.gebruikersnaam::text, o.aantal, o.redenen, coalesce(o.toelichtingen, '{}'),
           o.eerste, v.doel is not null, exists (select 1 from intern.geschorst g where g.user_id = o.doel_user),
           intern.meld_inhoud(o.soort, o.doel), o.gemeld
    from open o
    left join public.profielen p on p.user_id = o.doel_user
    left join intern.verborgen v on v.soort = o.soort and v.doel = o.doel
    order by o.eerste
    limit 200;
end $$;

create or replace function intern.handel_af(soort text, doel text, besluit text) returns int
language plpgsql security definer set search_path = '' as $$
declare
  eigenaar uuid;
  n int;
begin
  if auth.uid() is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if not intern.is_beheerder() then raise exception 'geen-toegang' using errcode = 'P0001'; end if;
  if besluit is null or besluit not in ('verbergen', 'terugzetten', 'laten', 'schorsen') then
    raise exception 'ongeldig' using errcode = 'P0001';
  end if;
  -- dezelfde keuze als open_meldingen: wie op het scherm staat, is wie geschorst wordt
  select m.doel_user into eigenaar from intern.meldingen m where m.soort = handel_af.soort and m.doel = handel_af.doel
  order by (m.status = 'open') desc, m.created_at desc, m.id desc limit 1;
  if not found then raise exception 'niet-gevonden' using errcode = 'P0001'; end if;
  if besluit = 'schorsen' and (eigenaar is null or eigenaar = auth.uid()) then raise exception 'ongeldig' using errcode = 'P0001'; end if;

  if besluit in ('verbergen', 'schorsen') then perform intern.verberg(soort, doel, eigenaar, 'beheer'); end if;
  if besluit = 'terugzetten' then perform intern.zet_terug(soort, doel); end if;
  if besluit = 'schorsen' then
    insert into intern.geschorst (user_id, door) values (eigenaar, auth.uid()) on conflict do nothing;
  end if;
  update intern.meldingen m set status = 'afgehandeld', besluit = handel_af.besluit, afgehandeld_at = pg_catalog.now()
  where m.soort = handel_af.soort and m.doel = handel_af.doel and m.status = 'open';
  get diagnostics n = row_count;
  return n;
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
      select v.soort, v.doel, p.gebruikersnaam::text, v.created_at, v.reden, intern.meld_inhoud(v.soort, v.doel),
             (select max(m.film_id) from intern.meldingen m where m.soort = v.soort and m.doel = v.doel)
      from intern.verborgen v
      left join public.profielen p on p.user_id = v.doel_user
      where not exists (select 1 from intern.meldingen m where m.soort = v.soort and m.doel = v.doel and m.status = 'open')
    ) x
    order by x.sinds desc
    limit 200;
end $$;

-- ---------- 7. 'Mijn gegevens downloaden' ----------
create or replace function intern.mijn_moderatie() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  return pg_catalog.jsonb_build_object(
    'geschorst_sinds', (select g.created_at from intern.geschorst g where g.user_id = wie),
    'verborgen', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('soort', v.soort, 'doel', v.doel, 'reden', v.reden,
                                                                'sinds', v.created_at, 'oud', v.oud) order by v.created_at)
      from intern.verborgen v where v.doel_user = wie), '[]'::jsonb),
    'meldingen_over_jou', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('soort', m.soort, 'doel', m.doel, 'reden', m.reden,
                                                                'gemeld', m.inhoud, 'status', m.status, 'besluit', m.besluit,
                                                                'datum', m.created_at, 'afgehandeld', m.afgehandeld_at)
                                  order by m.created_at)
      from intern.meldingen m
      -- een bericht en een groepsnaam zien maar een paar mensen, net als een lijst bij een privé profiel: dan is te raden wie er meldde
      where m.doel_user = wie and (m.soort in ('review', 'profiel') or m.besluit in ('verbergen', 'schorsen')
        or (m.soort = 'lijst' and exists (select 1 from public.profielen p where p.user_id = wie and p.openbaar)))), '[]'::jsonb)
  );
end $$;

-- ---------- 8. de naamgever van een groep verwijdert zijn account ----------
alter table intern.meldingen drop constraint meldingen_doel_user_fkey;
alter table intern.meldingen add constraint meldingen_doel_user_fkey foreign key (doel_user) references auth.users (id) on delete set null;
-- Elke andere melding over iemand gaat met zijn account mee weg, zoals eerst: de kopie van zijn tekst dus ook.
create function intern.melding_zonder_persoon() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from intern.meldingen m where m.id = new.id;
  return null;
end $$;
revoke execute on function intern.melding_zonder_persoon() from public, anon, authenticated, service_role;
create trigger meldingen_persoon_weg after update of doel_user on intern.meldingen for each row
  when (old.doel_user is not null and new.doel_user is null and new.soort <> 'groep') execute function intern.melding_zonder_persoon();

-- ---------- 9. opruimen (dagelijks): op de sleutel zoeken ----------
select cron.schedule('kijkboek-meldingen', '37 3 * * *', $cron$
  delete from intern.meldingen where status = 'afgehandeld' and afgehandeld_at < now() - interval '180 days';
  delete from intern.verborgen v where v.soort = 'review'
    and not exists (select 1 from public.kijkbeurten k where k.id = v.doel::uuid);
  delete from intern.verborgen v where v.soort = 'bericht'
    and not exists (select 1 from intern.berichten b where b.id = v.doel::uuid);
  delete from intern.verborgen v where v.soort = 'lijst'
    and not exists (select 1 from public.lijsten l where l.id = v.doel::uuid);
  delete from intern.verborgen v where v.soort = 'groep'
    and not exists (select 1 from intern.gesprekken g where g.id = v.doel::uuid);
$cron$);
