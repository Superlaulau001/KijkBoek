// Postercache voor de iOS-app (flags.posterCacheNative). Daar draait geen service worker, dus bewaart deze
// module posters zelf in de Cache API, in dezelfde bakken als de service worker op het web (core/posterbakken.js:
// een poster is nooit ouder dan 180 dagen, 6-maandenregel). Op het web doet deze module niets.
//
// Werking: ui/poster.js zet in de app geen src op de <img>, maar data-pc="w154/pad.jpg". Deze module ziet nieuwe
// posters verschijnen (MutationObserver) en vult de src in met een blob-URL: uit de cache, of eerst opgehaald en
// bewaard. Lukt de cache niet, dan gewoon het adres van TMDB (zoals zonder vlag). De cache mag altijd verdwijnen
// (bijv. als iOS ruimte vrijmaakt): de app haalt de poster dan opnieuw op.
import { flags } from '../flags.js';
import { isNative } from './platform.js';
import { IMG } from './tmdb/images.js';
import { houdBakken, MAX_PER_BAK, NA_TRIM } from './posterbakken.js';
import { opRustigMoment } from './rust.js';

const MAX_URLS = 300;        // zoveel blob-URL's onthouden; de oudste worden vrijgegeven (anders groeit het geheugen)
const urls = new Map();      // 'w154/pad.jpg' → blob-URL (laatst gebruikt achteraan)
const bezig = new Map();     // sleutel → Promise<blob-URL | null>: dezelfde poster maar één keer tegelijk ophalen
let puts = 0;

/** true als de postercache werkt: alleen in de iOS-app, met de vlag aan. */
export const posterCacheAan = (g = globalThis) =>
  !!(flags.posterCacheNative && isNative(g) && g.caches && g.MutationObserver && g.URL?.createObjectURL);

/** Al bekende blob-URL voor deze poster (om zonder knipperen opnieuw te tekenen), anders ''. */
export function posterSrc(k) {
  const u = urls.get(k); if (!u) return '';
  urls.delete(k); urls.set(k, u);   // achteraan: laatst gebruikt
  return u;
}

/** Bij de start aanroepen (vóór het eerste scherm): posters zonder src invullen, oude bakken later opruimen. */
export function startPosterCache() {
  if (!posterCacheAan()) return;
  new MutationObserver(lijst => {
    for (const m of lijst) for (const n of m.addedNodes) {
      if (n.nodeType !== 1) continue;
      if (n.matches('img[data-pc]:not([src])')) vul(n);
      for (const img of n.querySelectorAll('img[data-pc]:not([src])')) vul(img);
    }
  }).observe(document.body, { childList: true, subtree: true });
  for (const img of document.querySelectorAll('img[data-pc]:not([src])')) vul(img);
  opRustigMoment(ruimOp, 3000);
}

/** Blob-URL voor deze poster: al bekend, uit de cache, of opgehaald en bewaard. null als dat niet lukt. */
export async function posterUrl(k) {
  return posterSrc(k) || await haalOnce(k);
}

async function vul(img) {
  const k = img.dataset.pc;
  const u = await posterUrl(k);
  if (img.dataset.pc === k && !img.getAttribute('src')) img.src = u || IMG + k;
}

function haalOnce(k) {
  if (!bezig.has(k)) bezig.set(k, haal(k).finally(() => bezig.delete(k)));
  return bezig.get(k);
}

const ophalen = (url, cache = 'default') => fetch(url, { mode: 'cors', credentials: 'omit', cache });

async function haal(k) {
  try {
    const [huidig, vorig] = houdBakken(Date.now()), url = IMG + k;
    const c = await caches.open(huidig);
    let res = await c.match(url) || await (await caches.open(vorig)).match(url);
    if (!res) {
      // Eerst gewoon; mislukt dat, dan vers (buiten de HTTP-cache): staat de poster daar al als gewone <img> zonder
      // CORS-kop, dan weigert de browser die kopie voor fetch (gezien in Chrome, en de app laadde posters eerder zo).
      res = await ophalen(url).catch(() => ophalen(url, 'reload'));
      if (!res.ok) return null;
      c.put(url, res.clone()).then(() => { if (++puts % 40 === 0) trim(c) }).catch(() => caches.delete(huidig));
    }
    const u = URL.createObjectURL(await res.blob());
    onthoud(k, u);
    return u;
  } catch (e) { return null }   // offline en niet bewaard, of geen CORS: dan het gewone adres
}

function onthoud(k, u) {
  urls.set(k, u);
  while (urls.size > MAX_URLS) { const [oud, ou] = urls.entries().next().value; urls.delete(oud); URL.revokeObjectURL(ou) }
}

async function trim(c) {
  const keys = await c.keys();
  if (keys.length > MAX_PER_BAK) for (const r of keys.slice(0, keys.length - NA_TRIM)) await c.delete(r);
}

/** Bakken ouder dan de vorige weg (zelfde regel als de service worker). */
export async function ruimOp(nu = Date.now()) {
  const houd = houdBakken(nu);
  for (const k of await caches.keys()) if (k.startsWith('kijkboek-posters') && !houd.includes(k)) await caches.delete(k);
}
