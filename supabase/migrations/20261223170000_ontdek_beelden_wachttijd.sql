-- Migratie 31 (grote controle, december 2026): een oud plaatje van Ontdek pas na een dag weghalen.
--
-- Voer je een maker opnieuw in met dezelfde bestandsnaam, dan zette je de nieuwe foto vaak al klaar vóór de rij er stond. Kwam het uurlijkse
-- opruimen (migratie 26) daar net tussen, dan was de nieuwe foto weg en toonde Ontdek een leeg plaatje, zonder melding. Nu:
--   - gaat een plaatje pas weg als het een dag lang nergens gebruikt is. Komt het weer los, dan begint die dag opnieuw;
--   - belt de cron alleen als er echt iets weg mag, niet elk uur voor iets dat nog moet wachten.
-- Moet een foto meteen weg (een maker trekt zijn toestemming in)? Haal hem dan zelf uit de bak in het dashboard.

create or replace function intern.ontdek_beeld_los() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into intern.ontdek_weg (pad)
  select distinct pg_catalog.to_jsonb(old) ->> k from pg_catalog.unnest(tg_argv) k
  where pg_catalog.to_jsonb(old) ->> k is not null
    and (tg_op = 'DELETE' or pg_catalog.to_jsonb(new) ->> k is distinct from pg_catalog.to_jsonb(old) ->> k)
  on conflict (pad) do update set created_at = excluded.created_at;
  return null;
end $$;

create or replace function intern.ontdek_weg_lijst() returns table (pad text)
language plpgsql security definer set search_path = '' as $$
begin
  delete from intern.ontdek_weg w where intern.ontdek_in_gebruik(w.pad);
  return query select w.pad from intern.ontdek_weg w where w.created_at < pg_catalog.now() - interval '1 day' order by w.created_at, w.pad limit 100;
end $$;

create or replace function intern.ontdek_ruim_op() returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  basis text := (select i.waarde from intern.instellingen i where i.sleutel = 'project_url');
begin
  if basis is null or not exists (select 1 from intern.ontdek_weg w where w.created_at < pg_catalog.now() - interval '1 day') then return null; end if;
  return net.http_post(url := basis || '/functions/v1/ontdek-opruimen', body := '{}'::jsonb,
                       headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 10000);
end $$;
