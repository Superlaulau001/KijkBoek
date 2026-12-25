-- Een hele week van de filmquiz in twintig minuten, om hem met een paar mensen te proberen. ALLEEN op het testproject; ergens anders weigert hij.
-- Veranderde er iets aan de quiz in de database? Draai dan eerst tools/rooktest/quiz-snelleweek.mjs: dat speelt dit bestand na op je eigen Mac.
--   npx supabase db query --remote=ozdkidllkamoddzpiedu --yes -f tools/quiz-snelle-week.sql
--
-- Vooraf, in het beheerscherm: de quiz aan, en voor de eerstvolgende week de films en alle 15 vragen. Daarna draai je dit bestand, en dan geldt:
--    meteen      opgeven kan (de eerste week met genoeg films en een vinkje bij de spelregels)
--    na  4 min   opgeven dicht. Met minder dan 2 aanmeldingen gaat hij niet door.
--    na  5 min   de films zijn te zien
--    na  8 min   de quiz: 15 vragen, 3 minuten en 45 seconden. De zaal is al eerder open.
--    na 12 min   je eigen punten, en de chat gaat open. Nu kan de beheerder nakijken.
--    na 15 min   de uitslag. De winnaar krijgt een bericht van Fillem, met het kaartje om in te vullen.
--    na 20 min   de groep en de chat gaan dicht. Het gesprek met de winnaar blijft.
--
-- Het minimum gaat naar 2 aanmeldingen (anders heb je vijf accounts nodig). Terug naar 5:
--   npx supabase db query --remote=ozdkidllkamoddzpiedu --yes "delete from intern.instellingen where sleutel = 'quiz_minimum'"
do $$
declare
  nu timestamptz := pg_catalog.now();
  week intern.quizzen;
begin
  -- alleen als zeker is dat dit het testproject is: het adres staat er pas als meldingen-mail voor het eerst is aangeroepen
  if not exists (select 1 from intern.instellingen i where i.sleutel = 'project_url' and i.waarde = 'https://ozdkidllkamoddzpiedu.supabase.co') then
    raise exception 'Dit is niet het testproject (kijk bij project_url in intern.instellingen). Een snelle week kan alleen daar.';
  end if;
  if not intern.quiz_is_aan() then raise exception 'De quiz staat uit. Zet hem eerst aan in het beheerscherm.'; end if;
  if exists (select 1 from intern.quizzen q where q.open_op <= nu and q.sluit_op > nu and q.afgezegd_op is null) then
    raise exception 'Er loopt nog een quiz. Wacht tot de groep dicht is, of zeg hem af.';
  end if;
  select * into week from intern.quizzen q where q.open_op > nu and q.afgezegd_op is null order by q.open_op limit 1;
  if not found then raise exception 'Er staat geen week klaar. Open het beheerscherm één keer.'; end if;
  if not intern.quiz_vragen_klaar(week) then raise exception 'Zet eerst alle 15 vragen klaar voor de week van %.', week.maandag; end if;

  insert into intern.instellingen as i (sleutel, waarde) values ('quiz_minimum', '2') on conflict (sleutel) do update set waarde = excluded.waarde;
  update intern.quizzen q set open_op = nu, dicht_op = nu + interval '4 minutes', films_op = nu + interval '5 minutes', start_op = nu + interval '8 minutes',
    uitslag_op = nu + interval '15 minutes', sluit_op = nu + interval '20 minutes'
  where q.id = week.id;
  raise notice 'Klaar: de quiz (%) begint om %.', week.genre, pg_catalog.to_char((nu + interval '8 minutes') at time zone 'Europe/Amsterdam', 'HH24:MI:SS');
end $$;
