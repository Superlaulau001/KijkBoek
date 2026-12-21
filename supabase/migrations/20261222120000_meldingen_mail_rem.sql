-- Migratie 19 (fase 2, review ronde 2, stap 3, punt 4): een rem op de meldingenmail. Vroeger ging er na elke melding een
-- mail; met een paar accounts (20 meldingen per dag elk) konden zo de gratis mails van Brevo op raken, en dan komen de
-- inlog- en bevestigingsmails niet meer aan. Twee aanroepen tegelijk gaven bovendien dubbele mail.
--
-- meldingen_claim()       Alleen voor de Edge Function (service_role). Pakt de open meldingen waarover nog geen mail ging
--                         en markeert ze in dezelfde stap als gemaild (één tegelijk, met een slot): twee aanroepen mailen
--                         nooit hetzelfde. Staat er nog een open melding waarover al gemaild is, dan geeft hij niets: de
--                         beheerder weet dan al dat er werk ligt. Zo komt er hooguit één mail per keer dat de beheerder
--                         alles heeft afgehandeld, hoeveel er ook gemeld wordt.
-- meldingen_vrijgeven(ids) Mislukte de mail: weer 'nog te mailen', zodat ze met de volgende aanroep meegaan.
--
-- meldingen_te_mailen() en meldingen_gemaild() (migratie 16) blijven tot de nieuwe functie overal is uitgerold.

create function intern.meldingen_claim()
returns table (id uuid, soort text, reden text, created_at timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('meldingen-mail', 0));
  if exists (select 1 from intern.meldingen m where m.status = 'open' and m.gemaild_at is not null) then return; end if;
  return query
    with geclaimd as (
      update intern.meldingen m set gemaild_at = pg_catalog.now()
      where m.id in (select x.id from intern.meldingen x where x.gemaild_at is null and x.status = 'open'
                     order by x.created_at limit 200)
      returning m.id, m.soort, m.reden, m.created_at
    )
    select g.id, g.soort, g.reden, g.created_at from geclaimd g order by g.created_at;
end $$;

create function intern.meldingen_vrijgeven(ids uuid[]) returns int
language plpgsql security definer set search_path = '' as $$
declare
  n int;
begin
  update intern.meldingen m set gemaild_at = null where m.id = any (ids) and m.status = 'open';
  get diagnostics n = row_count;
  return n;
end $$;

-- ---------- doorgeefluiken ----------
create function public.meldingen_claim()
returns table (id uuid, soort text, reden text, created_at timestamptz)
language sql security invoker set search_path = '' as $$ select * from intern.meldingen_claim() $$;
create function public.meldingen_vrijgeven(ids uuid[]) returns int
language sql security invoker set search_path = '' as $$ select intern.meldingen_vrijgeven(ids) $$;

-- ---------- rechten: alleen de Edge Function ----------
revoke execute on function intern.meldingen_claim(), intern.meldingen_vrijgeven(uuid[]) from public, anon, authenticated, service_role;
grant execute on function intern.meldingen_claim(), intern.meldingen_vrijgeven(uuid[]) to service_role;
revoke execute on function public.meldingen_claim(), public.meldingen_vrijgeven(uuid[]) from public, anon, authenticated, service_role;
grant execute on function public.meldingen_claim(), public.meldingen_vrijgeven(uuid[]) to service_role;
