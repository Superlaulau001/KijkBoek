-- Migratie 16 (fase 2, blok S6c): beheer van meldingen. Zie docs/ontwerp-fase2.md (5, keuze 8).
--
-- ben_ik_beheerder()        Zodat de app het beheerscherm alleen aan beheerders laat zien. Het scherm zelf beslist
--                           niets: open_meldingen en handel_af (migratie 15) controleren het opnieuw op de server.
-- meldingen.gemaild_at      Wanneer de beheerder een mail kreeg over deze melding.
-- meldingen_te_mailen()     Alleen voor de Edge Function meldingen-mail (secret key, rol service_role): de open meldingen
-- meldingen_gemaild(ids)    waarover nog geen mail ging, en ze daarna als gemaild markeren. In de mail staat alleen hoeveel
--                           en welke soort, nooit de inhoud of wie het is: die ziet de beheerder alleen in de app.
--
-- Beheerder worden kan alleen met de hand (een rij in intern.beheerders), nooit via de app of de API.

alter table intern.meldingen add column gemaild_at timestamptz;
create index meldingen_te_mailen on intern.meldingen (created_at) where gemaild_at is null and status = 'open';

create function intern.ben_ik_beheerder() returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  return intern.is_beheerder();
end $$;

create function intern.meldingen_te_mailen()
returns table (id uuid, soort text, reden text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.id, m.soort, m.reden, m.created_at from intern.meldingen m
  where m.gemaild_at is null and m.status = 'open'
  order by m.created_at
  limit 200
$$;

create function intern.meldingen_gemaild(ids uuid[]) returns int
language plpgsql security definer set search_path = '' as $$
declare
  n int;
begin
  update intern.meldingen m set gemaild_at = pg_catalog.now() where m.id = any (ids) and m.gemaild_at is null;
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------- doorgeefluiken ----------
create function public.ben_ik_beheerder() returns boolean
language sql stable security invoker set search_path = '' as $$ select intern.ben_ik_beheerder() $$;
create function public.meldingen_te_mailen()
returns table (id uuid, soort text, reden text, created_at timestamptz)
language sql stable security invoker set search_path = '' as $$ select * from intern.meldingen_te_mailen() $$;
create function public.meldingen_gemaild(ids uuid[]) returns int
language sql security invoker set search_path = '' as $$ select intern.meldingen_gemaild(ids) $$;

-- ---------- rechten ----------
grant usage on schema intern to service_role;   -- alleen voor de doorgeefluiken hierboven; de API kan niet in intern
revoke execute on function intern.ben_ik_beheerder(), intern.meldingen_te_mailen(), intern.meldingen_gemaild(uuid[])
  from public, anon, authenticated, service_role;
grant execute on function intern.ben_ik_beheerder() to authenticated;
grant execute on function intern.meldingen_te_mailen(), intern.meldingen_gemaild(uuid[]) to service_role;
revoke execute on function public.ben_ik_beheerder(), public.meldingen_te_mailen(), public.meldingen_gemaild(uuid[])
  from public, anon, authenticated, service_role;
grant execute on function public.ben_ik_beheerder() to authenticated;
grant execute on function public.meldingen_te_mailen(), public.meldingen_gemaild(uuid[]) to service_role;
