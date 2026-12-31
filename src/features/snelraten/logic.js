// Snel raten: swipe door bekende films. Rechts = gezien (zonder cijfer), links = niet gezien, omhoog = wil ik zien.
// Snel geraten films krijgen een kijkbeurt zonder datum, zodat 'Je maand' en je jaaroverzicht blijven kloppen.
import { store } from '../../core/store/index.js';
import { S } from '../../core/shell.js';
import { T, tmdb } from '../../core/tmdb/client.js';
import { META, want, keyBad } from '../../core/tmdb/meta.js';
import { metaOf } from '../../core/tmdb/map.js';
import { cacheRaw, cacheSetRaw } from '../../core/cache.js';
import { keyOf, docFor, saveDoc, recompute, latest } from '../../core/films.js';
import { t } from '../../core/i18n/index.js';
import { neeSamen, MAX_NEE } from './nee.js';

export const SW = { open: false, items: [], page: 0, busy: false, done: false, err: '', n: 0, undo: [], anim: false, star: 0, sdrag: false, nee: new Set() };
// films waar je 'nee' op zei: inlezen zodra de opslag klaar is, leeg na 'Alles wissen'
store.subscribe(e => { if (e.type === 'init' || e.type === 'wis' || e.type === 'sync') { SW.nee.clear(); store.prefs.get('swipeNee', []).forEach(id => SW.nee.add(id)) } });
function saveNee() { store.prefs.set('swipeNee', [...SW.nee].slice(-MAX_NEE)).catch(() => {}) }
/** 'Nee'-lijst uit een backup erbij (oude backups zonder lijst: niets verandert). */
export function importNee(lijst) {
  if (!Array.isArray(lijst) || !lijst.length) return;
  const samen = neeSamen([...SW.nee], lijst); SW.nee = new Set(samen); saveNee();
}
const has = id => { const d = S.docs.get(keyOf(id)); return !!(d && (d.logs.length || d.watch)) || SW.nee.has(id) };

/** Stapel aanvullen tot minstens 8 films (de bekendste films eerst). redraw() bij elke wijziging. */
export async function fill(redraw) {
  if (SW.busy || SW.done || !T.key || T.bad) return;
  if (!navigator.onLine) { SW.err = t('snelraten.internetNodig'); redraw(); return }
  SW.busy = true; SW.err = ''; if (!SW.items.length) redraw();
  try {
    let tries = 0;
    while (SW.items.length < 8 && tries < 6 && !SW.done) {
      tries++; const p = SW.page + 1;
      const j = await tmdb('/discover/movie', { include_adult: 'false', sort_by: 'vote_count.desc', page: p });
      SW.page = p; if (p >= Math.min(j.total_pages || 1, 500)) SW.done = true;
      const have = new Set(SW.items.map(x => x.id));
      (j.results || []).filter(r => r.poster_path && !has(r.id) && !have.has(r.id)).forEach(r => { const m = metaOf(r); if (!META.has(m.id)) META.set(m.id, m); SW.items.push({ id: m.id, t: m.t, y: m.y, p: m.p, pg: p }) });
    }
  } catch (e) { SW.err = t(e.auth ? 'zoeken.sleutelWerktNiet' : 'snelraten.ladenMislukt'); if (e.auth) keyBad() }
  finally { SW.busy = false; if (SW.open) redraw() }
  // zes pagina's met alleen films die je al kent: verder zoeken, anders blijft er 'Laden…' staan
  if (SW.open && !SW.items.length && !SW.done && !SW.err) setTimeout(() => fill(redraw), 0);
}
/** Beginnen waar je de vorige keer was. */
export function openState() { Object.assign(SW, { open: true, items: [], page: Math.max(0, (+cacheRaw('kb-swipe-p') || 1) - 1), done: false, err: '', n: 0, undo: [], anim: false, star: 0, sdrag: false }) }
export function closeState() { SW.open = false; cacheSetRaw('kb-swipe-p', String(SW.items.length ? SW.items[0].pg : SW.page + 1)) }

/** Bovenste film verwerken: 'no' | 'want' | 'seen' (r = cijfer of null). Geeft false als opslaan mislukte. */
export async function act(kind, r) {
  const x = SW.items[0]; if (!x) return true;
  const d = docFor({ id: x.id, t: x.t }), snap = S.docs.has(d.key) ? JSON.parse(JSON.stringify(d)) : null;
  if (kind === 'no') { SW.nee.add(x.id); saveNee() }
  else {
    if (kind === 'want') { d.watch = true; d.watchAt = Date.now() }
    else {
      const al = latest(d);   // zette je hem intussen op een ander toestel op Gezien, dan komt er geen kijkbeurt bij; het cijfer is wat je nu kiest
      if (!al) d.logs.push({ d: '', r: r || null, rev: '', at: Date.now() }); else if (r) al.r = r;
      d.watch = false; d.watchAt = undefined; recompute(d);
    }
    if (!await saveDoc(d)) return false;
    want(d.id, true); if (kind === 'seen') SW.n++;
  }
  SW.undo.push({ x, kind, snap, na: kind === 'no' ? null : store.films.kopie(d) }); if (SW.undo.length > 40) SW.undo.shift();
  SW.items.shift(); SW.star = 0; return true;
}
/** Laatste keuze terugdraaien. Lukt het bewaren niet, dan verandert er niets, en kan het nog eens. */
export async function undo() {
  const u = SW.undo.pop(); if (!u) return false;
  if (u.kind === 'no') { SW.nee.delete(u.x.id); saveNee() }
  else {
    // alleen deze keuze: wat er daarna nog aan de film veranderde (ander tabblad, ander toestel) blijft staan
    const { logs, watch, watchAt } = u.snap || { logs: [], watch: false }, { logs: l, watch: w, watchAt: a } = u.na;
    Object.assign(u.na, { logs, watch, watchAt }); recompute(u.na);
    if (!await saveDoc(u.na)) { Object.assign(u.na, { logs: l, watch: w, watchAt: a }); recompute(u.na); SW.undo.push(u); return false }
    if (u.kind === 'seen') SW.n = Math.max(0, SW.n - 1);
  }
  SW.items.unshift(u.x); return true;
}
