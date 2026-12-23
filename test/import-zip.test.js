// De ZIP die je van Letterboxd krijgt (features/import/logic.js): hier echt ingepakt met zlib, van zip-bestand tot films in de app. De inhoud is verzonnen.
import './hulp/browser.js';
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync, crc32 } from 'node:zlib';

globalThis.fetch = async u => { throw new Error('netwerk staat dicht: ' + u) };
const { store } = await import('../src/core/store/index.js');
const { unzipCsv, readFiles, collectFilms, importeer, nieuweImport } = await import('../src/features/import/logic.js');

/** Een zip-bestand maken. inpakken: gewoon (deflate) of niet; commentaar: tekst achteraan het bestand. → ArrayBuffer */
function zip(bestanden, { inpakken = true, commentaar = '' } = {}) {
  const u16 = n => { const b = Buffer.alloc(2); b.writeUInt16LE(n); return b }, u32 = n => { const b = Buffer.alloc(4); b.writeUInt32LE(n >>> 0); return b };
  const delen = [], lijst = []; let plek = 0;
  for (const [naam, tekst] of Object.entries(bestanden)) {
    const n = Buffer.from(naam), ruw = Buffer.from(tekst), data = inpakken ? deflateRawSync(ruw) : ruw;
    const kop = Buffer.concat([u16(20), u16(0x800), u16(inpakken ? 8 : 0), u16(0), u16(0), u32(crc32(ruw)), u32(data.length), u32(ruw.length), u16(n.length), u16(0)]);
    lijst.push(Buffer.concat([u32(0x02014b50), u16(20), kop, u16(0), u16(0), u16(0), u32(0), u32(plek), n]));
    const stuk = Buffer.concat([u32(0x04034b50), kop, n, data]); delen.push(stuk); plek += stuk.length;
  }
  const mid = Buffer.concat(lijst), slot = Buffer.from(commentaar);
  const b = Buffer.concat([...delen, mid, u32(0x06054b50), u16(0), u16(0), u16(lijst.length), u16(lijst.length), u32(mid.length), u32(plek), u16(slot.length), slot]);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
}
const EXPORT = {
  'profile.csv': 'Date Joined,Username\n2020-01-01,proef\n',
  'diary.csv': 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n2024-02-02,Dagboekfilm,2001,x,4.5,,,2024-02-01\n',
  'ratings.csv': 'Date,Name,Year,Letterboxd URI,Rating\n2024-02-02,Dagboekfilm,2001,x,4.5\n2023-01-01,Alleen cijfer,1999,x,3\n',
  'watched.csv': 'Date,Name,Year,Letterboxd URI\n2024-02-02,Dagboekfilm,2001,x\n2023-01-01,Alleen cijfer,1999,x\n2022-05-05,Alleen gezien,1980,x\n',
  'watchlist.csv': 'Date,Name,Year,Letterboxd URI\n2022-01-01,Op de lijst,2020,x\n',
  'lists/watched.csv': 'Date,Name,Year\n2024-01-01,Staat in een lijst,2000\n', 'deleted/diary.csv': 'Date,Name,Year\n2024-01-01,Weggehaald,2000\n',
  'likes/films.csv': 'Date,Name\n2024-01-01,Leuk\n', 'foto.jpg': 'geen csv'
};
const bestand = (buf, naam = 'letterboxd-proef-2024-03-01.zip') => ({ name: naam, type: 'application/zip', arrayBuffer: async () => buf });
before(() => store.init());

test('de zip lezen: ingepakt, niet ingepakt en met commentaar erachter; lijsten, likes en weggehaalde films tellen niet mee', async () => {
  for (const opties of [{}, { inpakken: false }, { commentaar: 'gemaakt door Letterboxd' }]) {
    const f = await readFiles([bestand(zip(EXPORT, opties))]);
    assert.deepEqual(Object.keys(f).sort(), ['diary.csv', 'profile.csv', 'ratings.csv', 'watched.csv', 'watchlist.csv']);
    assert.equal(f['diary.csv'], EXPORT['diary.csv']); assert.equal(f['watched.csv'], EXPORT['watched.csv'], 'niet die uit lists/');
  }
});

test('geen zip, of een download die halverwege stopte: een duidelijke fout in plaats van een halve import', async () => {
  const goed = Buffer.from(zip(EXPORT)), los = b => b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
  for (const [wat, buf] of [['leeg', new ArrayBuffer(0)], ['kort', new ArrayBuffer(10)], ['iets anders', los(Buffer.from('x'.repeat(500)))], ['afgekapt', los(goed.subarray(0, goed.length - 30))]]) await assert.rejects(unzipCsv(buf), /zip/, wat);
  const stuk = Buffer.from(goed); stuk.fill(255, 60, 140); await assert.rejects(unzipCsv(los(stuk)), undefined, 'inhoud kapot');
});

test('van zip tot films: gezien, beoordeeld en de kijklijst komen allemaal goed terecht', async () => {
  const lijst = collectFilms(await readFiles([bestand(zip(EXPORT))])); lijst.forEach(x => { x.id = null });   // niet zoeken: alles wordt een eigen film
  const uit = await importeer(nieuweImport(lijst), () => {});
  assert.deepEqual([uit.films, uit.logs, uit.watch, uit.own], [3, 3, 1, 4]);
  assert.deepEqual(store.films.all().map(d => [d.t, d.rating, d.watch, d.logs.map(l => l.d + ' ' + l.r).join()]).sort(), [
    ['Alleen cijfer', 60, false, '2023-01-01 60'], ['Alleen gezien', null, false, '2022-05-05 null'], ['Dagboekfilm', 90, false, '2024-02-01 90'], ['Op de lijst', null, true, '']]);
});
