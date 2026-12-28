-- pgTAP-tests voor migratie 48 (foutmeldingen uit de app): tellen, inkorten, een grens per dag, en nergens van wie het komt.
-- Eén transactie met rollback: er blijft niets achter.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);
delete from intern.fouten where true;

select columns_are('intern', 'fouten', array['dag', 'versie', 'toestel', 'scherm', 'melding', 'plek', 'aantal'], 'niets waaraan je ziet van wie het komt');
select ok(not has_function_privilege('anon', 'public.meld_fout(text,text,text,text,text)', 'execute'), 'alleen ingelogd');
select ok(not has_table_privilege('authenticated', 'intern.fouten', 'select'), 'niemand leest ze via de app');

set local role authenticated;
set local request.jwt.claims = '{"sub":"aaaaaaaa-0000-4000-8000-000000000001","role":"authenticated"}';
select public.meld_fout('x is not a function', 'index-Ab_1.js:1:2345', 'film', '14.0', 'app iOS 18');
select public.meld_fout('x is not a function', 'index-Ab_1.js:1:2345', 'film', '14.0', 'app iOS 18');
select public.meld_fout('x is not a function', 'index-Ab_1.js:1:2345', 'film', '14.1', 'app iOS 18');
reset role;
select is((select array_agg(aantal order by versie) from intern.fouten), array[2, 1], 'per versie geteld');

set local role authenticated;
select public.meld_fout('stuk bij jan@voorbeeld.nl ' || repeat('a', 500), 'https://ergens/x.js', '<b>', '14.2', 'mijn telefoon');
select public.meld_fout('', 'a.js:1:1', 'film', '14.3', 'app iOS 18');
select public.meld_fout('stuk', 'a.js:1:1', 'film', 'nieuwste', 'app iOS 18');
reset role;
select is((select length(melding) from intern.fouten where versie = '14.2'), 200, 'ingekort');
select ok((select melding not like '%jan@%' from intern.fouten where versie = '14.2'), 'geen mailadres');
select is((select plek || scherm || toestel from intern.fouten where versie = '14.2'), '', 'wat niet klopt, blijft weg');
select is((select count(*)::int from intern.fouten), 3, 'zonder melding of versie: niets');

insert into intern.fouten (versie, toestel, scherm, melding, plek) select '1.0', '', '', 'm' || g, '' from generate_series(1, 497) g;
set local role authenticated;
select public.meld_fout('nummer 501', '', 'film', '14.0', 'web Safari 18');
select public.meld_fout('m1', '', '', '1.0', '');
reset role;
select is((select count(*)::int from intern.fouten), 500, 'hooguit 500 verschillende per dag');
select is((select aantal from intern.fouten where melding = 'm1'), 2, 'een bekende telt gewoon door');

insert into intern.fouten (dag, versie, toestel, scherm, melding, plek) values (current_date - 31, '1.0', '', '', 'oud', ''), (current_date - 30, '1.0', '', '', 'net niet', '');
select is((select count(*)::int from cron.job where jobname = 'kijkboek-fouten'), 1, 'elke nacht opruimen');
delete from intern.fouten where dag < current_date - 30;
select is((select array_agg(melding) from intern.fouten where dag < current_date), array['net niet'], 'na 30 dagen weg');
select * from finish();
rollback;
