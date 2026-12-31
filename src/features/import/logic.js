// Importeren van Letterboxd: de export (ZIP of losse CSV-bestanden) inlezen. Elke kijkbeurt komt op de echte kijkdatum uit
// diary.csv, met het cijfer en de review van Letterboxd. Films die wel als gezien of beoordeeld staan maar niet in het dagboek,
// krijgen één kijkbeurt op de datum uit Letterboxd. Wat je zelf in Fillem invulde wint altijd: de import vult alleen aan (koppelen.js).
import { flags } from '../../flags.js';
import { LOKAAL } from '../../core/auth/local.js';
import { store, REVIEW_MAX } from '../../core/store/index.js';
import { binnenTijd } from '../../core/netwerk.js';
import { T, tmdb } from '../../core/tmdb/client.js';
import { META, keyBad, remember } from '../../core/tmdb/meta.js';
import { keyOf, byDate } from '../../core/films.js';
import { norm, toStep } from '../../core/format.js';
import { lijstTitels } from '../lijsten/titels.js';
import { isKapot, voegToe, zelfdeMoment, zoalsToen } from './koppelen.js';
import { onthoudImport, telHerkend } from './goud.js';

/** Het scheidingsteken: een komma, of een puntkomma of tab als iemand het bestand in Excel opnieuw bewaarde. */
const scheiding = text => { const kop = text.slice(0, (text + '\n').search(/[\r\n]/)); return [',', ';', '\t'].find(c => kop.includes(c)) || ',' };

/** CSV-tekst → lijst van objecten (kolomnaam → waarde). Kan aanhalingstekens en regeleinden in velden aan. */
export function parseCSV(text) {
  const rows = []; let row = [], f = '', q = false;
  text = String(text).replace(/^﻿/, ''); const tussen = scheiding(text);
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++ } else q = false } else f += c }
    else if (c === '"') q = true;
    else if (c === tussen) { row.push(f); f = '' }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = '' }
    else f += c
  }
  if (f || row.length) { row.push(f); rows.push(row) }
  const head = (rows.shift() || []).map(h => h.trim());
  return rows.filter(r => r.length > 1 || r[0]).map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

/** De tekst van een CSV-bestand. Letterboxd gebruikt UTF-8, maar Excel op Windows bewaart een gewone CSV in de oude Windows-codering: 'Amélie' werd dan 'Am\uFFFDlie',
 *  en kwam als eigen film in je lijst. Is het geen UTF-8, dan dus die. Tenzij er meer goede accenten in staan dan kapotte: dan is er alleen een teken beschadigd. */
function tekstUit(bytes) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes) } catch (e) { /* geen (hele) UTF-8 */ }
  const utf8 = new TextDecoder().decode(bytes), hoeveel = re => (utf8.match(re) || []).length;
  return hoeveel(/[\u0080-\uFFFC]/g) > hoeveel(/\uFFFD/g) ? utf8 : new TextDecoder('windows-1252').decode(bytes);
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
    out[name] = tekstUit(bytes);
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
    } else if (/\.csv$/i.test(f.name)) files[f.name.toLowerCase().replace(/[ -]?\(?\d+\)?(?=\.csv$)/, '')] = tekstUit(await f.arrayBuffer());   // 'diary 2.csv', 'diary (1).csv'
  }
  return files;
}

const TEKENS = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ' };
/** In een review op Letterboxd mag opmaak staan (html). Die gaat weg en een regeleinde wordt een echt regeleinde; '<3' blijft gewoon staan. */
export const zonderOpmaak = s => String(s || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>\s*/gi, '\n\n').replace(/<\/?(p|i|b|em|strong|a|blockquote)(\s[^>]*)?>/gi, '')
  .replace(/&(amp|lt|gt|quot|nbsp|#0?39);/g, (h, k) => TEKENS[k] || "'").replace(/\n{3,}/g, '\n\n').trim();

/** Een datum uit het bestand: 2024-03-01, of 1-3-2024 als Excel hem veranderde. Anders ''. */
function dagUit(v) {
  const s = String(v || '').trim(), m = /^(\d\d?)-(\d\d?)-(\d{4})$/.exec(s), dag = m ? [m[3], m[2].padStart(2, '0'), m[1].padStart(2, '0')].join('-') : s;
  return /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(dag) ? dag : '';
}

/** CSV-bestanden → films met kijkbeurten [{name, year, logs, rating, seen, wl}], of null als er niets bruikbaars in staat. */
export function collectFilms(files) {
  const get = n => files[n] ? parseCSV(files[n]) : [];
  const diary = get('diary.csv'), ratings = get('ratings.csv'), watched = get('watched.csv'), reviews = get('reviews.csv'), wl = get('watchlist.csv');
  if (!diary.length && !ratings.length && !watched.length && !wl.length) return null;
  const F = new Map(), K = r => (norm(r.Name) || r.Name) + '|' + (r.Year || '');   // norm is leeg bij een titel met alleen leestekens
  const film = r => { const k = K(r); let x = F.get(k); if (!x) { x = { name: String(r.Name || '').trim(), year: String(r.Year || '').trim(), logs: [], rating: null, seen: false, wl: 0 }; F.set(k, x) } return x };
  const stars = v => { const n = parseFloat(String(v || '').replace(',', '.')); return n > 0 ? toStep(n * 20) : null };
  const atOf = (v, i) => (Date.parse(dagUit(v) || '2000-01-01') || 0) + i;
  diary.forEach((r, i) => { if (r.Name) film(r).logs.push({ d: dagUit(r['Watched Date']) || dagUit(r.Date), r: stars(r.Rating), rev: '', at: atOf(r.Date, i) }) });   // onleesbare datum: gezien, dag onbekend
  // Eerst de reviews met een kijkdatum, en nooit twee op één kijkbeurt: dan was je er een kwijt. Een review zonder datum (los) hoort bij de laatste kijkbeurt
  // van vóór je hem schreef waar nog niets bij staat. Is die er niet, dan zag je hem op zijn laatst op de dag van de review. Afknippen alleen op wat de server
  // aankan, niet op de 1.000 tekens van het typveld.
  const metTekst = reviews.map((r, i) => ({ r, i, d: dagUit(r['Watched Date']), dag: dagUit(r.Date), rev: r.Name ? zonderOpmaak(r.Review).slice(0, REVIEW_MAX) : '' })).filter(v => v.rev);
  for (const { r, i, d, dag, rev } of [...metTekst.filter(v => v.d), ...metTekst.filter(v => !v.d)]) {
    const x = film(r), vrij = x.logs.filter(l => !l.rev);
    let l = d ? vrij.find(o => o.d === d) : vrij.filter(o => !dag || o.d <= dag).sort(byDate).at(-1);
    if (!l) x.logs.push(l = { d: d || dag, r: stars(r.Rating), at: atOf(r.Date, 1e6 + i), geenDagboek: !d });
    l.rev = rev; l.los = !d;
  }
  ratings.forEach(r => { if (!r.Name) return; const x = film(r); x.rating = stars(r.Rating); x.rd = dagUit(r.Date) });
  watched.forEach(r => { if (!r.Name) return; const x = film(r); x.seen = true; x.wd = dagUit(r.Date) });
  wl.forEach(r => { if (!r.Name) return; film(r).wl = Date.parse(dagUit(r.Date)) || Date.now() });
  let n = 0;
  for (const x of F.values()) {
    if (!x.logs.length && (x.seen || x.rating)) { const d = x.wd || x.rd || ''; x.logs.push({ d, r: x.rating, rev: '', at: atOf(d, 2e6 + n++), geenDagboek: true }) }
    if (x.logs.length && x.rating) { x.logs.sort(byDate); x.logs[x.logs.length - 1].r = x.rating }   // je huidige cijfer op Letterboxd
  }
  const uit = [...F.values()].filter(x => x.name);
  return uit.length ? uit : null;
}

/** tegelijk: zoekopdrachten tegelijk (via de server precies één bundel van 20: zo min mogelijk aanroepen); pogingen/wacht/maxWacht:
 *  bij een tijdelijke fout (druk, even geen netwerk, de app even op de achtergrond) opnieuw na 1, 2, 4, 8, 15, 15 en 15 s, samen
 *  ongeveer een minuut; deel: zoveel films per keer zoeken en bewaren; ophalen: zo lang wachten op nieuws van je andere toestellen. */
export const IMPORT = { tegelijk: 20, pogingen: 8, wacht: 1000, maxWacht: 15000, deel: 300, ophalen: 8000 };
const slaap = ms => new Promise(r => setTimeout(r, ms));
/** Ook na een minuut geen verbinding met de filmdatabase: de import pauzeert. Zo wordt een film nooit een eigen film
 *  (zonder poster) alleen omdat het netwerk even weg was. */
const onderbroken = (extra = {}) => Object.assign(new Error('onderbroken'), { onderbroken: true, ...extra });

async function zoek(params, stop) {
  for (let poging = 1; ; poging++) {
    if (stop.nu || stop.weg()) throw onderbroken();
    try {
      // via de server: de ophaaldatum bij TMDB (_at) ook op elke film, zodat de 6-maandenregel daar telt (cache tot 30 dagen)
      const j = await tmdb('/search/movie', params), r = j.results || [];
      if (j._at) for (const m of r) m._at = j._at;
      return r;
    }
    catch (e) {
      if (e.uit) { stop.nu = true; throw onderbroken() }   // de noodknop ging net om (zie importeer)
      if (e.auth || !e.tijdelijk) throw e;
      // offline (volgens het toestel): na 3 pogingen al pauzeren; de import gaat vanzelf verder als het weer online is
      if (poging >= IMPORT.pogingen || (poging >= 3 && navigator.onLine === false)) { stop.nu = true; throw onderbroken() }
      if (stop.wacht) stop.wacht();
      await slaap(Math.min(IMPORT.maxWacht, IMPORT.wacht * 2 ** (poging - 1)));
    }
  }
}

/** De film bij TMDB: liefst precies deze titel in dit jaar. Letterboxd en TMDB schelen soms een jaar, dus dan dezelfde titel een jaar
 *  eerder of later. Pas daarna wat TMDB in dit jaar het beste vindt passen. */
async function zoekFilm({ name, year }, stop) {
  const q = { query: name, include_adult: 'false' }, n = norm(name), zelfde = l => n && l.find(m => norm(m.title) === n || norm(m.original_title) === n);
  const ditJaar = year ? await zoek({ ...q, primary_release_year: year }, stop) : [], raak = zelfde(ditJaar); if (raak) return raak;
  const rond = (await zoek(q, stop)).filter(m => !year || Math.abs(+(m.release_date || '0').slice(0, 4) - +year) <= 1);
  return zelfde(rond) || ditJaar[0] || rond[0];
}

/**
 * Zoek bij elke film het TMDB-id (zonder TMDB: geen id, dan wordt het een eigen film). onStep() na elke film. Een tijdelijke fout wordt
 * eerst opnieuw geprobeerd (onWacht() bij elke nieuwe poging); lukt het een minuut lang niet, dan gooit dit {onderbroken}
 * (zie importeer). Een film die al gekoppeld was (vóór een pauze), wordt niet nog eens gezocht. weg(): de import hoeft niet meer.
 */
export async function matchFilms(list, onStep, onWacht, weg = () => false) {
  const useT = T.key && !T.bad, stop = { nu: false, wacht: onWacht, weg };
  const match = async x => {
    if (x.id !== undefined) { onStep(); return }
    let id = null;
    if (useT && !T.bad) {
      try {
        const m = await zoekFilm(x, stop);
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

const wie = () => store.status().gebruiker;
/** Een import: de films uit het bestand, voor wie, hoeveel er al bewaard zijn en wat elk deel opleverde (zo gaat hij na een pauze verder).
 *  begin: hoe het was toen je het bestand koos (store.wisMerk); stop: hij hoeft niet meer (uitgelogd of alles gewist, zie actions.js). */
export const nieuweImport = (list, begin = store.wisMerk()) => ({ list, begin, voor: wie(), klaar: 0, delen: [], eigen: null, stop: false });

/** Met een account haalt een import eerst op wat er op de server staat. Anders zag hij niet dat een film er al was: elke kijkbeurt kwam er dubbel bij, en je
 *  hartjes waren weg. Op een nieuw toestel (of na opnieuw installeren) wachten we tot je films er zijn. Stonden ze hier al, dan deed je misschien net dezelfde
 *  import op een ander toestel: ook dat halen we eerst op, maar een trage server houdt je dan niet tegen. */
async function eerstJeFilms() {
  const binnen = () => wie() === LOKAAL.id || !!store.status().laatsteSync, stond = binnen(), ronde = store.syncNu();
  await (stond ? binnenTijd(ronde, IMPORT.ophalen) : ronde);
  if (!binnen()) throw onderbroken({ films: true });   // niet de filmdatabase, maar je eigen films
}

/**
 * Zoeken en bewaren, deel voor deel (een film zonder TMDB-id wordt een eigen film); geeft de samenvatting voor het scherm.
 * onStep() na elke film, onWacht() als een zoekopdracht opnieuw moet (even geen verbinding).
 * Gooit {onderbroken} als er ook na een minuut geen verbinding is (met films: true als het ophalen van je eigen films niet lukte): wat bewaard is, blijft staan en importeer(imp) gaat later
 * verder waar hij was. Wordt de app halverwege gesloten, dan staat wat al bewaard was gewoon in je films, en nog eens
 * importeren voegt de rest toe (geen dubbele kijkbeurten, geen tweede eigen film). Gooit ook als bewaren mislukt.
 * → null als de import gestopt is, je intussen ergens anders alles wiste of er iemand anders is ingelogd: dan wordt er niets meer bewaard.
 */
export async function importeer(imp, onStep, onWacht) {
  const weg = () => imp.stop || wie() !== imp.voor || store.gewistNa(imp.begin);
  await eerstJeFilms(); if (weg()) return null;
  imp.eigen = imp.eigen || eigenFilms();
  while (imp.klaar < imp.list.length) {
    if (flags.tmdbUit) throw onderbroken();   // noodknop: wachten, geen eigen films maken van wat we nu niet kunnen opzoeken
    const deel = imp.list.slice(imp.klaar, imp.klaar + IMPORT.deel);
    try { await matchFilms(deel, onStep, onWacht, weg) } catch (e) { if (!weg()) throw e }
    const uit = weg() ? null : await bewaarDeel(deel, imp.eigen, weg); if (!uit) return null;
    imp.delen.push(uit);
    imp.klaar += deel.length;
  }
  if (weg()) return null;   // anders kwam het aantal bij iemand anders terecht
  const uit = samenvatting(imp.list, imp.delen); return { ...uit, goud: await onthoudImport(uit.herkend) };
}

/** Eigen films die er al waren, per titel; een titel met een kapot teken ook onder hoe hij toen gelezen werd. */
function eigenFilms() {
  const m = new Map(), erbij = (k, id) => m.set(k, [...(m.get(k) || []), id]);
  for (const d of store.films.all()) if (d.custom) { erbij(norm(d.t), d.id); if (d.t.includes('\uFFFD')) erbij(zoalsToen(d.t), d.id) }
  return m;
}
/** Welke eigen film (ids: die met deze titel) is film x uit het bestand? Eerst die van een eerdere import, te herkennen aan het moment (at) van een kijkbeurt of
 *  van de kijklijst. Dat telt ook als TMDB hem intussen wel kent: anders stond hij er twee keer. Anders de enige met deze titel, als TMDB hem niet kent. */
function eigenVan(x, ids = []) {
  const zelfde = ids.length > 1 ? (a, b) => a === b : zelfdeMoment;
  const eerder = ids.find(id => { const d = store.films.get(keyOf(id)); return d && (d.logs.some(o => x.logs.some(l => zelfde(o.at, l.at))) || (x.wl && d.watchAt === x.wl)) });
  if (x.id == null) return eerder ?? (ids.length === 1 ? ids[0] : undefined);
  return store.films.has(keyOf(x.id)) ? undefined : eerder;
}

/** De titel van een eigen film staat ook in de lijsten waar hij in zit: daar lezen je vrienden hem. Is hij net hersteld, dan daar ook. */
async function ookInLijsten(docs) {
  const eigen = new Map(docs.filter(d => d.custom).map(d => [String(d.id), d])), ls = eigen.size ? lijstTitels(store.lists.all(), eigen) : []; if (!ls.length) return;
  ls.forEach(L => { L.upd = Date.now() }); await store.lists.putMany(ls);
}

/** Een deel bewaren. Opbouwen gebeurt pas als het bewaren aan de beurt is, dus met de nieuwste stand (de sync kan net iets binnengehaald hebben).
 *  Alleen wat echt verandert: anders ging bij nog eens importeren alles opnieuw naar de server, en naar je andere toestellen. */
async function bewaarDeel(list, eigen, weg) {
  let docs = null, own = 0;
  await store.films.putMany(() => {
    if (weg()) return [];
    const out = new Map(), hersteld = new Set();
    for (const x of list) {
      const custom = x.id == null; if (custom) own++;
      const naam = String(x.name).slice(0, 300);
      x.id = eigenVan(x, eigen.get(norm(naam)) || eigen.get(zoalsToen(naam))) ?? x.id ?? eigenId();
      const key = keyOf(x.id); let d = out.get(key);
      if (!d) { const er = store.films.get(key); d = er ? store.films.kopie(er) : { key, id: x.id, t: naam, custom, rating: null, watch: false, logs: [] }; out.set(key, d) }
      if (isKapot(d.t, naam)) { d.t = naam; hersteld.add(d) }
      voegToe(d, x);
    }
    docs = [...out.values()].filter(d => d.logs.length || d.watch);
    const anders = docs.filter(d => hersteld.has(d) || store.films.anders(d)); anders.forEach(d => { d.upd = Date.now() });
    return anders;
  });
  if (!docs) return null;
  await ookInLijsten(docs); store.askPersist();
  // gezien: alleen wat het bestand zelf als gezien noemt, niet wat je in Fillem al gezien had en daar op je kijklijst staat
  return { gezien: list.filter(x => x.logs.length).map(x => keyOf(x.id)), kijk: docs.filter(d => d.watch).map(d => d.key), own };
}

/** Samenvatting voor het scherm (over alle delen; een film die in twee delen zat, telt één keer). herkend: gezien en bij TMDB gevonden, voor de gouden stoel. */
function samenvatting(list, delen) {
  const lg = list.flatMap(x => x.logs), dag = lg.map(l => l.d).filter(Boolean).sort();
  const gezien = new Set(delen.flatMap(d => d.gezien)), kijk = new Set(delen.flatMap(d => d.kijk).filter(k => store.films.get(k)?.watch));
  return {
    films: gezien.size, herkend: telHerkend(gezien), logs: lg.length, from: (dag[0] || '').slice(0, 4), to: (dag[dag.length - 1] || '').slice(0, 4),
    revs: list.reduce((s, x) => s + x.logs.filter(l => l.rev).length, 0), watch: kijk.size, own: delen.reduce((s, d) => s + d.own, 0)
  };
}
