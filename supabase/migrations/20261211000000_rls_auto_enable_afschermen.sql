-- Migratie 4: Security Advisor (lint 0028/0029) op het echte project.
-- public.rls_auto_enable() is niet van ons: Supabase maakte hem bij het aanmaken van het project (optie 'RLS automatisch
-- aan', een event trigger die RLS aanzet op elke nieuwe tabel in public). Omdat hij in het schema public staat, kon de
-- API hem als RPC aanbieden aan anon en authenticated. Aanroepen mislukt altijd (hij geeft event_trigger terug), maar we
-- schermen hem netjes af. De event trigger zelf blijft werken: die wordt door Postgres aangeroepen, niet via de API.
-- Op een project zonder die functie (het testproject) doet deze migratie niets.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end
$$;
