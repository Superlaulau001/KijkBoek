// iOS-instellingen volgen de web-app (tools/ios-native.mjs), en isNative herkent de iOS-app.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MIN_IOS, SPOEL, FOTOS, CAMERA, achtergrondUit, opstartscherm, plistTaal, pasConfigAan, pasPlistAan, pasProjectAan, huidigBuild, kiesBuild, telCommits } from '../tools/ios-native.mjs';
import { isNative } from '../src/core/platform.js';
import { APP_NAME } from '../src/app.config.js';

const bytes = p => readFileSync(new URL('../' + p, import.meta.url));
const lees = p => bytes(p).toString('utf8');
const PLIST = `<plist><dict>
\t<key>CFBundleDisplayName</key>
        <string>Oud</string>
\t<key>UIRequiredDeviceCapabilities</key>
\t<array>
\t\t<string>armv7</string>
\t</array>
\t<key>UISupportedInterfaceOrientations</key>
\t<array>
\t\t<string>UIInterfaceOrientationPortrait</string>
\t\t<string>UIInterfaceOrientationLandscapeLeft</string>
\t</array>
</dict></plist>`;

test('kleur uit tokens.css, naam en kleur in de Capacitor-config', () => {
  assert.equal(achtergrondUit(':root { --x: 1; --kleur-achtergrond: #0d1828; }'), '#0D1828');
  assert.throws(() => achtergrondUit('a{}'));
  const c = JSON.parse(pasConfigAan('{"appId":"x","appName":"Oud","webDir":"dist"}', 'Nieuw', '#112233'));
  const plugins = { SystemBars: { style: 'DARK' }, StatusBar: { style: 'DARK' } };   // lichte statusbalk, ook voordat de webpagina draait
  assert.deepEqual(c, { appId: 'x', appName: 'Nieuw', webDir: 'dist', backgroundColor: '#112233', plugins });
  const met = JSON.parse(pasConfigAan('{"plugins":{"Anders":{"a":1},"StatusBar":{"overlaysWebView":true}}}', 'N', '#112233'));
  assert.deepEqual(met.plugins, { Anders: { a: 1 }, StatusBar: { overlaysWebView: true, style: 'DARK' }, SystemBars: { style: 'DARK' } }, 'andere instellingen blijven staan');
});

test('Info.plist: naam, talen nl + en, alleen staand, arm64; twee keer draaien verandert niets', () => {
  const een = pasPlistAan(PLIST, 'Film & Zo');
  assert.match(een, /<key>CFBundleDisplayName<\/key>\s*<string>Film &amp; Zo<\/string>/);
  assert.match(een, /<key>CFBundleLocalizations<\/key>\s*<array>\s*<string>nl<\/string>\s*<string>en<\/string>\s*<\/array>/);
  assert.doesNotMatch(een, /Landscape/);
  assert.match(een, /<key>UIRequiredDeviceCapabilities<\/key>\s*<array>\s*<string>arm64<\/string>\s*<\/array>/);
  assert.doesNotMatch(een, /armv7/);
  assert.match(een, /<key>NSPhotoLibraryAddUsageDescription<\/key>\s*<string>Film &amp; Zo bewaart een afbeelding alleen in Foto's als jij dat kiest\.<\/string>/, "anders sluit iOS de app bij 'Bewaar in Foto's'");
  assert.match(een, /<key>NSCameraUsageDescription<\/key>\s*<string>Film &amp; Zo gebruikt de camera alleen als jij een foto maakt\.<\/string>/, "anders sluit iOS de app bij 'Maak foto'");
  assert.match(een, /<key>UIStatusBarStyle<\/key>\s*<string>UIStatusBarStyleLightContent<\/string>/);
  assert.match(een, /<key>UIUserInterfaceStyle<\/key>\s*<string>Dark<\/string>/, 'anders komt er op een iPhone die op licht staat een wit toetsenbord in de donkere app');
  assert.match(een, /<key>ITSAppUsesNonExemptEncryption<\/key>\s*<false\/>/, 'de app gebruikt alleen gewone https; zonder deze regel vraagt Apple het bij elke upload');
  assert.match(een, /<key>CADisableMinimumFrameDurationOnPhone<\/key>\s*<true\/>/, 'anders blijven bewegingen op een 120 Hz-scherm op 60 beeldjes per seconde');
  assert.equal(pasPlistAan(een, 'Film & Zo'), een);
});

test('versie en minimale iOS-versie in het Xcode-project', () => {
  assert.equal(pasProjectAan('A MARKETING_VERSION = 1.0; B MARKETING_VERSION = 1.0;', '10.9'), 'A MARKETING_VERSION = 10.9; B MARKETING_VERSION = 10.9;');
  assert.equal(pasProjectAan('IPHONEOS_DEPLOYMENT_TARGET = "$(RECOMMENDED_IPHONEOS_DEPLOYMENT_TARGET)";', '1'), `IPHONEOS_DEPLOYMENT_TARGET = ${MIN_IOS};`);
});

test('buildnummer: aantal commits, nooit omlaag', () => {
  const pbx = 'A CURRENT_PROJECT_VERSION = 1; MARKETING_VERSION = 1.0; B CURRENT_PROJECT_VERSION = 1; MARKETING_VERSION = 1.0;';
  assert.equal(huidigBuild(pbx), 1);
  assert.equal(huidigBuild('geen nummer'), 0);
  assert.equal(huidigBuild('CURRENT_PROJECT_VERSION = 3; CURRENT_PROJECT_VERSION = 7;'), 7);
  assert.equal(kiesBuild(1, 250), 250, 'gewoon: het aantal commits');
  assert.equal(kiesBuild(250, 1), 250, 'ondiepe kopie of oudere branch: niet omlaag');
  assert.equal(kiesBuild(250, null), 250, 'geen git: blijft staan');
  assert.equal(kiesBuild(5, 0), 5);
  const een = pasProjectAan(pbx, '10.9', 251);
  assert.equal(een, 'A CURRENT_PROJECT_VERSION = 251; MARKETING_VERSION = 10.9; B CURRENT_PROJECT_VERSION = 251; MARKETING_VERSION = 10.9;');
  assert.equal(pasProjectAan(een, '10.9'), een, 'zonder buildnummer blijft het staan');
  const n = telCommits();
  assert.ok(n === null || (Number.isInteger(n) && n > 0), 'telCommits geeft een getal of null');
});

test('opstartscherm: het blauw van de app, met alleen de spoel, precies even groot als die van de webpagina', () => {
  const sb = opstartscherm('#FF8000');
  assert.match(sb, /red="1\.0000" green="0\.5020" blue="0\.0000"/);
  assert.deepEqual([...sb.matchAll(/\bimage(?: name)?="([^"]*)"/g)].map(m => m[1]), ['Spoel', 'Spoel'], 'geen ander plaatje: een te groot plaatje keurt iOS af, en dan zie je eerst zwart');
  assert.ok(sb.includes(`multiplier="${SPOEL.deel}"`) && sb.includes(`constant="${SPOEL.max}"`));
  const maat = `min(${SPOEL.deel * 100}vw, ${SPOEL.max}px)`;
  assert.ok(lees('src/styles/opening.css').includes(`#intro img { display: block; width: ${maat}; height: ${maat};`), 'anders verspringt de spoel als de pagina het overneemt');
});

test('het iOS-project in git volgt APP_NAME en tokens.css', () => {
  const kleur = achtergrondUit(lees('src/styles/tokens.css'));
  const cfg = JSON.parse(lees('capacitor.config.json'));
  assert.equal(cfg.appName, APP_NAME, 'draai: node tools/ios-native.mjs');
  assert.equal(cfg.backgroundColor, kleur, 'draai: node tools/ios-native.mjs');
  assert.equal(pasPlistAan(lees('ios/App/App/Info.plist'), APP_NAME), lees('ios/App/App/Info.plist'), 'draai: node tools/ios-native.mjs');
  assert.equal(lees('ios/App/App/Base.lproj/LaunchScreen.storyboard'), opstartscherm(kleur), 'draai: node tools/ios-native.mjs');
  const pbx = lees('ios/App/App.xcodeproj/project.pbxproj');
  for (const taal of ['nl', 'en']) {
    assert.equal(lees(`ios/App/App/${taal}.lproj/InfoPlist.strings`), plistTaal(APP_NAME, taal), 'draai: node tools/ios-native.mjs');
    assert.ok(pbx.includes(`path = ${taal}.lproj/InfoPlist.strings;`) && pbx.includes('/* InfoPlist.strings in Resources */,'), taal + ': moet mee in de app, anders vraagt iOS altijd in het Nederlands');
  }
  assert.notEqual(FOTOS.nl('X'), FOTOS.en('X')); assert.notEqual(CAMERA.nl('X'), CAMERA.en('X')); assert.match(plistTaal('X', 'en'), /NSCameraUsageDescription = "X only uses the camera/);
  assert.deepEqual([...new Set(pbx.match(/IPHONEOS_DEPLOYMENT_TARGET = [^;]+;/g))], [`IPHONEOS_DEPLOYMENT_TARGET = ${MIN_IOS};`], 'draai: node tools/ios-native.mjs');
  for (const n of SPOEL.schalen) {
    const naam = `Spoel@${n}x.png`, png = bytes('ios/App/App/' + naam);
    assert.ok(png.equals(bytes(`tools/icoon/spoel@${n}x.png`)), 'draai: node tools/ios-native.mjs');
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[25]], [SPOEL.max * n, SPOEL.max * n, 6], naam + ': scherp genoeg, en doorzichtig (soort 6)');
    assert.ok(pbx.includes(`/* ${naam} in Resources */,`), naam + ' moet mee in de app, anders is het opstartscherm leeg');
  }
});

test('isNative: alleen waar in de iOS-app', () => {
  assert.equal(isNative({}), false);
  assert.equal(isNative({ Capacitor: { isNativePlatform: () => false } }), false);
  assert.equal(isNative({ Capacitor: { isNativePlatform: () => true } }), true);
});
