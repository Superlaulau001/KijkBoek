// Serveert dist/ zoals de host van de website dat doet (Cloudflare, docs/plan-website.md): een bestand als het er is, /privacy → privacy.html, en
// voor al het andere de app. /privacy.html en /index.html stuurt Cloudflare door (307) naar /privacy en /.
// Alleen op deze Mac, op een vrije poort. uit(true) = doen alsof er geen internet is.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const SOORT = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };

export async function startHost(map = new URL('../../dist', import.meta.url).pathname) {
  let uit = false; const is = async f => (await stat(f).catch(() => null))?.isFile();
  const server = createServer(async (req, res) => {
    if (uit) return req.socket.destroy();
    let pad; try { pad = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)) } catch (e) { return res.writeHead(400).end() }
    if (pad.endsWith('.html') && await is(join(map, pad))) return res.writeHead(307, { Location: pad === '/index.html' ? '/' : pad.slice(0, -5) }).end();
    const kies = [join(map, pad), join(map, pad + '.html'), join(map, 'index.html')]; let f = kies[2];
    for (const k of kies) if (k.startsWith(map) && await is(k)) { f = k; break }
    res.writeHead(200, { 'Content-Type': SOORT[extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }).end(await readFile(f));
  });
  await new Promise(r => server.listen(0, 'localhost', r));
  return { url: `http://localhost:${server.address().port}/`, uit(v) { uit = v; if (v) server.closeAllConnections() }, stop() { server.close(); server.closeAllConnections() } };
}
