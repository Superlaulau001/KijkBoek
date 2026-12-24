-- Migratie 33: Ontdek geeft elke zichtbare maker mee, ook wie nog nooit maker van de week was.
--
-- Tot nu toe kwam een maker alleen mee als hij dit jaar al maker van de week was geweest, of als zijn film in een filmhuis draaide. Na nieuwjaar
-- begon dat opnieuw, dus dan stond er één maker op de pagina. De app toont Ontdek pas vanaf vier makers, en zette ze dus nooit neer.
-- Zichtbaar blijft hetzelfde: de maker is gepubliceerd en heeft een gepubliceerde film. Wie er een volgende maandag maker van de week
-- wordt, staat niet in het antwoord; de maker zelf wel, gewoon tussen de anderen. Verder is er niets veranderd aan deze functie (zie migratie 25).
create or replace function intern.ontdek_op(dag date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  deze_maandag date := dag - (extract(isodow from dag)::int - 1);
  goed uuid[];     -- zichtbare makers: die gaan allemaal mee
  w public.maker_weken;
  klas uuid[];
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
           order by v.datum, v.tijd, h.plek, h.naam), '[]')
    into programma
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
      from public.makers m where m.id = any (goed)),
    'films', (select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id', i.id, 'maker_id', i.maker_id, 'titel', i.titel,
        'minuten', i.minuten, 'zin', intern.tweetalig(i.zin_nl, i.zin_en), 'beeld', i.beeld, 'link', i.link)
        order by i.created_at desc, i.id), '[]')
      from public.makers_items i where i.maker_id = any (goed) and i.gepubliceerd),
    'huizen', (select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object('id', h.id, 'naam', h.naam, 'plaats', h.plaats,
        'stoelen', intern.tweetalig(h.stoelen_nl, h.stoelen_en), 'zin', intern.tweetalig(h.zin_nl, h.zin_en),
        'kort', intern.tweetalig(h.kort_nl, h.kort_en), 'aan', h.tekening_aan, 'uit', h.tekening_uit, 'link', h.link)
        order by h.plek, h.naam, h.id), '[]')
      from public.filmhuizen h where h.gepubliceerd),
    'vertoningen', programma);
end $$;
