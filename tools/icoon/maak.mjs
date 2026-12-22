// Maakt alle icoonplaatjes uit icoon.svg: node tools/icoon/maak.mjs
// - icoon-1024.png (het icoon van de iOS-app, gezet door tools/ios-native.mjs) en public/icons/*.png (webapp)
// - spoel@2x.png en spoel@3x.png: alleen de spoel, zonder het blauw erachter, voor het opstartscherm van de iOS-app (tools/ios-native.mjs)
// - public/splash/*.png: opstartplaatjes van de webapp op een iPhone, in de achtergrondkleur uit tokens.css
// - index.html: het plaatje van het openingsscherm (#intro) en het versienummer achter de opstartplaatjes
// Het blauw van het icoon is altijd dat van de app: dit script geeft het vlak met id="achtergrond" in icoon.svg de kleur --kleur-achtergrond uit tokens.css.
// Nieuw icoon? Vervang icoon.svg (512 bij 512, letters als vorm en niet als tekst) en draai dit opnieuw, en daarna tools/ios-native.mjs.
// Tekent met Google Chrome, net als de rooktest: een schermfoto heeft geen doorzichtigheid, en die mag Apple niet in een icoon.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { achtergrondUit, SPOEL } from '../ios-native.mjs';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const pad = p => fileURLToPath(new URL('../../' + p, import.meta.url));
const kleur = achtergrondUit(readFileSync(pad('src/styles/tokens.css'), 'utf8'));
const svg = readFileSync(pad('tools/icoon/icoon.svg'), 'utf8').replace(/(id="achtergrond" fill=")#\w+/, `$1${kleur}`), src = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
writeFileSync(pad('tools/icoon/icoon.svg'), svg);
const html = readFileSync(pad('index.html'), 'utf8');
const map = mkdtempSync(join(tmpdir(), 'icoon-'));

/** Een plaatje van w bij h met het icoon in het midden; stijl = de maat (en ronde hoeken) van het icoon. */
function teken(bestand, w, h, stijl) {
  const pagina = join(map, 'icoon.html');
  writeFileSync(pagina, `<!doctype html><body style="margin:0;height:100vh;display:grid;place-items:center;background:${kleur}"><img src="${src}" style="display:block;${stijl}">`);
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', '--force-device-scale-factor=1', '--user-data-dir=' + join(map, 'chrome'),
    `--window-size=${w},${h}`, '--screenshot=' + pad(bestand), 'file://' + pagina], { stdio: 'ignore' });
  const png = readFileSync(pad(bestand)), maat = [png.readUInt32BE(16), png.readUInt32BE(20)], soort = png[25];
  if (maat[0] !== w || maat[1] !== h || soort !== 2) throw new Error(`${bestand}: ${maat.join(' bij ')}, soort ${soort}; verwacht ${w} bij ${h} zonder doorzichtigheid`);
  console.log(`  ${bestand} (${Math.round(png.length / 1024)} kB)`);
}

try {
  teken('tools/icoon/icoon-1024.png', 1024, 1024, 'width:100vw');
  for (const n of SPOEL.schalen) {   // met sips: die houdt de achtergrond doorzichtig, een schermfoto niet
    const maat = SPOEL.max * n, bron = join(map, 'spoel.svg'), los = svg.replace(/\s*<path id="achtergrond"[^>]*\/>/, '');
    if (los === svg) throw new Error('icoon.svg: het vlak met id="achtergrond" ontbreekt');
    writeFileSync(bron, los.replace(/width="\d+" height="\d+"/, `width="${maat}" height="${maat}"`));
    execFileSync('sips', ['-s', 'format', 'png', bron, '--out', pad(`tools/icoon/spoel@${n}x.png`)], { stdio: 'ignore' });
    console.log(`  tools/icoon/spoel@${n}x.png`);
  }
  teken('public/icons/icon-512-maskable.png', 512, 512, 'width:80vw');   // Android knipt er een rondje uit: kleiner, anders valt het puntje eraf
  for (const [naam, maat] of [['icon-512', 512], ['icon-192', 192], ['apple-touch-icon', 180]]) {
    execFileSync('sips', ['-z', maat, maat, pad('tools/icoon/icoon-1024.png'), '--out', pad(`public/icons/${naam}.png`)].map(String), { stdio: 'ignore' });
    console.log(`  public/icons/${naam}.png`);
  }
  for (const m of new Set([...html.matchAll(/splash\/(\d+x\d+)\.png/g)].map(x => x[1]))) {
    const [w, h] = m.split('x').map(Number);
    teken(`public/splash/${m}.png`, w, h, 'width:40vw;border-radius:22.4%');   // even groot en rond als #intro img
  }
} finally { rmSync(map, { recursive: true, force: true }) }

const versie = createHash('sha256').update(svg).update(kleur).digest('hex').slice(0, 6);
writeFileSync(pad('index.html'), html.replace(/(splash\/\d+x\d+\.png)\?v=\w+/g, `$1?v=${versie}`).replace(/(<div id="intro"[^>]*><img src=")[^"]*/, `$1${src}`));
console.log('  index.html');
