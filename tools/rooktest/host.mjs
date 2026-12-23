// Serveert dist/ zoals de host van de website dat doet (Cloudflare, docs/plan-website.md): een bestand als het er is, /privacy → privacy.html, en
// voor al het andere de app. /privacy.html en /index.html stuurt Cloudflare door (307) naar /privacy en /.
// Ook de regels uit _headers gaan mee. Alleen op deze Mac, op een vrije poort.
// uit(true) = doen alsof er geen internet is. slot(true) = het slot van de testversie is verlopen: elk verzoek gaat naar een ander adres.
// mist(true) = er kwam net een andere versie online: vraagt de service worker om een script van deze, dan krijgt hij de app zelf. gemist() = hoe vaak.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const SOORT = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };

export async function startHost(map = new URL('../../dist', import.meta.url).pathname) {
  let uit = false, dicht = '', mist = false, gemist = 0; const is = async f => (await stat(f).catch(() => null))?.isFile();
  // [[pad, [regel, …]], …]; '! Naam' haalt een eerdere regel weg
  const regels = (await readFile(join(map, '_headers'), 'utf8')).split('\n').filter(r => r.trim() && !r.startsWith('#')).reduce((lijst, r) => { if (/^\S/.test(r)) lijst.push([r.trim(), []]); else lijst.at(-1)[1].push(r.trim()); return lijst }, []);
  const kopjes = pad => {
    const h = {};
    for (const [patroon, rij] of regels) if (new RegExp('^' + patroon.replace('*', '.*') + '$').test(pad)) for (const r of rij) { if (r.startsWith('! ')) delete h[r.slice(2)]; else { const i = r.indexOf(':'); h[r.slice(0, i)] = r.slice(i + 1).trim() } }
    return h;
  };
  const slot = createServer((req, res) => res.writeHead(200, { 'Content-Type': 'text/html' }).end('<!doctype html><title>Het slot</title>'));
  await new Promise(r => slot.listen(0, 'localhost', r));
  const server = createServer(async (req, res) => {
    if (uit) return req.socket.destroy();
    if (dicht) return res.writeHead(302, { Location: dicht }).end();
    let pad; try { pad = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)) } catch (e) { return res.writeHead(400).end() }
    if (pad.endsWith('.html') && await is(join(map, pad))) return res.writeHead(307, { Location: pad === '/index.html' ? '/' : pad.slice(0, -5) }).end();
    const kies = [join(map, pad), join(map, pad + '.html'), join(map, 'index.html')]; let f = kies[2];
    if (mist && pad.startsWith('/assets/') && (req.headers.referer || '').endsWith('/sw.js')) gemist++;
    else for (const k of kies) if (k.startsWith(map) && await is(k)) { f = k; break }
    res.writeHead(200, { ...kopjes(pad), 'Content-Type': SOORT[extname(f)] || 'application/octet-stream' }).end(await readFile(f));
  });
  await new Promise(r => server.listen(0, 'localhost', r));
  return {
    url: `http://localhost:${server.address().port}/`, uit(v) { uit = v; if (v) server.closeAllConnections() }, slot(v) { dicht = v ? `http://localhost:${slot.address().port}/` : '' },
    mist(v) { mist = v; gemist = 0 }, gemist: () => gemist,
    stop() { for (const s of [server, slot]) { s.close(); s.closeAllConnections() } }
  };
}
