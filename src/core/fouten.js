// Foutmeldingen uit de app (docs/plan-drukte.md, stap 3): gaat er bij iemand iets mis, dan weten wij het ook. Weg gaat: de foutmelding, de plek in onze code, het
// scherm, de versie en het soort toestel. Geen naam, geen account, geen filmtitels; de server telt alleen hoe vaak het voorkomt (migratie 48).
// Wat telt: fouten die niemand opving, en wat de app zelf met console.error opschrijft (dat doen we alleen bij iets wat niet hoort; een slechte verbinding is een
// console.warn). Elke fout gaat hooguit één keer per dag van dit toestel, dus het aantal zegt ongeveer bij hoeveel mensen het misging.
// Zonder internet of vóór het inloggen blijft hij staan (kb-fouten) en gaat hij later mee.
import { flags } from '../flags.js';
import { VERSION } from '../app.config.js';
import { onthoudenAccount } from './auth/index.js';
import { cacheGet, cacheSet } from './cache.js';
import { veilig, of } from './gedeeld/rpc.js';
import { gespreid } from './geduld.js';
import { isOnline } from './levensloop.js';
import { isNative } from './platform.js';

const SLEUTEL = 'kb-fouten';
/** Hooguit zoveel verschillende per dag, en zo lang na de fout versturen we hem (gespreid: gaat er bij iedereen iets mis, dan niet allemaal tegelijk). */
export const HOOGUIT = 10, WACHT_MS = 10e3;
/** Hoort erbij: geen verbinding, zelf afgebroken, of iets van de browser of een extensie. */
const GEWOON = /load failed|failed to fetch|networkerror|network connection|the internet connection|timed? ?out|abort|resizeobserver|^script error|sync gestopt/i;

/** De melding zonder iets van de gebruiker: wat tussen aanhalingstekens staat kan een titel of een bericht zijn. Alleen stukjes van onze eigen code blijven. */
export function schoon(tekst) {
  return String(tekst || '').replace(/\s+/g, ' ')
    .replace(/\((reading|evaluating) '([\w$.?()[\]]{1,60})'\)/g, '($1 $2)')
    .replace(/"[^"]*"?|`[^`]*`?|“[^”]*”?|‘[^’]*’?|(^|[\s(:=])'.*'/g, '$1…')
    .replace(/\S+@\S+/g, '…').replace(/\w+:\/\/\S+/g, '…').replace(/[0-9a-f]{8}-[0-9a-f-]{20,}/gi, '…').replace(/\d{4,}/g, '…').trim().slice(0, 200);
}
/** De eerste plek in de stapel, zonder adres: 'index-Ab1.js:1:2345'. */
export const plekVan = stapel => /([\w.-]{1,60}\.js)(?:\?[^\s:)]*)?:(\d+):(\d+)/.exec(String(stapel || ''))?.slice(1).join(':') || '';
/** 'app iOS 18' of 'web Chrome 131'. */
export function toestel(ua = globalThis.navigator?.userAgent || '', native = isNative()) {
  const ios = /(?:iPhone|CPU) OS (\d+)/.exec(ua), wie = /(Edg|Firefox)\/(\d+)/.exec(ua) || /(Chrome)\/(\d+)/.exec(ua) || /(Version)\/(\d+)[^ ]* .*Safari/.exec(ua);
  if (native) return 'app iOS' + (ios ? ' ' + ios[1] : '');
  return wie ? `web ${{ Edg: 'Edge', Version: 'Safari' }[wie[1]] || wie[1]} ${wie[2]}` : 'web anders';
}

let scherm = () => '', timer = null, kent = true;
const dag = () => new Date().toISOString().slice(0, 10);
/** {dag, al: wat er vandaag al bij zat, wacht: wat nog weg moet} */
const stand = () => { const s = cacheGet(SLEUTEL, {}), nieuw = s.dag !== dag(); return { dag: dag(), al: nieuw || !Array.isArray(s.al) ? [] : s.al, wacht: Array.isArray(s.wacht) ? s.wacht : [] } };

/** Er ging iets mis. e = een Error, of iets anders wat gegooid werd. Gooit zelf nooit. */
export function meldFout(e) {
  try {
    const isFout = e && typeof e === 'object', melding = schoon([isFout && e.name !== 'Error' && e.name, isFout && e.code, isFout ? e.message : e].filter(x => x && typeof x !== 'object').join(' ')), stapel = isFout ? e.stack : '';
    if (!melding || GEWOON.test(isFout ? `${e.name} ${e.message}` : String(e)) || /-extension:\/\//.test(stapel)) return;
    const f = { melding, plek: plekVan(stapel), scherm: scherm(), versie: VERSION, toestel: toestel() }, s = stand(), k = `${melding}|${f.plek}`;
    if (s.al.includes(k) || s.al.length >= HOOGUIT) return;
    s.al.push(k); s.wacht = [...s.wacht, f].slice(-HOOGUIT); cacheSet(SLEUTEL, s); straks();
  } catch (x) {}
}
function straks() { if (!timer) { timer = setTimeout(() => { timer = null; verstuur() }, gespreid(WACHT_MS, 1)); timer?.unref?.() } }

/** Versturen wat er staat. Lukt het niet, dan blijft het staan tot de volgende keer dat de app opent. */
export async function verstuur() {
  if (!kent || !onthoudenAccount() || !isOnline()) return;
  for (const f of stand().wacht) {
    const r = await veilig(async c => { of(await c.rpc('meld_fout', f)); return { ok: true } }, new Set());
    if (r.fout) { if (r.fout === 'niet-beschikbaar') kent = false; return }   // de server kent dit nog niet
    const s = stand(), i = s.wacht.findIndex(x => JSON.stringify(x) === JSON.stringify(f)); if (i >= 0) { s.wacht.splice(i, 1); cacheSet(SLEUTEL, s) }
  }
}

/** Aan het begin van de app. welkScherm() → de naam van het scherm ('film', 'profiel'), nooit wat erop staat. */
export function bewaakFouten(welkScherm, { win = globalThis, con = console } = {}) {
  if (!flags.fouten || !flags.accounts) return;
  scherm = () => { try { return String(welkScherm() || '') } catch (e) { return '' } };
  win.addEventListener?.('error', e => { if (e.error || e.message) meldFout(e.error || e.message) });
  win.addEventListener?.('unhandledrejection', e => meldFout(e.reason));
  const echt = con.error.bind(con); con.error = (...a) => { echt(...a); const e = a.find(x => x instanceof Error); if (e) meldFout(e) };
  if (stand().wacht.length) straks();   // van de vorige keer
}
