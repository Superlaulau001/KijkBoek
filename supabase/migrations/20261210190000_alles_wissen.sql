-- Migratie 2 (fase 1, deel 6): 'Alles wissen' met een account. Zie docs/plan-fase1.md ('Account verwijderen, alles wissen').
--
-- wis_alles() wist al je eigen records op de server (echt, niet zacht) en zet in dezelfde transactie gewist_op in
-- account_stand. Andere toestellen zien bij hun volgende sync een nieuwere gewist_op en wissen dan hun eigen kopie
-- (core/store/sync.js). Zonder dit zou een tweede telefoon alles gewoon terugsturen.
-- Afwijking van het plan: gewist_op in een eigen tabel in plaats van in de metadata van het account. Reden: wissen en
-- gewist_op zetten gebeuren zo in één transactie (nooit half), en de sync leest het met één kleine select.
--
-- Account verwijderen gaat niet via SQL maar via de Edge Function account-verwijderen (admin-API); door
-- 'on delete cascade' gaan alle records en account_stand dan mee.

create table public.account_stand (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  gewist_op  timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.account_stand enable row level security;
revoke all on table public.account_stand from anon, authenticated;
-- lezen (sync) en schrijven (via wis_alles, security invoker) alleen je eigen rij; wissen gaat alleen met het account mee
grant select, insert, update on table public.account_stand to authenticated;
create policy account_stand_lezen    on public.account_stand for select to authenticated using ((select auth.uid()) = user_id);
create policy account_stand_maken    on public.account_stand for insert to authenticated with check ((select auth.uid()) = user_id);
create policy account_stand_wijzigen on public.account_stand for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Alles van jezelf wissen. security invoker: RLS geldt gewoon, dus alleen je eigen rijen. → het moment van wissen (servertijd)
create or replace function public.wis_alles() returns timestamptz
language plpgsql security invoker set search_path = '' as $$
declare
  wie uuid := auth.uid();
  moment timestamptz := clock_timestamp();
begin
  if wie is null then
    raise exception 'Niet ingelogd' using errcode = '42501';
  end if;
  delete from public.kijkbeurten where user_id = wie;
  delete from public.films       where user_id = wie;
  delete from public.lijsten     where user_id = wie;
  delete from public.voorkeuren  where user_id = wie;
  insert into public.account_stand (user_id, gewist_op, updated_at) values (wie, moment, moment)
  on conflict (user_id) do update set gewist_op = excluded.gewist_op, updated_at = excluded.updated_at;
  return moment;
end;
$$;

revoke execute on function public.wis_alles() from public, anon;
grant execute on function public.wis_alles() to authenticated;
