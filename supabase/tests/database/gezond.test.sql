-- pgTAP-tests voor migratie 49 (de wachter): elk woord komt als het moet, en gaat weer weg.
-- Eén transactie met rollback: er blijft niets achter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

-- een schone, gezonde server
delete from intern.backups where true; delete from intern.quiz_mails where true; delete from intern.meldingen where true; delete from intern.fouten where true;
delete from public.tmdb_teller where true; delete from cron.job_run_details where true; delete from intern.instellingen where sleutel in ('database_mb', 'functies_maand');
insert into intern.instellingen (sleutel, waarde) values ('database_mb', '99999999');
insert into intern.backups (nacht, begonnen_at, klaar_at, naam, bytes, sha256, rijen, migratie, slot, accounts, films)
values (current_date, now() - interval '29 hours', now() - interval '29 hours', 'x.age', 1, repeat('a', 64), '{}', '1', 'x', 1, 1);
-- runid zelf invullen (onder nul, oplopend): op de server mag postgres het volgnummer van pg_cron niet gebruiken
insert into cron.job_run_details (runid, jobid, status, start_time) select -1000 + row_number() over (), jobid, 'succeeded', now() - interval '3 minutes' from cron.job;
create function pg_temp.ziet(wat text) returns boolean language sql as $$ select wat = any (intern.gezond()) $$;

select ok(has_function_privilege('service_role', 'public.gezond()', 'execute') and not has_function_privilege('authenticated', 'public.gezond()', 'execute')
  and not has_function_privilege('anon', 'public.gezond()', 'execute'), 'alleen de serverfunctie');
select is(array_remove(intern.gezond(), 'traag'), '{}'::text[], 'alles goed');

update intern.backups set klaar_at = now() - interval '31 hours' where true;
select ok(pg_temp.ziet('backup'), 'kopie ouder dan 30 uur');
insert into intern.backups (nacht, begonnen_at, fout) values (current_date, now(), 'slot');
select ok(pg_temp.ziet('backup'), 'een mislukte poging telt niet');
update intern.backups set klaar_at = now() where fout is null;
select ok(not pg_temp.ziet('backup'), 'er is weer een kopie');

insert into cron.job_run_details (runid, jobid, status, start_time) select -3, min(jobid), 'failed', now() - interval '1 minute' from cron.job;
select ok(pg_temp.ziet('nachttaak'), 'een taak mislukte');
insert into cron.job_run_details (runid, jobid, status, start_time) select -2, min(jobid), 'running', now() from cron.job;
select ok(pg_temp.ziet('nachttaak'), 'hij loopt opnieuw, maar is nog niet klaar');
insert into cron.job_run_details (runid, jobid, status, start_time) select -1, min(jobid), 'succeeded', now() from cron.job;
select ok(not pg_temp.ziet('nachttaak'), 'de volgende keer lukte het');
update cron.job_run_details set start_time = now() - interval '2 hours' where true;
select ok(pg_temp.ziet('nachttaak'), 'er liep al een uur niets');
update cron.job_run_details set start_time = now() where status = 'succeeded';

insert into auth.users (id, email) values ('aaaaaaaa-0000-4000-8000-000000000001', 'a@test.invalid');
insert into intern.quizzen (id, maandag, genre, open_op, dicht_op, films_op, start_op, uitslag_op, sluit_op) values
  ('55555555-0000-4000-8000-000000000001', '2001-01-01', 'horror', now() - interval '4 days', now() - interval '3 days', now() - interval '2 days', now() - interval '1 hour', now() + interval '10 hours', now() + interval '1 day');
insert into intern.quiz_mails (soort, quiz_id, created_at) values ('films', '55555555-0000-4000-8000-000000000001', now() - interval '1 hour');
select ok(not pg_temp.ziet('mail'), 'een uur wachten mag');
update intern.quiz_mails set created_at = now() - interval '3 hours' where true;
select ok(pg_temp.ziet('mail'), 'drie uur niet');
update intern.quiz_mails set gemaild_at = now() where true;
select ok(not pg_temp.ziet('mail'), 'verstuurd');

update intern.instellingen set waarde = '1' where sleutel = 'database_mb';
select ok(pg_temp.ziet('vol'), 'de database is bijna vol');
update intern.instellingen set waarde = '99999999' where sleutel = 'database_mb';
select throws_ok($$ insert into intern.instellingen (sleutel, waarde) values ('functies_maand', 'veel') $$, '23514', null, 'een grens is een getal');

insert into public.tmdb_teller (dag, aanroepen) values (current_date, 375001);
select ok(pg_temp.ziet('functies'), 'meer dan driekwart van 500.000');
insert into intern.instellingen (sleutel, waarde) values ('functies_maand', '2000000');
select ok(not pg_temp.ziet('functies'), 'op Pro mag er meer');

insert into intern.fouten (dag, versie, toestel, scherm, melding, plek, aantal) values (current_date, '14.0', 'app iOS 18', 'film', 'x', '', 5), (current_date, '14.0', 'app iOS 17', 'film', 'x', '', 4);
select ok(not pg_temp.ziet('fouten'), 'negen keer: nog even wachten');
insert into intern.fouten (dag, versie, toestel, scherm, melding, plek, aantal) values (current_date - 1, '14.0', 'app iOS 18', 'film', 'x', '', 1);
select ok(pg_temp.ziet('fouten'), 'een nieuwe fout, tien keer in twee dagen');
insert into intern.fouten (dag, versie, toestel, scherm, melding, plek, aantal) values (current_date - 5, '14.0', 'app iOS 18', 'film', 'x', '', 1);
select ok(not pg_temp.ziet('fouten'), 'die kenden we al');

set local role service_role;
select is(array_remove(public.gezond(), 'traag'), '{}'::text[], 'de serverfunctie krijgt het antwoord');
reset role;
select * from finish();
rollback;
