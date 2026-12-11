// Vite-plugin voor de webversie (PWA):
// - zet APP_NAME en de Content-Security-Policy in index.html (%APP_NAME%, %CSP%)
// - maakt manifest.webmanifest uit src/pwa/manifest.template.json
// - maakt sw.js uit src/pwa/sw.template.js, met de lijst van gebouwde bestanden
//   en een VERSIE die automatisch verandert als de inhoud verandert
// - 6-maandenregel: ontbreekt films.json of is hij 180 dagen of ouder (datum in het bestand), dan gaat
//   hij niet in de offline-lijst en faalt de release-build (CI of RELEASE=1); lokaal alleen een waarschuwing
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { APP_NAME, VERSION } from '../src/app.config.js';
import { catalogusDagen, MAX_DAGEN } from '../src/core/tmdb/bewaar.js';
import { huidigeDatum } from './filmlijst.mjs';
import { SUPABASE } from '../src/core/auth/project.js';
import { flags } from '../src/flags.js';

const root = new URL('../', import.meta.url);
const read = p => readFileSync(new URL(p, root), 'utf8');

// bestanden uit public/ die offline beschikbaar moeten zijn (zelfde keuze als de oude sw.js)
const PUBLIEK = [
  'films.json',
  'fonts/marquee-800.woff2',
  'fonts/kop-700.woff2',
  'fonts/tekst-400.woff2',
  'fonts/tekst-700.woff2',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/tmdb.svg'
];

// de posterregels uit core/posterbakken.js, als gewone code voor in sw.js (een service worker kan hier niet importeren)
export const posterbakken = () => read('src/core/posterbakken.js').replace(/^export /gm, '');

// Content-Security-Policy: de browser voert alleen scripts van de app zelf uit en praat alleen met deze adressen.
// Een tweede slot bij XSS (ingevoegde tekst die code wil uitvoeren), straks belangrijk bij chat en reviews van anderen.
// Inline JavaScript (onload="…") mag niet: tools/check-regels.mjs (regel 5c) bewaakt dat. Inline style mag wel (veel style="…").
// Supabase (fase 1): het project uit src/core/auth/project.js, https voor inloggen/sync en wss voor Realtime (later).
// Clips (staat uit) zou YouTube nodig hebben in script-src/frame-src: bewust niet toegestaan.
export function csp(dev = false) {
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://image.tmdb.org",
    "font-src 'self'",
    "connect-src 'self' https://api.themoviedb.org https://image.tmdb.org " + SUPABASE.url + ' ' + SUPABASE.url.replace(/^https:/, 'wss:') + (dev ? ' ws: wss:' : ''),   // dev: Vite live verversen
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'"
  ].join('; ');
}

const manifest = () => read('src/pwa/manifest.template.json').replaceAll('__APP_NAME__', APP_NAME);

export default function pwaPlugin() {
  return {
    name: 'kijkboek-pwa',
    transformIndexHtml: (html, ctx) => html.replaceAll('%APP_NAME%', APP_NAME).replace('%CSP%', csp(!!ctx.server)),
    // tijdens `npm run dev` het manifest gewoon serveren
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url.endsWith('/manifest.webmanifest')) return next();
        res.setHeader('Content-Type', 'application/manifest+json');
        res.end(manifest());
      });
    },
    generateBundle(_, bundle) {
      // flags.filmlijst uit (deel C): de app gebruikt films.json niet, dus ook niet offline bewaren (3,9 MB minder downloaden)
      const dagen = catalogusDagen(huidigeDatum()), oud = dagen >= MAX_DAGEN;
      if (oud && flags.filmlijst) {
        const tekst = dagen === Infinity ? 'public/films.json ontbreekt of heeft geen datum: draai npm run filmlijst' : `public/films.json is ${dagen} dagen oud (max ${MAX_DAGEN}): draai npm run filmlijst`;
        if (process.env.CI || process.env.RELEASE) this.error(tekst); else this.warn(tekst + ' (niet in de offline-lijst gezet)');
      }
      const publiek = PUBLIEK.filter(f => !((oud || !flags.filmlijst) && f === 'films.json'));
      this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: manifest() });
      const gebouwd = Object.keys(bundle).filter(f => f !== 'sw.js').sort();
      // index.html maakt Vite pas na deze stap aan, dus die staat er vast in (nodig om offline te starten)
      const lijst = ['./', ...new Set(['index.html', ...gebouwd, 'manifest.webmanifest', ...publiek])];
      // hash over de inhoud van alle gebouwde bestanden: andere inhoud = nieuwe versie
      const h = createHash('sha256');
      for (const f of gebouwd) { const b = bundle[f]; h.update(f); h.update(b.type === 'chunk' ? b.code : b.source); }
      for (const f of publiek) h.update(readFileSync(new URL('public/' + f, root)));
      h.update(read('index.html')); h.update(manifest()); h.update(read('src/pwa/sw.template.js')); h.update(posterbakken());
      const versie = `kijkboek-${VERSION}-${h.digest('hex').slice(0, 8)}`;
      const sw = read('src/pwa/sw.template.js')
        .replace('__VERSIE__', JSON.stringify(versie))
        .replace('__BESTANDEN__', JSON.stringify(lijst, null, 2))
        .replace('__POSTERBAKKEN__', posterbakken());
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: sw });
    }
  };
}
