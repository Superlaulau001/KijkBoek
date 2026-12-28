// Server-adapter voor de sync (sync.js): praat met de tabellen van migratie 1 via een Supabase-client.
// De client zelf (met de publishable key en de sessie) komt uit core/auth/supabase.js; hier alleen de vorm.
// Zie supabase/migrations/…_eigen_gegevens.sql: versturen via sync_<tabel>(rijen), ophalen op (updated_at, id).

const TABELLEN = ['films', 'kijkbeurten', 'lijsten', 'voorkeuren'];
const check = t => { if (!TABELLEN.includes(t)) throw new Error('Onbekende tabel: ' + t) };
/** Waarde voor een PostgREST-filter tussen aanhalingstekens (tijden bevatten '+' en ':'). */
const q = v => '"' + String(v).replace(/["\\]/g, '\\$&') + '"';

/** Fout van Supabase → Error (met status), zodat de sync stopt en het later opnieuw probeert. */
function gooi(error, wat) {
  const e = new Error(wat + ': ' + (error.message || 'onbekende fout'));
  e.code = error.code; e.status = error.status; throw e;
}

/** client = createClient(…) van @supabase/supabase-js. → { overzicht, stuur, haal, stand, teruggezet, wisAlles, … } zoals sync.js en core/sessie ze verwachten. */
export function maakServer(client) {
  let kent = true;
  return {
    /** Hoe staat de server ervoor, in één vraag (sync_stand, migratie 47)? → {gewist, teruggezet, laatste: {films, kijkbeurten, …}}, of null: hij kent dat nog niet.
     *  Dat onthouden we tot de volgende keer dat de app opent, anders kostte het juist een vraag extra. */
    async overzicht() {
      if (!kent) return null;
      const { data, error } = await client.rpc('sync_stand');
      if (error && error.code === 'PGRST202') { kent = false; return null }
      if (error) gooi(error, 'Ophalen van de stand');
      return data && data.laatste ? data : null;
    },
    /** gewist_op van dit account (migratie 2), of null. */
    async stand() {
      const { data, error } = await client.from('account_stand').select('gewist_op').maybeSingle();
      if (error) gooi(error, 'Ophalen van account_stand');
      return (data && data.gewist_op) || null;
    },
    /** Is de database teruggezet naar een backup? → de rij 'teruggezet' uit app_vlaggen, of null (teruggezet.js). */
    async teruggezet() {
      const { data, error } = await client.from('app_vlaggen').select('aan,waarde,at').eq('naam', 'teruggezet').maybeSingle();
      if (error) gooi(error, 'Ophalen van app_vlaggen');
      return data || null;
    },
    /** Alles van dit account op de server wissen (wis_alles). → het moment van wissen (servertijd) */
    async wisAlles() {
      const { data, error } = await client.rpc('wis_alles');
      if (error) gooi(error, 'Alles wissen');
      return data;
    },
    /** Welk brok van dit toestel kwam het laatst aan (migratie 42)? → het nummer, '' = nog geen, of null: deze server heeft die migratie nog niet. */
    async laatsteBon(toestel) {
      const { data, error } = await client.rpc('laatste_bon', { toestel });
      if (error && error.code === 'PGRST202') return null;
      if (error) gooi(error, 'Ophalen van het ontvangstbewijs');
      return data || '';
    },
    /** gewist: het laatste 'Alles wissen' dat dit toestel kent ('' = geen). Het gaat mee in de eerste rij (na_wissen): was dit brok nog onderweg toen er
     *  gewist werd, dan weigert de server het (migratie eigen_gegevens_grenzen). Een server van vóór die migratie kijkt er niet naar.
     *  toestel en bon: het ontvangstbewijs (onderweg.js), ook in de eerste rij. */
    async stuur(tabel, rijen, { gewist, toestel, bon } = {}) {
      check(tabel);
      if (!rijen.length) return [];
      if (gewist !== undefined) rijen = [{ ...rijen[0], na_wissen: gewist, ...(bon ? { toestel, bon } : {}) }, ...rijen.slice(1)];
      const { data, error } = await client.rpc('sync_' + tabel, { rijen });
      if (error) gooi(error, 'Versturen naar ' + tabel);
      return data || [];
    },
    async haal(tabel, { vanaf, naId, limiet }) {
      check(tabel);
      let v = client.from(tabel).select('*');
      // gte zegt niets nieuws naast de or, maar zo leest de database de index (user_id, updated_at, id) meteen vanaf de
      // cursor, in plaats van alle rijen van het account langs te gaan. Scheelt meer naarmate bibliotheken groeien.
      if (vanaf && naId) v = v.gte('updated_at', vanaf).or(`updated_at.gt.${q(vanaf)},and(updated_at.eq.${q(vanaf)},id.gt.${q(naId)})`);
      else if (vanaf) v = v.gt('updated_at', vanaf);
      const { data, error } = await v.order('updated_at', { ascending: true }).order('id', { ascending: true }).limit(limiet);
      if (error) gooi(error, 'Ophalen van ' + tabel);
      return data || [];
    }
  };
}

/** 'Alles wissen' op de server, en eerlijk over wat er gebeurde: het kan gelukt zijn terwijl het antwoord wegviel. Daarom ervoor en erna kijken wanneer er voor
 *  het laatst gewist is. → {op} (gewist, servertijd) of {fout}: 'mislukt' = zeker niets gewist, 'onzeker' = we konden het niet meer navragen */
export async function wisZeker(server) {
  let voor; try { voor = await server.stand() } catch (e) { return { fout: 'mislukt' } }
  try { return { op: await server.wisAlles() } } catch (e) { console.warn('Alles wissen: geen antwoord.', e) }
  try { const na = await server.stand(); return na && na !== voor ? { op: na } : { fout: 'mislukt' } } catch (e) { return { fout: 'onzeker' } }
}
