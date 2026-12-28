// Alleen voor de ontwikkelaar (flags.devBackup): backup maken en terugzetten, om gegevens tussen
// testversies over te zetten. Gebruikers maken nooit zelf een backup (alles staat op hun account).
import { store, REVIEW_MAX } from '../../core/store/index.js';
import { keyOf } from '../../core/films.js';
import { toStep, today } from '../../core/format.js';
import { binnenTijd } from '../../core/netwerk.js';
import { cacheRaw, cacheSetRaw } from '../../core/cache.js';
import { APP_NAME } from '../../app.config.js';
import { SERV, setServ } from '../../core/diensten.js';

/** Tijdstip van de laatste backup (ms), of 0. */
export const lastBackup = () => +cacheRaw('kb-lastBackup') || 0;
export const markBackup = () => cacheSetRaw('kb-lastBackup', Date.now());

export const backupName = () => APP_NAME.toLowerCase() + '-backup-' + today() + '.json';
export const backupBlob = () => new Blob([JSON.stringify({ ...store.exportAll(), account: store.status().gebruiker }, null, 1)], { type: 'application/json' });

/** Is x een bruikbaar filmrecord uit een backup? */
export function validDoc(x) {
  return !!x && typeof x === 'object' && typeof x.t === 'string' &&
    ((typeof x.id === 'number' && Number.isInteger(x.id) && x.id > 0) || (typeof x.id === 'string' && x.id.length > 0 && x.id.length <= 100));
}

/** Getal > 0 (tijdstip, cijfer), anders de reserve. Backups van buiten kunnen tekst of rommel bevatten. */
const pos = (v, reserve) => (Number.isFinite(+v) && +v > 0 ? +v : reserve);

/** Of een review openbaar is. Alleen uit een backup van dit account zelf: die van een ander account komt nooit vanzelf openbaar te staan. */
const openbaarVan = l => Object.fromEntries(['openbaar', 'openbaarGekozen'].filter(k => typeof l[k] === 'boolean').map(k => [k, l[k]]));

/** Filmrecord uit een backup netjes maken (datums, sterren-stappen, lengtes). Een kijkbeurt houdt zijn id alleen als dit account hem al kent.
 *  Een id uit het account van iemand anders weigert de server, en dan stopte de hele sync; zonder id maakt de store een nieuw. eigen = van dit account */
export function cleanDoc(x, eigen = false) {
  const id = typeof x.id === 'string' && /^\d+$/.test(x.id) ? +x.id : x.id, bekend = new Set((store.films.get(keyOf(id))?.logs || []).map(l => l.id));
  const logs = Array.isArray(x.logs) ? x.logs.filter(l => l && typeof l === 'object').map(l => ({ ...(bekend.has(l.id) ? { id: l.id } : {}), d: /^\d{4}-\d\d-\d\d$/.test(l.d) ? l.d : l.d === '' ? '' : today(), r: +l.r > 0 ? toStep(+l.r) : null, rev: String(l.rev || '').slice(0, REVIEW_MAX), at: pos(l.at, 0), ...(eigen || bekend.has(l.id) ? openbaarVan(l) : {}) })) : [];
  const rating = pos(x.rating, 0) ? toStep(+x.rating) : null;
  const upd = pos(x.upd, Date.now());
  const o = { key: keyOf(id), id, t: x.t.slice(0, 300), custom: !!x.custom, rating, watch: !!x.watch, watchAt: x.watch ? pos(x.watchAt, upd) : (pos(x.watchAt, 0) || undefined), logs, upd };
  if (x.fav) o.fav = pos(x.fav, Date.now());
  return o;
}

/** Grootste backup die we inlezen (tekens). Eén film is zo'n 300 tekens: 20 MB is ruim 60.000 films. */
export const MAX_BACKUP = 20e6;

const extras = [];
/**
 * Andere features zetten hun deel van een backup terug (lijsten, favoriete makers).
 * fn(data) mag {lijsten: aantal} teruggeven voor de melding.
 */
export const onBackupImport = fn => { extras.push(fn); };

/**
 * Backup terugzetten (tekst van het bestand). Films worden toegevoegd; bestaat een film al,
 * dan wint de nieuwste versie. Geeft {ok:true, added, updated, lijsten} of {ok:false, reden}
 * (reden: geenBackup | teGroot | geenFilms | mislukt). Bij {ok:false} is er niets veranderd.
 */
export async function importBackup(text) {
  if (typeof text === 'string' && text.length > MAX_BACKUP) return { ok: false, reden: 'teGroot' };
  if (typeof text !== 'string' || !text.trim()) return { ok: false, reden: 'geenBackup' };
  let data;
  try { data = JSON.parse(text) } catch (e) { return { ok: false, reden: 'geenBackup' } }
  if (!data || typeof data !== 'object') return { ok: false, reden: 'geenBackup' };
  const list = (Array.isArray(data) ? data : data.films || data.items || data.docs) || [];
  const perKey = new Map(), eigen = !!data.account && data.account === store.status().gebruiker;   // dezelfde film twee keer in het bestand: de nieuwste telt
  for (const d of Array.isArray(list) ? list.filter(validDoc).map(x => cleanDoc(x, eigen)) : []) { const p = perKey.get(d.key); if (!p || d.upd > p.upd) perKey.set(d.key, d) }
  const ls = Array.isArray(data.lijsten) ? data.lijsten.filter(l => l && l.id && l.name && Array.isArray(l.items)) : [];
  if (!perKey.size && !ls.length) return { ok: false, reden: 'geenFilms' };
  // eerst weten wat er elders gebeurde: deed je daar net 'Alles wissen', dan haalde de volgende ronde ook deze oude films weer weg
  await binnenTijd(store.syncNu(), 8000);
  const write = []; let added = 0, updated = 0;
  for (const d of perKey.values()) { const ex = store.films.get(d.key); if (!ex) { added++; write.push(d) } else if (d.upd > (ex.upd || 0)) { updated++; write.push(d) } }
  try { await store.films.putMany(write); store.askPersist() } catch (e) { return { ok: false, reden: 'mislukt' } }
  let lijsten = 0;
  // een fout in één onderdeel (lijsten, makers, …) mag de rest niet tegenhouden: de films staan er al
  for (const f of extras) { try { const r = f(data); if (r && r.lijsten) lijsten += r.lijsten } catch (e) { console.error(e) } }
  if (!SERV.size && Array.isArray(data.diensten)) setServ(data.diensten.filter(Number.isFinite));
  try { await store.films.putMany([]) } catch (e) { /* de films staan er al */ }   // het toestel schrijft alles op volgorde: is deze klaar, dan staan je lijsten en makers er ook
  return { ok: true, added, updated, lijsten };
}
