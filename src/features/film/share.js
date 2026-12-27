// Deelkaartje: een afbeelding (1080×1920, voor stories) met poster, titel, je cijfer en review.
// Elke film kan gedeeld worden: zonder kijkbeurt komt er geen cijfer en datum op (wel 'Op mijn kijklijst' als hij daarop staat).
// Kleuren komen uit tokens.css; het cijfer staat linksboven op het affiche, net als in de app.
import { APP_NAME } from '../../app.config.js';
import { cssVar } from '../../core/dom.js';
import { norm, fmtR, fmtDate } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { T } from '../../core/tmdb/client.js';
import { posterBitmap } from '../../core/tmdb/images.js';
import { META } from '../../core/tmdb/meta.js';
import { latest } from '../../core/films.js';
import { shareFile, teLaat } from '../../core/share.js';
import { toast } from '../../core/toast.js';
import { STAR_P } from '../../ui/icon.js';

function wrapText(x, text, maxW, maxLines) {
  const words = String(text).split(/\s+/); const lines = []; let line = '';
  for (const w of words) { const s = line ? line + ' ' + w : w; if (x.measureText(s).width > maxW && line) { lines.push(line); line = w; if (lines.length === maxLines) break } else line = s }
  if (lines.length < maxLines && line) lines.push(line);
  else if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) { let l = lines[maxLines - 1]; while (x.measureText(l + '…').width > maxW && l.length) l = l.slice(0, -1); lines[maxLines - 1] = l.replace(/\s+\S*$/, '') + '…' }
  return lines;
}

/** Jouw cijfer linksboven op het affiche, zoals in de app. */
function cijfer(x, r, { px, py, K, vet }) {
  const tekst = fmtR(r), ster = 56, h = 88; x.save(); x.font = vet(76); x.textAlign = 'left'; x.textBaseline = 'middle';
  const b = 20 + ster + 10 + x.measureText(tekst).width + 22;
  x.fillStyle = K('cijfer-vlak'); x.beginPath(); x.roundRect(px + 24, py + 24, b, h, 20); x.fill();
  x.fillStyle = K('cijfer'); x.fillText(tekst, px + 24 + 20 + ster + 10, py + 24 + h / 2 + 4);
  x.fillStyle = K('ster'); x.translate(px + 24 + 20, py + 24 + (h - ster) / 2); x.scale(ster / 24, ster / 24); x.fill(new Path2D(STAR_P)); x.restore();
}

/** Maak en deel het kaartje voor film f met record d (c = staat van het filmscherm). */
export async function shareCard({ f, d }) {
  const l = latest(d) || {};
  toast(t('film.kaartMaken'));
  const K = n => cssVar('--kleur-' + n), letter = cssVar('--font-tekst'), kop = maat => `540 ${maat}px ${cssVar('--font-kop')}`, vet = maat => `600 ${maat}px ${letter}`, gewoon = maat => `400 ${maat}px ${letter}`, mens = maat => `400 ${maat}px ${cssVar('--font-mens')}`;
  const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  try { await Promise.all([kop(100), gewoon(40)].map(f => document.fonts.load(f, 'aé'))) } catch (e) {}
  x.fillStyle = K('achtergrond'); x.fillRect(0, 0, W, H);
  const m = META.get(f.id);
  const img = T.key && m && m.p ? await posterBitmap(m.p) : null;
  const pw = 660, ph = 990, px = (W - pw) / 2, py = 150;
  if (img) x.drawImage(img, px, py, pw, ph);
  else { x.fillStyle = K('vlak'); x.fillRect(px, py, pw, ph); x.fillStyle = K('tekst'); x.font = kop(76); x.textAlign = 'center'; wrapText(x, f.t, pw - 80, 5).forEach((ln, i) => x.fillText(ln, px + pw / 2, py + 260 + i * 84)) }
  if (l.r) cijfer(x, l.r, { px, py, K, vet });
  let y = py + ph + 130; x.textAlign = 'center'; x.fillStyle = K('tekst'); x.font = kop(88);
  wrapText(x, f.t, 940, 2).forEach(ln => { x.fillText(ln, W / 2, y); y += 92 });
  const sub = [m && m.y, m && m.dir && m.dir[0] && m.dir[0][1]].filter(Boolean).join(', ');
  if (sub) { x.font = gewoon(42); x.fillStyle = K('tekst-zacht'); x.fillText(sub, W / 2, y - 14); y += 60 }
  if (l.rev) { x.font = mens(42); x.fillStyle = K('tekst'); const lines = wrapText(x, '“' + l.rev + '”', 900, Math.max(1, Math.min(4, Math.floor((H - 200 - y) / 54)))); lines.forEach(ln => { x.fillText(ln, W / 2, y + 30); y += 54 }) }
  x.font = gewoon(38); x.fillStyle = K('tekst-zacht'); if (l.d) x.fillText(t('film.kaartGezien', { datum: fmtDate(l.d) }), W / 2, H - 150); else if (!latest(d) && d.watch) x.fillText(t('film.kaartKijklijst'), W / 2, H - 150);
  x.font = kop(54); x.fillStyle = K('accent'); x.fillText(APP_NAME, W / 2, H - 80);
  let blob; try { blob = await new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('leeg')), 'image/png')) } catch (e) { toast(t('film.kaartMislukt')); return }
  const name = APP_NAME.toLowerCase() + '-' + norm(f.t).replace(/ /g, '-').slice(0, 40) + '.png';
  try { await shareFile(blob, name, 'image/png'); toast(t('film.kaartKlaar')) }
  catch (e) { if (e?.name !== 'AbortError') toast(t(teLaat(e) ? 'film.kaartNogEens' : 'film.delenMislukt')) }   // te laat: de poster is er nu, dus de volgende tik lukt meteen
  if (import.meta.env.DEV) window.__lastCard = blob;   // alleen tijdens het bouwen (tests)
}
