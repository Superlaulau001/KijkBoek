// Controleert dat de app-naam overal gelijk is aan APP_NAME (src/app.config.js), ook waar een bestand die code niet kan
// lezen, en dat het icoon overal hetzelfde is (tools/icoon/maak.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { APP_NAME, CONTACT } from '../src/app.config.js';
import { achtergrondUit } from '../tools/ios-native.mjs';
import { SERVER_VOORKEUREN } from '../src/core/store/servervorm.js';
import { CODE_CIJFERS } from '../src/core/auth/project.js';

const lees = (p, soort = 'utf8') => readFileSync(new URL('../' + p, import.meta.url), soort);

test('capacitor.config.json gebruikt dezelfde naam als APP_NAME', () => {
  assert.equal(JSON.parse(lees('capacitor.config.json')).appName, APP_NAME);
});

test('het privacybeleid, de voorwaarden en de inlogmails noemen dezelfde naam, en hetzelfde mailadres', () => {
  const mail = lees('supabase/config.jsonc');
  for (const [p, titel] of [['public/privacy.html', 'Privacybeleid'], ['public/voorwaarden.html', 'Gebruiksvoorwaarden'], ['public/spelregels.html', 'Spelregels van de filmquiz']]) {
    const html = lees(p); assert.ok(html.includes(`<title>${titel} – ${APP_NAME}</title>`) && html.includes(`>${APP_NAME}</a>`), p);
    assert.deepEqual([...new Set(html.match(/[\w.]+@[\w.]+\w/g))], [CONTACT], p);
    // elke taal heeft dezelfde kopjes
    const kopjes = taal => html.split(`<article data-lang="${taal}">`)[1].split('</article>')[0].match(/<h[123]>|<li>|<tr>/g).join(''); assert.equal(kopjes('nl'), kopjes('en'), p);
  }
  for (const s of [`"sender_name": "${APP_NAME}"`, `"subject": "Your ${APP_NAME} code"`, `"subject": "Your new ${APP_NAME} password"`]) assert.ok(mail.includes(s), s);
});

test('de vakjes voor de code uit de mail: net zoveel als de server cijfers stuurt', () => {
  assert.equal(CODE_CIJFERS, +lees('supabase/config.jsonc').match(/"email": \{[\s\S]*?"otp_length": (\d+)/)[1]);
});

const taal = t => lees('public/privacy.html').split(`<article data-lang="${t}">`)[1].split('</article>')[0];

test('het privacybeleid noemt ook wat alleen op je toestel blijft staan', () => {
  assert.match(lees('src/features/film/concept.js'), /'kb-concept'/);   // een half ingevulde kijkbeurt, met je tekst
  assert.match(taal('nl'), /kijkbeurt die je half invulde/); assert.match(taal('en'), /viewing you only half filled in/);
});

test('het privacybeleid noemt elke voorkeur die naar de server gaat', () => {
  // Komt er een soort voorkeur bij, zet hem dan ook in public/privacy.html (nl en en) en in deze lijst. Het maatje staat uit (flags.mascotte).
  const woord = { diensten: ['streamingdiensten', 'streaming services'], mensen: ['favoriete makers', 'favourite makers'], swipeNee: ["'Niet gezien'", "'Not seen'"], mascotte: ['', ''], profielfoto: ['profielfoto', 'profile photo'], profielnaam: ['een naam of een zin bovenaan', 'a name or a line at the top'], profielzin: ['een naam of een zin bovenaan', 'a name or a line at the top'], import: ['hoeveel films je importeerde', 'how many films you imported'], paskleur: ['de kleur van je filmpas', 'the colour of your film pass'] };
  assert.deepEqual(Object.keys(woord).sort(), [...SERVER_VOORKEUREN].sort());
  for (const [nl, en] of Object.values(woord)) { assert.ok(taal('nl').split(nl).length > 2, nl + ': bij Voorkeuren of Films, en bij de download'); assert.ok(taal('en').split(en).length > 2, en) }
  assert.match(taal('nl'), /andere leden je naam, je gebruikersnaam en of je een gouden stoel hebt/); assert.match(taal('en'), /whether you have a golden seat/);   // dat zien anderen eraan
});

test('icoon: het openingsscherm en de iOS-app gebruiken icoon.svg, zonder doorzichtigheid (eis van Apple)', () => {
  assert.ok(lees('index.html').includes('base64,' + lees('tools/icoon/icoon.svg', null).toString('base64')), 'draai tools/icoon/maak.mjs');
  const png = lees('ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png', null);
  assert.ok(png.equals(lees('tools/icoon/icoon-1024.png', null)), 'draai tools/ios-native.mjs');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[25]], [1024, 1024, 2]);
});

test('icoon: het blauw is precies de achtergrondkleur van de app', () => {
  const [, blauw] = lees('tools/icoon/icoon.svg').match(/id="achtergrond" fill="(#\w+)"/);
  assert.equal(blauw, achtergrondUit(lees('src/styles/tokens.css')), 'draai tools/icoon/maak.mjs en daarna tools/ios-native.mjs');
});
