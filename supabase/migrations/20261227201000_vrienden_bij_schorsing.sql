-- Migratie 43: ben je zelf geschorst, dan zie je nog wel wie je vrienden zijn. Zo staan ze ook in 'Mijn gegevens downloaden'.
-- intern.blokkade_tussen telt een schorsing twee kanten op, dus een geschorst account kreeg hier een lege lijst. Voor anderen verandert er niets: wie jou
-- blokkeerde of zelf geschorst is, zie je niet, en je vrienden zien jou niet zolang je geschorst bent.
create or replace function intern.vrienden()
returns table (gebruikersnaam text, weergavenaam text, status text, sinds timestamptz)
language plpgsql stable security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  return query
    select p.gebruikersnaam::text, p.weergavenaam,
           case when v.status = 'vrienden' then 'vrienden'
                when v.aangevraagd_door = wie then 'verstuurd' else 'binnen' end,
           coalesce(v.geaccepteerd_at, v.created_at)
    from public.vriendschappen v
    join public.profielen p on p.user_id = case when v.a = wie then v.b else v.a end
    where (v.a = wie or v.b = wie)
      and not intern.is_geschorst(p.user_id)
      and not exists (select 1 from public.blokkades k
                      where (k.blokker = wie and k.geblokkeerd = p.user_id) or (k.blokker = p.user_id and k.geblokkeerd = wie))
    order by (v.status = 'vrienden') desc, (v.aangevraagd_door = wie), pg_catalog.lower(p.weergavenaam), p.gebruikersnaam;
end $$;
