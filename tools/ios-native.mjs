// Zet de native iOS-instellingen gelijk met de web-app, zodat niets dubbel wordt bijgehouden:
// - app-naam en versie uit src/app.config.js (APP_NAME, VERSION)
// - achtergrondkleur (opstartscherm, WebView vóór het laden) uit src/styles/tokens.css
// - app-icoon uit public/icons/icon-512.png (opgeschaald naar 1024 px; een scherp icoon komt in de ontwerpfase)
// - talen nl + en (menu's van iOS zelf in de juiste taal) en alleen staand, net als het PWA-manifest
// - apparaateis arm64 (iOS 16+ bestaat alleen voor 64-bit toestellen)
// - buildnummer (CURRENT_PROJECT_VERSION) = aantal commits, nooit lager dan wat er al staat (TestFlight wil elke upload hoger)
// - vaste minimale iOS-versie (MIN_IOS, gelijk aan Capacitor); Xcode's 'aanbevolen' waarde schuift mee met elke Xcode-versie
// Draait vanzelf in `npm run ios` en `npm run ios:sim`, vóór `cap sync`. Schrijft alleen bestanden die echt veranderen.
import { readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { deflateSync, crc32 } from 'node:zlib';
import { APP_NAME, VERSION } from '../src/app.config.js';

const root = new URL('../', import.meta.url);
const pad = p => new URL(p, root);
const APP = 'ios/App/App/';
export const MIN_IOS = '16.0';

// De app staat tijdens de herbouw vast op donker (<html data-theme="dark">): neem de donkere achtergrond.
export const achtergrondUit = css => {
  const blok = css.match(/:root\[data-theme="dark"\]\s*\{([^}]*)\}/);
  const m = blok && blok[1].match(/--kleur-achtergrond:\s*(#[0-9a-fA-F]{6})\b/);
  if (!m) throw new Error('--kleur-achtergrond in :root[data-theme="dark"] niet gevonden in tokens.css');
  return m[1].toUpperCase();
};

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

export function pasConfigAan(json, naam, kleur) {
  const c = JSON.parse(json);
  c.appName = naam;
  c.backgroundColor = kleur;
  return JSON.stringify(c, null, 2) + '\n';
}

const sleutel = (xml, k, waarde) => {
  const re = new RegExp(`(<key>${k}</key>\\s*)(<string>[^<]*</string>|<array>[\\s\\S]*?</array>)`);
  if (re.test(xml)) return xml.replace(re, `$1${waarde}`);
  return xml.replace(/<dict>/, `<dict>\n\t<key>${k}</key>\n\t${waarde}`);
};
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function pasPlistAan(xml, naam) {
  xml = sleutel(xml, 'CFBundleDisplayName', `<string>${esc(naam)}</string>`);
  xml = sleutel(xml, 'CFBundleLocalizations', '<array>\n\t\t<string>nl</string>\n\t\t<string>en</string>\n\t</array>');
  // iOS 16+ draait alleen op 64-bit toestellen; Capacitors sjabloon zegt nog armv7 (32-bit)
  xml = sleutel(xml, 'UIRequiredDeviceCapabilities', '<array>\n\t\t<string>arm64</string>\n\t</array>');
  return sleutel(xml, 'UISupportedInterfaceOrientations', '<array>\n\t\t<string>UIInterfaceOrientationPortrait</string>\n\t</array>');
}

export function pasProjectAan(txt, versie, build) {
  txt = txt
    .replace(/MARKETING_VERSION = [^;]+;/g, `MARKETING_VERSION = ${versie};`)
    .replace(/IPHONEOS_DEPLOYMENT_TARGET = [^;]+;/g, `IPHONEOS_DEPLOYMENT_TARGET = ${MIN_IOS};`);
  return build == null ? txt : txt.replace(/CURRENT_PROJECT_VERSION = [^;]+;/g, `CURRENT_PROJECT_VERSION = ${build};`);
}

/** Hoogste buildnummer dat nu in het Xcode-project staat (0 als er geen geldig nummer staat). */
export const huidigBuild = txt => Math.max(0, ...[...txt.matchAll(/CURRENT_PROJECT_VERSION = (\d+);/g)].map(m => +m[1]));

/** Nieuw buildnummer: het aantal commits, maar nooit lager dan het huidige (ondiepe kopie, andere branch). */
export const kiesBuild = (huidig, commits) => (Number.isInteger(commits) && commits > 0 ? Math.max(huidig, commits) : huidig);

/** Aantal commits tot nu (git rev-list --count HEAD); null zonder git of bij een ondiepe kopie (telt dan te weinig). */
export function telCommits() {
  try {
    const git = (...a) => execFileSync('git', a, { cwd: pad('.').pathname, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    if (git('rev-parse', '--is-shallow-repository') === 'true') return null;
    const n = parseInt(git('rev-list', '--count', 'HEAD'), 10);
    return n > 0 ? n : null;
  } catch (e) { return null; }
}

export function pasStoryboardAan(xml, kleur) {
  const [r, g, b] = rgb(kleur).map(v => (v / 255).toFixed(4));
  return xml.replace(/<color key="backgroundColor"[^>]*\/>/,
    `<color key="backgroundColor" red="${r}" green="${g}" blue="${b}" alpha="1" colorSpace="custom" customColorSpace="sRGB"/>`);
}

/** Een effen PNG (opstartscherm), zonder extra pakketten. */
export function effenPng(maat, kleur) {
  const rij = Buffer.alloc(1 + maat * 3);
  const [r, g, b] = rgb(kleur);
  for (let x = 0; x < maat; x++) rij.set([r, g, b], 1 + x * 3);
  const brok = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(maat, 0); ihdr.writeUInt32BE(maat, 4); ihdr.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), brok('IHDR', ihdr),
    brok('IDAT', deflateSync(Buffer.concat(Array(maat).fill(rij)), { level: 9 })), brok('IEND', Buffer.alloc(0))]);
}

function schrijf(p, inhoud) {
  const oud = existsSync(pad(p)) ? readFileSync(pad(p)) : null;
  const nieuw = Buffer.isBuffer(inhoud) ? inhoud : Buffer.from(inhoud);
  if (oud && oud.equals(nieuw)) return false;
  writeFileSync(pad(p), nieuw);
  console.log('  bijgewerkt:', p);
  return true;
}

function main() {
  if (!existsSync(pad(APP + 'Info.plist'))) throw new Error('Geen iOS-project: eerst `npx cap add ios`.');
  const kleur = achtergrondUit(readFileSync(pad('src/styles/tokens.css'), 'utf8'));
  const lees = p => readFileSync(pad(p), 'utf8');
  schrijf('capacitor.config.json', pasConfigAan(lees('capacitor.config.json'), APP_NAME, kleur));
  schrijf(APP + 'Info.plist', pasPlistAan(lees(APP + 'Info.plist'), APP_NAME));
  const pbx = lees('ios/App/App.xcodeproj/project.pbxproj');
  const commits = telCommits(), build = kiesBuild(huidigBuild(pbx), commits);
  if (commits == null) console.log('  let op: aantal commits onbekend (geen git of ondiepe kopie), buildnummer blijft', build);
  schrijf('ios/App/App.xcodeproj/project.pbxproj', pasProjectAan(pbx, VERSION, build));
  schrijf(APP + 'Base.lproj/LaunchScreen.storyboard', pasStoryboardAan(lees(APP + 'Base.lproj/LaunchScreen.storyboard'), kleur));
  const splash = effenPng(2732, kleur);
  for (const n of ['', '-1', '-2']) schrijf(`${APP}Assets.xcassets/Splash.imageset/splash-2732x2732${n}.png`, splash);
  // icoon: sips is ingebouwd in macOS
  const tmp = join(tmpdir(), `kijkboek-icoon-${process.pid}.png`);
  execFileSync('sips', ['-z', '1024', '1024', pad('public/icons/icon-512.png').pathname, '--out', tmp], { stdio: 'ignore' });
  schrijf(APP + 'Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png', readFileSync(tmp));
  rmSync(tmp, { force: true });
  console.log(`iOS: ${APP_NAME} ${VERSION} (build ${build}), achtergrond ${kleur}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
