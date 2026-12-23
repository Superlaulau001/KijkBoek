// De drie ontwerpen voor Ontdek op een groot scherm, om zelf doorheen te klikken. Het is de gewone app; alleen de bestanden uit a/, b/ of c/
// (en samen/) komen in de plaats van die in src/features/ontdek/. Aan de app zelf verandert niets.
//   ONTWERP=c npx vite --config docs/ontwerp/website/ontdek-proef/proef.vite.mjs        → http://localhost:5173/ontdek (stop eerst je eigen testserver)
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import basis from '../../../../vite.config.js';

const hier = dirname(fileURLToPath(import.meta.url)), app = join(hier, '../../../..'), deel = join(app, 'src/features/ontdek') + '/', welk = process.env.ONTWERP;
if (!['a', 'b', 'c'].includes(welk)) throw new Error('Kies een ontwerp: ONTWERP=a, ONTWERP=b of ONTWERP=c');
/** Het bestand van dit ontwerp dat in de plaats komt van een bestand van de app, of niets. */
const eigen = pad => { const p = pad.split('?')[0]; if (!p.startsWith(deel)) return null; return [welk, 'samen'].map(m => join(hier, m, p.slice(deel.length))).find(f => existsSync(f)) };

const ontwerp = {
  name: 'ontwerp', enforce: 'pre',
  load(id) { const f = eigen(id); return f && /\.(js|css|json)$/.test(f) ? readFileSync(f, 'utf8') : null },
  configureServer(server) {
    // een wijziging in het ontwerp zie je na verversen
    const mappen = [welk, 'samen'].map(m => join(hier, m) + '/'), kaart = server.moduleGraph;
    server.watcher.add(mappen).on('all', (wat, f) => { const m = mappen.find(x => f.startsWith(x)); if (m) for (const x of kaart.getModulesByFile(deel + f.slice(m.length)) || []) kaart.invalidateModule(x) });
    server.middlewares.use((req, res, next) => {
      const f = eigen(join(app, req.url)); if (!f?.endsWith('.webp') || /[?&]import/.test(req.url)) return next();
      res.setHeader('Content-Type', 'image/webp'); res.setHeader('Cache-Control', 'no-store'); res.end(readFileSync(f));
    });
  }
};
export default defineConfig({ ...basis, root: app, cacheDir: join(app, 'node_modules/.vite-ontdek-' + welk), plugins: [ontwerp, ...basis.plugins] });
