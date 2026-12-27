-- Migratie 42: een ontvangstbewijs voor wat de app verstuurt (docs/plan-fase1.md, 'Sync', punt 5).
--
-- Valt de verbinding weg tijdens het versturen, dan weet je telefoon niet of het aankwam. Hij schatte dat met de klok, en dat ging soms mis: dan verdween een
-- wijziging, of ging een oude versie over een nieuwere van je andere toestel heen. Nu stuurt de app bij elk brok een willekeurig nummer mee ('bon', in de
-- eerste rij, net als na_wissen). De server bewaart per toestel alleen het laatste nummer, in dezelfde transactie als de rijen zelf. Bij twijfel vraagt de app
-- welk nummer het laatst aankwam. Een oudere app stuurt niets mee: daar verandert niets voor.
--
-- 'toestel' is ook een willekeurig nummer. De app verzint het per account en vergeet het bij uitloggen. Het zegt niets over het toestel zelf.

create table intern.aangekomen (
  user_id uuid not null references auth.users (id) on delete cascade,
  toestel uuid not null,
  bon     uuid not null,
  at      timestamptz not null default pg_catalog.now(),
  primary key (user_id, toestel)
);
comment on table intern.aangekomen is 'Per toestel het nummer van het laatste brok van de sync dat aankwam (migratie 42). Alleen via functies.';
alter table intern.aangekomen enable row level security;
revoke all on table intern.aangekomen from public, anon, authenticated, service_role;

-- Alle vier de sync-functies beginnen hiermee (migratie 28). Nieuw: het nummer bewaren. Daarvoor heeft hij meer rechten nodig dan de gebruiker; hij raakt
-- alleen rijen van wie is ingelogd. Wordt het brok geweigerd, dan gaat ook het nummer niet door: het is één transactie.
create or replace function intern.niet_na_wissen(rijen jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  wie uuid := auth.uid();
  een jsonb := rijen -> 0;
  nummer constant text := '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$';
begin
  if wie is null then return; end if;   -- niet ingelogd: RLS weigert het zelf
  perform pg_catalog.pg_advisory_xact_lock_shared(pg_catalog.hashtextextended('wissen:' || wie::text, 0));
  if (een ? 'na_wissen') is not true then return; end if;   -- een oudere app, of geen rijen
  if coalesce(nullif(een ->> 'na_wissen', '')::timestamptz, '-infinity')
     < (select s.gewist_op from public.account_stand s where s.user_id = wie) then
    raise exception 'Intussen is alles gewist' using errcode = 'GW001';
  end if;
  if (een ->> 'toestel') ~ nummer and (een ->> 'bon') ~ nummer then
    update intern.aangekomen a set bon = (een ->> 'bon')::uuid, at = pg_catalog.now() where a.user_id = wie and a.toestel = (een ->> 'toestel')::uuid;
    if not found then
      -- hooguit dertig toestellen: het langst stille gaat eruit
      delete from intern.aangekomen a where a.user_id = wie and a.toestel in (
        select x.toestel from intern.aangekomen x where x.user_id = wie order by x.at desc, x.toestel offset 29);
      insert into intern.aangekomen (user_id, toestel, bon) values (wie, (een ->> 'toestel')::uuid, (een ->> 'bon')::uuid)
      on conflict (user_id, toestel) do update set bon = excluded.bon, at = excluded.at;
    end if;
  end if;
end $$;
-- create or replace laat de rechten zoals ze waren (alleen ingelogd)

create function intern.laatste_bon(toestel uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select a.bon from intern.aangekomen a where a.user_id = auth.uid() and a.toestel = laatste_bon.toestel
$$;
create function public.laatste_bon(toestel uuid) returns uuid
language sql stable security invoker set search_path = '' as $$ select intern.laatste_bon(toestel) $$;
revoke execute on function intern.laatste_bon(uuid), public.laatste_bon(uuid) from public, anon, authenticated, service_role;
grant execute on function intern.laatste_bon(uuid), public.laatste_bon(uuid) to authenticated;

-- 90 dagen niets van een toestel gehoord: weg. De app rekent daarop (BON_DAGEN in core/store/onderweg.js).
select cron.schedule('kijkboek-aangekomen', '27 3 * * *', $cron$
  delete from intern.aangekomen where at < now() - interval '90 days';
$cron$);
