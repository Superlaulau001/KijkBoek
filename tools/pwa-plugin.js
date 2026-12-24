// Vite-plugin voor de webversie (PWA):
// - zet APP_NAME en de Content-Security-Policy in index.html (%APP_NAME%, %CSP%), en in de proef bioscoopavond.html (%CSP_FILM%)
// - maakt manifest.webmanifest uit src/pwa/manifest.template.json, en _headers met de regels voor de host (Cloudflare)
// - maakt sw.js uit src/pwa/sw.template.js, met de lijst van gebouwde bestanden
//   en een VERSIE die automatisch verandert als de inhoud verandert
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { APP_NAME, VERSION } from '../src/app.config.js';
import { SUPABASE, PROJECTEN } from '../src/core/auth/project.js';
import { TESTFILM } from '../src/features/bioscoopavond/testfilm.js';

const root = new URL('../', import.meta.url);
const read = p => readFileSync(new URL(p, root), 'utf8');

// bestanden uit public/ die offline beschikbaar moeten zijn (zelfde keuze als de oude sw.js)
const PUBLIEK = [
  'fonts/jost.woff2',
  'fonts/jost-ext.woff2',
  'fonts/literata-cursief.woff2',
  'fonts/literata-cursief-ext.woff2',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/tmdb.svg',
  'privacy.html',   // te lezen vóór het inloggen en in Instellingen
  'voorwaarden.html',
  'spelregels.html',   // van de filmquiz
  'pagina.css',
  'pagina.js'
];

// de posterregels uit core/posterbakken.js, als gewone code voor in sw.js (een service worker kan hier niet importeren)
export const posterbakken = () => read('src/core/posterbakken.js').replace(/^export /gm, '');

// Content-Security-Policy: de browser voert alleen scripts van de app zelf uit en praat alleen met deze adressen.
// Een tweede slot bij XSS (ingevoegde tekst die code wil uitvoeren), straks belangrijk bij chat en reviews van anderen.
// Inline JavaScript (onload="…") mag niet: tools/check-regels.mjs (regel 5c) bewaakt dat. Inline style mag wel (veel style="…").
// Supabase (fase 1): het project uit src/core/auth/project.js, https voor inloggen/sync en wss voor Realtime (later).
// Clips (staat uit) zou YouTube nodig hebben in script-src/frame-src: bewust niet toegestaan.
// Plaatjes van Supabase alleen uit de bak van Ontdek (migratie 26): foto's van makers, filmbeelden en tekeningen van filmhuizen.
const beelden = p => p.url + '/storage/v1/object/public/ontdek/';
export function csp(dev = false) {
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://image.tmdb.org " + beelden(SUPABASE) + (dev ? ' ' + beelden(PROJECTEN.test) : ''),
    "font-src 'self'",
    "connect-src 'self' https://api.themoviedb.org https://image.tmdb.org " + SUPABASE.url + ' ' + SUPABASE.url.replace(/^https:/, 'wss:') + (dev ? ' ws: wss: ' + PROJECTEN.test.url : ''),   // dev: Vite live verversen, en het testproject (?project=test, zie project.js)
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'"
  ].join('; ');
}

/**
 * De regels van de losse pagina bioscoopavond.html (%CSP_FILM%): alleen die pagina zelf en het adres van de film. Bij media-src staat blob:, want zo
 * geeft hls.js de film aan de browser, en data: voor het lege bestandje dat hls.js bij elke ondertitel zet, en voor de tel stilte in speler.js. De app
 * houdt haar eigen regels hierboven, en die laten geen film toe.
 */
export function filmCsp(dev = false, film = new URL(TESTFILM.src).origin) {
  return [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src 'self' ${film}` + (dev ? ' ws: wss:' : ''),   // dev: Vite live verversen
    `media-src blob: data: ${film}`,
    "base-uri 'none'",
    "form-action 'none'"
  ].join('; ');
}

/**
 * _headers: regels die Cloudflare bij elk bestand meestuurt (docs/plan-website.md, stap 4). Dezelfde beveiligingsregels als in index.html, plus wat in
 * een meta-tag niet kan: andere sites mogen ons niet in een kader zetten (onze eigen site wel: het inlogscherm toont zo het privacybeleid).
 * no-transform: Cloudflare mag niets aan een pagina toevoegen, zoals een bezoekersteller. Het zet ook inpakken uit; daarom geldt het niet voor
 * /assets, waar de grote bestanden staan.
 * cinema: Fillem's Cinema zit in deze build (tools/website.mjs). Die pagina krijgt haar eigen regels in plaats van die van de app, want de browser houdt
 * zich aan allebei, en die van de app laten geen film toe.
 */
export const hostRegels = (cinema = false) => `# Gemaakt door tools/pwa-plugin.js: pas het daar aan.
/*
  Content-Security-Policy: ${csp()}; frame-ancestors 'self'
  Strict-Transport-Security: max-age=31536000
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Cache-Control: public, max-age=0, must-revalidate, no-transform
/assets/*
  ! Cache-Control
  Cache-Control: public, max-age=0, must-revalidate
${cinema ? `/${CINEMA_MAP}/*
  ! Cache-Control
  Cache-Control: public, max-age=0, must-revalidate
/bioscoopavond*
  ! Content-Security-Policy
  Content-Security-Policy: ${filmCsp()}; frame-ancestors 'none'
` : ''}`;

/** De map in dist/ met de bestanden van Fillem's Cinema, los van die van de app. */
export const CINEMA_MAP = 'cinema';

/** Het eerste woord van elk adres van de app, uit de registraties van de schermen (adres: { pad: 'film' }, zie src/core/router.js). */
export function appPaden(map = new URL('src/features/', root)) {
  const js = readdirSync(map, { recursive: true }).filter(f => f.endsWith('.js')).map(f => readFileSync(new URL(f, map), 'utf8')).join('\n');
  return [...new Set(['', 'index.html', ...[...js.matchAll(/\bpad: '([a-z-]*)'/g)].map(m => m[1])])].sort();
}
const manifest = () => read('src/pwa/manifest.template.json').replaceAll('__APP_NAME__', APP_NAME);

/** De naam van deze versie: verandert er iets aan wat de browser krijgt, dan verandert hij mee, en haalt de service worker alles opnieuw op.
 *  regels: ook de beveiligingsregels tellen mee. Ze staan in index.html; met alleen een nieuw adres daarin hield een browser anders de oude. */
export function versieVan(gebouwd, bundle, regels = hostRegels()) {
  const h = createHash('sha256');
  for (const f of gebouwd) { const b = bundle[f]; h.update(f); h.update(b.type === 'chunk' ? b.code : b.source); }
  for (const f of PUBLIEK) h.update(readFileSync(new URL('public/' + f, root)));
  for (const deel of [read('index.html'), manifest(), read('src/pwa/sw.template.js'), posterbakken(), regels]) h.update(deel);
  return `kijkboek-${VERSION}-${h.digest('hex').slice(0, 8)}`;
}

const vulIn = (html, ctx) => html.replaceAll('%APP_NAME%', APP_NAME).replace('%CSP%', csp(!!ctx.server)).replace('%CSP_FILM%', filmCsp(!!ctx.server));
/** Voor de losse build van bioscoopavond.html (tools/website.mjs): alleen de naam en de beveiligingsregels, geen service worker. */
export const paginaPlugin = () => ({ name: 'kijkboek-pagina', transformIndexHtml: vulIn });

export default function pwaPlugin({ cinema = false } = {}) {
  return {
    name: 'kijkboek-pwa',
    transformIndexHtml: vulIn,
    // tijdens `npm run dev` het manifest gewoon serveren
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url.endsWith('/manifest.webmanifest')) return next();
        res.setHeader('Content-Type', 'application/manifest+json');
        res.end(manifest());
      });
    },
    generateBundle(_, bundle) {
      this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: manifest() });
      const gebouwd = Object.keys(bundle).filter(f => f !== 'sw.js').sort();
      this.emitFile({ type: 'asset', fileName: '_headers', source: hostRegels(cinema) });   // na de lijst: de host serveert hem niet, dus de service worker mag hem niet zoeken
      // index.html maakt Vite pas na deze stap aan, dus die staat er vast in (nodig om offline te starten)
      const lijst = ['./', ...new Set(['index.html', ...gebouwd, 'manifest.webmanifest', ...PUBLIEK])];
      const sw = read('src/pwa/sw.template.js')
        .replace('__VERSIE__', JSON.stringify(versieVan(gebouwd, bundle, hostRegels(cinema))))
        .replace('__BESTANDEN__', JSON.stringify(lijst, null, 2))
        .replace('__PADEN__', JSON.stringify(appPaden()))
        .replace('__POSTERBAKKEN__', posterbakken());
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: sw });
    }
  };
}
