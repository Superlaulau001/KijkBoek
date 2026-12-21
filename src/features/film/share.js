// Deelkaartje: een afbeelding (1080×1920, voor stories) met poster, titel, je cijfer en review.
// Elke film kan gedeeld worden: zonder kijkbeurt komt er geen cijfer en datum op (wel 'Op mijn kijklijst' als hij daarop staat).
// Kleuren komen uit tokens.css; het cijfer is de strook over het affiche, met dezelfde rekenregel als in de app (ui/strook.js).
import { APP_NAME } from '../../app.config.js';
import { cssVar } from '../../core/dom.js';
import { norm, fmtR, fmtDate } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { T } from '../../core/tmdb/client.js';
import { posterBitmap } from '../../core/tmdb/images.js';
import { META } from '../../core/tmdb/meta.js';
import { latest } from '../../core/films.js';
import { shareFile } from '../../core/share.js';
import { toast } from '../../core/toast.js';
import { plek } from '../../ui/strook.js';

function wrapText(x, text, maxW, maxLines) {
  const words = String(text).split(/\s+/); const lines = []; let line = '';
  for (const w of words) { const s = line ? line + ' ' + w : w; if (x.measureText(s).width > maxW && line) { lines.push(line); line = w; if (lines.length === maxLines) break } else line = s }
  if (lines.length < maxLines && line) lines.push(line);
  else if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) { let l = lines[maxLines - 1]; while (x.measureText(l + '…').width > maxW && l.length) l = l.slice(0, -1); lines[maxLines - 1] = l.replace(/\s+\S*$/, '') + '…' }
  return lines;
}

const laadPlaatje = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src });
/** De gele strook met jouw cijfer, vanaf de linkerrand van het kaartje over het affiche. */
async function strook(x, r, { px, pw, y, h, K, kop }) {
  const eind = px + pw * plek(r) + h * .075 + (r >= 100 ? 40 : 0), ster = await laadPlaatje(cssVar('--ster').replace(/^url\("|"\)$/g, ''));
  x.save(); x.beginPath(); x.moveTo(0, y); x.lineTo(eind, y); x.lineTo(eind - h * .15, y + h); x.lineTo(0, y + h); x.closePath(); x.clip();
  x.fillStyle = K('strook'); x.fillRect(0, y, eind, h);
  if (ster) {   // de sterren in de kleur van de letters: eerst los tekenen, dan inkleuren
    const b = pw / 5, s = document.createElement('canvas'); s.width = pw; s.height = Math.ceil(b); const z = s.getContext('2d');
    for (let i = 0; i < 5; i++) z.drawImage(ster, i * b, 0, b, b);
    z.globalCompositeOperation = 'source-in'; z.fillStyle = K('op-strook'); z.fillRect(0, 0, pw, b); x.drawImage(s, px, y + (h - b) / 2);
  }
  x.fillStyle = K('op-strook'); x.font = kop(100); x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(fmtR(r), 48, y + h / 2 + 6); x.restore();
}

/** Maak en deel het kaartje voor film f met record d (c = staat van het filmscherm). */
export async function shareCard({ f, d }) {
  const l = latest(d) || {};
  toast(t('film.kaartMaken'));
  const K = n => cssVar('--kleur-' + n), kop = maat => `400 ${maat}px ${cssVar('--font-kop')}`;
  const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  try { await document.fonts.load('400 100px Lalezar') } catch (e) {}
  x.fillStyle = K('achtergrond'); x.fillRect(0, 0, W, H);
  const m = META.get(f.id);
  const img = T.key && m && m.p ? await posterBitmap(m.p) : null;
  const pw = 660, ph = 990, px = 250, py = 150;
  if (img) x.drawImage(img, px, py, pw, ph);
  else { x.fillStyle = K('vlak'); x.fillRect(px, py, pw, ph); x.fillStyle = K('tekst'); x.font = kop(76); x.textAlign = 'center'; wrapText(x, f.t, pw - 80, 5).forEach((ln, i) => x.fillText(ln, px + pw / 2, py + 260 + i * 84)) }
  if (l.r) await strook(x, l.r, { px, pw, y: py + ph - 250, h: 152, K, kop });
  let y = py + ph + 130; x.textAlign = 'center'; x.fillStyle = K('tekst'); x.font = kop(88);
  wrapText(x, f.t, 940, 2).forEach(ln => { x.fillText(ln, W / 2, y); y += 92 });
  const sub = [m && m.y, m && m.dir && m.dir[0] && m.dir[0][1]].filter(Boolean).join(', ');
  if (sub) { x.font = '400 40px -apple-system, system-ui, sans-serif'; x.fillStyle = K('tekst-zacht'); x.fillText(sub, W / 2, y - 14); y += 60 }
  if (l.rev) { x.font = '400 40px -apple-system, system-ui, sans-serif'; x.fillStyle = K('tekst'); const lines = wrapText(x, '“' + l.rev + '”', 900, Math.max(1, Math.min(4, Math.floor((H - 200 - y) / 54)))); lines.forEach(ln => { x.fillText(ln, W / 2, y + 30); y += 54 }) }
  x.font = '400 36px -apple-system, system-ui, sans-serif'; x.fillStyle = K('tekst-zacht'); if (l.d) x.fillText(t('film.kaartGezien', { datum: fmtDate(l.d) }), W / 2, H - 150); else if (!latest(d) && d.watch) x.fillText(t('film.kaartKijklijst'), W / 2, H - 150);
  x.font = kop(54); x.fillStyle = K('accent'); x.fillText(APP_NAME, W / 2, H - 80);
  let blob; try { blob = await new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('leeg')), 'image/png')) } catch (e) { toast(t('film.kaartMislukt')); return }
  const name = 'kijkboek-' + norm(f.t).replace(/ /g, '-').slice(0, 40) + '.png';
  try { await shareFile(blob, name, 'image/png'); toast(t('film.kaartKlaar')) }
  catch (e) { if (!(e && e.name === 'AbortError')) toast(t('film.delenMislukt')) }
  if (import.meta.env.DEV) window.__lastCard = blob;   // alleen tijdens het bouwen (tests)
}
