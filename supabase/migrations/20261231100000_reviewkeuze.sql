-- Een review die je privé zette, blijft privé (keuring van 29 december 2026, nummer 2). Tot nu toe stuurde de app bij elke wijziging mee of een review openbaar is, ook als
-- je alleen je cijfer aanpaste. Zette je hem op je telefoon privé en wist je tablet dat nog niet, dan won wat de tablet nog dacht. Nu:
-- - de app stuurt `openbaar` alleen mee als je dat op dat toestel zelf koos, met `openbaar_zelf` erbij (core/store/servervorm.js). Ontbreekt het, dan blijft het zoals het was;
-- - staat `openbaar_zelf` er niet bij, dan komt het van een oudere app die niet weet of je het zelf koos. Die mag een review wel privé maken, nooit openbaar.
-- Een nieuwe kijkbeurt krijgt gewoon wat er meekomt, zoals eerst. Verder is de functie gelijk aan die van migratie eigen_gegevens_grenzen.
create or replace function public.sync_kijkbeurten(rijen jsonb) returns setof public.kijkbeurten
language sql security invoker set search_path = '' as $$
  select intern.niet_na_wissen(rijen);
  with invoer as (
    select r.* from jsonb_to_recordset(rijen) as r(id uuid, created_at timestamptz, deleted_at timestamptz, extra jsonb,
      film_key text, d date, r smallint, rev text, at bigint, openbaar boolean, openbaar_zelf boolean)
  )
  insert into public.kijkbeurten as k (id, created_at, deleted_at, extra, film_key, d, r, rev, at, openbaar)
  select i.id, coalesce(i.created_at, now()), i.deleted_at, coalesce(i.extra, '{}'::jsonb), i.film_key, i.d, i.r, i.rev, i.at,
         coalesce(i.openbaar, false)
    from invoer i
  on conflict (id) do update set
    deleted_at = excluded.deleted_at, extra = excluded.extra, film_key = excluded.film_key, d = excluded.d,
    r = excluded.r, rev = excluded.rev, at = excluded.at,
    openbaar = coalesce((select i2.openbaar from invoer i2 where i2.id = excluded.id and (not i2.openbaar or i2.openbaar_zelf)), k.openbaar)
  returning k.*;
$$;
