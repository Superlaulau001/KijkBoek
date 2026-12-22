// iOS-instellingen volgen de web-app (tools/ios-native.mjs), en isNative herkent de iOS-app.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MIN_IOS, achtergrondUit, pasConfigAan, pasPlistAan, pasProjectAan, pasStoryboardAan, huidigBuild, kiesBuild, telCommits } from '../tools/ios-native.mjs';
import { isNative } from '../src/core/platform.js';
import { APP_NAME } from '../src/app.config.js';

const lees = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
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
  assert.deepEqual(c, { appId: 'x', appName: 'Nieuw', webDir: 'dist', backgroundColor: '#112233' });
});

test('Info.plist: naam, talen nl + en, alleen staand, arm64; twee keer draaien verandert niets', () => {
  const een = pasPlistAan(PLIST, 'Film & Zo');
  assert.match(een, /<key>CFBundleDisplayName<\/key>\s*<string>Film &amp; Zo<\/string>/);
  assert.match(een, /<key>CFBundleLocalizations<\/key>\s*<array>\s*<string>nl<\/string>\s*<string>en<\/string>\s*<\/array>/);
  assert.doesNotMatch(een, /Landscape/);
  assert.match(een, /<key>UIRequiredDeviceCapabilities<\/key>\s*<array>\s*<string>arm64<\/string>\s*<\/array>/);
  assert.doesNotMatch(een, /armv7/);
  assert.equal(pasPlistAan(een, 'Film & Zo'), een);
});

test('versie en opstartkleur in het Xcode-project', () => {
  assert.equal(pasProjectAan('A MARKETING_VERSION = 1.0; B MARKETING_VERSION = 1.0;', '10.9'), 'A MARKETING_VERSION = 10.9; B MARKETING_VERSION = 10.9;');
  assert.equal(pasProjectAan('IPHONEOS_DEPLOYMENT_TARGET = "$(RECOMMENDED_IPHONEOS_DEPLOYMENT_TARGET)";', '1'), `IPHONEOS_DEPLOYMENT_TARGET = ${MIN_IOS};`);
  const sb = pasStoryboardAan('<imageView><color key="backgroundColor" systemColor="systemBackgroundColor"/></imageView>', '#FF8000');
  assert.match(sb, /red="1\.0000" green="0\.5020" blue="0\.0000"/);
  assert.equal(pasStoryboardAan(sb, '#FF8000'), sb);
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

test('opstartscherm: alleen de kleur, het plaatje van Capacitor gaat eruit (te groot voor iOS: dan zie je eerst zwart)', () => {
  const sb = pasStoryboardAan('<imageView key="view" verticalHuggingPriority="251" image="Splash" id="x"><color key="backgroundColor" white="1"/></imageView>\n<resources>\n    <image name="Splash" width="1366" height="1366"/>\n    <systemColor name="y"/>\n</resources>', '#050A2E');
  assert.equal(sb, '<imageView key="view" verticalHuggingPriority="251" id="x"><color key="backgroundColor" red="0.0196" green="0.0392" blue="0.1804" alpha="1" colorSpace="custom" customColorSpace="sRGB"/></imageView>\n<resources>\n    <systemColor name="y"/>\n</resources>');
  assert.equal(pasStoryboardAan(sb, '#050A2E'), sb, 'twee keer draaien verandert niets');
});

test('het iOS-project in git volgt APP_NAME en tokens.css', () => {
  const kleur = achtergrondUit(lees('src/styles/tokens.css'));
  const cfg = JSON.parse(lees('capacitor.config.json'));
  assert.equal(cfg.appName, APP_NAME, 'draai: node tools/ios-native.mjs');
  assert.equal(cfg.backgroundColor, kleur, 'draai: node tools/ios-native.mjs');
  assert.equal(pasPlistAan(lees('ios/App/App/Info.plist'), APP_NAME), lees('ios/App/App/Info.plist'), 'draai: node tools/ios-native.mjs');
  const opstart = lees('ios/App/App/Base.lproj/LaunchScreen.storyboard');
  assert.equal(pasStoryboardAan(opstart, kleur), opstart, 'draai: node tools/ios-native.mjs');
  assert.doesNotMatch(opstart, /<image |\bimage=/, 'geen plaatje in het opstartscherm: iOS keurt het anders af en toont eerst zwart');
  const pbx = lees('ios/App/App.xcodeproj/project.pbxproj');
  assert.deepEqual([...new Set(pbx.match(/IPHONEOS_DEPLOYMENT_TARGET = [^;]+;/g))], [`IPHONEOS_DEPLOYMENT_TARGET = ${MIN_IOS};`], 'draai: node tools/ios-native.mjs');
});

test('isNative: alleen waar in de iOS-app', () => {
  assert.equal(isNative({}), false);
  assert.equal(isNative({ Capacitor: { isNativePlatform: () => false } }), false);
  assert.equal(isNative({ Capacitor: { isNativePlatform: () => true } }), true);
});
