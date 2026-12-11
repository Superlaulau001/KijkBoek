-- Migratie 5 (fase 1, deel B): TMDB via de server klaar voor veel gebruikers. Zie docs/plan-fase1-vervolg.md (B7).
--
-- tel_tmdb   Krijgt p_aanroepen. De functie telt per instantie bij elkaar en schrijft hooguit eens per 10 seconden
--            (eerst: bij elke aanroep een schrijfactie op dezelfde rij, bij veel gebruikers een knelpunt). Zonder
--            p_aanroepen telt hij 1, zoals de vorige versie: de functie van vóór deze migratie blijft dus gewoon werken.
--            uit_cache telt sindsdien alles wat niet naar TMDB hoefde (geheugen van de instantie of tmdb_cache).
-- opruimen   Elk uur in plaats van eens per dag, zodat tmdb_cache klein blijft. En alleen op geldig_tot: de check
--            tmdb_cache_max_180_dagen garandeert geldig_tot <= at + 180 dagen, dus 'at ouder dan 180 dagen' valt daar al
--            onder. Zo gebruikt het opruimen de index op geldig_tot in plaats van de hele tabel te lezen.

drop function if exists public.tel_tmdb(int, int, int);
create function public.tel_tmdb(p_verzoeken int, p_uit_cache int, p_naar_tmdb int, p_aanroepen int default 1) returns void
language sql security invoker set search_path = '' as $$
  insert into public.tmdb_teller as t (dag, aanroepen, verzoeken, uit_cache, naar_tmdb)
  values (current_date, greatest(p_aanroepen, 0), greatest(p_verzoeken, 0), greatest(p_uit_cache, 0), greatest(p_naar_tmdb, 0))
  on conflict (dag) do update set
    aanroepen = t.aanroepen + excluded.aanroepen,
    verzoeken = t.verzoeken + excluded.verzoeken,
    uit_cache = t.uit_cache + excluded.uit_cache,
    naar_tmdb = t.naar_tmdb + excluded.naar_tmdb;
$$;
revoke execute on function public.tel_tmdb(int, int, int, int) from public, anon, authenticated;
grant execute on function public.tel_tmdb(int, int, int, int) to service_role;

-- zelfde naam: cron.schedule werkt de bestaande taak bij (geen tweede taak)
select cron.schedule('kijkboek-tmdb-cache', '27 * * * *', $cron$
  delete from public.tmdb_cache  where geldig_tot < now();
  delete from public.tmdb_teller where dag < current_date - 400;
$cron$);
