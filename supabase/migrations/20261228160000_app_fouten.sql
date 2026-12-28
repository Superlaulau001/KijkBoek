-- Foutmeldingen uit de app (docs/plan-drukte.md, stap 3). Gaat er op een telefoon iets mis, dan wist tot nu toe alleen die persoon het.
-- De app stuurt de foutmelding, de plek in onze code, het scherm, de versie en het soort toestel (core/fouten.js). Hier telt alleen hoe vaak dat op een dag
-- voorkwam. Er staat niet bij van wie het komt: geen account, geen toestelnummer, geen tijdstip. Dus ook niets om te wissen als iemand zijn account verwijdert.
-- Alleen ingelogd, zoals elke functie van de API. Een fout van vóór het inloggen bewaart de app, en die gaat daarna mee.
create table intern.fouten (
  dag     date not null default current_date,
  versie  text not null,
  toestel text not null,
  scherm  text not null,
  melding text not null,
  plek    text not null,
  aantal  integer not null default 1,
  primary key (dag, versie, toestel, scherm, melding, plek)
);
alter table intern.fouten enable row level security;
revoke all on table intern.fouten from public, anon, authenticated, service_role;

-- Wat niet klopt wordt ingekort of weggelaten, nooit geweigerd: een fout over een fout heeft niemand iets aan.
create function intern.meld_fout(melding text, plek text, scherm text, versie text, toestel text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  m text := pg_catalog.left(pg_catalog.regexp_replace(coalesce(melding, ''), '[^[:space:]]+@[^[:space:]]+', '…', 'g'), 200);   -- nooit een mailadres
  p text := case when plek ~ '^[A-Za-z0-9_.-]{1,60}:[0-9]{1,7}:[0-9]{1,7}$' then plek else '' end;
  s text := case when scherm ~ '^[A-Za-z-]{1,30}$' then scherm else '' end;
  v text := case when versie ~ '^[0-9]{1,3}([.][0-9]{1,3}){1,2}$' then versie else '' end;
  t text := case when toestel ~ '^(app|web) [A-Za-z]{2,10}( [0-9]{1,3})?$' then toestel else '' end;
begin
  if auth.uid() is null or m = '' or v = '' then return; end if;
  update intern.fouten f set aantal = f.aantal + 1
  where f.dag = current_date and f.versie = v and f.toestel = t and f.scherm = s and f.melding = m and f.plek = p;
  if found then return; end if;
  -- hooguit 500 verschillende per dag: meer lees je toch niet, en zo kan niemand de database ermee vullen
  if (select count(*) from intern.fouten f where f.dag = current_date) >= 500 then return; end if;
  insert into intern.fouten (dag, versie, toestel, scherm, melding, plek) values (current_date, v, t, s, m, p)
  on conflict on constraint fouten_pkey do update set aantal = fouten.aantal + 1;
end $$;
create function public.meld_fout(melding text, plek text, scherm text, versie text, toestel text) returns void
language sql security invoker set search_path = '' as $$ select intern.meld_fout(melding, plek, scherm, versie, toestel) $$;
revoke execute on function intern.meld_fout(text, text, text, text, text), public.meld_fout(text, text, text, text, text) from public, anon, authenticated, service_role;
grant execute on function intern.meld_fout(text, text, text, text, text), public.meld_fout(text, text, text, text, text) to authenticated;

select cron.schedule('kijkboek-fouten', '37 3 * * *', $cron$
  delete from intern.fouten where dag < current_date - 30;
$cron$);
