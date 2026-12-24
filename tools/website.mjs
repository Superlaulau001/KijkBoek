// Bouwt de website voor test.fillem.nl (`npm run website`, dat eerst alles test): de app, en daarna Fillem's Cinema als losse pagina ernaast.
// De Cinema (docs/plan-bioscoopavond.md) is nog een proef met een testfilm. Daarom zit hij niet in de iOS-app (die gebruikt `npm run build`) en niet in
// de website voor iedereen (RELEASE=website). Het zijn twee aparte builds: zo verandert er niets aan de bestanden van de app, en bewaart de service
// worker de plaatjes van de zaal (5,5 MB) niet vooraf. Die komen pas als je de Cinema opent.
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { CINEMA_MAP, paginaPlugin } from './pwa-plugin.js';

/** Hoort de Cinema in deze build? Nooit in een versie voor iedereen. */
export const metCinema = (omgeving = process.env) => !omgeving.RELEASE;

export async function bouw() {
  const cinema = metCinema(); process.env.CINEMA = cinema ? '1' : '';   // vite.config.js leest dit
  const { default: app } = await import('../vite.config.js');
  await build();
  if (!cinema) return;
  await build({
    configFile: false, root: fileURLToPath(new URL('../', import.meta.url)), base: '/', plugins: [paginaPlugin()],
    define: app.define,   // ook de pagina zelf kijkt of hij mee mag doen (zaalOpen in core/bioscoop.js); anders stuurt hij je naar Start
    build: {
      outDir: 'dist', emptyOutDir: false, copyPublicDir: false, assetsDir: CINEMA_MAP, chunkSizeWarningLimit: 600, target: app.build.target,
      assetsInlineLimit: 0,   // geen plaatjes in de code zelf: de zaal haalt ze op met fetch, en dat laten de beveiligingsregels alleen vanaf onze eigen site toe
      rollupOptions: { input: 'bioscoopavond.html' }
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await bouw();
