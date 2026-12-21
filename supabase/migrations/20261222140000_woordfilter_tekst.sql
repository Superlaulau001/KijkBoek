-- Migratie 21 (fase 2, review ronde 2, stap 6, punt 11): het woordfilter voor weergavenaam en bio.
-- Tot nu toe keek de server bij naam én bio of een grof woord ergens in de tekst zat, met spaties en leestekens
-- weggehaald. Daardoor werden gewone teksten geweigerd: 'Hoera, weekend!' (hoer), 'Yoshitaka' (shit), 'Nazir' (nazi),
-- 'Kankeronderzoek is mijn werk' (kanker), 'Lichtjes flikkeren' (flikker).
-- Nu: dezelfde regels als het woordfilter in de app (src/core/moderatie/woordfilter.js; test/woordfilter-server.test.js
-- houdt de lijsten gelijk):
--   overal       ergens in een woord (fuck, …)
--   heel         alleen als heel woord, eventueel met een gewone uitgang (shit, shits, …)
--   voor+achter  vaste scheldsamenstellingen als heel woord (kankerlijer, kutfilm, …)
--   uitzondering gewone woorden die zo lijken (flikkeren)
-- Een weergavenaam (naam = true) weigert daarnaast een paar losse woorden als heel woord (naam_extra: 'Kanker Anna'),
-- die in een bio wel mogen ('ik heb kanker overleefd', 'een film over Hitler'). Gebruikersnamen blijven streng: daar
-- telt de oude regel (intern.woordfilter, overal in de naam, ook met _ en cijfers ertussen).

create function intern.tekst_toegestaan(tekst text, naam boolean default false) returns boolean
language plpgsql immutable security definer set search_path = '' as $$
declare
  overal constant text[] := array['fuck', 'nigger', 'nigga', 'nikker', 'faggot'];
  heel constant text[] := array['hoer', 'flikker', 'mongool', 'shit', 'bitch', 'whore', 'slut', 'retard', 'kut', 'klootzak',
    'klootzakken', 'cunt', 'twat'];
  voor constant text[] := array['kanker', 'tyfus', 'tering', 'klere', 'kut'];
  achter constant text[] := array['lijer', 'lijers', 'hond', 'honden', 'hoer', 'hoeren', 'jood', 'joden', 'zooi', 'film', 'films',
    'wijf', 'wijven', 'mongool', 'mongolen', 'zak', 'zakken', 'kop', 'homo', 'flikker', 'herrie', 'weer'];
  uitgang constant text[] := array['s', 'en', 'e', 'je', 'jes', 'ing', 'ed', 'er', 'ers'];
  uitzondering constant text[] := array['flikkeren', 'flikkering'];
  naam_extra constant text[] := array['kanker', 'tyfus', 'tering', 'neuk', 'nazi', 'hitler', 'porn', 'porno'];
  -- kleine letters; letters met accent als de letter zonder (zodat 'é' gewoon een letter in een woord blijft)
  t text := pg_catalog.lower(pg_catalog.translate(coalesce(tekst, ''),
    'ÁÀÄÂÃÅÉÈËÊÍÌÏÎÓÒÖÔÕÚÙÜÛÝŸÑÇáàäâãåéèëêíìïîóòöôõúùüûýÿñç', 'AAAAAAEEEEIIIIOOOOOUUUUYYNCaaaaaaeeeeiiiiooooouuuuyync'));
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
revoke execute on function intern.tekst_toegestaan(text, boolean) from public, anon, authenticated;

-- naam_toegestaan(…, false) (weergavenaam en bio) gaat voortaan via tekst_toegestaan; de gebruikersnaam blijft zoals hij was.
create or replace function intern.naam_toegestaan(tekst text, is_gebruikersnaam boolean default true) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  plat text := pg_catalog.regexp_replace(pg_catalog.lower(pg_catalog.translate(coalesce(tekst, ''),
    'áàäâãåéèëêíìïîóòöôõúùüûýÿñç', 'aaaaaaeeeeiiiiooooouuuuyync')), '[^a-z0-9]', '', 'g');
  kern text := pg_catalog.regexp_replace(pg_catalog.regexp_replace(pg_catalog.lower(coalesce(tekst, '')), '_', '', 'g'), '[0-9]+$', '');
begin
  if not is_gebruikersnaam then return intern.tekst_toegestaan(tekst, true); end if;
  if exists (select 1 from intern.woordfilter w where w.soort = 'grof' and pg_catalog.strpos(plat, w.woord) > 0) then
    return false;
  end if;
  if exists (select 1 from intern.woordfilter w where w.soort = 'gereserveerd' and w.woord = kern) then
    return false;
  end if;
  return true;
end $$;
revoke execute on function intern.naam_toegestaan(text, boolean) from public, anon, authenticated;

-- De trigger op profielen: weergavenaam als naam, bio als gewone tekst. Verder gelijk aan migratie 17.
create or replace function intern.profielen_controleer() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.weergavenaam := pg_catalog.btrim(new.weergavenaam);
  new.bio := nullif(pg_catalog.btrim(new.bio), '');
  if tg_op = 'UPDATE' and auth.uid() = new.user_id
     and (new.weergavenaam is distinct from old.weergavenaam or new.bio is distinct from old.bio
          or new.gebruikersnaam is distinct from old.gebruikersnaam)
     and exists (select 1 from intern.verborgen v where v.soort = 'profiel' and v.doel = new.user_id::text) then
    raise exception 'verborgen' using errcode = 'P0001';
  end if;
  if not intern.tekst_toegestaan(new.weergavenaam, true) then
    raise exception 'weergavenaam' using errcode = 'P0001';
  end if;
  if new.bio is not null and not intern.tekst_toegestaan(new.bio, false) then
    raise exception 'bio' using errcode = 'P0001';
  end if;
  return new;
end $$;
