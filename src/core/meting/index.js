// Opstartmeting (alleen om te testen, flags.meten; RELEASE=1 bewaakt dat hij uit staat vóór de App Store).
// Meet de eerste MEET.duur ms na het openen van de app: wanneer wat klaar is, welk werk de hoofddraad bezet houdt, waar
// het beeld hapert, en hoe snel de app op tikken en typen reageert. Daarna stopt hij vanzelf en kost hij niets meer.
//
// - punt(naam): een moment, bijv. 'eerste scherm' (de eerste keer telt, daarna alleen hoe vaak).
// - werk(naam): werk op de hoofddraad (tekenen, verwerken); geeft klaar() terug. Telt mee bij de haperingen.
// - wacht(naam): wachten op iets anders (opslag, server); geeft klaar() terug. Houdt de hoofddraad niet bezet.
// - tel(naam, n): iets tellen (posters, TMDB-verzoeken).
// Hapering: een beeld dat meer dan MEET.haper ms na het vorige komt, met het werk dat toen liep (reken.js).
// Hartslag: een klok van MEET.tik ms. Komt hij te laat, dan was de app zelf bezet (code, opmaak, tekenen, geheugen
// opruimen). Staat het beeld stil terwijl de hartslag op tijd komt, dan ligt het buiten de pagina (iOS).
// Tikken en typen: van je vinger tot het eerstvolgende beeld.
// Bewaard op dit toestel (kb-meting, de laatste MEET.bewaar; weg bij 'Alles wissen'); er gaat niets naar een server.
// Geen titels en geen getypte tekst: alleen tijden, aantallen en namen van knoppen. features/meting toont en deelt het.
import { flags } from '../../flags.js';
import { VERSION } from '../../app.config.js';
import { cacheGet, cacheSet } from '../cache.js';
import { opAchtergrond } from '../levensloop.js';
import { samenvatten } from './reken.js';

export const MEET = { duur: 30e3, haper: 50, tik: 20, laat: 30, klein: 2, maxStukken: 2000, maxPunten: 300, maxActies: 60, bewaar: 5 };
const SLEUTEL = 'kb-meting';
const nu = () => performance.now();
const NIETS = () => {};

const ruw = { punten: new Map(), per: new Map(), stukken: [], haperingen: [], bezet: [], acties: [], tel: {}, achtergrond: false };
let klaar = false, gestart = false, stop = NIETS, stand = () => null;

/** Meten we nu? (flags lezen pas hier: vlaggen op afstand kunnen hem uitzetten, core/opafstand.js) */
export const meetAan = () => !klaar && !!flags.meten;
/** Is de meting van deze start af (en bewaard)? */
export const metingKlaar = () => klaar;

export function punt(naam) {
  if (!meetAan()) return;
  const p = ruw.punten.get(naam);
  if (p) p[2]++; else if (ruw.punten.size < MEET.maxPunten) ruw.punten.set(naam, [naam, nu(), 1]);
}

function stuk(soort, naam) {
  if (!meetAan()) return NIETS;
  const b = nu();
  return () => {
    if (klaar) return;
    const e = nu(), d = e - b, k = soort + ':' + naam;
    let a = ruw.per.get(k);
    if (!a) ruw.per.set(k, a = { soort, naam, totaal: 0, keer: 0, max: 0, eerste: d, begin: b });
    a.totaal += d; a.keer++; if (d > a.max) a.max = d;
    if (soort === 'werk' && d >= MEET.klein && ruw.stukken.length < MEET.maxStukken) ruw.stukken.push([b, e, naam]);
  };
}
/** Werk op de hoofddraad: const klaar = werk('tab zoek'); …; klaar(). */
export const werk = naam => stuk('werk', naam);
/** Wachten op opslag of server: const klaar = wacht('token'); await …; klaar(). */
export const wacht = naam => stuk('wacht', naam);

export function tel(naam, n = 1) { if (meetAan()) ruw.tel[naam] = (ruw.tel[naam] || 0) + n }

// Tijd van een invoer: event.timeStamp (het moment van je vinger) als dat een bruikbare waarde is, anders nu.
function tijdVan(e) {
  const ts = e.timeStamp, n = nu();
  return ts > 0 && ts <= n + 1 && n - ts < 10e3 ? ts : n;
}
// Welke knop: de naam van de actie of het attribuut (nooit een waarde, behalve de tabnaam), anders id of soort element.
function doelVan(el) {
  const k = el?.closest?.('button,a,input,[data-act],[data-tab]') || el;
  if (!k || !k.dataset) return '?';
  if (k.dataset.act) return 'act:' + k.dataset.act;
  if (k.dataset.tab) return 'tab:' + k.dataset.tab;
  const attr = Object.keys(k.dataset)[0];
  return attr ? 'data-' + attr : k.id ? '#' + k.id : String(k.tagName || '?').toLowerCase();
}

/** Start de meting (main.js, zo vroeg mogelijk). standVan() → {films, dom, …} aan het eind (grootte van de app). */
export function startMeting({ standVan } = {}) {
  if (!meetAan() || gestart || typeof requestAnimationFrame !== 'function') return;
  gestart = true; if (standVan) stand = standVan;
  const ac = new AbortController(), opt = { capture: true, passive: true, signal: ac.signal };
  // beeldklok: tijd tussen twee beelden; langer dan MEET.haper ms = een hapering
  let vorig = 0;
  const beeld = () => {
    if (klaar) return;
    const n = nu();
    if (vorig && n - vorig > MEET.haper && ruw.haperingen.length < MEET.maxStukken) ruw.haperingen.push([vorig, n - vorig]);
    vorig = n; requestAnimationFrame(beeld);
  };
  requestAnimationFrame(beeld);
  // hartslag: meer dan MEET.laat ms te laat = de app was bezet van het geplande moment tot nu
  let slag = nu();
  const hart = setInterval(() => {
    const n = nu();
    if (n - slag - MEET.tik > MEET.laat && ruw.bezet.length < MEET.maxStukken) ruw.bezet.push([slag + MEET.tik, n]);
    slag = n;
  }, MEET.tik);
  hart.unref?.();   // alleen in Node (tests)
  // tikken en typen: wacht = tot de app eraan begint, werk = de afhandeling, beeld = tot het volgende beeld
  let los = 0, toets = 0, open = null;
  addEventListener('pointerup', e => { los = tijdVan(e) }, opt);
  addEventListener('keydown', e => { toets = tijdVan(e) }, opt);
  const begin = soort => e => {
    if (klaar || ruw.acties.length >= MEET.maxActies) return;
    const b = nu(), t = tijdVan(e), vinger = soort === 'tik' ? los : toets;
    const van = vinger && t - vinger < 1000 ? Math.min(vinger, t) : t;
    const a = open = [van, soort, doelVan(e.target), b - van, 0, 0];
    requestAnimationFrame(() => setTimeout(() => { a[5] = nu() - van; if (!klaar) ruw.acties.push(a) }));
  };
  const eind = () => { if (open) { open[4] = nu() - (open[0] + open[3]); open = null } };
  addEventListener('click', begin('tik'), opt); addEventListener('input', begin('toets'), opt);
  addEventListener('click', eind, { passive: true, signal: ac.signal }); addEventListener('input', eind, { passive: true, signal: ac.signal });
  const t = setTimeout(rond, Math.max(0, MEET.duur - nu()));
  t.unref?.();   // alleen in Node (tests): houdt het proces niet wakker
  const af = opAchtergrond(() => { if (!klaar) { ruw.achtergrond = true; rond() } }, { eenmalig: true });
  stop = () => { clearTimeout(t); clearInterval(hart); ac.abort(); af() };
}

const samenvatting = loopt => {
  let s = null; try { s = stand() } catch (e) { s = null }
  return samenvatten(ruw, { versie: VERSION, stand: s, loopt, duur: nu(), at: Date.now() });
};
const eerder = () => { const l = cacheGet(SLEUTEL, []); return Array.isArray(l) ? l.filter(x => x && typeof x === 'object') : [] };

// Klaar (na MEET.duur, of de app ging naar de achtergrond): samenvatten, bewaren en stoppen.
function rond() {
  if (klaar) return;
  const s = samenvatting(false);
  klaar = true; stop();
  cacheSet(SLEUTEL, [s, ...eerder()].slice(0, MEET.bewaar));
}

/** De metingen, nieuwste eerst; loopt de meting van deze start nog, dan die bovenaan (loopt: true). */
export function metingen() {
  const l = eerder();
  return gestart && !klaar ? [samenvatting(true), ...l] : l;
}
