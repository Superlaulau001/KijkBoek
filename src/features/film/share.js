// Deelkaartje: een afbeelding (1080×1920, voor stories) met poster, titel, je cijfer en je review (niet als die alleen voor jou is).
// Elke film kan gedeeld worden: zonder kijkbeurt komt er geen cijfer en datum op (wel 'Op mijn kijklijst' als hij daarop staat).
// Kleuren komen uit tokens.css; het cijfer staat linksboven op het affiche, net als in de app. Het doek en het deelmenu: ui/deelkaart.js.
import { fmtR, fmtDate } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { T } from '../../core/tmdb/client.js';
import { posterBitmap } from '../../core/tmdb/images.js';
import { META } from '../../core/tmdb/meta.js';
import { latest } from '../../core/films.js';
import { toast } from '../../core/toast.js';
import { deelDoek, nieuwDoek, wrapText, H, W } from '../../ui/deelkaart.js';
import { reviewsAan } from '../reviews/logic.js';
import { STAR_P } from '../../ui/icon.js';

/** Jouw cijfer linksboven op het affiche, zoals in de app. */
function cijfer(x, r, { px, py, K, vet }) {
  const tekst = fmtR(r), ster = 56, h = 88; x.save(); x.font = vet(76); x.textAlign = 'left'; x.textBaseline = 'middle';
  const b = 20 + ster + 10 + x.measureText(tekst).width + 22;
  x.fillStyle = K('cijfer-vlak'); x.beginPath(); x.roundRect(px + 24, py + 24, b, h, 20); x.fill();
  x.fillStyle = K('cijfer'); x.fillText(tekst, px + 24 + 20 + ster + 10, py + 24 + h / 2);
  x.fillStyle = K('ster'); x.translate(px + 24 + 20, py + 24 + (h - ster) / 2); x.scale(ster / 24, ster / 24); x.fill(new Path2D(STAR_P)); x.restore();
}

/** De tekst die op het kaartje mag. Zette je hem op 'Alleen voor mij', dan staat hij er niet op. Zonder openbare reviews valt er niets te kiezen, en komt hij gewoon mee. */
const reviewVan = l => (!reviewsAan() || l.openbaar === true ? l.rev : '');

/** Maak en deel het kaartje voor film f met record d (c = staat van het filmscherm). */
export async function shareCard({ f, d }) {
  const l = latest(d) || {};
  toast(t('film.kaartMaken'));
  const doek = nieuwDoek(), { x, K, kop, vet, gewoon, mens } = doek;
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
  const rev = reviewVan(l);
  if (rev) { x.font = mens(42); x.fillStyle = K('tekst'); const lines = wrapText(x, '“' + rev + '”', 900, Math.max(1, Math.min(4, Math.floor((H - 200 - y) / 54)))); lines.forEach(ln => { x.fillText(ln, W / 2, y + 30); y += 54 }) }
  x.font = gewoon(38); x.fillStyle = K('tekst-zacht'); if (l.d) x.fillText(t('film.kaartGezien', { datum: fmtDate(l.d) }), W / 2, H - 150); else if (!latest(d) && d.watch) x.fillText(t('film.kaartKijklijst'), W / 2, H - 150);
  await deelDoek(doek, f.t, { klaar: 'film.kaartKlaar', nogEens: 'film.kaartNogEens', mislukt: 'film.kaartMislukt', delenMislukt: 'film.delenMislukt' });
}
