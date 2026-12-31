// De drie hulpjes van docs/veilig-wijzigen.md: breekt een migratie een oude app, past een oude app nog bij de server, en loopt een project achter?
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { brekend, opdrachten, VANAF } from '../tools/migratie-regels.mjs';
import { vergelijk } from '../tools/contract.mjs';
import { VRAAG, functiesAchter, lees, migratiesAchter } from '../tools/serverstand.mjs';

const wat = sql => brekend(sql).map(b => `${b.naam} ${b.wat}`);

test('migratie: wat een oude app breekt, valt op', () => {
  assert.deepEqual(wat('drop function public.gesprekken();'), ['gesprekken gaat weg']);
  assert.deepEqual(wat('drop table if exists films;'), ['films gaat weg']);
  assert.deepEqual(wat('alter table public.films drop column watch;'), ['films verliest een kolom']);
  assert.deepEqual(wat('alter table public.films drop watch;'), ['films verliest een kolom']);
  assert.deepEqual(wat('ALTER TABLE only public.films\n  rename column watch to kijklijst;'), ['films krijgt een andere naam']);
  assert.deepEqual(wat('alter function public.stuur(uuid) rename to verstuur;'), ['stuur krijgt een andere naam']);
  assert.deepEqual(wat('alter table public.films alter column rating type text;'), ['films krijgt een ander soort kolom']);
  assert.deepEqual(wat('alter table public.films alter rating set not null;'), ['films krijgt een verplichte kolom']);
  assert.deepEqual(wat('alter table public.films add column x int not null;'), ['films krijgt een verplichte kolom zonder standaardwaarde']);
});

test('migratie: wat erbij komt of intern is, mag', () => {
  assert.deepEqual(wat(`create function public.x() returns int language sql as $$ select 1 $$;
    alter table public.films add column x int, add column y numeric(3, 1) not null default 0;
    alter table public.films add constraint c check (x is not null);
    alter table public.films drop constraint c, alter column x drop not null, alter column x drop default;
    drop function intern.gesprekken(); drop table intern.oud; alter table intern.oud rename to nieuw; drop index public.films_weg; drop trigger t on public.films;`), []);
  assert.deepEqual(wat("create function intern.f() returns void language plpgsql as $f$ begin drop table public.films; end $f$; comment on table public.films is 'drop table films; niet echt';"), []);
  assert.deepEqual(wat('-- drop table public.films;\n/* drop table public.films; */ select 1;'), []);
});

test('migratie: met een reden er vlak boven mag het', () => {
  assert.deepEqual(wat('-- oude apps: de vorm blijft gelijk, er komt een kolom bij\ndrop function public.gesprekken();'), []);
  assert.deepEqual(wat('-- oude apps: ja\ndrop function public.gesprekken();'), ['gesprekken gaat weg'], 'een lege reden telt niet');
  assert.deepEqual(wat('-- oude apps: de vorm blijft gelijk, er komt een kolom bij\ndrop function public.a();\ndrop function public.b();'), ['b gaat weg'], 'geldt voor één opdracht');
  assert.equal(opdrachten('select 1;\n\n-- uitleg\nselect\n 2;')[1].regel, 4);
});

test('alle migraties sinds de afspraak zijn veilig voor oude apps', () => {
  for (const f of readdirSync('supabase/migrations').filter(f => f >= VANAF)) assert.deepEqual(brekend(readFileSync(`supabase/migrations/${f}`, 'utf8')), [], f);
});

const fn = (vraagt = [], geeft = 'void', anon = false) => ({ vraagt, geeft, anon });
const v = (naam, soort = 'uuid', magWeg = false) => ({ naam, soort, magWeg });
const server = (functies, tabellen = {}) => ({ functies, tabellen });

test('contract: wat erbij komt breekt niets', () => {
  const oud = server({ stuur: [fn([v('id')], [{ naam: 'volgnr', soort: 'bigint' }])] }, { films: { key: { soort: 'text', mag: ['SELECT', 'INSERT'], verplicht: true } } });
  const nieuw = server({ stuur: [fn([v('id'), v('plaatje', 'text', true)], [{ naam: 'moment', soort: 'text' }, { naam: 'volgnr', soort: 'bigint' }])], extra: [fn()] },
    { films: { key: { soort: 'text', mag: ['SELECT', 'INSERT', 'UPDATE'], verplicht: true }, x: { soort: 'int', mag: ['INSERT'], verplicht: false } }, meer: {} });
  assert.deepEqual(vergelijk(oud, nieuw), []);
});

test('contract: alles wat een oude app mist, valt op', () => {
  const oud = server({ stuur: [fn([v('id'), v('na', 'int', true)], [{ naam: 'volgnr', soort: 'bigint' }], true)] });
  const met = f => vergelijk(oud, server(f ? { stuur: [f] } : {}))[0];
  const goed = [{ naam: 'volgnr', soort: 'bigint' }];
  assert.equal(met(null), 'functie stuur is weg');
  assert.match(met(fn([v('bericht'), v('na', 'int', true)], goed, true)), /kent 'id' niet meer/);
  assert.match(met(fn([v('id', 'text'), v('na', 'int', true)], goed, true)), /wil voor 'id' nu text/);
  assert.match(met(fn([v('id'), v('na', 'int')], goed, true)), /wil 'na' nu altijd/);
  assert.match(met(fn([v('id'), v('na', 'int', true), v('x')], goed, true)), /wil nu ook 'x'/);
  assert.match(met(fn([v('id'), v('na', 'int', true)], [], true)), /geeft 'volgnr' niet meer/);
  assert.match(met(fn([v('id'), v('na', 'int', true)], goed)), /niet meer zonder account/);
  const t = { films: { key: { soort: 'text', mag: ['SELECT', 'INSERT'], verplicht: false } } };
  assert.deepEqual(vergelijk(server({}, t), server({}, {})), ['tabel films is weg']);
  assert.deepEqual(vergelijk(server({}, t), server({}, { films: { x: { soort: 'int', mag: ['INSERT'], verplicht: true } } })), ['films.key is weg', 'films.x is nu verplicht']);
  assert.deepEqual(vergelijk(server({}, t), server({}, { films: { key: { soort: 'text', mag: ['SELECT'], verplicht: false } } })), ['films.key mag je niet meer invullen']);
});

test('serverstand: wat loopt achter', () => {
  assert.deepEqual(migratiesAchter([{ local: '1', remote: '1' }, { local: '2', remote: '' }, { local: '', remote: '3' }]), { achter: ['2'], vreemd: ['3'] });
  assert.deepEqual(functiesAchter([{ naam: 'a', tijd: 10 }, { naam: 'b', tijd: 10 }, { naam: 'c', tijd: 10 }], [{ slug: 'a', updated_at: 11 }, { slug: 'b', updated_at: 9 }]),
    [{ naam: 'b', soort: 'achter' }, { naam: 'c', soort: 'nieuw' }]);
  assert.deepEqual(lees('Target: x\n{"migrations":[{"local":"1","remote":""}],"message":""}\n', 'migrations'), [{ local: '1', remote: '' }]);
  assert.deepEqual(lees('{"functions":[]}', 'functions'), [], 'er staat er echt nog geen');
});

test('serverstand: kan hij het antwoord niet lezen, dan zegt hij dat, en nooit dat alles bij is', () => {
  // zo schrijft het programma van Supabase het in een gewone terminal, als je niet om gegevens vraagt (keuring 29 december 2026, nummer 124)
  const tabel = '\n   Local            | Remote | Time (UTC)            \n  ------------------|--------|-----------------------\n   `20261210172301` | ` `    | `2026-12-10 17:23:01` \n';
  for (const uit of [tabel, '', '{"message":"er ging iets mis"}', '{"migrations":null}', '{stuk']) assert.throws(() => lees(uit, 'migrations'), /migrations/, JSON.stringify(uit));
  for (const args of Object.values(VRAAG)) assert.ok(args('abc').includes('--output-format=json') && args('abc').includes('--remote=abc'), 'hij vraagt om gegevens, in elke terminal');
});
