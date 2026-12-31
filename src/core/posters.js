// Postercache voor de iOS-app (flags.posterCacheNative). Daar draait geen service worker, dus bewaart deze
// module posters zelf in de Cache API, in dezelfde bakken als de service worker op het web (core/posterbakken.js:
// een poster is nooit ouder dan 180 dagen, 6-maandenregel). Op het web doet deze module niets.
//
// Werking: ui/poster.js zet in de app geen src op de <img>, maar data-pc="w154/pad.jpg". Deze module ziet nieuwe
// posters verschijnen (MutationObserver) en vult de src in met een blob-URL: uit de cache, of eerst opgehaald en
// bewaard. Lukt de cache niet, dan gewoon het adres van TMDB (zoals zonder vlag). De cache mag altijd verdwijnen
// (bijv. als iOS ruimte vrijmaakt): de app haalt de poster dan opnieuw op.
// Van internet gaan er een paar tegelijk, en wat je ziet gaat voor (core/posterrij.js).
import { flags } from '../flags.js';
import { isNative } from './platform.js';
import { IMG } from './tmdb/images.js';
import { houdBakken, MAX_PER_BAK, NA_TRIM } from './posterbakken.js';
import { opRustigMoment } from './rust.js';
import { haalMetLimiet, LIMIET } from './netwerk.js';
import { werk, tel, meetAan } from './meting/index.js';
import { maakRij, rangVan, RANG } from './posterrij.js';
import { isOnline } from './levensloop.js';

const MAX_URLS = 300;        // zoveel blob-URL's onthouden; de oudste worden vrijgegeven (anders groeit het geheugen)
const urls = new Map();      // 'w154/pad.jpg' → blob-URL (laatst gebruikt achteraan)
const bezig = new Map();     // sleutel → Promise<blob-URL | null>: dezelfde poster maar één keer tegelijk ophalen
let puts = 0;
const wie = new Map();       // sleutel → Set van <img> die erop wachten: die bepalen welke poster voorgaat
/** De rang van de belangrijkste <img> die erop wacht. Vraagt iets anders erom (geen <img>), dan gaat hij voor. */
const inRij = maakRij(k => { const l = wie.get(k); return l ? Math.min(...[...l].map(i => rangVan(i))) : RANG.beeld });

/** true als de postercache werkt: alleen in de iOS-app, met de vlag aan. */
export const posterCacheAan = (g = globalThis) =>
  !!(flags.posterCacheNative && isNative(g) && g.caches && g.MutationObserver && g.URL?.createObjectURL);

/**
 * Posters die al eens geladen zijn (hun src), op het web en in de app. Wordt een scherm opnieuw getekend, dan staan die
 * meteen in beeld (ui/poster.js: klasse 'ok', niet lui laden) in plaats van opnieuw in te faden: anders knipperden alle
 * posters bij elke nieuwe lading gegevens. core/shell.js meldt elke geladen poster.
 */
const geladen = new Set();
export const isGeladen = src => !!src && geladen.has(src);
export function markeerGeladen(src) { if (!src) return; WEER.n = 0; if (geladen.size >= 5000) geladen.clear(); geladen.add(src) }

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
    const klaar = werk('kijker posters');
    for (const m of lijst) for (const n of m.addedNodes) {
      if (n.nodeType !== 1) continue;
      if (n.matches('img[data-pc]:not([src])')) vul(n);
      for (const img of n.querySelectorAll('img[data-pc]:not([src])')) vul(img);
    }
    klaar();
  }).observe(document.body, { childList: true, subtree: true });
  for (const img of document.querySelectorAll('img[data-pc]:not([src])')) vul(img);
  // laadfouten borrelen niet op: daarom 'capture' (zoals core/shell.js), één luisteraar voor de hele app
  document.addEventListener('error', e => { const i = e.target; if (i.matches?.('img[data-pc]')) bijLaadfout(i) }, true);
  opRustigMoment(ruimOp, 3000);
}

/** Blob-URL voor deze poster: al bekend, uit de cache, of opgehaald en bewaard. null als dat niet lukt. */
export async function posterUrl(k) {
  return posterSrc(k) || await haalOnce(k);
}

/** Een poster die zo in beeld komt alvast laden. → true zodra hij er is, of null als dat niet lukt. */
export async function laadPoster(k) {
  const src = posterCacheAan() ? await posterUrl(k) : IMG + k; if (!src) return null; if (isGeladen(src)) return true;
  const img = new Image(); img.src = src; try { await img.decode() } catch (e) { return null }
  markeerGeladen(src); return true;
}

async function vul(img) {
  const k = img.dataset.pc;
  if (meetAan()) { tel('posters'); if (img.closest?.('[hidden]')) tel('posters in verborgen tab') }   // opstartmeting
  if (!wie.has(k)) wie.set(k, new Set());
  const l = wie.get(k); l.add(img);
  const u = await posterUrl(k);
  l.delete(img); if (!l.size && wie.get(k) === l) wie.delete(k);
  if (img.dataset.pc === k && !img.getAttribute('src') && (u || img.isConnected)) img.src = u || IMG + k;   // van de pagina: komt hij terug, dan opnieuw
}

function haalOnce(k) {
  if (!bezig.has(k)) bezig.set(k, haal(k).finally(() => bezig.delete(k)));
  return bezig.get(k);
}

const ophalen = (url, cache = 'default') => haalMetLimiet(url, { mode: 'cors', credentials: 'omit', cache }, LIMIET.plaatje);

/** Wacht er alleen nog een <img> op die niet meer op de pagina staat? Na snel rollen haalde de app anders nog honderden posters op waar je al voorbij was. */
const voorbij = k => { const l = wie.get(k); return !!l?.size && [...l].every(i => i.isConnected === false) };

async function haal(k) {
  try {
    const [huidig, vorig] = houdBakken(Date.now()), url = IMG + k;
    const c = await caches.open(huidig);
    const res = await c.match(url) || await (await caches.open(vorig)).match(url);
    tel(res ? 'poster uit cache' : 'poster van internet');
    const blob = res ? await res.blob() : await inRij(k, async () => {
      if (voorbij(k)) return null;
      // Eerst gewoon; mislukt dat, dan vers (buiten de HTTP-cache): staat de poster daar al als gewone <img> zonder
      // CORS-kop, dan weigert de browser die kopie voor fetch (gezien in Chrome, en de app laadde posters eerder zo).
      const vers = await ophalen(url).catch(e => { if (e.tijdelijk) throw e; return ophalen(url, 'reload') });   // te laat: plek vrijgeven
      if (!vers.ok) return null;
      const kopie = vers.clone(), heel = vers.blob();
      c.put(url, kopie).then(() => { if (++puts % 40 === 0) trim(c) }).catch(() => heel.then(() => krimp(c, huidig), () => {}));   // niet helemaal binnen? Dan lag het aan de verbinding
      return heel;   // hierop wachten: zijn plek in de rij komt pas vrij als hij helemaal binnen is
    });
    if (!blob) return null;
    const u = URL.createObjectURL(blob);
    onthoud(k, u);
    return u;
  } catch (e) { return null }   // offline en niet bewaard, of geen CORS: dan het gewone adres
}

let ruimT = 0;
function onthoud(k, u) {
  urls.set(k, u);
  // even later: dan staan de nieuwe adressen al op hun <img> (vul) en ziet geefVrij dat ze in gebruik zijn
  if (urls.size > MAX_URLS && !ruimT) ruimT = setTimeout(geefVrij, 1000);
}

/**
 * Blob-URL's boven MAX_URLS vrijgeven, de oudste eerst, maar nooit een die een poster in de pagina nog gebruikt (ook in een
 * tab op de achtergrond): WebKit laadt een vrijgegeven blob-URL niet meer, dus een poster die nog moest laden (loading=lazy,
 * verderop in een lijst) bleef dan leeg. In gebruik blijft bewaard, hoeveel het er ook zijn; die heeft de pagina nodig.
 */
export function geefVrij(doc = globalThis.document) {
  clearTimeout(ruimT); ruimT = 0;
  if (urls.size <= MAX_URLS) return;
  const inGebruik = new Set();
  for (const img of doc?.querySelectorAll?.('img[data-pc]') || []) inGebruik.add(img.getAttribute('src'));
  for (const [k, u] of urls) {
    if (urls.size <= MAX_URLS) break;
    if (inGebruik.has(u)) continue;
    urls.delete(k); geladen.delete(u); URL.revokeObjectURL(u);
  }
}

/**
 * Laadt een poster toch niet (bijv. een blob-URL die niet meer werkt): eerst nog eens via de cache, lukt dat ook niet,
 * dan gewoon het adres van TMDB. Lukt dat ook niet, dan blijft het vak leeg (zoals op het web).
 */
export function bijLaadfout(img) {
  const k = img.dataset.pc, src = img.getAttribute('src') || '';
  if (!k || !src.startsWith('blob:')) return;
  geladen.delete(src);
  if (urls.get(k) === src) { urls.delete(k); URL.revokeObjectURL(src) }   // dit adres werkt niet: niet nog eens gebruiken
  if (img.dataset.pcOpnieuw) { img.src = IMG + k; return }
  img.dataset.pcOpnieuw = '1'; img.removeAttribute('src'); vul(img);
}

/**
 * Posters die niet laadden nog eens proberen: een <img> doet dat zelf nooit, dus zonder dit bleven ze leeg tot je de app opnieuw
 * opende. Op het web en in de app. Alleen wat echt stuk is; wat nog bezig is of nog moet beginnen (loading=lazy) blijft met rust.
 */
export function laadOpnieuw(doc = globalThis.document) {
  clearTimeout(weerT); weerT = 0;
  for (const img of doc.querySelectorAll('img.fi[src]')) {
    if (!img.complete || img.naturalWidth) continue;
    const src = img.getAttribute('src'); delete img.dataset.pcOpnieuw; img.removeAttribute('src');
    if (img.dataset.pc) vul(img); else img.src = src;
  }
}
/** Na zo lang (ms) nog eens als er een poster niet laadt, en zo vaak achter elkaar. Lukt er weer een, dan begint het tellen opnieuw. */
export const WEER = { ms: 15e3, keer: 6, n: 0 };
let weerT = 0;
/** Een <img> van een poster is niet geladen (core/shell.js). Een blob-adres heeft zijn eigen tweede kans: bijLaadfout. */
export function posterMislukt(img) {
  const src = img.getAttribute('src'); if (!src || src.startsWith('blob:') || weerT || WEER.n >= WEER.keer) return;
  WEER.n++; weerT = setTimeout(() => { weerT = 0; if (isOnline()) laadOpnieuw() }, WEER.ms); weerT.unref?.();
}

async function trim(c) {
  const keys = await c.keys();
  if (keys.length > MAX_PER_BAK) for (const r of keys.slice(0, keys.length - NA_TRIM)) await c.delete(r);
}

/** Een poster kwam helemaal binnen, maar bewaren lukt niet (het toestel is bijna vol): de oudste helft weg, niet meteen de hele bak. Lukt ook dat niet, dan de bak. */
export async function krimp(c, naam) {
  try { const keys = await c.keys(); for (const r of keys.slice(0, Math.ceil(keys.length / 2))) await c.delete(r) }
  catch (e) { await caches.delete(naam).catch(() => {}) }
}

/** Bakken ouder dan de vorige weg (zelfde regel als de service worker). */
export async function ruimOp(nu = Date.now()) {
  const houd = houdBakken(nu);
  for (const k of await caches.keys()) if (k.startsWith('kijkboek-posters') && !houd.includes(k)) await caches.delete(k);
}
