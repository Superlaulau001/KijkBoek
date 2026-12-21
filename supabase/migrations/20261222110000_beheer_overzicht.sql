-- Migratie 18 (fase 2, review ronde 2, stap 2): beheer kan besluiten terugdraaien en ziet wat er echt gemeld is.
--   3  moderatie_overzicht(): geschorste accounts en verborgen dingen zonder open meldingen (na 'Schorsen' of
--      'Verbergen' verdwenen die uit open_meldingen, zodat opheffen en terugzetten niet meer te bereiken waren).
--      maak_zichtbaar(soort, doel): terugzetten, ook als de meldingen al zijn afgehandeld of opgeruimd.
--   20 Bij elke melding een kopie van de gemelde tekst (review, bericht, profiel; nooit een TMDB-review), zodat de
--      beheerder ziet wat er gemeld is, ook als de schrijver het daarna aanpast. Gaat mee weg met de melding (180 dagen
--      na afhandelen, of als het account van de schrijver weg is). open_meldingen geeft hem als 'gemeld'.

-- ---------- 20. kopie bij het melden ----------
alter table intern.meldingen add column inhoud text check (inhoud is null or char_length(inhoud) <= 2000);

create function intern.meldingen_kopie() returns trigger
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
    end if;
    new.inhoud := pg_catalog.left(new.inhoud, 2000);
  end if;
  return new;
end $$;
create trigger meldingen_kopie before insert on intern.meldingen
  for each row execute function intern.meldingen_kopie();

-- open_meldingen: + gemeld (de kopie van de eerste melding); inhoud blijft wat er nu staat
drop function public.open_meldingen();
drop function intern.open_meldingen();
create function intern.open_meldingen()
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
           end,
           o.gemeld
    from open o
    left join public.profielen p on p.user_id = o.doel_user
    left join intern.verborgen v on v.soort = o.soort and v.doel = o.doel
    order by o.eerste
    limit 200;
end $$;

-- ---------- 3. overzicht en terugzetten voor beheerders ----------
-- soort 'schorsing' (doel = user_id) of de soort van wat verborgen is; reden: automatisch | beheer (null bij schorsing)
create function intern.moderatie_overzicht()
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
             end,
             (select max(m.film_id) from intern.meldingen m where m.soort = v.soort and m.doel = v.doel)
      from intern.verborgen v
      left join public.profielen p on p.user_id = v.doel_user
      -- wat nog open meldingen heeft, staat al in open_meldingen
      where not exists (select 1 from intern.meldingen m where m.soort = v.soort and m.doel = v.doel and m.status = 'open')
    ) x
    order by x.sinds desc
    limit 200;
end $$;

-- Weer zichtbaar maken, ook zonder (open) meldingen. Open meldingen erover zijn daarmee afgehandeld.
create function intern.maak_zichtbaar(soort text, doel text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if not intern.is_beheerder() then raise exception 'geen-toegang' using errcode = 'P0001'; end if;
  if not exists (select 1 from intern.verborgen v where v.soort = maak_zichtbaar.soort and v.doel = maak_zichtbaar.doel) then
    raise exception 'niet-gevonden' using errcode = 'P0001';
  end if;
  perform intern.zet_terug(soort, doel);
  update intern.meldingen m set status = 'afgehandeld', besluit = 'terugzetten', afgehandeld_at = pg_catalog.now()
  where m.soort = maak_zichtbaar.soort and m.doel = maak_zichtbaar.doel and m.status = 'open';
  return true;
end $$;

-- ---------- doorgeefluiken ----------
create function public.open_meldingen()
returns table (soort text, doel text, film_id bigint, gebruikersnaam text, aantal int, redenen text[],
               toelichtingen text[], eerste timestamptz, verborgen boolean, geschorst boolean, inhoud text, gemeld text)
language sql stable security invoker set search_path = '' as $$ select * from intern.open_meldingen() $$;
create function public.moderatie_overzicht()
returns table (soort text, doel text, gebruikersnaam text, sinds timestamptz, reden text, inhoud text, film_id bigint)
language sql stable security invoker set search_path = '' as $$ select * from intern.moderatie_overzicht() $$;
create function public.maak_zichtbaar(soort text, doel text) returns boolean
language sql security invoker set search_path = '' as $$ select intern.maak_zichtbaar(soort, doel) $$;

-- ---------- rechten ----------
revoke execute on function intern.meldingen_kopie(), intern.open_meldingen(), intern.moderatie_overzicht(),
  intern.maak_zichtbaar(text, text) from public, anon, authenticated;
grant execute on function intern.open_meldingen(), intern.moderatie_overzicht(), intern.maak_zichtbaar(text, text) to authenticated;
revoke execute on function public.open_meldingen(), public.moderatie_overzicht(), public.maak_zichtbaar(text, text) from public, anon;
grant execute on function public.open_meldingen(), public.moderatie_overzicht(), public.maak_zichtbaar(text, text) to authenticated;
