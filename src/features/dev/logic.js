// Alleen voor de ontwikkelaar (flags.devBackup): backup maken en terugzetten, om gegevens tussen
// testversies over te zetten. Gebruikers maken nooit zelf een backup (alles gaat straks via je account).
import { store } from '../../core/store/index.js';
import { isUuid } from '../../core/store/records.js';
import { keyOf } from '../../core/films.js';
import { toStep, today, daysAgo } from '../../core/format.js';
import { cacheRaw, cacheSetRaw } from '../../core/cache.js';
import { SERV, setServ } from '../../core/diensten.js';

/** Tijdstip van de laatste backup (ms), of 0. */
export const lastBackup = () => +cacheRaw('kb-lastBackup') || 0;
export const markBackup = () => cacheSetRaw('kb-lastBackup', Date.now());

export const backupName = () => 'kijkboek-backup-' + today() + '.json';
export const backupBlob = () => new Blob([JSON.stringify(store.exportAll(), null, 1)], { type: 'application/json' });

/** Is x een bruikbaar filmrecord uit een backup? */
export function validDoc(x) { return x && typeof x === 'object' && (typeof x.id === 'number' || typeof x.id === 'string') && typeof x.t === 'string' }

/** Filmrecord uit een backup netjes maken (datums, sterren-stappen, lengtes). */
export function cleanDoc(x) {
  const id = typeof x.id === 'string' && /^\d+$/.test(x.id) ? +x.id : x.id;
  const logs = Array.isArray(x.logs) ? x.logs.filter(l => l && typeof l === 'object').map(l => ({ ...(isUuid(l.id) ? { id: l.id } : {}), d: /^\d{4}-\d\d-\d\d$/.test(l.d) ? l.d : l.d === '' ? '' : today(), r: +l.r > 0 ? toStep(+l.r) : null, rev: String(l.rev || '').slice(0, 1000), at: l.at || 0 })) : [];
  const rating = x.rating ? toStep(x.rating) : null;
  const o = { key: keyOf(id), id, t: x.t.slice(0, 300), custom: !!x.custom, rating, watch: !!x.watch, watchAt: x.watchAt || (x.watch ? x.upd || Date.now() : undefined), logs, upd: x.upd || Date.now() };
  if (x.fav) o.fav = +x.fav || Date.now();
  return o;
}

const extras = [];
/**
 * Andere features zetten hun deel van een backup terug (lijsten, favoriete makers).
 * fn(data) mag {lijsten: aantal} teruggeven voor de melding.
 */
export const onBackupImport = fn => { extras.push(fn); };

/**
 * Backup terugzetten (tekst van het bestand). Films worden toegevoegd; bestaat een film al,
 * dan wint de nieuwste versie. Geeft {ok:true, added, updated, lijsten} of {ok:false, reden}.
 */
export async function importBackup(text) {
  let data;
  try { data = JSON.parse(text) } catch (e) { return { ok: false, reden: 'geenBackup' } }
  const list = (Array.isArray(data) ? data : data && (data.films || data.items || data.docs)) || [];
  const ok = Array.isArray(list) ? list.filter(validDoc).map(cleanDoc) : [];
  const ls = data && Array.isArray(data.lijsten) ? data.lijsten.filter(l => l && l.id && l.name && Array.isArray(l.items)) : [];
  if (!ok.length && !ls.length) return { ok: false, reden: 'geenFilms' };
  const write = []; let added = 0, updated = 0;
  for (const d of ok) { const ex = store.films.get(d.key); if (!ex) { added++; write.push(d) } else if ((d.upd || 0) > (ex.upd || 0)) { updated++; write.push(d) } }
  try { await store.films.putMany(write); store.askPersist() } catch (e) { return { ok: false, reden: 'mislukt' } }
  let lijsten = 0;
  for (const f of extras) { const r = f(data); if (r && r.lijsten) lijsten += r.lijsten }
  if (!SERV.size && data && Array.isArray(data.diensten)) setServ(data.diensten.filter(Number.isFinite));
  return { ok: true, added, updated, lijsten };
}

/** Herinnering op Start: null (niet tonen) of {dagen} (0 = nog nooit een backup). Na 14 dagen weer tonen. */
export function backupHerinnering() {
  if (!store.films.all().length) return null;
  const last = lastBackup();
  if (last && daysAgo(last) < 14) return null;
  return { dagen: last ? daysAgo(last) : 0 };
}
