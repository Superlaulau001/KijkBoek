-- Migratie 26 (fase 3, stap 4 van docs/plan-nieuw-ontdek.md): de plek voor de foto's, filmbeelden en tekeningen van Ontdek,
-- en het opruimen ervan.
--
--   - De bak 'ontdek' in Supabase Storage is openbaar om te bekijken: wie het adres van een plaatje kent, kan het openen,
--     ook als de maker nog niet gepubliceerd is. Zet een foto er daarom pas in als de toestemming er is.
--   - Opvragen wat erin staat, toevoegen, vervangen en weghalen kan alleen een beheerder (of Laurens in het dashboard).
--   - Verwijder je een maker, film of filmhuis, of krijgt hij een ander plaatje, dan gaat het oude plaatje vanzelf weg.
--     Dat kan niet met SQL alleen: het bestand zelf gaat pas weg via Storage. Daarom zet een trigger het pad in
--     intern.ontdek_weg, en belt de cron elk uur de Edge Function ontdek-opruimen, alleen als er iets ligt.
--   - Een plaatje dat nog ergens gebruikt wordt, blijft staan. Een plaatje dat nog nooit gebruikt is ook: dat kan klaarstaan.

-- ---------- de bak ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ontdek', 'ontdek', true, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy ontdek_beelden_beheer on storage.objects for all to authenticated
  using (bucket_id = 'ontdek' and (select intern.ben_ik_beheerder()))
  with check (bucket_id = 'ontdek' and (select intern.ben_ik_beheerder()));

-- ---------- wat weg mag ----------
create table intern.ontdek_weg (
  pad        text primary key,
  created_at timestamptz not null default now()
);
alter table intern.ontdek_weg enable row level security;
revoke all on intern.ontdek_weg from public, anon, authenticated, service_role;

-- Argumenten van de trigger: de kolommen met een pad. Bij wijzigen alleen als dat pad echt anders is.
create function intern.ontdek_beeld_los() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into intern.ontdek_weg (pad)
  select distinct pg_catalog.to_jsonb(old) ->> k from pg_catalog.unnest(tg_argv) k
  where pg_catalog.to_jsonb(old) ->> k is not null
    and (tg_op = 'DELETE' or pg_catalog.to_jsonb(new) ->> k is distinct from pg_catalog.to_jsonb(old) ->> k)
  on conflict (pad) do nothing;
  return null;
end $$;
create trigger makers_beeld_los after update or delete on public.makers
  for each row execute function intern.ontdek_beeld_los('foto', 'foto_klein');
create trigger makers_items_beeld_los after update or delete on public.makers_items
  for each row execute function intern.ontdek_beeld_los('beeld');
create trigger filmhuizen_beeld_los after update or delete on public.filmhuizen
  for each row execute function intern.ontdek_beeld_los('tekening_aan', 'tekening_uit');

create function intern.ontdek_in_gebruik(p text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.makers m where p in (m.foto, m.foto_klein))
    or exists (select 1 from public.makers_items i where i.beeld = p)
    or exists (select 1 from public.filmhuizen h where p in (h.tekening_aan, h.tekening_uit))
$$;

-- Voor de Edge Function: hooguit 100 paden die weg mogen. Wat intussen weer gebruikt wordt, gaat van de lijst af.
create function intern.ontdek_weg_lijst() returns table (pad text)
language plpgsql security definer set search_path = '' as $$
begin
  delete from intern.ontdek_weg w where intern.ontdek_in_gebruik(w.pad);
  return query select w.pad from intern.ontdek_weg w order by w.created_at, w.pad limit 100;
end $$;
-- Daarna: deze zijn echt weg uit Storage.
create function intern.ontdek_weg_klaar(paden text[]) returns int
language plpgsql security definer set search_path = '' as $$
declare
  n int;
begin
  delete from intern.ontdek_weg w where w.pad = any (paden);
  get diagnostics n = row_count;
  return n;
end $$;

-- Voor de cron: alleen bellen als er iets ligt en het adres van het project bekend is (zie migratie 22).
create function intern.ontdek_ruim_op() returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  basis text := (select i.waarde from intern.instellingen i where i.sleutel = 'project_url');
begin
  if basis is null or not exists (select 1 from intern.ontdek_weg) then return null; end if;
  return net.http_post(url := basis || '/functions/v1/ontdek-opruimen', body := '{}'::jsonb,
                       headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 10000);
end $$;

-- ---------- doorgeefluiken (alleen voor de Edge Function) ----------
create function public.ontdek_weg_lijst() returns table (pad text)
language sql security invoker set search_path = '' as $$ select * from intern.ontdek_weg_lijst() $$;
create function public.ontdek_weg_klaar(paden text[]) returns int
language sql security invoker set search_path = '' as $$ select intern.ontdek_weg_klaar(paden) $$;

-- ---------- rechten ----------
revoke execute on function intern.ontdek_beeld_los(), intern.ontdek_in_gebruik(text), intern.ontdek_weg_lijst(), intern.ontdek_weg_klaar(text[]),
  intern.ontdek_ruim_op() from public, anon, authenticated, service_role;
grant execute on function intern.ontdek_weg_lijst(), intern.ontdek_weg_klaar(text[]) to service_role;
revoke execute on function public.ontdek_weg_lijst(), public.ontdek_weg_klaar(text[]) from public, anon, authenticated, service_role;
grant execute on function public.ontdek_weg_lijst(), public.ontdek_weg_klaar(text[]) to service_role;

select cron.schedule('kijkboek-ontdek-beelden', '47 * * * *', $cron$ select intern.ontdek_ruim_op() $cron$);
