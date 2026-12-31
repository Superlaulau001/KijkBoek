-- Migratie 55 (keuring van 29 december 2026, nummer 26): 'Mijn gegevens downloaden' laat een melding over je lijst alleen zien als iedereen die lijst kon zien toen er gemeld werd.
-- Bij een privé profiel zien alleen je vrienden je lijsten, dus dan is te raden wie er meldde. Dat hing af van je profiel van nu; nu onthoudt de melding het zelf.
-- Van een melding van vóór deze migratie weten we het niet: die staat er dan alleen in als de beheerder iets verborg of je schorste.
alter table intern.meldingen add column was_openbaar boolean;
comment on column intern.meldingen.was_openbaar is 'Was het profiel van wie het maakte openbaar toen er gemeld werd? Leeg = weten we niet.';

-- gelijk aan 20261223150000_melden_en_namen.sql, met was_openbaar erbij
create or replace function intern.meldingen_kopie() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.inhoud := pg_catalog.left(coalesce(new.inhoud, intern.meld_inhoud(new.soort, new.doel)), 2000);
  new.was_openbaar := (select p.openbaar from public.profielen p where p.user_id = new.doel_user);
  return new;
end $$;

-- gelijk aan 20261223150000_melden_en_namen.sql, met was_openbaar in plaats van je profiel van nu
create or replace function intern.mijn_moderatie() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  return pg_catalog.jsonb_build_object(
    'geschorst_sinds', (select g.created_at from intern.geschorst g where g.user_id = wie),
    'verborgen', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('soort', v.soort, 'doel', v.doel, 'reden', v.reden,
                                                                'sinds', v.created_at, 'oud', v.oud) order by v.created_at)
      from intern.verborgen v where v.doel_user = wie), '[]'::jsonb),
    'meldingen_over_jou', coalesce((
      select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('soort', m.soort, 'doel', m.doel, 'reden', m.reden,
                                                                'gemeld', m.inhoud, 'status', m.status, 'besluit', m.besluit,
                                                                'datum', m.created_at, 'afgehandeld', m.afgehandeld_at)
                                  order by m.created_at)
      from intern.meldingen m
      -- een bericht en een groepsnaam zien maar een paar mensen, net als een lijst bij een privé profiel: dan is te raden wie er meldde
      where m.doel_user = wie and (m.soort in ('review', 'profiel') or m.besluit in ('verbergen', 'schorsen')
        or (m.soort = 'lijst' and m.was_openbaar))), '[]'::jsonb)
  );
end $$;
