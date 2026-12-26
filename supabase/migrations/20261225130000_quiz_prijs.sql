-- Migratie 40: de filmquiz, deel 3 van 4: de bioscoopkaartjes en de mails (docs/ontwerp/quiz/techniek.md).
--
-- 1. De winnaar krijgt een gesprek met Fillem en vult daar één keer het kaartje in: film, bioscoop, dag, dagdeel en eventueel een tweede keus.
--    Dat kan tot en met de zevende dag na de uitslag. De dag ligt 3 tot 60 dagen vooruit, zodat er tijd is om te kopen.
-- 2. De beheerder koopt de kaartjes zelf en zet er een schermafbeelding van in het gesprek. Die komt in de bak 'kaartjes': niet openbaar, alleen de
--    beheerder en deze winnaar kunnen hem openen. Reageert de winnaar niet, dan gaan ze met één knop naar de volgende in de uitslag.
-- 3. Mails gaan via de Edge Function meldingen-mail, op dezelfde manier als die over de backup: de database zegt wat er te mailen valt, en pas als
--    de maildienst hem aanneemt, is een mail klaar. In een mail staat nooit wat iemand invulde of schreef.
-- 4. Een plaatje dat nergens meer bij hoort (het kaartje is opgeruimd, of het is nooit verstuurd) gaat na een dag weg. Dat doet ontdek-opruimen.
--
-- Voor de winnaar:   quiz_prijs(gesprek), quiz_kaartje(prijs, film, bioscoop, dag, dagdeel, film2)
-- Voor de beheerder: quiz_stuur(prijs, tekst, beelden), quiz_heropen(prijs), quiz_doorgeven(quiz). Ze geven quiz_beheer_week terug (migratie 41).
-- Voor de servers:   quiz_mail_claim(), quiz_mail_klaar(ids), kaartjes_weg_lijst()

-- ---------- de bak ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('kaartjes', 'kaartjes', false, 10485760, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Alleen wat echt verstuurd is (beelden), en alleen van je eigen prijs.
create function intern.mag_kaartje_zien(pad text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from intern.quiz_prijzen p where p.winnaar = auth.uid() and pad = any (p.beelden))
$$;
create policy kaartjes_beheer on storage.objects for all to authenticated
  using (bucket_id = 'kaartjes' and (select intern.ben_ik_beheerder()))
  with check (bucket_id = 'kaartjes' and (select intern.ben_ik_beheerder()));
create policy kaartjes_winnaar on storage.objects for select to authenticated
  using (bucket_id = 'kaartjes' and intern.mag_kaartje_zien(name));

-- ---------- hulp ----------
create function intern.moet_appbeheerder_zijn() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  if not intern.is_beheerder() then raise exception 'geen-toegang' using errcode = 'P0001'; end if;
end $$;

create function intern.quiz_vandaag() returns date
language sql stable set search_path = '' as $$ select (pg_catalog.now() at time zone 'Europe/Amsterdam')::date $$;
create function intern.quiz_eind_van_dag(dag date) returns timestamptz
language sql stable set search_path = '' as $$ select (dag + time '23:59') at time zone 'Europe/Amsterdam' $$;

-- Is de winnaar uitgesloten of geschorst? Dan krijgt die geen kaartjes (tot dat weer is teruggedraaid), en mogen ze naar de volgende.
create function intern.quiz_winnaar_eruit(p intern.quiz_prijzen) returns boolean
language sql stable set search_path = '' as $$
  select intern.is_geschorst(p.winnaar)
    or exists (select 1 from intern.quiz_deelnemers d where d.quiz_id = p.quiz_id and d.user_id = p.winnaar and d.uitgesloten_op is not null)
$$;
-- 'voorbij': de tijd is om, de kaartjes gaan naar een ander, of de winnaar doet niet meer mee.
create function intern.quiz_prijs_stand(p intern.quiz_prijzen) returns text
language sql stable set search_path = '' as $$
  select case when p.gestuurd_op is not null then 'gestuurd'
              when p.vervallen_op is not null or intern.quiz_winnaar_eruit(p) then 'voorbij'
              when p.ingevuld_op is not null then 'ingevuld'
              when pg_catalog.now() > p.tot then 'voorbij'
              else 'invullen' end
$$;
create function intern.quiz_prijs_vorm(p intern.quiz_prijzen) returns jsonb
language sql stable security definer set search_path = '' as $$
  select pg_catalog.jsonb_build_object('id', p.id, 'stand', intern.quiz_prijs_stand(p), 'plek', p.plek, 'tot', p.tot,
    'eerste_dag', intern.quiz_vandaag() + 3, 'laatste_dag', intern.quiz_vandaag() + 60,
    'film_id', p.film_id, 'film2_id', p.film2_id, 'bioscoop', p.bioscoop, 'dag', p.dag, 'dagdeel', p.dagdeel,
    'ingevuld_op', p.ingevuld_op, 'gestuurd_op', p.gestuurd_op, 'beelden', pg_catalog.to_jsonb(p.beelden), 'genre', q.genre, 'maandag', q.maandag)
  from intern.quizzen q where q.id = p.quiz_id
$$;

-- De uitslag zoals iedereen hem ziet. Wie daarna nog is uitgesloten, staat er niet meer in; de rest schuift op.
create function intern.quiz_uitslag(quiz uuid) returns table (user_id uuid, punten int, goed int, plek int)
language sql stable security definer set search_path = '' as $$
  select d.user_id, d.punten, d.goed, (pg_catalog.row_number() over (order by d.plek))::int
  from intern.quiz_deelnemers d where d.quiz_id = quiz and d.plek is not null and d.uitgesloten_op is null
$$;
-- Wie krijgt de kaartjes als ze worden doorgegeven? De hoogste met punten die ze nog niet had.
create function intern.quiz_volgende(quiz uuid) returns table (user_id uuid, plek int)
language sql stable security definer set search_path = '' as $$
  select u.user_id, u.plek from intern.quiz_uitslag(quiz) u
  where u.punten > 0 and not intern.is_geschorst(u.user_id)
    and not exists (select 1 from intern.quiz_prijzen x where x.quiz_id = quiz and x.winnaar = u.user_id)
  order by u.plek limit 1
$$;
-- Heeft niemand de kaartjes, terwijl iemand ze nog kan krijgen? Dan verwijderde de winnaar zijn account.
create function intern.quiz_prijs_vrij(q intern.quizzen) returns boolean
language sql stable security definer set search_path = '' as $$
  select q.kaartjes and q.uitslag_gemaakt_op is not null and q.verstuurd_op is null
    and not exists (select 1 from intern.quiz_prijzen p where p.quiz_id = q.id and p.vervallen_op is null)
    and exists (select 1 from intern.quiz_volgende(q.id))
$$;

-- Eén mail klaarzetten, tenzij precies dezelfde nog weg moet. wie leeg = de beheerder. Een mail die na acht pogingen of drie dagen nog hier ligt, telt
-- niet mee: anders zou die elke volgende tegenhouden.
create function intern.quiz_mail(soort text, quiz uuid, wie uuid default null) returns void
language sql security definer set search_path = '' as $$
  insert into intern.quiz_mails (soort, quiz_id, user_id)
  select quiz_mail.soort, quiz, wie
  where not exists (select 1 from intern.quiz_mails m
                    where m.soort = quiz_mail.soort and m.quiz_id = quiz and m.user_id is not distinct from wie
                      and m.gemaild_at is null and m.pogingen < 8 and m.created_at > pg_catalog.now() - interval '3 days')
$$;

-- De winnaar krijgt opnieuw de tijd: dan mogen ook de herinnering en 'geen reactie' nog een keer komen (quiz_herinner).
create function intern.quiz_mail_opnieuw(quiz uuid, wie uuid) returns void
language sql security definer set search_path = '' as $$
  delete from intern.quiz_mails m where m.quiz_id = quiz and (m.soort = 'geen-reactie' or (m.soort = 'herinnering' and m.user_id = wie))
$$;

-- Deze speler krijgt de kaartjes: een gesprek met Fillem, het bericht en de mail. De app van de winnaar zet er dezelfde tekst neer, in zijn eigen taal
-- (quizprijs/nl.json); deze leest de beheerder.
create function intern.quiz_geef_prijs(quiz uuid, wie uuid, plek int) returns void
language plpgsql security definer set search_path = '' as $$
declare
  gid uuid;
begin
  insert into intern.gesprekken (soort) values ('fillem') returning id into gid;
  insert into intern.gesprek_leden (gesprek_id, user_id) values (gid, wie);
  insert into intern.quiz_prijzen (quiz_id, winnaar, plek, gesprek_id, tot)
  values (quiz, wie, quiz_geef_prijs.plek, gid, intern.quiz_eind_van_dag(intern.quiz_vandaag() + 7));
  if plek = 1 then
    perform intern.fillem_stuurt(gid, 'Gefeliciteerd, je hebt de filmquiz gewonnen! Je krijgt twee kaartjes voor een film die jij kiest. Vul het kaartje in, dan regelen wij de rest.', 'gewonnen');
  else
    perform intern.fillem_stuurt(gid, 'Goed nieuws: de winnaar van de filmquiz kan de prijs niet aannemen. Daarom zijn de twee bioscoopkaartjes voor jou! Vul het kaartje in, dan regelen wij de rest.', 'doorgegeven');
  end if;
  perform intern.quiz_mail('gewonnen', quiz, wie);
end $$;

-- ---------- voor de winnaar ----------
create function intern.quiz_prijs(gesprek uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  p intern.quiz_prijzen;
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  select * into p from intern.quiz_prijzen x where x.gesprek_id = gesprek and x.winnaar = wie;
  if not found then raise exception 'niet-gevonden' using errcode = 'P0001'; end if;
  return intern.quiz_prijs_vorm(p);
end $$;

create function intern.quiz_kaartje(prijs uuid, film bigint, bioscoop text, dag date, dagdeel text, film2 bigint default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  p intern.quiz_prijzen;
  bios text := pg_catalog.btrim(pg_catalog.regexp_replace(coalesce(bioscoop, ''), '\s+', ' ', 'g'));
begin
  if wie is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  select * into p from intern.quiz_prijzen x where x.id = prijs and x.winnaar = wie for no key update;
  if not found then raise exception 'niet-gevonden' using errcode = 'P0001'; end if;
  if p.vervallen_op is null and p.ingevuld_op is not null then raise exception 'al-ingevuld' using errcode = 'P0001'; end if;
  if intern.quiz_prijs_stand(p) <> 'invullen' then raise exception 'te-laat' using errcode = 'P0001'; end if;
  if film is null or film <= 0 or film2 <= 0 or film2 = film or pg_catalog.char_length(bios) not between 1 and 80 or bios ~ '[[:cntrl:]]'
    or dagdeel is null or dagdeel not in ('middag', 'avond', 'maakt-niet-uit') then raise exception 'ongeldig' using errcode = 'P0001'; end if;
  if dag is null or dag not between intern.quiz_vandaag() + 3 and intern.quiz_vandaag() + 60 then raise exception 'dag' using errcode = 'P0001'; end if;
  update intern.quiz_prijzen x set film_id = film, film2_id = film2, bioscoop = bios, dag = quiz_kaartje.dag, dagdeel = quiz_kaartje.dagdeel, ingevuld_op = pg_catalog.now()
  where x.id = p.id returning * into p;
  perform intern.quiz_mail('ingevuld', p.quiz_id);
  return intern.quiz_prijs_vorm(p);
end $$;

-- ---------- voor de beheerder ----------
-- Een bericht van Fillem in het gesprek met de winnaar. Met plaatjes erbij zijn het de kaartjes; die staan dan al in de bak, in de map van deze prijs.
-- beelden is steeds alles wat de winnaar mag openen. Stuur je er later een bij, geef de vorige dan ook mee; laat je er een weg, dan is die niet meer te zien.
create function intern.quiz_stuur(prijs uuid, tekst text, beelden text[] default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  p intern.quiz_prijzen;
  t text := nullif(pg_catalog.btrim(coalesce(tekst, ''), E' \t\r\n'), '');
  n int := coalesce(pg_catalog.cardinality(beelden), 0);
begin
  perform intern.moet_appbeheerder_zijn();
  -- eerst de week en dan de prijs, net als bij uitsluiten en doorgeven: komen die tegelijk binnen, dan wachten ze op elkaar
  perform 1 from intern.quizzen x where x.id = (select y.quiz_id from intern.quiz_prijzen y where y.id = prijs) for no key update;
  select * into p from intern.quiz_prijzen x where x.id = prijs for no key update;
  if not found or p.gesprek_id is null then raise exception 'niet-gevonden' using errcode = 'P0001'; end if;
  if t is null and n = 0 then raise exception 'leeg' using errcode = 'P0001'; end if;
  if pg_catalog.char_length(t) > 2000 then raise exception 'te-lang' using errcode = 'P0001'; end if;
  -- precies hetzelfde als het laatste bericht: twee keer getikt, of het antwoord van de server kwam niet aan
  if (n = 0 or p.beelden = quiz_stuur.beelden) and (select b.afzender is null and b.tekst = coalesce(t, b.tekst) and (b.kaart is not distinct from 'kaartjes') = (n > 0)
      from intern.berichten b where b.gesprek_id = p.gesprek_id order by b.volgnr desc limit 1) then
    return intern.quiz_beheer_week(p.quiz_id);
  end if;
  if n = 0 then
    perform intern.fillem_stuurt(p.gesprek_id, t);
  else
    -- ook als de winnaar is uitgesloten terwijl de plaatjes nog onderweg waren. Had die de kaartjes al, dan mogen er nog wel andere voor in de plaats komen
    if p.vervallen_op is not null or (p.gestuurd_op is null and intern.quiz_winnaar_eruit(p)) then raise exception 'te-laat' using errcode = 'P0001'; end if;
    if n > 4 or exists (select 1 from pg_catalog.unnest(beelden) b(pad)
                        where b.pad is null or b.pad not like p.id::text || '/%'
                          or not exists (select 1 from storage.objects o where o.bucket_id = 'kaartjes' and o.name = b.pad)) then
      raise exception 'ongeldig' using errcode = 'P0001';
    end if;
    update intern.quiz_prijzen x set beelden = quiz_stuur.beelden, gestuurd_op = pg_catalog.now() where x.id = p.id;
    update intern.quizzen x set verstuurd_op = pg_catalog.now() where x.id = p.quiz_id;
    -- schreef de beheerder er niets bij, dan zegt het bericht zelf of dit andere zijn dan de vorige keer
    perform intern.fillem_stuurt(p.gesprek_id, coalesce(t, case when p.beelden <@ quiz_stuur.beelden then 'Hier zijn je kaartjes. Veel plezier bij de film!'
      else 'Hier zijn je nieuwe kaartjes. Gebruik deze, en niet de vorige.' end), 'kaartjes');
    perform intern.quiz_mail('kaartjes', p.quiz_id, p.winnaar);
  end if;
  return intern.quiz_beheer_week(p.quiz_id);
end $$;

-- Het kaartje mag (opnieuw) ingevuld worden: de film draait daar niet, of de winnaar was te laat. Wat er stond, blijft staan. Er is minstens drie dagen
-- de tijd. De winnaar krijgt een mail als het kaartje bij de volgende ronde van quiz_herinner nog leeg is.
create function intern.quiz_heropen(prijs uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  p intern.quiz_prijzen;
begin
  perform intern.moet_appbeheerder_zijn();
  update intern.quiz_prijzen x set ingevuld_op = null, tot = greatest(x.tot, intern.quiz_eind_van_dag(intern.quiz_vandaag() + 3))
  where x.id = prijs and (x.ingevuld_op is not null or pg_catalog.now() > x.tot) and x.gestuurd_op is null and x.vervallen_op is null returning * into p;
  if not found then
    if exists (select 1 from intern.quiz_prijzen x where x.id = prijs) then raise exception 'te-laat' using errcode = 'P0001'; end if;
    raise exception 'niet-gevonden' using errcode = 'P0001';
  end if;
  perform intern.quiz_mail_opnieuw(p.quiz_id, p.winnaar);
  return intern.quiz_beheer_week(p.quiz_id);
end $$;

-- De kaartjes gaan naar de volgende in de uitslag. Kan als de winnaar niet op tijd reageerde, is uitgesloten of geschorst, of geen account meer heeft.
create function intern.quiz_doorgeven(quiz uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  q intern.quizzen;
  p intern.quiz_prijzen;
  stil boolean := false;   -- reageerde niet
  volgende uuid;
  plaats int;
begin
  perform intern.moet_appbeheerder_zijn();
  select * into q from intern.quizzen x where x.id = quiz for no key update;
  if not found then raise exception 'niet-gevonden' using errcode = 'P0001'; end if;
  if q.uitslag_gemaakt_op is null then raise exception 'te-vroeg' using errcode = 'P0001'; end if;
  select * into p from intern.quiz_prijzen x where x.quiz_id = quiz and x.vervallen_op is null for no key update;
  if p.id is not null then
    if p.gestuurd_op is not null then raise exception 'te-laat' using errcode = 'P0001'; end if;
    stil := not intern.quiz_winnaar_eruit(p);
    if stil and (p.ingevuld_op is not null or pg_catalog.now() <= p.tot) then raise exception 'te-vroeg' using errcode = 'P0001'; end if;
  end if;
  if q.verstuurd_op is not null then raise exception 'te-laat' using errcode = 'P0001'; end if;   -- en daarna verwijderde de winnaar zijn account
  select v.user_id, v.plek into volgende, plaats from intern.quiz_volgende(quiz) v;
  if volgende is null or not q.kaartjes then raise exception 'niemand' using errcode = 'P0001'; end if;
  if p.id is not null then
    update intern.quiz_prijzen x set vervallen_op = pg_catalog.now() where x.id = p.id;
    if stil and p.gesprek_id is not null then
      perform intern.fillem_stuurt(p.gesprek_id, 'Het invulkaartje is niet op tijd ingevuld. Daarom gaan de kaartjes naar de volgende in de uitslag. Doe gerust nog eens mee met de filmquiz.');
    end if;
  end if;
  delete from intern.quiz_mails m where m.quiz_id = quiz and m.soort = 'geen-reactie';   -- reageert deze ook niet, dan komt er een nieuwe
  perform intern.quiz_geef_prijs(quiz, volgende, plaats);
  -- was nummer 1 uitgesloten of weg, dan is dit de winnaar; wie als nummer 2 invalt, slaat de week erna niet over
  update intern.quizzen x set winnaar = volgende where x.id = quiz and x.winnaar is null and plaats = 1;
  return intern.quiz_beheer_week(quiz);
end $$;

-- ---------- mails ----------
-- Wat er op een bepaald moment gemaild moet worden. De rest zet klaar wie het veroorzaakt.
create function intern.quiz_herinner() returns void
language plpgsql security definer set search_path = '' as $$
declare
  nu timestamptz := pg_catalog.now();
begin
  -- aan de beheerder: er staan nog geen vijf films (maandag vanaf 08:00) of de vragen zijn niet compleet (woensdag vanaf 08:00). Na verzetten nog eens. Zagen de
  -- spelers er toen al een paar, dan staan er wel 15, maar tellen ze niet allemaal meer mee: dat is een andere mail.
  insert into intern.quiz_mails (soort, quiz_id)
  select 'films', q.id from intern.quizzen q
  where q.afgezegd_op is null and pg_catalog.cardinality(q.films) < 5 and nu >= q.films_op - interval '4 hours' and nu < q.start_op
    and not exists (select 1 from intern.quiz_mails m where m.quiz_id = q.id and m.soort = 'films' and m.created_at >= q.films_op - interval '4 hours');
  insert into intern.quiz_mails (soort, quiz_id)
  select x.soort, q.id from intern.quizzen q cross join lateral (
    select case when count(*) < intern.quiz_aantal() then 'vragen' else 'vragen-gezien' end as soort, count(*) filter (where v.geschrapt_op is null) as tellen
    from intern.quiz_vragen v where v.quiz_id = q.id) x
  where q.afgezegd_op is null and nu >= q.start_op - interval '12 hours' and nu < q.start_op - interval '1 hour' and x.tellen < intern.quiz_aantal()
    and not exists (select 1 from intern.quiz_mails m where m.quiz_id = q.id and m.soort = x.soort and m.created_at >= q.start_op - interval '12 hours');
  -- aan de winnaar: na drie dagen, of zodra het kaartje opnieuw is opengezet (dan staat er al een film)
  insert into intern.quiz_mails (soort, quiz_id, user_id)
  select 'herinnering', p.quiz_id, p.winnaar from intern.quiz_prijzen p
  where intern.quiz_prijs_stand(p) = 'invullen' and (p.created_at < nu - interval '3 days' or p.film_id is not null)
    and not exists (select 1 from intern.quiz_mails m where m.quiz_id = p.quiz_id and m.soort = 'herinnering' and m.user_id = p.winnaar);
  -- aan de beheerder: de winnaar reageerde niet of heeft geen account meer en er is nog iemand om ze aan te geven, of de gekozen dag komt eraan en de
  -- kaartjes zijn nog niet verstuurd
  insert into intern.quiz_mails (soort, quiz_id)
  select 'geen-reactie', p.quiz_id from intern.quiz_prijzen p
  where p.vervallen_op is null and p.ingevuld_op is null and p.gestuurd_op is null and nu > p.tot and exists (select 1 from intern.quiz_volgende(p.quiz_id))
    and not exists (select 1 from intern.quiz_mails m where m.quiz_id = p.quiz_id and m.soort = 'geen-reactie' and m.created_at > p.tot);
  insert into intern.quiz_mails (soort, quiz_id)
  select 'geen-reactie', q.id from intern.quizzen q
  where intern.quiz_prijs_vrij(q) and not exists (select 1 from intern.quiz_mails m where m.quiz_id = q.id and m.soort = 'geen-reactie');
  insert into intern.quiz_mails (soort, quiz_id)
  select 'kopen', p.quiz_id from intern.quiz_prijzen p
  where intern.quiz_prijs_stand(p) = 'ingevuld' and intern.quiz_vandaag() >= p.dag - 2 and intern.quiz_vandaag() <= p.dag
    and not exists (select 1 from intern.quiz_mails m where m.quiz_id = p.quiz_id and m.soort = 'kopen' and m.created_at > p.ingevuld_op);
  -- en: de winnaar schreef nog iets binnen een halfuur na de vorige mail daarover (quiz_schreef, migratie 39), en kreeg nog geen antwoord
  insert into intern.quiz_mails (soort, quiz_id)
  select distinct 'schreef', p.quiz_id from intern.quiz_prijzen p cross join lateral (
    select b.afzender, b.created_at from intern.berichten b where b.gesprek_id = p.gesprek_id and b.verwijderd_at is null order by b.volgnr desc limit 1) l
  cross join lateral (select max(m.created_at) as op from intern.quiz_mails m where m.quiz_id = p.quiz_id and m.soort = 'schreef') v
  where l.afzender is not null and l.created_at > v.op and v.op <= nu - interval '30 minutes';
end $$;

-- Wat er nu de deur uit mag. Lukt het niet, dan nog zeven keer om de 10 minuten en daarna elke twee uur. Na drie dagen is het geen nieuws meer.
create function intern.quiz_mail_te_doen() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.id from intern.quiz_mails m
  where m.gemaild_at is null and m.created_at > pg_catalog.now() - interval '3 days'
    and (m.bezig_at is null or m.bezig_at < pg_catalog.now() - case when m.pogingen < 8 then interval '10 minutes' else interval '2 hours' end)
$$;
-- → [{id, soort, voor: 'beheerder' of 'speler', aan (alleen bij een speler), genre, start_op, aanmeldingen, tot, dag}]
create function intern.quiz_mail_claim() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uit jsonb;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('quiz-mail', 0));   -- twee aanroepen tegelijk: de tweede krijgt niets
  -- 'vul je kaartje in' klopt niet meer als dat al gedaan is, als de winnaar net is uitgesloten, of als de kaartjes naar een ander gingen
  delete from intern.quiz_mails m using intern.quiz_prijzen p
  where m.gemaild_at is null and m.soort in ('gewonnen', 'herinnering') and p.quiz_id = m.quiz_id and p.winnaar = m.user_id and intern.quiz_prijs_stand(p) <> 'invullen';
  with nu as (
    update intern.quiz_mails m set bezig_at = pg_catalog.now(), pogingen = m.pogingen + 1
    where m.id in (select x from intern.quiz_mail_te_doen() x order by x limit 20) returning m.*
  )
  select pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id', nu.id, 'soort', nu.soort, 'voor', case when nu.user_id is null then 'beheerder' else 'speler' end,
           'aan', u.email, 'genre', q.genre, 'films_op', q.films_op, 'start_op', q.start_op, 'aanmeldingen', q.aanmeldingen, 'tot', p.tot, 'dag', p.dag) order by nu.created_at, nu.id) into uit
  from nu join intern.quizzen q on q.id = nu.quiz_id
  left join auth.users u on u.id = nu.user_id
  left join intern.quiz_prijzen p on p.quiz_id = nu.quiz_id and case when nu.user_id is null then p.vervallen_op is null else p.winnaar = nu.user_id end;
  return coalesce(uit, '[]'::jsonb);
end $$;
create function intern.quiz_mail_klaar(ids uuid[]) returns int
language plpgsql security definer set search_path = '' as $$
declare
  n int;
begin
  update intern.quiz_mails m set gemaild_at = pg_catalog.now() where m.id = any (ids) and m.gemaild_at is null;
  get diagnostics n = row_count;
  return n;
end $$;
-- Voor de cron. {"quiz": true} zegt de functie dat hij alleen over de quiz hoeft te mailen. → het nummer van het verzoek (pg_net), of null
create function intern.quiz_mail_bel() returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  url text := intern.herinnering_url();
begin
  if url is null or not exists (select 1 from intern.quiz_mail_te_doen()) then return null; end if;
  return net.http_post(url := url, body := '{"quiz": true}'::jsonb,
                       headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 10000);
end $$;

-- ---------- plaatjes die weg mogen ----------
create function intern.kaartjes_weg_lijst() returns table (pad text)
language sql stable security definer set search_path = '' as $$
  select o.name from storage.objects o
  where o.bucket_id = 'kaartjes' and o.created_at < pg_catalog.now() - interval '1 day'
    and not exists (select 1 from intern.quiz_prijzen p where o.name = any (p.beelden))
  order by o.created_at, o.name limit 100
$$;
-- De taak van elk uur (migratie 31) belt nu ook als er kaartjes weg mogen. De Edge Function ontdek-opruimen doet dan allebei.
create or replace function intern.ontdek_ruim_op() returns bigint
language plpgsql security definer set search_path = '' as $$
declare
  basis text := (select i.waarde from intern.instellingen i where i.sleutel = 'project_url');
begin
  if basis is null or not (exists (select 1 from intern.ontdek_weg w where w.created_at < pg_catalog.now() - interval '1 day')
                           or exists (select 1 from intern.kaartjes_weg_lijst())) then return null; end if;
  return net.http_post(url := basis || '/functions/v1/ontdek-opruimen', body := '{}'::jsonb,
                       headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 10000);
end $$;

-- ---------- doorgeefluiken ----------
create function public.quiz_prijs(gesprek uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$ select intern.quiz_prijs(gesprek) $$;
create function public.quiz_kaartje(prijs uuid, film bigint, bioscoop text, dag date, dagdeel text, film2 bigint default null) returns jsonb
language sql security invoker set search_path = '' as $$ select intern.quiz_kaartje(prijs, film, bioscoop, dag, dagdeel, film2) $$;
create function public.quiz_stuur(prijs uuid, tekst text, beelden text[] default null) returns jsonb
language sql security invoker set search_path = '' as $$ select intern.quiz_stuur(prijs, tekst, beelden) $$;
create function public.quiz_heropen(prijs uuid) returns jsonb
language sql security invoker set search_path = '' as $$ select intern.quiz_heropen(prijs) $$;
create function public.quiz_doorgeven(quiz uuid) returns jsonb
language sql security invoker set search_path = '' as $$ select intern.quiz_doorgeven(quiz) $$;
create function public.quiz_mail_claim() returns jsonb
language sql security invoker set search_path = '' as $$ select intern.quiz_mail_claim() $$;
create function public.quiz_mail_klaar(ids uuid[]) returns int
language sql security invoker set search_path = '' as $$ select intern.quiz_mail_klaar(ids) $$;
create function public.kaartjes_weg_lijst() returns table (pad text)
language sql stable security invoker set search_path = '' as $$ select * from intern.kaartjes_weg_lijst() $$;

-- ---------- rechten ----------
revoke execute on function intern.mag_kaartje_zien(text), intern.moet_appbeheerder_zijn(), intern.quiz_vandaag(), intern.quiz_eind_van_dag(date),
  intern.quiz_winnaar_eruit(intern.quiz_prijzen), intern.quiz_prijs_stand(intern.quiz_prijzen), intern.quiz_prijs_vorm(intern.quiz_prijzen),
  intern.quiz_uitslag(uuid), intern.quiz_volgende(uuid),
  intern.quiz_prijs_vrij(intern.quizzen), intern.quiz_mail(text, uuid, uuid), intern.quiz_mail_opnieuw(uuid, uuid), intern.quiz_geef_prijs(uuid, uuid, int),
  intern.quiz_prijs(uuid), intern.quiz_kaartje(uuid, bigint, text, date, text, bigint), intern.quiz_stuur(uuid, text, text[]), intern.quiz_heropen(uuid),
  intern.quiz_doorgeven(uuid), intern.quiz_herinner(), intern.quiz_mail_te_doen(), intern.quiz_mail_claim(), intern.quiz_mail_klaar(uuid[]), intern.quiz_mail_bel(),
  intern.kaartjes_weg_lijst() from public, anon, authenticated, service_role;
grant execute on function intern.mag_kaartje_zien(text),   -- voor de policy hierboven
  intern.quiz_prijs(uuid), intern.quiz_kaartje(uuid, bigint, text, date, text, bigint), intern.quiz_stuur(uuid, text, text[]), intern.quiz_heropen(uuid),
  intern.quiz_doorgeven(uuid) to authenticated;
grant execute on function intern.quiz_mail_claim(), intern.quiz_mail_klaar(uuid[]), intern.kaartjes_weg_lijst() to service_role;
revoke execute on function public.quiz_prijs(uuid), public.quiz_kaartje(uuid, bigint, text, date, text, bigint), public.quiz_stuur(uuid, text, text[]), public.quiz_heropen(uuid),
  public.quiz_doorgeven(uuid), public.quiz_mail_claim(), public.quiz_mail_klaar(uuid[]), public.kaartjes_weg_lijst() from public, anon, authenticated, service_role;
grant execute on function public.quiz_prijs(uuid), public.quiz_kaartje(uuid, bigint, text, date, text, bigint), public.quiz_stuur(uuid, text, text[]), public.quiz_heropen(uuid),
  public.quiz_doorgeven(uuid) to authenticated;
grant execute on function public.quiz_mail_claim(), public.quiz_mail_klaar(uuid[]), public.kaartjes_weg_lijst() to service_role;
