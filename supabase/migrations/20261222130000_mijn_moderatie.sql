-- Migratie 20 (fase 2, review ronde 2, stap 4, punt 6): 'Mijn gegevens downloaden' krijgt ook wat de moderatie over jou
-- bewaart (AVG, recht op inzage): of je geschorst bent, wat er van jou verborgen is (bij een profiel ook de bewaarde
-- oude naam en bio) en de meldingen over jouw inhoud, met de kopie van wat er gemeld is. Nooit wie er meldde en nooit
-- de toelichting van de melder (dat zijn gegevens van een ander).
--
--   mijn_moderatie() → {geschorst_sinds, verborgen: [{soort, doel, reden, sinds, oud}],
--                       meldingen_over_jou: [{soort, doel, reden, gemeld, status, besluit, datum, afgehandeld}]}

create function intern.mijn_moderatie() returns jsonb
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
      from intern.meldingen m where m.doel_user = wie), '[]'::jsonb)
  );
end $$;

create function public.mijn_moderatie() returns jsonb
language sql stable security invoker set search_path = '' as $$ select intern.mijn_moderatie() $$;

revoke execute on function intern.mijn_moderatie() from public, anon, authenticated;
grant execute on function intern.mijn_moderatie() to authenticated;
revoke execute on function public.mijn_moderatie() from public, anon;
grant execute on function public.mijn_moderatie() to authenticated;
