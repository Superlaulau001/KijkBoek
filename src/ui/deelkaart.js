// Een plaatje om te delen (1080×1920, voor een verhaal): een leeg doek met de kleuren en letters van de app, tekst op regels, en het deelmenu. Wat erop komt
// tekent een feature zelf (features/film/share.js, features/lijsten/share.js). Die worden pas geladen als iemand deelt, en dit bestand dus ook.
import { APP_NAME } from '../app.config.js';
import { cssVar } from '../core/dom.js';
import { norm } from '../core/format.js';
import { t } from '../core/i18n/index.js';
import { shareFile, teLaat } from '../core/share.js';
import { toast } from '../core/toast.js';

export const W = 1080, H = 1920;
/** → {c: het canvas, x: waar je op tekent, K('accent') = een kleur uit tokens.css, kop(88), vet, gewoon en mens = een letter in die maat} */
export function nieuwDoek() {
  const K = n => cssVar('--kleur-' + n), letter = (dik, font) => maat => `${dik} ${maat}px ${cssVar(font)}`, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); x.fillStyle = K('achtergrond'); x.fillRect(0, 0, W, H);
  return { c, x, K, kop: letter(700, '--font-kop'), vet: letter(600, '--font-tekst'), gewoon: letter(400, '--font-tekst'), mens: letter(400, '--font-mens') };
}
/** Tekst op hooguit maxLines regels van maxW breed, in de letter die op x staat. Past het niet, dan eindigt de laatste regel op …. */
export function wrapText(x, text, maxW, maxLines) {
  const words = String(text).split(/\s+/); const lines = []; let line = '';
  for (const w of words) { const s = line ? line + ' ' + w : w; if (x.measureText(s).width > maxW && line) { lines.push(line); line = w; if (lines.length === maxLines) break } else line = s }
  if (lines.length < maxLines && line) lines.push(line);
  else if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) { let l = lines[maxLines - 1]; while (x.measureText(l + '…').width > maxW && l.length) l = l.slice(0, -1); lines[maxLines - 1] = l.replace(/\s+\S*$/, '') + '…' }
  return lines;
}
/** De naam van de app onderaan, en dan het deelmenu open. naam = voor het bestand. zin = {klaar, nogEens, mislukt, delenMislukt}: de sleutels van de meldingen. */
export async function deelDoek({ c, x, K, kop }, naam, zin) {
  x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = kop(54); x.fillStyle = K('accent'); x.fillText(APP_NAME, W / 2, H - 80);
  let blob; try { blob = await new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('leeg')), 'image/png')) } catch (e) { toast(t(zin.mislukt)); return }
  const name = APP_NAME.toLowerCase() + '-' + norm(naam).replace(/ /g, '-').slice(0, 40) + '.png';
  try { await shareFile(blob, name, 'image/png'); toast(t(zin.klaar)) }
  catch (e) { if (e?.name !== 'AbortError') toast(t(teLaat(e) ? zin.nogEens : zin.delenMislukt)) }   // te laat: de plaatjes zijn er nu, dus de volgende tik lukt meteen
  if (import.meta.env.DEV) window.__lastCard = blob;   // alleen tijdens het bouwen (tests)
}
