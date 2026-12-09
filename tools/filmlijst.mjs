// Maakt public/films.json: de 120.000 populairste films (TMDB-id + originele titel) uit het dagelijkse
// exportbestand van TMDB (https://developer.themoviedb.org/docs/daily-id-exports, geen sleutel nodig).
// Het bestand krijgt een datum mee; de app gebruikt het na 180 dagen niet meer (core/tmdb/bewaar.js).
//
//   npm run filmlijst                 altijd opnieuw maken (GitHub Actions doet dit elke maand)
//   node tools/filmlijst.mjs --als-nodig   alleen als het bestand ontbreekt of ouder is dan 30 dagen
//                                          (draait vanzelf vóór npm run dev / telefoon / build)
// Lukt downloaden niet, dan blijft het oude bestand staan (met --als-nodig: alleen een waarschuwing).
import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';

const DOEL = new URL('../public/films.json', import.meta.url);
export const AANTAL = 120000;
export const OPNIEUW_NA_DAGEN = 30;

/** Datum van een exportbestand → {naam: 'MM_DD_YYYY', datum: 'YYYY-MM-DD'} (UTC). */
export function exportNaam(d) {
  const p = n => String(n).padStart(2, '0'), j = d.getUTCFullYear(), m = p(d.getUTCMonth() + 1), dag = p(d.getUTCDate());
  return { naam: `${m}_${dag}_${j}`, datum: `${j}-${m}-${dag}` };
}

/** Regels van het exportbestand (één JSON-object per regel) → [[id, titel]], populairste eerst, zonder adult/video. */
export function maakLijst(tekst, aantal = AANTAL) {
  const films = [];
  for (const regel of tekst.split('\n')) {
    if (!regel.trim()) continue;
    let x; try { x = JSON.parse(regel) } catch (e) { continue }
    if (x.adult || x.video || !Number.isInteger(x.id) || !x.original_title) continue;
    films.push([x.id, String(x.original_title).slice(0, 300), +x.popularity || 0]);
  }
  films.sort((a, b) => b[2] - a[2] || a[0] - b[0]);
  return films.slice(0, aantal).map(([id, t]) => [id, t]);
}

/** Datum ('YYYY-MM-DD') van het huidige bestand, of null (ontbreekt, oud formaat zonder datum, kapot). */
export function huidigeDatum(pad = DOEL) {
  try { const j = JSON.parse(readFileSync(pad, 'utf8')); return typeof j.datum === 'string' ? j.datum : null } catch (e) { return null }
}

async function download() {
  // vandaag (na 08:00 UTC klaar), anders de dagen ervoor
  for (let terug = 0; terug < 4; terug++) {
    const { naam, datum } = exportNaam(new Date(Date.now() - terug * 864e5));
    const r = await fetch(`https://files.tmdb.org/p/exports/movie_ids_${naam}.json.gz`);
    if (r.ok) return { datum, tekst: gunzipSync(Buffer.from(await r.arrayBuffer())).toString('utf8') };
  }
  throw new Error('geen exportbestand van TMDB gevonden (laatste 4 dagen)');
}

async function main() {
  const alsNodig = process.argv.includes('--als-nodig');
  if (alsNodig) {
    const d = huidigeDatum();
    if (d && (Date.now() - Date.parse(d)) / 864e5 < OPNIEUW_NA_DAGEN) return;
  }
  try {
    const { datum, tekst } = await download();
    const films = maakLijst(tekst);
    if (films.length < 10000) throw new Error(`maar ${films.length} films: exportbestand lijkt niet te kloppen`);
    const tmp = new URL('../public/films.json.tmp', import.meta.url);
    writeFileSync(tmp, JSON.stringify({ datum, bron: 'TMDB daily ID export', films }));
    renameSync(tmp, DOEL);   // pas vervangen als het nieuwe bestand helemaal klaar is
    console.log(`films.json: ${films.length} films, datum ${datum}`);
  } catch (e) {
    console.warn(`films.json niet ververst: ${e.message}`);
    if (!alsNodig) process.exit(1);   // in GitHub Actions: workflow faalt → je krijgt een e-mail
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) main();
