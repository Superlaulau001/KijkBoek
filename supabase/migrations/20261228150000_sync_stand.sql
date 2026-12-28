-- Synchroniseren in één vraag (docs/plan-drukte.md, stap 8). Elke keer dat iemand de app opent, vroeg die zes dingen: is er gewist, is de database teruggezet,
-- en voor vier tabellen of er iets nieuws is. Meestal is er niets. Nu vraagt hij één keer hoe het ervoor staat, en haalt hij alleen op wat nieuwer is dan wat
-- hij al heeft (core/store/sync.js).
-- Security invoker: je ziet hier niets wat je niet al mocht lezen. De tijden komen elk uit de index (user_id, updated_at, id), dus zonder je films langs te gaan.
-- Een app van vóór deze migratie merkt niets; een nieuwe app bij een oudere database doet het op de oude manier.
create function public.sync_stand() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select pg_catalog.jsonb_build_object(
    'gewist', (select a.gewist_op from public.account_stand a where a.user_id = (select auth.uid())),
    'teruggezet', (select pg_catalog.jsonb_build_object('aan', v.aan, 'waarde', v.waarde, 'at', v.at) from public.app_vlaggen v where v.naam = 'teruggezet'),
    'laatste', pg_catalog.jsonb_build_object(
      'films', (select max(x.updated_at) from public.films x where x.user_id = (select auth.uid())),
      'kijkbeurten', (select max(x.updated_at) from public.kijkbeurten x where x.user_id = (select auth.uid())),
      'lijsten', (select max(x.updated_at) from public.lijsten x where x.user_id = (select auth.uid())),
      'voorkeuren', (select max(x.updated_at) from public.voorkeuren x where x.user_id = (select auth.uid()))))
$$;
revoke execute on function public.sync_stand() from public, anon, authenticated, service_role;
grant execute on function public.sync_stand() to authenticated;
