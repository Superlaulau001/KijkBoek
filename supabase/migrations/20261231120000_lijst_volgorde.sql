-- De lijst van een vriend in de volgorde die hij koos (keuring van 29 december 2026, nummer 5). In items staat de nieuwste film vooraan. Hoe hij de lijst zelf ziet
-- (eerst toegevoegd, op cijfer, op jaar, op titel, versleept) staat in extra bij 'volg'. Dat gaat nu mee, en de app zet de films daarmee op volgorde.
-- Verder gaat er niets uit extra mee. Leeg = hij koos niets, of zijn app kent de keuze nog niet: dan geldt 'eerst toegevoegd'.

-- oude apps: zelfde naam, zelfde vraag en dezelfde velden, er komt alleen een veld bij in het antwoord
drop function public.lijsten_van(text);
drop function intern.lijsten_van(text);

-- gelijk aan 20261222160000_lijsten_melden.sql, met volg erbij
create function intern.lijsten_van(naam text)
returns table (id uuid, name text, items jsonb, at bigint, upd bigint, volg text)
language plpgsql stable security definer set search_path = '' as $$
declare
  doel uuid := intern.id_van(naam);
begin
  if auth.uid() is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if intern.kijkrecht(doel) not in ('films', 'alles') then return; end if;
  return query
    select l.id, l.name, l.items, l.at, l.upd, pg_catalog.left(l.extra ->> 'volg', 20)
    from public.lijsten l
    where l.user_id = doel and l.deleted_at is null
      and (doel = auth.uid() or not intern.is_verborgen('lijst', l.id))
    order by l.at nulls last, l.id;
end $$;
create function public.lijsten_van(naam text)
returns table (id uuid, name text, items jsonb, at bigint, upd bigint, volg text)
language sql stable security invoker set search_path = '' as $$ select * from intern.lijsten_van(naam) $$;

revoke execute on function intern.lijsten_van(text) from public, anon, authenticated;
grant execute on function intern.lijsten_van(text) to authenticated;
revoke execute on function public.lijsten_van(text) from public, anon;
grant execute on function public.lijsten_van(text) to authenticated;
