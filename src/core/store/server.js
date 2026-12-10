// Server-adapter voor de sync (sync.js): praat met de tabellen van migratie 1 via een Supabase-client.
// De client zelf (met de publishable key en de sessie) maakt core/auth in fase 1, deel 4; hier alleen de vorm.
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

/** client = createClient(…) van @supabase/supabase-js. → { stuur, haal } zoals sync.js ze verwacht. */
export function maakServer(client) {
  return {
    async stuur(tabel, rijen) {
      check(tabel);
      if (!rijen.length) return [];
      const { data, error } = await client.rpc('sync_' + tabel, { rijen });
      if (error) gooi(error, 'Versturen naar ' + tabel);
      return data || [];
    },
    async haal(tabel, { vanaf, naId, limiet }) {
      check(tabel);
      let v = client.from(tabel).select('*');
      if (vanaf && naId) v = v.or(`updated_at.gt.${q(vanaf)},and(updated_at.eq.${q(vanaf)},id.gt.${q(naId)})`);
      else if (vanaf) v = v.gt('updated_at', vanaf);
      const { data, error } = await v.order('updated_at', { ascending: true }).order('id', { ascending: true }).limit(limiet);
      if (error) gooi(error, 'Ophalen van ' + tabel);
      return data || [];
    }
  };
}
