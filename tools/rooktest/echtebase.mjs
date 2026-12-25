// Een Supabase op je eigen Mac voor de browserproeven: de échte migraties in PGlite (tools/db-nieuw.mjs), met ervoor het stukje van PostgREST en Storage dat
// de app gebruikt. Zo loopt een proef door de hele keten: scherm, verzoek, rechten (rol authenticated, met RLS), functie en terug. Er gaat niets naar buiten.
// Het live kanaal van de chat zit er niet bij. Een verzoek is steeds één transactie, net als in het echt; echt tegelijk kan niet, want er is één verbinding.
//   const base = await maakBase(<map met pglite, zie tools/db-lokaal.mjs>); const { A } = await opstelling({ account: true, base });
import { nieuweDb } from '../db-nieuw.mjs';

const OPS = { eq: '=', neq: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=' };
const naam = s => { if (!/^[a-z_][a-z0-9_]*$/.test(s)) throw new Error('rare naam: ' + s); return `"${s}"` };
const kaal = v => (/^".*"$/s.test(v) ? v.slice(1, -1).replace(/\\(.)/g, '$1') : v);
/** 'a,and(b,c)' → ['a', 'and(b,c)']: alleen op de komma's buiten haakjes en aanhalingstekens. */
function splits(s) {
  const uit = ['']; let diep = 0, tekst = false;
  for (const c of s) {
    if (c === '"') tekst = !tekst; else if (!tekst) diep += c === '(' ? 1 : c === ')' ? -1 : 0;
    if (c === ',' && !diep && !tekst) uit.push(''); else uit[uit.length - 1] += c;
  }
  return uit;
}
/** Eén voorwaarde uit het adres → SQL. De waarde gaat als parameter mee, met het type van de kolom. */
function voorwaarde(kolom, wat, p) {
  const [, niet, op, waarde] = /^(not\.)?([a-z]+)\.(.*)$/s.exec(wat) || [];
  const sql = op === 'is' ? `${naam(kolom)} is ${waarde === 'null' ? 'null' : waarde === 'true'}`
    : op === 'in' ? `${naam(kolom)}::text = any($${p.push(splits(waarde.slice(1, -1)).map(kaal))}::text[])`
      : OPS[op] ? `${naam(kolom)} ${OPS[op]} $${p.push(kaal(waarde))}` : null;
  if (!sql) throw new Error('filter niet nagebootst: ' + wat);
  return niet ? `not (${sql})` : sql;
}
function groep(s, woord, p) {
  return '(' + splits(s).map(d => {
    const g = /^(and|or)\((.*)\)$/s.exec(d); if (g) return groep(g[2], g[1], p);
    const [, kolom, wat] = /^([a-z_]+)\.(.*)$/s.exec(d); return voorwaarde(kolom, wat, p);
  }).join(` ${woord} `) + ')';
}
const NIET_FILTER = new Set(['select', 'order', 'limit', 'offset', 'or', 'and', 'on_conflict', 'columns']);
function waar(zoek, p) {
  const d = [];
  for (const [k, v] of zoek) { if (k === 'or' || k === 'and') d.push(groep(v.slice(1, -1), k, p)); else if (!NIET_FILTER.has(k)) d.push(voorwaarde(k, v, p)) }
  return d.length ? ' where ' + d.join(' and ') : '';
}

export async function maakBase(map) {
  const db = await nieuweDb(map), bakken = new Map(), fouten = [], log = [], stuk = new Set();
  const functies = new Map((await db.query(`select p.proname as naam, p.proargnames as namen, p.proretset as meer, p.prorettype = 'void'::regtype as niets,
      (select array_agg(format_type(t.oid, null) order by t.nr) from unnest(p.proargtypes) with ordinality as t (oid, nr)) as soorten
    from pg_proc p where p.pronamespace = 'public'::regnamespace`)).rows.map(f => [f.naam, f]));

  /** fn(tx) als deze gebruiker (null = niet ingelogd), met dezelfde rol en dezelfde gegevens in het token als op de server. */
  const als = (wie, fn) => db.transaction(async tx => {
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(wie ? { sub: wie, role: 'authenticated' } : { role: 'anon' })]);
    await tx.exec(`set local role ${wie ? 'authenticated' : 'anon'}`);
    return fn(tx);
  });
  const geenFunctie = wat => Object.assign(new Error('Could not find the function public.' + wat), { code: 'PGRST202' });

  /** Een functie aanroepen zoals de app dat doet. → de uitkomst als JSON */
  async function roep(tx, wat, args) {
    const f = functies.get(wat); if (!f) throw geenFunctie(wat);
    const mee = Object.keys(args), kolommen = mee.map(k => {
      const i = (f.namen || []).indexOf(k); if (i < 0 || !f.soorten?.[i]) throw geenFunctie(`${wat}(${mee})`);
      return `${naam(k)} ${f.soorten[i]}`;
    });
    const roepen = `public.${naam(wat)}(${mee.map(k => `${naam(k)} := p.${naam(k)}`)}) f`;
    const { rows } = mee.length
      ? await tx.query(`select to_json(f) as u from json_to_record($1::json) as p(${kolommen}), lateral ${roepen}`, [JSON.stringify(args)])
      : await tx.query(`select to_json(f) as u from ${roepen}`);
    return f.niets ? null : f.meer ? rows.map(r => r.u) : rows[0]?.u ?? null;
  }

  /** Een tabel rechtstreeks: ophalen (GET) of wijzigen (PATCH). Meer doet de app niet. */
  async function tabel(tx, methode, t, zoek, body) {
    const p = [], kies = (zoek.get('select') || '*').replace(/\s/g, '');
    if (/[()]/.test(kies)) throw new Error('een tabel erbij halen is niet nagebootst: ' + kies);
    const uit = kies === '*' ? '*' : kies.split(',').map(naam).join(',');
    if (methode === 'PATCH') {
      p.push(JSON.stringify(body));
      const zet = Object.keys(body).map(k => `${naam(k)} = (json_populate_record(null::public.${naam(t)}, $1::json)).${naam(k)}`);
      return (await tx.query(`with u as (update public.${naam(t)} set ${zet}${waar(zoek, p)} returning *) select to_json(x) as r from (select ${uit} from u) x`, p)).rows.map(r => r.r);
    }
    if (methode !== 'GET') throw new Error(`${methode} op ${t} is niet nagebootst`);
    const orde = (zoek.get('order') || '').split(',').filter(Boolean).map(o => { const [k, r] = o.split('.'); return naam(k) + (r === 'desc' ? ' desc' : '') });
    const sql = `select ${uit} from public.${naam(t)}${waar(zoek, p)}${orde.length ? ' order by ' + orde : ''} limit ${Math.min(1000, +(zoek.get('limit') || 1000))}`;
    return (await tx.query(`select to_json(x) as r from (${sql}) x`, p)).rows.map(r => r.r);
  }

  /** De bakken: de rij in storage.objects gaat door RLS, het plaatje zelf staat hier in het geheugen. */
  async function bak(tx, wie, req, pad) {
    const [, bucket, plek] = /^\/storage\/v1\/object\/(?:authenticated\/)?([^/]+)\/(.+)$/.exec(pad) || [];
    const waarheen = decodeURIComponent(plek || ''), sleutel = bucket + '/' + waarheen;
    if (req.method === 'POST') {
      await tx.query('insert into storage.objects (bucket_id, name, owner_id) values ($1, $2, $3)', [bucket, waarheen, wie]);
      // uit een browser: het plaatje is een van de stukjes van het formulier (de rest is tekst); van een proef zelf: bytes en type
      const uitApp = (req.postDataEntries || []).map(e => Buffer.from(e.bytes || '', 'base64')).find(b => b[0] === 0x89 || b[0] === 0xff);
      bakken.set(sleutel, { type: req.type || (uitApp?.[0] === 0xff ? 'image/jpeg' : 'image/png'), body: req.bytes || uitApp || Buffer.alloc(0) });
      return [200, { Key: sleutel }];
    }
    const { rows } = await tx.query('select 1 from storage.objects where bucket_id = $1 and name = $2', [bucket, waarheen]);
    return rows.length && bakken.has(sleutel) ? [200, bakken.get(sleutel)] : [400, { statusCode: '404', error: 'not_found', message: 'Object not found' }];
  }

  return {
    db, als, fouten, log, bakken,
    /** Verzoeken waarop de server een fout geeft in plaats van een antwoord, zolang ze erin staan: 'rpc/quiz_stand'. */
    stuk,
    /** Een functie aanroepen als iemand, buiten de browser om (bijvoorbeeld voor meespelers die niemand ziet). duur: een lijst waar [functie, ms in de database] bij komt. */
    roep: (wie, wat, args = {}, duur = []) => als(wie, async tx => { const van = performance.now(), uit = await roep(tx, wat, args); duur.push([wat, performance.now() - van]); return uit }),
    /** Een account erbij, met een profiel en zoveel geziene films. */
    async mens(id, { email = id + '@example.com', naam: gebruikersnaam, weergavenaam = gebruikersnaam, films = 0, van = 603 } = {}) {
      await db.query('insert into auth.users (id, email, email_confirmed_at, created_at) values ($1, $2, now(), now()) on conflict (id) do nothing', [id, email]);
      if (gebruikersnaam) await als(id, tx => roep(tx, 'maak_profiel', { gebruikersnaam, weergavenaam }));
      if (!films) return;
      const reeks = 'generate_series($1::int, $1::int + $2::int - 1) g';
      await als(id, async tx => {
        await tx.query(`insert into public.films (id, key, film_id) select gen_random_uuid(), 'm' || g, g from ${reeks}`, [van, films]);
        await tx.query(`insert into public.kijkbeurten (id, film_key) select gen_random_uuid(), 'm' || g from ${reeks}`, [van, films]);
      });
    },
    /** De vlaggen op afstand, in de echte tabel. */
    async vlaggen(rijen) { for (const v of rijen) await db.query('insert into public.app_vlaggen (naam, aan, waarde) values ($1, $2, $3) on conflict (naam) do update set aan = excluded.aan, waarde = excluded.waarde', [v.naam, v.aan, v.waarde ?? null]) },
    /** Eén verzoek van de app → [status, gegevens], zoals antwoordVan in tabbladen-chrome.mjs. wie = de gebruiker uit het token, of null. */
    async antwoord(wie, req) {
      const u = new URL(req.url), pad = u.pathname, kort = pad.replace(/^\/(rest|storage)\/v1\//, ''), begin = performance.now(), body = () => (req.postData ? JSON.parse(req.postData) : {}); let uit;
      try {
        if (stuk.has(kort)) uit = [500, { code: 'XX000', message: 'stuk' }];
        else uit = await als(wie, async tx => {
          if (pad.startsWith('/storage/')) return bak(tx, wie, req, pad);
          const [, , , een, twee] = pad.split('/');
          const wat = een === 'rpc' ? await roep(tx, twee, body()) : await tabel(tx, req.method, een, u.searchParams, body());
          return [200, /pgrst\.object/.test(req.headers?.Accept || req.headers?.accept || '') ? wat?.[0] ?? null : wat];
        });
      } catch (e) {
        const status = e.code === '42501' ? (wie ? 403 : 401) : e.code === 'PGRST202' ? 404 : 400;
        uit = [status, { code: e.code || 'XX000', message: e.message, details: e.detail ?? null, hint: e.hint ?? null }];
        if (e.code !== 'P0001') fouten.push(`${req.method} ${pad}: ${e.code || ''} ${e.message}`);   // P0001: een gewoon 'dat mag niet' van onze eigen functies
      }
      log.push({ wie, pad: kort, status: uit[0], fout: uit[0] < 400 ? '' : uit[1].message, ms: performance.now() - begin });
      return uit;
    },
    sluit: () => db.close()
  };
}
