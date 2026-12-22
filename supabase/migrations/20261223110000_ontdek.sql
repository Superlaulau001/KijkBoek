-- Migratie 25 (fase 3, stap 3 van docs/plan-nieuw-ontdek.md): makers, hun films, filmhuizen, het programma en de maker van
-- de week. Laurens voert alles met de hand in, eerst in de tabeleditor van Supabase.
--
-- Wie mag wat:
--   - gewone gebruikers kunnen niet bij de tabellen. Ze lezen alleen via public.ontdek(), en die geeft alleen wat
--     gepubliceerd is. Zo blijven concepten, toestemming_op en makers van komende weken verborgen;
--   - een beheerder (intern.beheerders) mag via de API alles lezen en schrijven, voor een latere beheerpagina in de app;
--   - zonder account: niets.
--
-- Regels:
--   - toestemming_op is verplicht: zonder schriftelijke toestemming bestaat een maker, film of filmhuis hier niet;
--   - publiceren kan pas als alles er is wat de pagina nodig heeft (de checks *_compleet);
--   - een film is zichtbaar als hij én zijn maker gepubliceerd zijn; een maker als hij een zichtbare film heeft; een
--     vertoning als het filmhuis en de film zichtbaar zijn;
--   - trekt iemand de toestemming in: gepubliceerd uit. Een maker of filmhuis verwijderen neemt alles mee wat erbij hoort;
--   - geen teksten of posters van TMDB: alleen een TMDB-nummer (maker_vragen.tmdb_id);
--   - plaatjes staan in Supabase Storage (migratie 26, bak 'ontdek'); hier staat alleen het pad.
--
-- Gaat vanzelf: de maker wisselt op maandag, een voorbije vertoning verdwijnt, en is er geen nieuwe maker, dan blijft de
-- laatste staan (week.loopt = false, dus zonder aftellen). Alles in Nederlandse tijd.

-- ---------- hulpfuncties ----------
-- Netjes maken wat met de hand is ingevoerd: spaties en regeleinden aan de randen weg, dubbele spaties één, en een leeg
-- veld wordt echt leeg (null). Zo telt '' uit de tabeleditor niet als ingevuld.
create function intern.ontdek_netjes() returns trigger
language plpgsql set search_path = '' as $$
begin
  new := pg_catalog.jsonb_populate_record(new, (
    select pg_catalog.jsonb_object_agg(e.key, case when pg_catalog.jsonb_typeof(e.value) = 'string'
      then pg_catalog.to_jsonb(nullif(pg_catalog.btrim(pg_catalog.regexp_replace(e.value #>> '{}', '\s+', ' ', 'g')), ''))
      else e.value end)
    from pg_catalog.jsonb_each(pg_catalog.to_jsonb(new)) e));
  return new;
end $$;

-- Een tekst in twee talen. Is er één leeg, dan staat daar de andere; zijn ze allebei leeg: null.
create function intern.tweetalig(nl text, en text) returns jsonb
language sql immutable set search_path = '' as $$
  select case when coalesce(nl, en) is not null
    then pg_catalog.jsonb_build_object('nl', coalesce(nl, en), 'en', coalesce(en, nl)) end
$$;

-- ---------- tabellen ----------
create table public.makers (
  id             uuid primary key default gen_random_uuid(),
  voornaam       text not null,
  achternaam     text not null,
  leeftijd       smallint,
  woonplaats     text,
  foto           text,
  foto_klein     text,
  citaat_nl      text,
  citaat_en      text,
  over_nl        text,
  over_en        text,
  link           text,
  toestemming_op date not null,
  gepubliceerd   boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint makers_lengte check (char_length(voornaam) <= 40 and char_length(achternaam) <= 60 and char_length(woonplaats) <= 60
    and char_length(citaat_nl) <= 240 and char_length(citaat_en) <= 240 and char_length(over_nl) <= 400 and char_length(over_en) <= 400),
  constraint makers_leeftijd check (leeftijd between 16 and 120),
  constraint makers_foto check (foto ~ '^[a-z0-9][a-z0-9/_-]*\.(webp|jpg|png)$' and foto_klein ~ '^[a-z0-9][a-z0-9/_-]*\.(webp|jpg|png)$'),
  constraint makers_link check (link ~ '^https://[^\s]+$' and char_length(link) <= 500),
  constraint makers_compleet check (not gepubliceerd or (foto is not null and citaat_nl is not null))
);
comment on table public.makers is 'Makers op Ontdek. Alleen met schriftelijke toestemming (toestemming_op). Zichtbaar zodra gepubliceerd aan staat en er een gepubliceerde film is.';
comment on column public.makers.leeftijd is 'Mag leeg. Vanaf 16: is een maker jonger, laat dit dan leeg en vraag toestemming aan de ouders.';
comment on column public.makers.foto is 'Pad in Storage, bijv. makers/yara.webp. Staande foto, minstens 1170 bij 1740.';
comment on column public.makers.foto_klein is 'Pad in Storage: het gezicht, 360 bij 459, voor de kleine plekken. Leeg: dan staat daar de grote foto (dat laadt trager).';
comment on column public.makers.over_nl is 'Eén zin voor de eigen pagina, onder het citaat.';

create table public.maker_vragen (
  maker_id    uuid not null references public.makers (id) on delete cascade,
  nr          smallint not null,
  vraag_nl    text not null,
  vraag_en    text,
  antwoord_nl text not null,
  antwoord_en text,
  tmdb_id     bigint,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  primary key (maker_id, nr),
  constraint maker_vragen_nr check (nr between 1 and 3),
  constraint maker_vragen_lengte check (char_length(vraag_nl) <= 80 and char_length(vraag_en) <= 80
    and char_length(antwoord_nl) <= 300 and char_length(antwoord_en) <= 300),
  constraint maker_vragen_tmdb check (tmdb_id > 0)
);
comment on table public.maker_vragen is 'De drie vragen aan een maker, met antwoord.';
comment on column public.maker_vragen.tmdb_id is 'Gaat het antwoord over een film? Dan het TMDB-nummer. De app haalt de poster zelf op.';

create table public.makers_items (
  id             uuid primary key default gen_random_uuid(),
  maker_id       uuid not null references public.makers (id) on delete cascade,
  titel          text not null,
  minuten        smallint,
  zin_nl         text,
  zin_en         text,
  beeld          text,
  link           text,
  toestemming_op date not null,
  gepubliceerd   boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint makers_items_lengte check (char_length(titel) <= 100 and char_length(zin_nl) <= 200 and char_length(zin_en) <= 200),
  constraint makers_items_minuten check (minuten between 1 and 600),
  constraint makers_items_beeld check (beeld ~ '^[a-z0-9][a-z0-9/_-]*\.(webp|jpg|png)$'),
  constraint makers_items_link check (link ~ '^https://[^\s]+$' and char_length(link) <= 500),
  constraint makers_items_compleet check (not gepubliceerd or (beeld is not null and minuten is not null))
);
create index makers_items_maker on public.makers_items (maker_id);
comment on table public.makers_items is 'Films van makers. toestemming_op: de maker mag de film tonen en heeft de rechten, ook op de muziek.';

create table public.filmhuizen (
  id             uuid primary key default gen_random_uuid(),
  naam           text not null,
  plaats         text not null,
  stoelen_nl     text,
  stoelen_en     text,
  zin_nl         text,
  zin_en         text,
  kort_nl        text,
  kort_en        text,
  tekening_aan   text,
  tekening_uit   text,
  plek           smallint not null default 100,
  link           text,
  toestemming_op date not null,
  gepubliceerd   boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint filmhuizen_lengte check (char_length(naam) <= 40 and char_length(plaats) <= 40 and char_length(stoelen_nl) <= 30
    and char_length(stoelen_en) <= 30 and char_length(zin_nl) <= 200 and char_length(zin_en) <= 200
    and char_length(kort_nl) <= 120 and char_length(kort_en) <= 120),
  constraint filmhuizen_tekening check (tekening_aan ~ '^[a-z0-9][a-z0-9/_-]*\.(webp|jpg|png)$'
    and tekening_uit ~ '^[a-z0-9][a-z0-9/_-]*\.(webp|jpg|png)$'),
  constraint filmhuizen_link check (link ~ '^https://[^\s]+$' and char_length(link) <= 500),
  constraint filmhuizen_compleet check (not gepubliceerd or (tekening_aan is not null and tekening_uit is not null
    and stoelen_nl is not null and zin_nl is not null))
);
comment on table public.filmhuizen is 'Filmhuizen in de filmstraat. Het filmhuis keurt de tekening goed vóór publiceren.';
comment on column public.filmhuizen.stoelen_nl is 'Met het woord erbij: 24 stoelen, 31 plekken, 19 treden.';
comment on column public.filmhuizen.kort_nl is 'Zin voor op de pagina van de maker, bijv. Er zijn 24 stoelen, tussen de wasmachines.';
comment on column public.filmhuizen.plek is 'Volgorde in de straat, laag = links. Twee gelijke nummers mag, dan telt de naam.';

create table public.vertoningen (
  id           uuid primary key default gen_random_uuid(),
  filmhuis_id  uuid not null references public.filmhuizen (id) on delete cascade,
  item_id      uuid not null references public.makers_items (id) on delete cascade,
  datum        date not null,
  tijd         time(0) not null,
  link         text,
  erbij_nl     text,
  erbij_en     text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint vertoningen_eenmalig unique (filmhuis_id, datum, tijd),
  constraint vertoningen_lengte check (char_length(erbij_nl) <= 60 and char_length(erbij_en) <= 60),
  constraint vertoningen_link check (link ~ '^https://[^\s]+$' and char_length(link) <= 500)
);
create index vertoningen_item on public.vertoningen (item_id);
create index vertoningen_datum on public.vertoningen (datum);
comment on table public.vertoningen is 'Welke film draait waar en wanneer (Nederlandse tijd). Staat er meteen als het filmhuis en de film gepubliceerd zijn.';
comment on column public.vertoningen.link is 'Naar de kaartjes, op de site van het filmhuis. Geen verdienlink.';
comment on column public.vertoningen.erbij_nl is 'Bijv. Yara is erbij. Zonder punt.';

create table public.maker_weken (
  maandag     date primary key,
  maker_id    uuid not null references public.makers (id) on delete cascade,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint maker_weken_maandag check (extract(isodow from maandag) = 1)
);
create index maker_weken_maker on public.maker_weken (maker_id);
comment on table public.maker_weken is 'De maker van de week, vanaf deze maandag. Vooruit invullen mag: de app wisselt vanzelf.';

-- ---------- triggers, RLS en rechten: voor alle zes hetzelfde ----------
do $$
declare
  tabel text;
begin
  foreach tabel in array array['makers', 'maker_vragen', 'makers_items', 'filmhuizen', 'vertoningen', 'maker_weken'] loop
    execute format('create trigger %I before insert or update on public.%I for each row execute function intern.ontdek_netjes()', tabel || '_netjes', tabel);
    execute format('create trigger %I before update on public.%I for each row execute function public.zet_updated_at()', tabel || '_updated_at', tabel);
    execute format('alter table public.%I enable row level security', tabel);
    execute format('revoke all on table public.%I from anon, authenticated', tabel);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', tabel);
    execute format('create policy %I on public.%I for all to authenticated using ((select intern.ben_ik_beheerder())) with check ((select intern.ben_ik_beheerder()))', tabel || '_beheer', tabel);
  end loop;
end $$;

-- ---------- lezen ----------
-- Alles voor de Ontdek-pagina op een bepaalde dag, in één keer. Alleen intern (en in de tests, om dagen te proberen).
--   week         {maandag, maker_id, loopt}, of null als er nog nooit een maker van de week was
--   klas         {jaar, maker_ids}: wie dit jaar al maker van de week was, op volgorde
--   makers, films, huizen, vertoningen: verwijzen naar elkaar met id's; films van een maker staan nieuwste eerst
create function intern.ontdek_op(dag date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  deze_maandag date := dag - (extract(isodow from dag)::int - 1);
  goed uuid[];     -- zichtbare makers
  w public.maker_weken;
  klas uuid[];
  toon uuid[];     -- makers die op de pagina voorkomen
  programma jsonb;
begin
  select coalesce(pg_catalog.array_agg(m.id), '{}') into goed from public.makers m
  where m.gepubliceerd and exists (select 1 from public.makers_items i where i.maker_id = m.id and i.gepubliceerd);

  select * into w from public.maker_weken x
  where x.maandag <= deze_maandag and x.maker_id = any (goed) order by x.maandag desc limit 1;

  select coalesce(pg_catalog.array_agg(k.maker_id order by k.eerst), '{}') into klas from (
    select x.maker_id, min(x.maandag) as eerst from public.maker_weken x
    where x.maandag between pg_catalog.make_date(extract(year from w.maandag)::int, 1, 1) and w.maandag and x.maker_id = any (goed)
    group by x.maker_id) k;

  select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id', v.id, 'huis_id', v.filmhuis_id, 'film_id', v.item_id,
           'datum', v.datum, 'tijd', pg_catalog.to_char(v.tijd, 'HH24:MI'), 'link', v.link, 'erbij', intern.tweetalig(v.erbij_nl, v.erbij_en))
           order by v.datum, v.tijd, h.plek, h.naam), '[]'),
         klas || coalesce(pg_catalog.array_agg(i.maker_id), '{}')
    into programma, toon
  from public.vertoningen v
    join public.filmhuizen h on h.id = v.filmhuis_id and h.gepubliceerd
    join public.makers_items i on i.id = v.item_id and i.gepubliceerd and i.maker_id = any (goed)
  where v.datum >= dag;

  return pg_catalog.jsonb_build_object(
    'dag', dag,
    'week', case when w.maandag is not null then pg_catalog.jsonb_build_object(
      'maandag', w.maandag, 'maker_id', w.maker_id, 'loopt', w.maandag = deze_maandag) end,
    'klas', case when w.maandag is not null then pg_catalog.jsonb_build_object(
      'jaar', extract(year from w.maandag)::int, 'maker_ids', pg_catalog.to_jsonb(klas)) end,
    'makers', (select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id', m.id, 'voornaam', m.voornaam,
        'achternaam', m.achternaam, 'leeftijd', m.leeftijd, 'woonplaats', m.woonplaats, 'foto', m.foto, 'foto_klein', m.foto_klein, 'link', m.link,
        'citaat', intern.tweetalig(m.citaat_nl, m.citaat_en), 'over', intern.tweetalig(m.over_nl, m.over_en),
        'vragen', (select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('vraag', intern.tweetalig(q.vraag_nl, q.vraag_en),
            'antwoord', intern.tweetalig(q.antwoord_nl, q.antwoord_en), 'tmdb_id', q.tmdb_id) order by q.nr), '[]')
          from public.maker_vragen q where q.maker_id = m.id)) order by m.voornaam, m.achternaam, m.id), '[]')
      from public.makers m where m.id = any (toon)),
    'films', (select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id', i.id, 'maker_id', i.maker_id, 'titel', i.titel,
        'minuten', i.minuten, 'zin', intern.tweetalig(i.zin_nl, i.zin_en), 'beeld', i.beeld, 'link', i.link)
        order by i.created_at desc, i.id), '[]')
      from public.makers_items i where i.maker_id = any (toon) and i.gepubliceerd),
    'huizen', (select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id', h.id, 'naam', h.naam, 'plaats', h.plaats,
        'stoelen', intern.tweetalig(h.stoelen_nl, h.stoelen_en), 'zin', intern.tweetalig(h.zin_nl, h.zin_en),
        'kort', intern.tweetalig(h.kort_nl, h.kort_en), 'aan', h.tekening_aan, 'uit', h.tekening_uit, 'link', h.link)
        order by h.plek, h.naam, h.id), '[]')
      from public.filmhuizen h where h.gepubliceerd),
    'vertoningen', programma);
end $$;

-- Wat de app aanroept: vandaag, in Nederlandse tijd.
create function intern.ontdek() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Niet ingelogd' using errcode = '42501'; end if;
  return intern.ontdek_op((pg_catalog.now() at time zone 'Europe/Amsterdam')::date);
end $$;
create function public.ontdek() returns jsonb
language sql stable security invoker set search_path = '' as $$ select intern.ontdek() $$;

-- ---------- rechten op functies ----------
revoke execute on function intern.ontdek_netjes(), intern.tweetalig(text, text), intern.ontdek_op(date), intern.ontdek()
  from public, anon, authenticated;
grant execute on function intern.ontdek() to authenticated;
revoke execute on function public.ontdek() from public, anon, authenticated;
grant execute on function public.ontdek() to authenticated;
