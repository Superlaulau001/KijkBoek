// Je affiche delen: een plaatje (1080×1920, voor een verhaal) met het affiche van je lijst zoals het in de app staat, en eronder de eerste films. Het doek en
// het deelmenu: ui/deelkaart.js.
import { cssVar } from '../../core/dom.js';
import { t } from '../../core/i18n/index.js';
import { posterBitmap } from '../../core/tmdb/images.js';
import { META } from '../../core/tmdb/meta.js';
import { toast } from '../../core/toast.js';
import { deelDoek, nieuwDoek, wrapText, W } from '../../ui/deelkaart.js';

const B = 840, HOOG = Math.round(B * 250 / 167), X = (W - B) / 2, EEN = B / 100;   // het affiche, en één honderdste van zijn breedte (cqw in affiche.css)
const RIJ = 5, GAT = 20, KLEIN = (B - (RIJ - 1) * GAT) / RIJ;                       // de films eronder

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
/** Een plaatje dat het hele vak vult, met een randje; wat te breed of te hoog is valt eraf. */
function vak(x, img, l, b, br, h, rond, rand) {
  const s = Math.max(br / img.width, h / img.height), w = img.width * s, hh = img.height * s;
  x.save(); x.beginPath(); x.roundRect(l, b, br, h, rond); x.clip(); x.drawImage(img, l + (br - w) / 2, b + (h - hh) / 2, w, hh); x.restore();
  if (rand) { x.beginPath(); x.roundRect(l, b, br, h, rond); x.lineWidth = 3; x.strokeStyle = cssVar('--poster-rand'); x.stroke() }
}
/** Hooguit drie affiches als een waaier; de middelste ligt bovenop. */
function waaier(x, imgs, y, h, K) {
  const n = imgs.length, b = (n > 2 ? 37 : 42) * EEN, hh = b * 1.5, stap = b - 15 * EEN, vol = [0, 2, 1].filter(i => i < n);
  for (const i of vol) {
    x.save(); x.translate(W / 2 + (i - (n - 1) / 2) * stap, y + h / 2 + 2.5 * EEN + (n > 1 && i % 2 === 0 ? 1.5 * EEN : 0)); x.rotate((n < 2 ? 0 : i === 0 ? -7 : i === n - 1 ? 7 : 0) * Math.PI / 180);
    x.shadowColor = K('schaduw'); x.shadowBlur = 40; x.shadowOffsetY = 16; x.fillStyle = K('vlak-2'); x.beginPath(); x.roundRect(-b / 2, -hh / 2, b, hh, 18); x.fill(); x.shadowColor = 'transparent';
    vak(x, imgs[i], -b / 2, -hh / 2, b, hh, 18, true); x.restore();
  }
}

/** a = het affiche (logic.js): {naam, aantal, kleur, beeld}. films = de ids in de volgorde van de lijst. */
export async function deelAffiche(a, films) {
  toast(t('lijsten.deelMaken'));
  const doek = nieuwDoek(), { x, K, kop, gewoon } = doek, { breed, waaier: fan = [] } = a.beeld, haal = maat => p => posterBitmap(p, maat);
  const paden = films.map(id => META.get(id)?.p).filter(Boolean).slice(0, RIJ);
  const [[beeld], los, rij] = await Promise.all([breed ? [breed.b].map(haal('w1280')) : [], fan.map(f => f.p).map(haal('w500')), paden.map(haal('w342'))].map(async l => (await Promise.all(l)).filter(Boolean)));
  const strook = rij.length > los.length ? rij : [], y = strook.length ? 150 : 260;   // staan ze allemaal al in de waaier, dan niet nog een keer
  x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  const { maat, regels } = naamOpMaat(x, a.naam, kop, B - 2 * 7.1 * EEN), tekst = regels.length * maat * 1.08 + 78, h = HOOG - tekst - 16 * EEN, heeft = beeld || los.length;
  x.fillStyle = cssVar(`--lijst-${a.kleur}`); x.beginPath(); x.roundRect(X, y, B, HOOG, 26); x.fill();
  if (beeld) { x.save(); x.beginPath(); x.roundRect(X, y, B, HOOG, 26); x.clip(); vak(x, beeld, X, y, B, h, 0); x.restore() } else if (los.length) waaier(x, los, y, h, K);
  let onder = y + (heeft ? h + 7.7 * EEN : (HOOG - tekst) / 2); x.fillStyle = K('tekst'); x.font = kop(maat);
  for (const r of regels) { onder += maat * 1.08; x.fillText(r, W / 2, onder - maat * .24) }
  x.fillStyle = K('tekst-op-helder'); x.font = gewoon(46); x.fillText(t('lijsten.aantal', { n: a.aantal }), W / 2, onder + 62);
  x.beginPath(); x.roundRect(X, y, B, HOOG, 26); x.lineWidth = 3; x.strokeStyle = cssVar('--poster-rand'); x.stroke();
  strook.forEach((img, i) => vak(x, img, W / 2 + (i - (strook.length - 1) / 2) * (KLEIN + GAT) - KLEIN / 2, y + HOOG + 56, KLEIN, KLEIN * 1.5, 10, true));
  await deelDoek(doek, a.naam, { klaar: 'lijsten.deelKlaar', nogEens: 'lijsten.deelNogEens', mislukt: 'lijsten.deelMislukt', delenMislukt: 'film.delenMislukt' });
}
