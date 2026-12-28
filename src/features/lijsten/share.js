// Je lijst delen: een plaatje (1080×1920, voor een verhaal) dat eruitziet als de pagina van je lijst: de naam groot, hoeveel films, en de posters op volgorde.
// Hoe minder films, hoe groter de posters. Het doek en het deelmenu: ui/deelkaart.js.
import { cssVar } from '../../core/dom.js';
import { t } from '../../core/i18n/index.js';
import { posterBitmap } from '../../core/tmdb/images.js';
import { META } from '../../core/tmdb/meta.js';
import { toast } from '../../core/toast.js';
import { deelDoek, nieuwDoek, wrapText, H, W } from '../../ui/deelkaart.js';
import { rooster } from './rooster.js';

const RAND = 80, BREED = W - 2 * RAND, BOVEN = 130, ONDER = H - 200, GAT = 20;   // onder de posters staat de naam van de app

/** Een woord dat te lang is voor een hele regel, in stukken die wel passen. */
function stukken(x, woord, breed) {
  const uit = ['']; for (const l of woord) { if (uit.at(-1) && x.measureText(uit.at(-1) + l).width > breed) uit.push(''); uit[uit.length - 1] += l } return uit;
}
/** De naam zo groot als past, op regels die ongeveer even lang zijn. x = het doek, kop(maat) = de letter. → {maat, regels} */
export function naamOpMaat(x, naam, kop, breed) {
  const past = w => x.measureText(w).width <= breed, woorden = String(naam).trim().split(/\s+/); let maat = 0, tekst = woorden.join(' '), n = 0;
  for (const [m, hooguit] of [[150, 1], [130, 2], [112, 3], [98, 3], [84, 4], [70, 5], [58, 6]]) {
    maat = m; x.font = kop(m); n = wrapText(x, tekst, breed, 9).length; if (n <= hooguit && woorden.every(past)) break;
  }
  if (!woorden.every(past)) { tekst = woorden.flatMap(w => stukken(x, w, breed)).join(' '); n = wrapText(x, tekst, breed, 9).length }
  let laag = breed / 2, hoog = breed; for (let i = 0; i < 9; i++) { const midden = (laag + hoog) / 2; if (wrapText(x, tekst, midden, 9).length <= n) hoog = midden; else laag = midden }
  return { maat, regels: wrapText(x, tekst, hoog, 9) };
}
/** Een poster die het hele vak vult, met een randje; wat te breed of te hoog is valt eraf. */
function poster(x, img, l, b, br, h) {
  const s = Math.max(br / img.width, h / img.height), w = img.width * s, hh = img.height * s, vorm = () => { x.beginPath(); x.roundRect(l, b, br, h, br * .06) };
  x.save(); vorm(); x.clip(); x.drawImage(img, l + (br - w) / 2, b + (h - hh) / 2, w, hh); x.restore();
  vorm(); x.lineWidth = 2; x.strokeStyle = cssVar('--poster-rand'); x.stroke();
}

/** naam en aantal van de lijst; films = de ids in de volgorde van de lijst. */
export async function deelLijst({ naam, aantal, films }) {
  toast(t('lijsten.deelMaken'));
  const doek = nieuwDoek(), { x, K, kop, gewoon } = doek, { maat, regels } = naamOpMaat(x, naam, kop, BREED), kopHoog = regels.length * maat * 1.1 + 118;
  const paden = films.map(id => META.get(id)?.p).filter(Boolean), { max } = rooster(paden.length, BREED, ONDER - BOVEN - kopHoog, GAT);
  const imgs = (await Promise.all(paden.slice(0, max).map(p => posterBitmap(p, 'w500')))).filter(Boolean), { kolommen, breed, hoog } = rooster(imgs.length, BREED, ONDER - BOVEN - kopHoog, GAT);
  let y = Math.max(BOVEN, (ONDER - kopHoog - hoog) / 2);   // weinig films: het geheel in het midden
  x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.fillStyle = K('tekst'); x.font = kop(maat);
  for (const r of regels) { y += maat * 1.1; x.fillText(r, RAND, y - maat * .24) }
  x.fillStyle = K('tekst-zacht'); x.font = gewoon(46); x.fillText(t('lijsten.aantal', { n: aantal }), RAND, y + 48); y += 118;
  imgs.forEach((img, i) => poster(x, img, RAND + (i % kolommen) * (breed + GAT), y + Math.floor(i / kolommen) * (breed * 1.5 + GAT), breed, breed * 1.5));
  await deelDoek(doek, naam, { klaar: 'lijsten.deelKlaar', nogEens: 'lijsten.deelNogEens', mislukt: 'lijsten.deelMislukt', delenMislukt: 'film.delenMislukt' });
}
