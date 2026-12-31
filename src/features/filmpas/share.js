// Je filmpas delen: een plaatje (1080×1920, voor een verhaal) met je pas erop, precies zoals hij in de app staat (ui/pas.js en pas.css; de maten hier zijn die van daar).
// Alleen de vier plekken zonder film blijven leeg. Heb je nog geen favorieten, dan staat hij dicht. Het doek en het deelmenu: ui/deelkaart.js.
import { APP_NAME } from '../../app.config.js';
import { flags } from '../../flags.js';
import { cssVar } from '../../core/dom.js';
import { fmtDate } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { posterBitmap } from '../../core/tmdb/images.js';
import { META } from '../../core/tmdb/meta.js';
import { toast } from '../../core/toast.js';
import { eersteLetter } from '../../ui/avatar.js';
import { deelDoek, nieuwDoek, wrapText, H, W } from '../../ui/deelkaart.js';

const B = 350, RAND = 18, FOTO = 66, GAT = 8, FILM = (B - 2 * RAND - 3 * GAT) / 4, SCHAAL = 920 / B;
const HOOG = films => (films ? 338 : 212);
const wacht = async foto => { try { const img = new Image(); img.src = foto; await img.decode(); return img } catch (e) { return null } };
const vlak = (x, l, b, br, h, rond) => { x.beginPath(); x.roundRect(l, b, br, h, rond) };
/** Een plaatje dat het vak vult dat nu is uitgezet; wat te breed of te hoog is valt eraf. */
function vul(x, img, l, b, br, h) { const s = Math.max(br / img.width, h / img.height), w = img.width * s, hh = img.height * s; x.save(); x.clip(); x.drawImage(img, l + (br - w) / 2, b + (h - hh) / 2, w, hh); x.restore() }
/** De regel zo lang als past, met … als dat minder is dan alles. */
const kort = (x, tekst, breed) => { if (x.measureText(tekst).width <= breed) return tekst; let s = tekst; while (s && x.measureText(s + '…').width > breed) s = s.slice(0, -1); return s.trimEnd() + '…' };

/** De naam van de app, met het pauzeteken in de twee l'en (.pasmerk). */
function merk(x, K, letter, y) {
  const m = 22, [voor, na] = APP_NAME.split('ll'); x.font = letter(700, m); x.fillStyle = K('tekst'); x.fillText(voor, RAND, y); let l = RAND + x.measureText(voor).width;
  if (na === undefined) return; x.fillStyle = K('accent');
  for (const links of [.092, .154]) { l += links * m; vlak(x, l, y - .36 * m, .231 * m, .708 * m, 1); x.fill(); l += .231 * m }
  x.fillStyle = K('tekst'); x.fillText(na, l + .117 * m, y);
}
/** Je foto, of je letter op geel. */
function gezicht(x, K, letter, { naam }, foto, y) {
  vlak(x, RAND, y, FOTO, FOTO, FOTO / 2); if (foto) return vul(x, foto, RAND, y, FOTO, FOTO);
  x.fillStyle = K('jij'); x.fill(); x.fillStyle = K('achtergrond'); x.font = letter(700, 28); x.textAlign = 'center'; x.fillText(eersteLetter(naam), RAND + FOTO / 2, y + FOTO / 2 + 1); x.textAlign = 'left';
}
/** Je naam en je gebruikersnaam. Een lange naam krijgt kleinere letters, en als dat niet genoeg is twee regels: net als .pasnaam in pas.css. */
function wie(x, K, letter, k, y) {
  const l = RAND + FOTO + 14, breed = B - l - RAND; x.fillStyle = K('tekst'); x.font = letter(700, 28); const maat = Math.max(20, Math.min(28, 28 * breed / x.measureText(k.naam).width)), hoog = maat * 1.2;
  x.font = letter(700, maat); const regels = wrapText(x, k.naam, breed + 1, 2), top = y + (FOTO - regels.length * hoog - 20) / 2; regels.forEach((r, i) => x.fillText(kort(x, r, breed + 1), l, top + (i + .5) * hoog));
  x.font = letter(400, 15); x.fillText(kort(x, '@' + k.gebruikersnaam, breed), l, top + regels.length * hoog + 10);
}
/** Eén plek: het affiche, de titel als er geen affiche is, of niets. */
function film(x, K, letter, f, img, l, y) {
  const h = FILM * 1.5; vlak(x, l, y, FILM, h, parseFloat(cssVar('--radius-sm'))); if (img) vul(x, img, l, y, FILM, h); else { x.fillStyle = K(f ? 'vlak' : 'pas-vak'); x.fill() }
  if (!f) return; x.lineWidth = 1; x.strokeStyle = cssVar('--poster-rand'); x.stroke(); if (img) return;
  x.fillStyle = K('tekst'); x.font = letter(600, 11); x.textAlign = 'center'; const regels = wrapText(x, f.titel, FILM - 10, 6); regels.forEach((r, i) => x.fillText(r, l + FILM / 2, y + h / 2 + (i - (regels.length - 1) / 2) * 14)); x.textAlign = 'left';
}

/** k = wat er op de pas staat (mijnKaart in stand.js), films = de vier plekken (plekken in films.js) */
export async function deelPas(k, films) {
  toast(t('lijsten.deelMaken')); const met = films.some(Boolean), paden = films.map(f => f && !f.custom && META.get(f.id)?.p);
  const [foto, ...imgs] = await Promise.all([k.foto ? wacht(k.foto) : null, ...paden.map(p => (p ? posterBitmap(p, 'w500') : null))]);
  const doek = nieuwDoek(), { x, K } = doek, letter = (dik, maat) => `${dik} ${maat}px ${cssVar('--font-tekst')}`, hoog = HOOG(met);
  x.save(); x.translate((W - B * SCHAAL) / 2, (H - 120 - hoog * SCHAAL) / 2); x.scale(SCHAAL, SCHAAL); x.textAlign = 'left'; x.textBaseline = 'middle';
  vlak(x, 0, 0, B, hoog, parseFloat(cssVar('--radius-pas'))); x.fillStyle = cssVar('--pas-' + k.kleur); x.fill();
  x.fillStyle = K('achtergrond'); const stap = B / 20; for (let i = 0; i < 20; i++) for (const y of [7, hoog - 15]) x.fillRect(i * stap + stap / 4, y, stap / 2, 8);
  merk(x, K, letter, 45); gezicht(x, K, letter, k, foto, 75); wie(x, K, letter, k, 75);
  if (met) films.forEach((f, i) => film(x, K, letter, f, imgs[i], RAND + i * (FILM + GAT), 157));
  const voet = hoog - 37; x.fillStyle = K('tekst'); x.font = letter(400, 13); if (k.sinds) x.fillText(t('ui.pas.sinds', { d: fmtDate(k.sinds) }), RAND, voet);
  if (k.code && flags.vrienden) { x.font = letter(600, 13); x.textAlign = 'right'; x.fillText(k.code, B - RAND, voet) }   // met de code word je vrienden: zolang dat er niet is, heeft niemand er iets aan
  x.restore(); await deelDoek(doek, t('ui.pas.naam'), { klaar: 'lijsten.deelKlaar', nogEens: 'lijsten.deelNogEens', mislukt: 'lijsten.deelMislukt', delenMislukt: 'film.delenMislukt' });
}
