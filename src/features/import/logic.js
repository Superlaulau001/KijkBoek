// Overstappen van Letterboxd: de export (ZIP of losse CSV-bestanden) inlezen. Elke kijkbeurt komt op de
// echte kijkdatum uit diary.csv, met het cijfer, de review en 'herkeken' zoals op Letterboxd. Films die
// wel als gezien of beoordeeld staan maar niet in het dagboek, krijgen één kijkbeurt op de datum uit Letterboxd.
import { store, REVIEW_MAX } from '../../core/store/index.js';
import { T, tmdb } from '../../core/tmdb/client.js';
import { META, keyBad, remember } from '../../core/tmdb/meta.js';
import { keyOf, byDate, recompute } from '../../core/films.js';
import { norm, toStep } from '../../core/format.js';

/** CSV-tekst → lijst van objecten (kolomnaam → waarde). Kan aanhalingstekens en regeleinden in velden aan. */
export function parseCSV(text) {
  const rows = []; let row = [], f = '', q = false;
  text = String(text).replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++ } else q = false } else f += c }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = '' }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = '' }
    else f += c
  }
  if (f || row.length) { row.push(f); rows.push(row) }
  const head = (rows.shift() || []).map(h => h.trim());
  return rows.filter(r => r.length > 1 || r[0]).map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

/** Alle CSV-bestanden uit een ZIP (ArrayBuffer) → {naam: tekst}. Gooit Error('zip') of Error('inflate'). */
export async function unzipCsv(buf) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf), out = {};
  let e = u8.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('zip');
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
  for (let k = 0; k < n; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const meth = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
    const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl)); p += 46 + nl + xl + cl;
    if (!/\.csv$/i.test(name)) continue;
    const ln = dv.getUint16(lo + 26, true), lx = dv.getUint16(lo + 28, true), st = lo + 30 + ln + lx, data = u8.subarray(st, st + csize);
    let bytes;
    if (meth === 0) bytes = data;
    else if (meth === 8) {
      if (typeof DecompressionStream !== 'function') throw new Error('inflate');
      bytes = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())
    }
    else continue;
    out[name] = new TextDecoder().decode(bytes);
  }
  return out;
}

/** Gekozen bestanden → {bestandsnaam: csv-tekst}. Lijsten, likes en verwijderde items worden overgeslagen. */
export async function readFiles(fileList) {
  const files = {};
  for (const f of fileList) {
    if (/\.zip$/i.test(f.name) || f.type.includes('zip')) {
      const all = await unzipCsv(await f.arrayBuffer());
      for (const n in all) { const parts = n.split('/'), base = parts.pop().toLowerCase(); if (parts.some(x => /^(lists|likes|deleted|orphaned)$/i.test(x))) continue; files[base] = all[n] }
    } else if (/\.csv$/i.test(f.name)) files[f.name.toLowerCase().replace(/ ?\(\d+\)(?=\.csv$)/, '')] = await f.text();
  }
  return files;
}

/** CSV-bestanden → films met kijkbeurten [{name, year, logs, rating, seen, wl}], of null als er niets bruikbaars in staat. */
export function collectFilms(files) {
  const get = n => files[n] ? parseCSV(files[n]) : [];
  const diary = get('diary.csv'), ratings = get('ratings.csv'), watched = get('watched.csv'), reviews = get('reviews.csv'), wl = get('watchlist.csv');
  if (!diary.length && !ratings.length && !watched.length && !wl.length) return null;
  const F = new Map(), K = r => norm(r.Name) + '|' + (r.Year || '');
  const film = r => { const k = K(r); let x = F.get(k); if (!x) { x = { name: String(r.Name || '').trim(), year: String(r.Year || '').trim(), logs: [], rating: null, seen: false, wl: 0 }; F.set(k, x) } return x };
  const stars = v => { const n = parseFloat(String(v || '').replace(',', '.')); return n > 0 ? toStep(n * 20) : null };
  const okD = v => /^\d{4}-\d\d-\d\d$/.test(String(v || '').trim()) ? String(v).trim() : '';
  const atOf = (v, i) => (Date.parse(okD(v) || '2000-01-01') || 0) + i;
  diary.forEach((r, i) => { if (!r.Name) return; const d = okD(r['Watched Date']) || okD(r.Date); if (!d) return; film(r).logs.push({ d, r: stars(r.Rating), rev: '', at: atOf(r.Date, i) }) });
  reviews.forEach((r, i) => {
    if (!r.Name) return; const x = film(r), d = okD(r['Watched Date']), txt = String(r.Review || '').trim(); if (!txt) return;
    let l = d ? x.logs.find(o => o.d === d && !o.rev) : null;
    if (!l && !d && x.logs.length) l = [...x.logs].sort(byDate)[x.logs.length - 1];
    if (!l) { const dd = d || okD(r.Date); if (!dd) return; l = { d: dd, r: stars(r.Rating), rev: '', at: atOf(r.Date, 1e6 + i) }; x.logs.push(l) }
    l.rev = txt.slice(0, REVIEW_MAX)   // het typveld houdt 1.000 tekens aan, maar een import mag niets afknippen
  });
  ratings.forEach(r => { if (!r.Name) return; const x = film(r); x.rating = stars(r.Rating); x.rd = okD(r.Date) });
  watched.forEach(r => { if (!r.Name) return; const x = film(r); x.seen = true; x.wd = okD(r.Date) });
  wl.forEach(r => { if (!r.Name) return; film(r).wl = Date.parse(okD(r.Date)) || Date.now() });
  let n = 0;
  for (const x of F.values()) {
    if (!x.logs.length && (x.seen || x.rating)) { const d = x.wd || x.rd; if (d) x.logs.push({ d, r: x.rating, rev: '', at: atOf(d, 2e6 + n++) }) }
    if (x.logs.length && x.rating) { x.logs.sort(byDate); x.logs[x.logs.length - 1].r = x.rating }   // je huidige cijfer op Letterboxd
  }
  return [...F.values()].filter(x => x.name);
}

/** tegelijk: zoekopdrachten tegelijk (via de server precies één bundel van 20: zo min mogelijk aanroepen); pogingen/wacht/maxWacht:
 *  bij een tijdelijke fout (druk, even geen netwerk, de app even op de achtergrond) opnieuw na 1, 2, 4, 8, 15, 15 en 15 s, samen
 *  ongeveer een minuut; deel: zoveel films per keer zoeken en bewaren. */
export const IMPORT = { tegelijk: 20, pogingen: 8, wacht: 1000, maxWacht: 15000, deel: 300 };
const slaap = ms => new Promise(r => setTimeout(r, ms));
/** Ook na een minuut geen verbinding met de filmdatabase: de import pauzeert. Zo wordt een film nooit een eigen film
 *  (zonder poster) alleen omdat het netwerk even weg was. */
const onderbroken = () => Object.assign(new Error('onderbroken'), { onderbroken: true });

async function zoek(params, stop) {
  for (let poging = 1; ; poging++) {
    if (stop.nu) throw onderbroken();
    try {
      // via de server: de ophaaldatum bij TMDB (_at) ook op elke film, zodat de 6-maandenregel daar telt (cache tot 30 dagen)
      const j = await tmdb('/search/movie', params), r = j.results || [];
      if (j._at) for (const m of r) m._at = j._at;
      return r;
    }
    catch (e) {
      if (e.auth || !e.tijdelijk) throw e;
      // offline (volgens het toestel): na 3 pogingen al pauzeren; de import gaat vanzelf verder als het weer online is
      if (poging >= IMPORT.pogingen || (poging >= 3 && navigator.onLine === false)) { stop.nu = true; throw onderbroken() }
      if (stop.wacht) stop.wacht();
      await slaap(Math.min(IMPORT.maxWacht, IMPORT.wacht * 2 ** (poging - 1)));
    }
  }
}

/**
 * Zoek bij elke film het TMDB-id (zonder TMDB: geen id, dan wordt het een eigen film). onStep() na elke film. Een tijdelijke fout wordt
 * eerst opnieuw geprobeerd (onWacht() bij elke nieuwe poging); lukt het een minuut lang niet, dan gooit dit {onderbroken}
 * (zie importeer). Een film die al gekoppeld was (vóór een pauze), wordt niet nog eens gezocht.
 */
export async function matchFilms(list, onStep, onWacht) {
  const useT = T.key && !T.bad, stop = { nu: false, wacht: onWacht };
  const match = async x => {
    if (x.id !== undefined) { onStep(); return }
    let id = null;
    if (useT && !T.bad) {
      try {
        const q = { query: x.name, include_adult: 'false' };
        let r = x.year ? await zoek({ ...q, primary_release_year: x.year }, stop) : [];
        if (!r.length) r = (await zoek(q, stop)).filter(m => !x.year || Math.abs(+(m.release_date || '0').slice(0, 4) - +x.year) <= 1);
        const m = r.find(m => norm(m.title) === norm(x.name) || norm(m.original_title) === norm(x.name)) || r[0];
        if (m) { id = m.id; if (!META.has(m.id)) remember(m) }
      } catch (e) { if (e.onderbroken) throw e; if (e.auth) keyBad() }
    }
    if (stop.nu) return;   // een ander zoekwerk gaf het al op: deze film komt na de pauze
    x.id = id; onStep();
  };
  let qi = 0;
  await Promise.all(Array.from({ length: useT ? IMPORT.tegelijk : 1 }, async () => { while (qi < list.length && !stop.nu) await match(list[qi++]) }));
}

let laatsteEigen = 0;
const eigenId = () => (laatsteEigen = Math.max(Date.now(), laatsteEigen + 1));   // uniek, ook over meerdere delen heen

/** Een import: de films uit het bestand, hoeveel er al bewaard zijn en wat elk deel opleverde (zo gaat hij na een pauze verder). */
export const nieuweImport = list => ({ list, klaar: 0, delen: [], eigen: null });

/**
 * Zoeken en bewaren, deel voor deel (een film zonder TMDB-id wordt een eigen film); geeft de samenvatting voor het scherm.
 * onStep() na elke film, onWacht() als een zoekopdracht opnieuw moet (even geen verbinding).
 * Gooit {onderbroken} als er ook na een minuut geen verbinding is: wat bewaard is, blijft staan en importeer(imp) gaat later
 * verder waar hij was. Wordt de app halverwege gesloten, dan staat wat al bewaard was gewoon in je films, en nog eens
 * importeren voegt de rest toe (geen dubbele kijkbeurten, geen tweede eigen film). Gooit ook als bewaren mislukt.
 */
export async function importeer(imp, onStep, onWacht) {
  imp.eigen = imp.eigen || eigenFilms();
  while (imp.klaar < imp.list.length) {
    const deel = imp.list.slice(imp.klaar, imp.klaar + IMPORT.deel);
    await matchFilms(deel, onStep, onWacht);
    imp.delen.push(await bewaarDeel(deel, imp.eigen));
    imp.klaar += deel.length;
  }
  return samenvatting(imp.list, imp.delen);
}

/** Eigen films die er al waren, op titel; een titel die twee keer voorkomt telt niet (dan weten we niet welke). */
function eigenFilms() {
  const m = new Map();
  for (const d of store.films.all()) if (d.custom) { const k = norm(d.t); m.set(k, m.has(k) ? null : d.id) }
  return m;
}

async function bewaarDeel(list, eigen) {
  const out = new Map(); let own = 0;
  for (const x of list) {
    const custom = x.id == null; if (custom) { own++; x.id = eigen.get(norm(x.name)) ?? eigenId() }
    const key = keyOf(x.id);
    let d = out.get(key);
    if (!d) { const ex = store.films.get(key); d = ex ? JSON.parse(JSON.stringify(ex)) : { key, id: x.id, t: String(x.name).slice(0, 300), custom, rating: null, watch: false, logs: [] }; out.set(key, d) }
    // een review uit de import is altijd eerst privé (fase 2, S4), ook als hij een openbare review vervangt
    for (const l of x.logs) { const same = d.logs.find(o => o.d === l.d); if (same) { if (l.r) same.r = l.r; if (l.rev && l.rev !== same.rev) { same.rev = l.rev; same.openbaar = false } } else d.logs.push({ d: l.d, r: l.r, rev: l.rev, at: l.at }) }
    if (d.logs.length) { d.watch = false; delete d.watchAt } else if (x.wl) { d.watch = true; d.watchAt = d.watchAt || x.wl }
    recompute(d); d.upd = Date.now();
  }
  const docs = [...out.values()].filter(d => d.logs.length || d.watch);
  await store.films.putMany(docs); store.askPersist();
  return { gezien: docs.filter(d => d.logs.length).map(d => d.key), kijk: docs.filter(d => d.watch).map(d => d.key), own };
}

/** Samenvatting voor het scherm (over alle delen; een film die in twee delen zat, telt één keer). */
function samenvatting(list, delen) {
  const lg = list.flatMap(x => x.logs).map(l => l.d).sort();
  const gezien = new Set(delen.flatMap(d => d.gezien)), kijk = new Set(delen.flatMap(d => d.kijk).filter(k => !gezien.has(k)));
  return {
    films: gezien.size, logs: lg.length, from: (lg[0] || '').slice(0, 4), to: (lg[lg.length - 1] || '').slice(0, 4),
    revs: list.reduce((s, x) => s + x.logs.filter(l => l.rev).length, 0), watch: kijk.size, own: delen.reduce((s, d) => s + d.own, 0)
  };
}
