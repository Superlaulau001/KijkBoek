// Zet de native iOS-instellingen gelijk met de web-app, zodat niets dubbel wordt bijgehouden:
// - app-naam en versie uit src/app.config.js (APP_NAME, VERSION)
// - achtergrondkleur (opstartscherm, WebView vóór het laden) uit src/styles/tokens.css
// - opstartscherm: die kleur met de spoel (tools/icoon/spoel@2x.png en @3x.png), precies zoals #intro van de webpagina (src/styles/opening.css)
// - app-icoon uit tools/icoon/icoon-1024.png (gemaakt uit icoon.svg met tools/icoon/maak.mjs)
// - talen nl + en (menu's van iOS zelf in de juiste taal) en alleen staand, net als het PWA-manifest
// - apparaateis arm64 (iOS 16+ bestaat alleen voor 64-bit toestellen)
// - buildnummer (CURRENT_PROJECT_VERSION) = aantal commits, nooit lager dan wat er al staat (TestFlight wil elke upload hoger)
// - 120 beeldjes per seconde op een iPhone die dat kan (zonder die sleutel houdt iOS bewegingen op 60)
// - altijd donker (toetsenbord en vensters van iOS), lichte statusbalk vanaf het openen, en de zin waarmee iOS om toestemming voor Foto's vraagt (nl.lproj en en.lproj)
// - vaste minimale iOS-versie (MIN_IOS, gelijk aan Capacitor); Xcode's 'aanbevolen' waarde schuift mee met elke Xcode-versie
// Draait vanzelf in `npm run ios` en `npm run ios:sim`, vóór `cap sync`. Schrijft alleen bestanden die echt veranderen.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { APP_NAME, VERSION } from '../src/app.config.js';

const root = new URL('../', import.meta.url);
const pad = p => new URL(p, root);
const APP = 'ios/App/App/';
export const MIN_IOS = '16.0';

export const achtergrondUit = css => {
  const blok = css.match(/:root\s*\{([^}]*)\}/);
  const m = blok && blok[1].match(/--kleur-achtergrond:\s*(#[0-9a-fA-F]{6})\b/);
  if (!m) throw new Error('--kleur-achtergrond in :root niet gevonden in tokens.css');
  return m[1].toUpperCase();
};

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

export function pasConfigAan(json, naam, kleur) {
  const c = JSON.parse(json);
  c.appName = naam;
  c.backgroundColor = kleur;
  // De statusbalk (tijd, batterij) meteen licht op ons blauw. Zonder dit volgt hij de lichte of donkere stand van de iPhone tot de webpagina draait
  // (src/core/statusbalk.js), en zet Capacitor hem na een scherm van iOS zelf weer zo terug. 'DARK' = lichte tekst op een donkere achtergrond.
  c.plugins = { ...c.plugins, SystemBars: { ...c.plugins?.SystemBars, style: 'DARK' }, StatusBar: { ...c.plugins?.StatusBar, style: 'DARK' } };
  return JSON.stringify(c, null, 2) + '\n';
}

const sleutel = (xml, k, waarde) => {
  const re = new RegExp(`(<key>${k}</key>\\s*)(<string>[^<]*</string>|<array>[\\s\\S]*?</array>|<true/>|<false/>)`);
  if (re.test(xml)) return xml.replace(re, `$1${waarde}`);
  return xml.replace(/<dict>/, `<dict>\n\t<key>${k}</key>\n\t${waarde}`);
};
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** Waarom de app bij je foto's wil, in de taal van de iPhone. In Info.plist zelf staat de Nederlandse zin. */
export const FOTOS = {
  nl: naam => `${naam} bewaart een afbeelding alleen in Foto's als jij dat kiest.`,
  en: naam => `${naam} only saves an image to Photos when you choose to.`,
};
/** Waarom de app bij je camera wil: alleen als je zelf 'Maak foto' kiest, bij je profielfoto (features/profiel) of een maker op Ontdek (features/makers). */
export const CAMERA = {
  nl: naam => `${naam} gebruikt de camera alleen als jij een foto maakt.`,
  en: naam => `${naam} only uses the camera when you take a photo.`,
};
/** De inhoud van <taal>.lproj/InfoPlist.strings. */
export const plistTaal = (naam, taal) => `NSPhotoLibraryAddUsageDescription = ${JSON.stringify(FOTOS[taal](naam))};\nNSCameraUsageDescription = ${JSON.stringify(CAMERA[taal](naam))};\n`;

export function pasPlistAan(xml, naam) {
  xml = sleutel(xml, 'CFBundleDisplayName', `<string>${esc(naam)}</string>`);
  // Zonder deze zin sluit iOS de app af bij 'Bewaar in Foto's' (lang drukken op een affiche), en staat 'Bewaar afbeelding' niet in het deelmenu
  xml = sleutel(xml, 'NSPhotoLibraryAddUsageDescription', `<string>${esc(FOTOS.nl(naam))}</string>`);
  // En zonder deze sluit iOS de app zodra je bij het kiezen van een foto 'Maak foto' aantikt
  xml = sleutel(xml, 'NSCameraUsageDescription', `<string>${esc(CAMERA.nl(naam))}</string>`);
  xml = sleutel(xml, 'UIStatusBarStyle', '<string>UIStatusBarStyleLightContent</string>');   // op het opstartscherm; daarna: plugins in pasConfigAan
  // De app is altijd donker. Zonder dit volgen het toetsenbord en de vensters van iOS zelf de lichte stand van de iPhone
  xml = sleutel(xml, 'UIUserInterfaceStyle', '<string>Dark</string>');
  xml = sleutel(xml, 'CFBundleLocalizations', '<array>\n\t\t<string>nl</string>\n\t\t<string>en</string>\n\t</array>');
  // Verklaring aan Apple (akkoord van Laurens, 24 december 2026): alleen gewone https, geen eigen versleuteling. Komt die er ooit bij, dan moet dit weg
  xml = sleutel(xml, 'ITSAppUsesNonExemptEncryption', '<false/>');
  // Een iPhone met een 120 Hz-scherm houdt de bewegingen van een app op 60 beeldjes per seconde, tenzij de app dit zegt. Dan mag alles wat met transform of opacity
  // beweegt er 120 (features/zoeken/style.css). Uitleg van Apple: 'Optimizing iPhone and iPad apps to support ProMotion displays'
  xml = sleutel(xml, 'CADisableMinimumFrameDurationOnPhone', '<true/>');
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

/**
 * De spoel op het opstartscherm: in het midden, even groot als #intro img in src/styles/opening.css (min(40vw, 190px)).
 * De plaatjes maakt tools/icoon/maak.mjs. Ze staan los in de app en niet in Assets.xcassets: iOS onthoudt die verzameling per app, ook na
 * een update. Een nieuw plaatje daarin miste het opstartscherm dan tot de volgende herstart; een los bestand vindt het meteen
 * (gemeten in de simulator, iOS 27.2).
 */
export const SPOEL = { deel: 0.4, max: 190, schalen: [2, 3] };

/**
 * Het opstartscherm (LaunchScreen.storyboard): wat iOS laat zien vanaf je tik op het icoon. OpeningViewController (CapacitorView.swift)
 * houdt het vast tot de webpagina haar eigen spoel getekend heeft; daarom moeten die twee precies gelijk zijn.
 * Zet er nooit een groot plaatje in: uitgepakt meer dan 25 MB (zoals Capacitors 2732 × 2732) keurt iOS af, en dan zie je eerst zwart.
 */
export function opstartscherm(kleur) {
  const [r, g, b] = rgb(kleur).map(v => (v / 255).toFixed(4));
  return `<?xml version="1.0" encoding="UTF-8"?>
<document type="com.apple.InterfaceBuilder3.CocoaTouch.Storyboard.XIB" version="3.0" toolsVersion="17132" targetRuntime="iOS.CocoaTouch" propertyAccessControl="none" useAutolayout="YES" launchScreen="YES" useTraitCollections="YES" useSafeAreas="YES" colorMatched="YES" initialViewController="01J-lp-oVM">
    <device id="retina4_7" orientation="portrait" appearance="light"/>
    <dependencies>
        <deployment identifier="iOS"/>
        <plugIn identifier="com.apple.InterfaceBuilder.IBCocoaTouchPlugin" version="17105"/>
        <capability name="documents saved in the Xcode 8 format" minToolsVersion="8.0"/>
    </dependencies>
    <scenes>
        <!--View Controller-->
        <scene sceneID="EHf-IW-A2E">
            <objects>
                <viewController id="01J-lp-oVM" sceneMemberID="viewController">
                    <view key="view" contentMode="scaleToFill" id="snD-IY-ifK">
                        <rect key="frame" x="0.0" y="0.0" width="375" height="667"/>
                        <autoresizingMask key="autoresizingMask" widthSizable="YES" heightSizable="YES"/>
                        <subviews>
                            <imageView userInteractionEnabled="NO" contentMode="scaleAspectFit" image="Spoel" translatesAutoresizingMaskIntoConstraints="NO" id="Spo-eL-img">
                                <rect key="frame" x="112.5" y="258.5" width="150" height="150"/>
                                <constraints>
                                    <constraint firstAttribute="width" secondItem="Spo-eL-img" secondAttribute="height" id="Spo-eL-vrk"/>
                                    <constraint firstAttribute="width" relation="lessThanOrEqual" constant="${SPOEL.max}" id="Spo-eL-max"/>
                                </constraints>
                            </imageView>
                        </subviews>
                        <color key="backgroundColor" red="${r}" green="${g}" blue="${b}" alpha="1" colorSpace="custom" customColorSpace="sRGB"/>
                        <constraints>
                            <constraint firstItem="Spo-eL-img" firstAttribute="centerX" secondItem="snD-IY-ifK" secondAttribute="centerX" id="Spo-eL-hor"/>
                            <constraint firstItem="Spo-eL-img" firstAttribute="centerY" secondItem="snD-IY-ifK" secondAttribute="centerY" id="Spo-eL-ver"/>
                            <constraint firstItem="Spo-eL-img" firstAttribute="width" secondItem="snD-IY-ifK" secondAttribute="width" multiplier="${SPOEL.deel}" priority="999" id="Spo-eL-brd"/>
                        </constraints>
                    </view>
                </viewController>
                <placeholder placeholderIdentifier="IBFirstResponder" id="iYj-Kq-Ea1" userLabel="First Responder" sceneMemberID="firstResponder"/>
            </objects>
            <point key="canvasLocation" x="53" y="375"/>
        </scene>
    </scenes>
    <resources>
        <image name="Spoel" width="${SPOEL.max}" height="${SPOEL.max}"/>
    </resources>
</document>
`;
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
  for (const taal of Object.keys(FOTOS)) { mkdirSync(pad(`${APP}${taal}.lproj`), { recursive: true }); schrijf(`${APP}${taal}.lproj/InfoPlist.strings`, plistTaal(APP_NAME, taal)) }
  const pbx = lees('ios/App/App.xcodeproj/project.pbxproj');
  const commits = telCommits(), build = kiesBuild(huidigBuild(pbx), commits);
  if (commits == null) console.log('  let op: aantal commits onbekend (geen git of ondiepe kopie), buildnummer blijft', build);
  schrijf('ios/App/App.xcodeproj/project.pbxproj', pasProjectAan(pbx, VERSION, build));
  schrijf(APP + 'Base.lproj/LaunchScreen.storyboard', opstartscherm(kleur));
  for (const n of SPOEL.schalen) schrijf(`${APP}Spoel@${n}x.png`, readFileSync(pad(`tools/icoon/spoel@${n}x.png`)));
  schrijf(APP + 'Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png', readFileSync(pad('tools/icoon/icoon-1024.png')));
  console.log(`iOS: ${APP_NAME} ${VERSION} (build ${build}), achtergrond ${kleur}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
