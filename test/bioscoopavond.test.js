// De filmspeler van de bioscoopavond (een proef, docs/plan-bioscoopavond.md): het rekenwerk, de teksten, de beveiligingsregels en het spelen in Safari.
// Hoe hij in Chrome speelt (met hls.js) is los hiervan getest; dat staat in het plan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { flags } from '../src/flags.js';
import { ZAAL, zaalOpen } from '../src/core/bioscoop.js';
import { setSetting } from '../src/core/settings.js';
import { addTexts } from '../src/core/i18n/index.js';
import { gekozenOndertitel, kiesManier, midden, minutenOver, ondertitels, spoorSleutel, zetOndertitel } from '../src/features/bioscoopavond/logic.js';
import { TESTFILM } from '../src/features/bioscoopavond/testfilm.js';
import { MENU, paginaHtml } from '../src/features/bioscoopavond/screen.js';
import { maakSpeler, volScherm } from '../src/features/bioscoopavond/speler.js';
import { CINEMA_MAP, csp, filmCsp, hostRegels } from '../tools/pwa-plugin.js';
import { metCinema } from '../tools/website.mjs';

const lees = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const [nl, en] = ['nl', 'en'].map(taal => JSON.parse(lees(`src/features/bioscoopavond/${taal}.json`)));
addTexts('nl', nl, 'bioscoopavond'); addTexts('en', en, 'bioscoopavond');
setSetting('taal', 'nl');

test('Safari speelt de film zelf, andere browsers met hls.js, en een heel oude browser niet', () => {
  assert.equal(kiesManier({ kanZelf: true, managed: true, kanMse: true }), 'zelf', 'Safari');
  assert.equal(kiesManier({ kanZelf: true, managed: false, kanMse: true }), 'hls', 'nieuwe Chrome: zegt dat hij HLS kan, maar met hls.js gaat het beter');
  assert.equal(kiesManier({ kanZelf: false, managed: false, kanMse: true }), 'hls', 'Firefox');
  assert.equal(kiesManier({ kanZelf: true, managed: false, kanMse: false }), 'zelf', 'oude iPhone');
  assert.equal(kiesManier({ kanZelf: false, managed: false, kanMse: false }), null);
});

test('de tijd die nog over is: hele minuten, minstens 1, en niets als de lengte nog niet bekend is', () => {
  assert.equal(minutenOver(734, 0), 12); assert.equal(minutenOver(734, 60), 11); assert.equal(minutenOver(734, 733), 1);
  for (const leeg of [NaN, Infinity, 0, undefined]) assert.equal(minutenOver(leeg, 0), null);
});

test('wat er midden in beeld staat: een melding pas als de film echt stilstaat', () => {
  const s = { manier: 'hls', begonnen: true, einde: false, laadt: false, online: true, kapot: false, lang: false };
  assert.equal(midden({ ...s, manier: null, begonnen: false }), 'kanNiet'); assert.equal(midden({ ...s, begonnen: false }), 'start');
  assert.equal(midden(s), ''); assert.equal(midden({ ...s, einde: true }), 'einde'); assert.equal(midden({ ...s, laadt: true }), 'laden');
  assert.equal(midden({ ...s, online: false }), '', 'internet weg, maar er staat nog film klaar'); assert.equal(midden({ ...s, kapot: true }), '', 'laden mislukt, maar er staat nog film klaar');
  assert.equal(midden({ ...s, laadt: true, online: false, kapot: true }), 'offline', 'geen internet zegt meer dan "laadt niet"');
  assert.equal(midden({ ...s, laadt: true, kapot: true }), 'fout'); assert.equal(midden({ ...s, laadt: true, lang: true }), 'fout');
  assert.equal(midden({ ...s, klik: true, laadt: true }), 'klik', 'de browser wil eerst een klik: dan helpt wachten niet');
});

const sporen = () => [['de', 'Deutsch', 'subtitles', 'showing'], ['en', 'English', 'subtitles'], ['xx-onzin', 'Eigen naam', 'captions'], ['', 'tijdcodes', 'metadata', 'hidden']]
  .map(([language, label, kind, mode = 'disabled']) => ({ language, label, kind, mode }));

test('ondertitels: het menu in de taal van de app, op alfabet, zonder wat geen ondertitel is', () => {
  assert.deepEqual(ondertitels(sporen()).map(o => o.naam), ['Duits', 'Eigen naam', 'Engels']);
  setSetting('taal', 'en'); assert.deepEqual(ondertitels(sporen()).map(o => o.naam), ['Eigen naam', 'English', 'German']); setSetting('taal', 'nl');
});

test('ondertitels: precies één aan, of geen. Ook als de film zelf Duits aanzet, en ook na opnieuw laden', () => {
  const lijst = sporen(), engels = spoorSleutel(lijst[1]), standen = l => l.map(s => s.mode).join(' ');
  zetOndertitel(lijst, ''); assert.equal(standen(lijst), 'disabled disabled disabled hidden'); assert.equal(gekozenOndertitel(lijst), '');
  zetOndertitel(lijst, engels); assert.equal(standen(lijst), 'disabled showing disabled hidden'); assert.equal(gekozenOndertitel(lijst), engels);
  const nieuw = sporen(); zetOndertitel(nieuw, engels); assert.equal(gekozenOndertitel(nieuw), engels);
});

test('de pagina noemt van wie de film is en met welke licentie: dat moet van de maker', () => {
  const html = paginaHtml(TESTFILM);
  for (const iets of [TESTFILM.titel, TESTFILM.maker, TESTFILM.van, TESTFILM.licentie, TESTFILM.licentieSite]) assert.ok(html.includes(iets), iets);
});

test('dezelfde teksten in het Nederlands en het Engels', () => {
  const plat = o => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? plat(v).map(([s, w]) => [k + '.' + s, w]) : [[k, v]]));
  assert.deepEqual(plat(nl).map(([k]) => k), plat(en).map(([k]) => k));
  for (const [taal, teksten] of [['nl', nl], ['en', en]]) for (const [sleutel, tekst] of plat(teksten)) assert.ok(tekst.trim(), taal + ' ' + sleutel);
});

test('beveiligingsregels: alleen de proefpagina mag bij de film, de app niet', () => {
  const server = new URL(TESTFILM.src).origin, regel = (regels, naam) => regels.split('; ').find(r => r.startsWith(naam + ' '));
  for (const app of [csp(), csp(true)]) assert.ok(!app.includes(server) && !/media-src[^;]*blob:/.test(app));
  assert.equal(regel(filmCsp(), 'connect-src'), `connect-src 'self' ${server}`); assert.equal(regel(filmCsp(), 'media-src'), `media-src blob: data: ${server}`);
  assert.equal(regel(filmCsp(), 'script-src'), "script-src 'self'"); assert.equal(regel(filmCsp(), 'default-src'), "default-src 'none'");
});

test('de proefpagina: eigen beveiligingsregels, niet te vinden via Google, en alles begint met /', () => {
  const html = lees('bioscoopavond.html'); assert.ok(html.includes('content="%CSP_FILM%"')); assert.match(html, /name="robots" content="noindex"/);
  for (const [, pad] of html.matchAll(/(?:href|src)="([^"]*)"/g)) assert.ok(pad.startsWith('/'), pad);
});

test('de knop in het menu: alleen als de pagina in de build zit, anders gaat hij nergens heen', () => {
  assert.equal(flags.bioscoopavond, true); assert.equal(zaalOpen(), false, 'de iOS-app en fillem.nl: de vlag alleen is niet genoeg');
  assert.ok(existsSync(new URL('..' + ZAAL + '.html', import.meta.url)), 'het adres van de knop hoort bij een pagina die bestaat');
});

test('de Cinema zit alleen in de website voor test.fillem.nl: niet in de iOS-app, en niet in een versie voor iedereen', () => {
  assert.equal(metCinema({}), true); assert.equal(metCinema({ RELEASE: 'website' }), false); assert.equal(metCinema({ RELEASE: '1' }), false);
  const { scripts } = JSON.parse(lees('package.json')); assert.match(scripts.website, /&& node tools\/website\.mjs$/); assert.equal(scripts.build, 'vite build');
  assert.match(lees('tools/website.mjs'), /define: app\.define/, 'zonder dit stuurt de pagina je meteen naar Start');
  for (const naam of ['ios', 'ios:sim']) { assert.match(scripts[naam], /^npm run build && /); assert.doesNotMatch(scripts[naam], /website|CINEMA/) }
});

test('regels voor de host: alleen de Cinema krijgt eigen regels, en alleen als hij erbij zit', () => {
  assert.doesNotMatch(hostRegels(), /bioscoopavond|cinema/); assert.ok(hostRegels(true).startsWith(hostRegels()), 'voor de app verandert er niets');
  const erbij = hostRegels(true).slice(hostRegels().length), [, regels] = erbij.match(/\/bioscoopavond\*\n {2}! Content-Security-Policy\n {2}Content-Security-Policy: (.*)/);
  assert.equal(regels, filmCsp() + "; frame-ancestors 'none'"); assert.ok(erbij.startsWith(`/${CINEMA_MAP}/*\n`));
});

test('het menu op de pagina zelf: dezelfde tabs en adressen als in de app, en daaronder de bioscoopzaal', () => {
  const map = new URL('../src/features/', import.meta.url), los = (r, wat) => wat.exec(r)?.[1];
  const tabs = readdirSync(map).filter(naam => existsSync(new URL(naam + '/index.js', map))).flatMap(naam => lees(`src/features/${naam}/index.js`).split('registerTab({').slice(1).map(r => r.split('});')[0]))
    .filter(r => !/nav: false/.test(r)).sort((a, b) => los(a, /order: (\d+)/) - los(b, /order: (\d+)/)).map(r => ({ id: los(r, /\bid: '(\w+)'/), href: '/' + los(r, /\bpad: '(\w*)'/) }));
  assert.equal(tabs[0].id, 'zoek'); assert.deepEqual(MENU, [...tabs, { id: 'bioscoop', href: ZAAL }], 'is er een tab bij gekomen of veranderd? Zet hem dan ook in MENU (features/bioscoopavond/screen.js)');
});

/** Een <video> van Safari, zonder browser: onthoudt wat de speler ermee doet. */
class Film extends EventTarget {
  paused = true; muted = false; currentTime = 0; src = ''; gespeeld = 0;
  canPlayType() { return 'maybe' }
  play() { this.gespeeld++; if (this.weiger) return Promise.reject(Object.assign(new Error('eerst klikken'), { name: 'NotAllowedError' })); this.paused = false; return Promise.resolve() }
  load() { this.geladen = (this.geladen ?? 0) + 1 }
  removeAttribute(naam) { if (naam === 'src') this.src = '' }
  pause() { this.paused = true }
  webkitDisplayingFullscreen = false;   // de speler van Apple op een iPhone
  webkitEnterFullscreen() { this.webkitDisplayingFullscreen = true }
  webkitExitFullscreen() { this.webkitDisplayingFullscreen = false }
  meld(naam) { this.dispatchEvent(new Event(naam)) }
}

test('Safari: beginnen, pauze, geluid, en na een fout verder waar je was', () => {
  const film = new Film(); let fouten = 0; const speler = maakSpeler(film, 'film.m3u8', () => fouten++);
  assert.equal(speler.manier, 'zelf'); assert.equal(film.src, '', 'voor je klik wordt er niets opgehaald');
  speler.start(); assert.equal(film.src, 'film.m3u8'); assert.equal(film.gespeeld, 1); film.meld('loadedmetadata'); assert.equal(film.currentTime, 0);
  speler.pauze(); assert.ok(film.paused); speler.pauze(); assert.ok(!film.paused); speler.geluid(); assert.ok(film.muted); speler.geluid(); assert.ok(!film.muted);
  film.currentTime = 312; film.meld('timeupdate'); film.meld('error'); assert.equal(fouten, 1);
  film.currentTime = 0; film.meld('timeupdate');   // zo doet Safari het na een fout: terug naar 0
  speler.opnieuw(); film.meld('loadedmetadata'); assert.equal(film.currentTime, 312);
});

test('in de zaal: na je klik mag er geluid, de film staat van tevoren klaar, en begint vanzelf', async () => {
  const film = new Film(), geweigerd = []; const speler = maakSpeler(film, 'film.m3u8', () => {}, () => geweigerd.push(1));
  speler.ontgrendel(); assert.equal(film.geladen, 1); assert.equal(film.src, '');
  speler.klaarzetten(0); assert.equal(film.src, 'film.m3u8'); assert.equal(film.gespeeld, 0, 'alleen klaarzetten');
  speler.begin(0); assert.equal(film.gespeeld, 1); assert.equal(film.src, 'film.m3u8');
  speler.stop(); assert.equal(film.src, ''); assert.ok(film.paused);
  speler.begin(120); film.meld('loadedmetadata'); assert.equal(film.currentTime, 120, 'kom je later binnen, dan val je in waar de film is');
  speler.stop(); speler.begin(300); speler.stop(); film.currentTime = 0; film.meld('loadedmetadata'); assert.equal(film.currentTime, 0, 'na opstaan doet de oude film niets meer');
  film.weiger = true; speler.begin(0); await null; await null; assert.equal(geweigerd.length, 1);
});

test('Chrome: in de klik speelt er een tel stilte, zodat de film ook begint als je in een ander tabblad zit. In Safari niet', () => {
  const oud = [globalThis.MediaSource, globalThis.Audio], gespeeld = []; globalThis.MediaSource = { isTypeSupported: () => true };
  globalThis.Audio = class { constructor(src) { this.src = src } play() { gespeeld.push(this.src); return Promise.reject(new Error('mag niet')) } };
  try {
    const film = new Film(); film.canPlayType = () => ''; const speler = maakSpeler(film, 'film.m3u8', () => {}); assert.equal(speler.manier, 'hls');
    speler.ontgrendel(); assert.equal(gespeeld.length, 1); film.src = 'blob:film'; speler.ontgrendel(); assert.equal(gespeeld.length, 1, 'de film is er al');
    delete globalThis.MediaSource; maakSpeler(new Film(), 'film.m3u8', () => {}).ontgrendel(); assert.equal(gespeeld.length, 1, 'Safari heeft dit niet nodig, en het zou je muziek stoppen');
    const wav = Buffer.from(gespeeld[0].split('base64,')[1], 'base64'), n = wav.readUInt32LE(40);
    assert.equal(wav.toString('latin1', 0, 4) + wav.toString('latin1', 8, 12), 'RIFFWAVE'); assert.deepEqual([wav.readUInt32LE(4), wav.length], [36 + n, 44 + n]); assert.ok(wav.subarray(44).every(b => b === 128), 'stilte');
  } finally { [globalThis.MediaSource, globalThis.Audio] = oud }
});

test('iPhone: volledig scherm is de speler van Apple, en na de film gaat die vanzelf dicht', () => {
  const film = new Film(), echt = globalThis.document; globalThis.document = { fullscreenElement: null };
  try { maakSpeler(film, 'film.m3u8', () => {}).start(); volScherm({}, film) } finally { if (echt) globalThis.document = echt; else delete globalThis.document }
  assert.ok(film.webkitDisplayingFullscreen); film.meld('ended'); assert.ok(!film.webkitDisplayingFullscreen);
});
