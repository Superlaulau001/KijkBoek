-- Migratie 32 (grote controle, december 2026): een account dat nooit bevestigd is, gaat na 14 dagen vanzelf weg.
--
-- Meldt iemand zich aan zonder de code uit de mail in te vullen (of met het mailadres van een ander), dan blijft er een account achter met alleen
-- een mailadres en een versleuteld wachtwoord. Niemand kan erin en er hoort niets bij, maar het bleef voor altijd staan. De AVG vraagt om
-- gegevens niet langer te bewaren dan nodig.
--
-- Weg gaat alleen een account waarvan het mailadres nooit bevestigd is, waarmee nooit is ingelogd, waar 14 dagen lang geen nieuwe code voor is
-- gevraagd, en waar geen profiel, film of kijkbeurt bij hoort. Wie daarna toch wil, meldt zich gewoon opnieuw aan.

create function intern.onbevestigd_opruimen() returns int
language plpgsql security definer set search_path = '' as $$
declare
  n int;
begin
  -- 'skip locked': vraagt iemand op dit moment een nieuwe code aan, dan blijft het account staan
  with weg as materialized (
    select o.id from auth.users o
    where o.email_confirmed_at is null and o.phone_confirmed_at is null and o.last_sign_in_at is null and o.invited_at is null
      and greatest(o.created_at, o.confirmation_sent_at) < pg_catalog.now() - interval '14 days'
      and not exists (select 1 from public.profielen p where p.user_id = o.id)
      and not exists (select 1 from public.films f where f.user_id = o.id)
      and not exists (select 1 from public.kijkbeurten k where k.user_id = o.id)
    order by o.created_at limit 1000 for update skip locked
  )
  delete from auth.users u using weg where u.id = weg.id;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function intern.onbevestigd_opruimen() from public, anon, authenticated, service_role;

select cron.schedule('kijkboek-onbevestigd', '52 3 * * *', $cron$ select intern.onbevestigd_opruimen() $cron$);
