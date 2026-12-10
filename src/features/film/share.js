// Deelkaartje: een afbeelding (1080×1920, voor stories) met poster, titel, je cijfer en review.
// Elke film kan gedeeld worden: zonder kijkbeurt komt er geen cijfer en datum op (wel 'Op mijn kijklijst' als hij daarop staat).
// Kleuren komen uit tokens.css (--kaart-*), zodat ze op één plek staan.
import { APP_NAME } from '../../app.config.js';
import { cssVar } from '../../core/dom.js';
import { norm, fmtR, fmtDate } from '../../core/format.js';
import { colorOf } from '../../core/rating-color.js';
import { t } from '../../core/i18n/index.js';
import { T } from '../../core/tmdb/client.js';
import { posterBitmap } from '../../core/tmdb/images.js';
import { META } from '../../core/tmdb/meta.js';
import { latest } from '../../core/films.js';
import { shareFile } from '../../core/share.js';
import { toast } from '../../core/toast.js';
import { STAR_P } from '../../ui/icon.js';

function wrapText(x, text, maxW, maxLines) {
  const words = String(text).split(/\s+/); const lines = []; let line = '';
  for (const w of words) { const s = line ? line + ' ' + w : w; if (x.measureText(s).width > maxW && line) { lines.push(line); line = w; if (lines.length === maxLines) break } else line = s }
  if (lines.length < maxLines && line) lines.push(line);
  else if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) { let l = lines[maxLines - 1]; while (x.measureText(l + '…').width > maxW && l.length) l = l.slice(0, -1); lines[maxLines - 1] = l.replace(/\s+\S*$/, '') + '…' }
  return lines;
}

/** Maak en deel het kaartje voor film f met record d (c = staat van het filmscherm). */
export async function shareCard({ f, d }) {
  const l = latest(d) || {};
  toast(t('film.kaartMaken'));
  const K = n => cssVar('--kaart-' + n);
  const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  try { await document.fonts.load('800 100px Marquee'); await document.fonts.load('700 100px Kop') } catch (e) {}
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, K('boven')); g.addColorStop(.55, K('midden')); g.addColorStop(1, K('onder')); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const m = META.get(f.id);
  const img = T.key && m && m.p ? await posterBitmap(m.p) : null;
  const pw = 600, ph = 900, px = (W - pw) / 2, py = 150;
  x.save(); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 60; x.shadowOffsetY = 24;
  x.beginPath(); x.roundRect ? x.roundRect(px, py, pw, ph, 28) : x.rect(px, py, pw, ph); x.fillStyle = K('poster'); x.fill(); x.restore();
  x.save(); x.beginPath(); x.roundRect ? x.roundRect(px, py, pw, ph, 28) : x.rect(px, py, pw, ph); x.clip();
  if (img) x.drawImage(img, px, py, pw, ph); else { x.fillStyle = K('tekst'); x.font = '700 70px Kop, serif'; x.textAlign = 'center'; wrapText(x, f.t, pw - 80, 5).forEach((ln, i) => x.fillText(ln, W / 2, py + 300 + i * 92)) }
  x.restore();
  let y = py + ph + 130; x.textAlign = 'center'; x.fillStyle = K('tekst'); x.font = '700 76px Kop, serif';
  wrapText(x, f.t, 940, 2).forEach(ln => { x.fillText(ln, W / 2, y); y += 96 });
  const sub = [m && m.y, m && m.dir && m.dir[0] && m.dir[0][1]].filter(Boolean).join('  ·  ');
  if (sub) { x.font = '500 38px -apple-system, system-ui, sans-serif'; x.fillStyle = K('zacht'); x.fillText(sub, W / 2, y - 20); y += 40 }
  if (l.r) {
    x.font = '800 230px Marquee, sans-serif'; x.fillStyle = colorOf(l.r); const tx = fmtR(l.r), tw = x.measureText(tx).width, ss = 150, gap = 24, x0 = W / 2 - (ss + gap + tw) / 2;
    x.save(); x.translate(x0, y + 190 - ss * 0.86); x.scale(ss / 24, ss / 24); x.fill(new Path2D(STAR_P)); x.restore();
    x.textAlign = 'left'; x.fillText(tx, x0 + ss + gap, y + 190); x.textAlign = 'center'; y += 240
  }
  if (l.rev) { x.font = '400 40px -apple-system, system-ui, sans-serif'; x.fillStyle = K('review'); const lines = wrapText(x, '“' + l.rev + '”', 900, Math.max(1, Math.min(4, Math.floor((H - 200 - y) / 54)))); lines.forEach(ln => { x.fillText(ln, W / 2, y + 30); y += 54 }) }
  x.font = '500 34px -apple-system, system-ui, sans-serif'; x.fillStyle = K('zacht'); if (l.d) x.fillText(t('film.kaartGezien', { datum: fmtDate(l.d) }), W / 2, H - 150); else if (!latest(d) && d.watch) x.fillText(t('film.kaartKijklijst'), W / 2, H - 150);
  x.font = '700 48px Kop, serif'; x.fillStyle = K('merk'); x.fillText(APP_NAME, W / 2, H - 80);
  let blob; try { blob = await new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('leeg')), 'image/png')) } catch (e) { toast(t('film.kaartMislukt')); return }
  const name = 'kijkboek-' + norm(f.t).replace(/ /g, '-').slice(0, 40) + '.png';
  try { await shareFile(blob, name, 'image/png'); toast(t('film.kaartKlaar')) }
  catch (e) { if (!(e && e.name === 'AbortError')) toast(t('film.delenMislukt')) }
  if (import.meta.env.DEV) window.__lastCard = blob;   // alleen tijdens het bouwen (tests)
}
