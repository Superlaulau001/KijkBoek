// Controleert de architectuurregels uit CLAUDE.md. Gebruik: npm run regels
// Faalt (exit 1) bij een overtreding. Uitzonderingen staan per bestand in UITZONDERING (met reden).
import { readdirSync, readFileSync, statSync, existsSync, unlinkSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { WAARSCHUW_DAGEN, MAX_DAGEN } from '../src/core/tmdb/bewaar.js';
import { MIN_IOS } from './ios-native.mjs';
import { dubbelGebruikt } from './css-variabelen.mjs';
import { brekend, VANAF } from './migratie-regels.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const SRC = join(ROOT, 'src');
const MAX_REGELS = 300;

// Bewuste uitzonderingen: pad -> regels die daar niet gelden (met reden).
const UITZONDERING = {
  'src/pwa/sw.template.js': ['fetch'], // de service worker zelf
  'src/styles/oud.css': ['hex', 'grootte'], // oude opmaak, blijft in één bestand tot de ontwerpfase (docs/later.md)
};
// Te nieuw voor MIN_IOS (regel 5g). Tussen haakjes: vanaf welke iOS het wel kan.
const TE_NIEUW = [
  [/\(\?<[=!]/, "een 'lookbehind' in een zoekpatroon (iOS 16.4)"],
  [/\b(Object|Map)\.groupBy\b/, 'groupBy (iOS 17.4)'],
  [/\bPromise\.(withResolvers|try)\b/, 'Promise.withResolvers en Promise.try (iOS 17.4 en 18.2)'],
  [/\bAbortSignal\.any\b/, 'AbortSignal.any (iOS 17.4)'],
  [/\bArray\.fromAsync\b/, 'Array.fromAsync (iOS 16.4)'],
  [/\bURL\.(canParse|parse)\b/, 'URL.canParse en URL.parse (iOS 17 en 18)'],
  [/\bRegExp\.escape\b/, 'RegExp.escape (iOS 18.2)'],
  [/\.(isSubsetOf|isSupersetOf|isDisjointFrom|symmetricDifference|union|intersection|difference)\(/, 'rekenen met Set (iOS 17)'],
  [/\.(values|keys|entries)\(\)\s*\.(map|filter|find|some|every|reduce|flatMap|take|drop|toArray|forEach)\(/, 'meteen verder rekenen met .values(), .keys() of .entries() (iOS 18.4): zet er [...] omheen'],
  [/\bIntl\.DurationFormat\b/, 'Intl.DurationFormat (iOS 16.4)'],
  [/\.(is|to)WellFormed\(/, 'isWellFormed en toWellFormed (iOS 16.4)'],
  [/\.(show|hide|toggle)Popover\(/, 'popovers (iOS 17)'],
  [/\bstartViewTransition\b/, 'startViewTransition (iOS 18)'],
  [/\bOffscreenCanvas\b/, 'OffscreenCanvas (iOS 16.4)'],
  [/\bIterator\.from\b/, 'Iterator.from (iOS 18.4)'],
  [/['"]scrollend['"]/, "de gebeurtenis 'scrollend' (iOS 26.2)"],
];
const mag = (pad, regel) => (UITZONDERING[pad] || []).includes(regel);

function walk(dir) {
  return readdirSync(dir).flatMap((naam) => {
    const pad = join(dir, naam);
    return statSync(pad).isDirectory() ? walk(pad) : [pad];
  });
}

const bestanden = walk(SRC).map((p) => relative(ROOT, p).split(sep).join('/'));

const fouten = [];
const fout = (pad, regel, tekst) => fouten.push(`${pad}${regel ? ':' + regel : ''}  ${tekst}`);

// Zoek een patroon per regel; commentaarregels tellen niet mee.
function zoek(pad, patroon, melding) {
  readFileSync(join(ROOT, pad), 'utf8').split('\n').forEach((r, i) => {
    const t = r.trim();
    if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')) return;
    if (patroon.test(r)) fout(pad, i + 1, melding);
  });
}

for (const pad of bestanden) {
  const isJs = pad.endsWith('.js');
  const isCss = pad.endsWith('.css');
  const inCore = pad.startsWith('src/core/');

  // 1. Opslag en netwerk alleen in core/
  if (isJs && !inCore) {
    zoek(pad, /\b(localStorage|sessionStorage|indexedDB)\b/, 'localStorage/indexedDB alleen in src/core/');
    if (!mag(pad, 'fetch')) zoek(pad, /\bfetch\s*\(/, 'fetch() alleen in src/core/');
  }

  // 2. TMDB alleen via core/tmdb
  if (isJs && !pad.startsWith('src/core/tmdb/')) {
    zoek(pad, /api\.themoviedb\.org/, 'TMDB-aanroepen alleen via src/core/tmdb/');
  }
  if (isJs && pad !== 'src/core/tmdb/client.js') {
    zoek(pad, /VITE_TMDB_KEY/, 'VITE_TMDB_KEY alleen lezen in src/core/tmdb/client.js');
  }
  // de sleutel mag nooit in een build (App Store): alleen lezen achter import.meta.env.DEV
  if (pad === 'src/core/tmdb/client.js') {
    zoek(pad, /^(?!.*import\.meta\.env\.DEV).*import\.meta\.env\.VITE_TMDB_KEY/, 'VITE_TMDB_KEY alleen achter import.meta.env.DEV (nooit in de build)');
  }

  // 3. Kleuren alleen in tokens.css
  if ((isCss || isJs) && pad !== 'src/styles/tokens.css' && !mag(pad, 'hex')) {
    zoek(pad, /#[0-9a-fA-F]{3,8}\b(?![\w-])/, 'hex-kleur hoort in src/styles/tokens.css');
  }

  // 4. Eigen gegevens en gedeelde gegevens niet mengen
  if (isJs && pad.startsWith('src/core/store/')) {
    zoek(pad, /core\/gedeeld|['"]\.\.\/gedeeld/, 'core/store mag core/gedeeld niet gebruiken');
  }
  if (isJs && pad.startsWith('src/core/gedeeld/')) {
    zoek(pad, /core\/store|['"](\.\.\/)+store\//, 'core/gedeeld mag core/store niet gebruiken (eigen en gedeelde gegevens apart)');
  }

  // 4b. Supabase op één plek: de bibliotheek alleen in core/auth/ (daar wordt de client gemaakt), en
  // core/auth/supabase.js alleen vanuit core/. Features gebruiken core (bijv. supabase() uit core/auth/index.js).
  // Zo kan later de inlog, de sleutel of de server veranderen zonder door de hele app te zoeken.
  if (isJs && !pad.startsWith('src/core/auth/')) {
    zoek(pad, /['"]@supabase\//, '@supabase/… alleen in src/core/auth/ (de rest van de app gaat via core)');
  }
  if (isJs && !inCore) {
    zoek(pad, /auth\/supabase(\.js)?['"]/, 'core/auth/supabase.js alleen vanuit src/core/ (features via core/auth/index.js)');
  }

  // 5. Clips via flags.clips, niet de oude constante
  if (isJs) zoek(pad, /\bCLIPS_AAN\b/, 'gebruik flags.clips in plaats van CLIPS_AAN');

  // 5b. Tekst van buiten (reviews, imports) nooit 'schoonmaken' via innerHTML op een los element: <img onerror> voert
  // daar toch code uit. Gebruik esc() voor HTML, of DOMParser om tags weg te halen (zie film/reviews.js revText).
  if (isJs) zoek(pad, /createElement\([^)]*\)[^;\n]*;?[^\n]*\.innerHTML\s*=\s*(?!['"`]<)/, 'geen innerHTML op een los element om tekst schoon te maken: gebruik esc() of DOMParser');

  // 5c. Geen inline JavaScript in HTML (onload="…", onclick="…"): de Content-Security-Policy verbiedt dat (tools/pwa-plugin.js).
  // Gebruik data-act/registerActions voor knoppen, of een luisteraar in core (zie core/shell.js voor load/error).
  if (isJs) zoek(pad, /\son[a-z]+\s*=\s*["'`\\]/, 'geen inline handlers (onload="…") in HTML: de CSP blokkeert die; gebruik data-act of een luisteraar');

  // 5d. Voorgrond/achtergrond en internet aan/uit alleen via core/levensloop.js (opVoorgrond, opOnline, …): één plek,
  // zodat de iOS-app (appStateChange) en de browser hetzelfde doen en de live verbinding straks netjes aan/uit kan.
  if (isJs && pad !== 'src/core/levensloop.js') {
    zoek(pad, /visibilitychange|appStateChange|addEventListener\(\s*['"](online|offline|pageshow|pagehide|freeze|resume)['"]/, 'voorgrond/online alleen via core/levensloop.js (opVoorgrond, opOnline, …)');
  }

  // 5e. Nooit een TMDB-score laten zien (★ 78 e.d.): sorteren en filteren erop mag (in logic/query), tonen niet.
  // Schermen, onderdelen en ui-componenten mogen de score (va / vote_average) dus niet eens gebruiken.
  if (isJs && (/\/(screen|parts|sheets|reels)\.js$/.test(pad) || pad.startsWith('src/ui/'))) {
    zoek(pad, /\.va\b|vote_average/, 'geen TMDB-score tonen: alleen sorteren/filteren in logic (zie GLOSSARY: Cijfer = jouw sterren)');
  }

  // 5f. De naam van het maatje staat op één plek (MAATJE_NAAM in src/app.config.js); in teksten {maatje} schrijven.
  if ((isJs || pad.endsWith('.json')) && pad !== 'src/app.config.js') zoek(pad, /\bMizo\b/, 'naam van het maatje alleen in src/app.config.js (MAATJE_NAAM); in teksten {maatje}');

  // 5g. Niets wat de oudste iPhone niet kent (MIN_IOS in tools/ios-native.mjs, nu 16.0). Nieuwe schrijfwijzen zet de build om
  // (build.target in vite.config.js), maar dit niet: het patroon of de functie bestaat daar gewoon niet.
  if (isJs) for (const [patroon, wat] of TE_NIEUW) zoek(pad, patroon, `${wat} bestaat nog niet op iOS ${MIN_IOS}: de app start daar dan niet, of dit werkt er niet`);

  // 6. Bestandsgrootte
  if ((isJs || isCss) && !mag(pad, 'grootte')) {
    const n = readFileSync(join(ROOT, pad), 'utf8').split('\n').length;
    if (n > MAX_REGELS) fout(pad, 0, `${n} regels (max ~${MAX_REGELS}): splits het bestand`);
  }
}

// 7. 6-maandenregel voor testbestanden met TMDB-gegevens (filmtitels, posters): rooktest-uitvoer en -referenties
// in backups/, schermafdrukken in 'Claude outputs/' en logs van de browsertool. Vanaf 150 dagen een waarschuwing,
// vanaf 180 dagen gaan ze vanzelf weg. Je echte backups (kijkboek-backup-*.json, je eigen gegevens) blijven altijd staan.
const TESTBESTANDEN = [['backups', /^rooktest-.*\.json$/], ['Claude outputs', /./], ['.playwright-mcp', /./]];
for (const [map, patroon] of TESTBESTANDEN) {
  const dir = join(ROOT, map);
  if (!existsSync(dir)) continue;
  for (const pad of walk(dir)) {
    const naam = pad.split(sep).pop(); if (!patroon.test(naam)) continue;
    const oud = Math.floor((Date.now() - statSync(pad).mtimeMs) / 864e5), kort = relative(ROOT, pad);
    if (oud >= MAX_DAGEN) { unlinkSync(pad); console.warn(`Weggehaald (${oud} dagen oud, 6-maandenregel): ${kort}${map === 'backups' ? ' — maak een nieuwe rooktest-referentie (tools/rooktest/README.md)' : ''}`) }
    else if (oud >= WAARSCHUW_DAGEN) console.warn(`Let op: ${kort} is ${oud} dagen oud; na ${MAX_DAGEN} dagen gaat hij vanzelf weg (6-maandenregel).`);
  }
}

// 9. De serverfuncties werken met de geheime sleutel: hun pakketten hebben een vaste versie, gelijk aan die van de app. Anders pakt een deploy
// vanzelf de nieuwste, die nog niet getest is. Nieuwe versie in package-lock.json? Zet hem dan ook in supabase/functions/*/index.ts.
const slot = JSON.parse(readFileSync(join(ROOT, 'package-lock.json'), 'utf8')).packages;
for (const p of walk(join(ROOT, 'supabase/functions')).filter(p => /\.(ts|js)$/.test(p))) {
  for (const [, naam, versie] of readFileSync(p, 'utf8').matchAll(/['"](?:npm|jsr):(@?[^'"@]+)(?:@([^'"]*))?['"]/g)) {
    const hoort = slot[`node_modules/${naam}`]?.version, kort = relative(ROOT, p);
    if (!/^\d+\.\d+\.\d+$/.test(versie || '')) fout(kort, 0, `${naam} heeft geen vaste versie (nu '${versie || 'geen'}'${hoort ? `, hoort ${hoort} te zijn` : ''})`);
    else if (hoort && versie !== hoort) fout(kort, 0, `${naam} staat op ${versie}, de app gebruikt ${hoort} (package-lock.json)`);
  }
}

// 10. Eén css-variabele is overal een kleur, of overal een maat. Anders verdwijnt er stil iets uit beeld (zie css-variabelen.mjs).
for (const { naam, plekken } of dubbelGebruikt(bestanden.filter((p) => p.endsWith('.css')).map((p) => [p, readFileSync(join(ROOT, p), 'utf8')]))) {
  const [kleur, maat] = ['kleur', 'maat'].map((soort) => plekken.find((p) => p.soort === soort));
  fout(maat.pad, maat.regel, `${naam} is hier een maat, maar in ${kleur.pad}:${kleur.regel} een kleur: geef één van de twee een andere naam`);
}

// 12. Geen migratie die een app breekt die al op iemands iPhone staat (docs/veilig-wijzigen.md).
for (const f of readdirSync(join(ROOT, 'supabase/migrations')).filter((f) => f.endsWith('.sql') && f >= VANAF)) {
  for (const { regel, naam, wat } of brekend(readFileSync(join(ROOT, 'supabase/migrations', f), 'utf8'))) {
    fout(`supabase/migrations/${f}`, regel, `${naam} ${wat}: een oude app kan daardoor breken. Eerst het nieuwe erbij, het oude pas later weg. Kan het geen kwaad, zet er dan '-- oude apps: <waarom>' boven`);
  }
}

// 8. Release-bewaker (alleen met RELEASE=1, bijv. vóór een App Store-build, en in `npm run website:live`): dingen die alleen tijdens het bouwen mogen.
if (process.env.RELEASE) {
  const { flags } = await import('../src/flags.js'), { VERSION } = await import('../src/app.config.js');
  if (flags.devBackup) fout('src/flags.js', 0, 'release: devBackup moet uit (backup-export/import en -herinnering zijn alleen voor het bouwen)');
  if (flags.vriendenDemo) fout('src/flags.js', 0, 'release: vriendenDemo moet uit (Apple keurt voorbeeldinhoud af)');
  if (flags.ontdekDemo) fout('src/flags.js', 0, 'release: ontdekDemo moet uit (verzonnen makers en filmhuizen; Apple keurt voorbeeldinhoud af)');
  if (flags.ontdekBekend) fout('src/flags.js', 0, 'release: ontdekBekend moet uit (bekende regisseurs die niet meedoen met Fillem; dat mag alleen in de testversie)');
  if (flags.quizDemo) fout('src/flags.js', 0, 'release: quizDemo moet uit (een verzonnen quiz; Apple keurt voorbeeldinhoud af)');
  if (flags.quiz && !(flags.vrienden && flags.chat && flags.groepen && flags.melden && flags.goud)) fout('src/flags.js', 0, 'release: de quiz werkt alleen samen met vrienden, chat, groepen, melden en goud');
  if (process.env.RELEASE !== 'website' && !existsSync(join(ROOT, 'supabase/contract', `${VERSION}.json`))) fout('supabase/contract', 0, `release: bewaar eerst wat versie ${VERSION} van de server verwacht (node tools/contract.mjs <map> --bewaar)`);
  if (flags.meten) fout('src/flags.js', 0, 'release: meten moet uit (de opstartmeting is alleen om te testen)');
  if (!flags.profielSync) fout('src/flags.js', 0, 'release: profielSync moet aan (na migratie 44 op het echte project), anders is iemand met een nieuwe telefoon zijn profielfoto, naam en zin kwijt');
  if (!flags.pasSync) fout('src/flags.js', 0, 'release: pasSync moet aan (na migratie 50 op het echte project), anders is iemand met een nieuwe telefoon de kleur van zijn filmpas kwijt');
  if ((flags.vrienden || flags.reviews || flags.chat) && !flags.melden) fout('src/flags.js', 0, 'release: met vrienden, reviews of chat moet melden aan (Apple-richtlijn 1.2: inhoud van gebruikers kunnen melden)');
  for (const p of ['public/privacy.html', 'public/voorwaarden.html', 'public/spelregels.html']) if (/class="vul"/.test(readFileSync(join(ROOT, p), 'utf8'))) fout(p, 0, 'release: er staan nog in te vullen plekken in (class="vul", bijv. de datum van publicatie)');
  // alleen voor de app op fillem.nl (npm run website:live)
  if (process.env.RELEASE === 'website') {
    const { APP_LINK, APP_STORE } = await import('../src/app.config.js');
    if (!flags.welkom) fout('src/flags.js', 0, 'release: welkom staat uit; zonder welkomstpagina ziet een nieuwe bezoeker alleen een inlogscherm');
    if (!/^https:\/\/fillem\.nl\/?$/.test(APP_LINK)) fout('src/app.config.js', 0, "release: APP_LINK hoort 'https://fillem.nl' te zijn, anders gaat er geen link mee met een uitnodiging");
    if (flags.telefoonApp && !/^https:\/\/apps\.apple\.com\/\S*\bid\d+/.test(APP_STORE)) fout('src/app.config.js', 0, "release: APP_STORE hoort de link van de app in de App Store te zijn (https://apps.apple.com/nl/app/…/id…), anders ziet iemand op zijn telefoon gewoon de website. Gaat de website eerder live dan de app? Zet telefoonApp dan zolang uit in src/flags.js");
  }
}

// 11. De bioscoopavond (docs/plan-bioscoopavond.md) is een proef: op de testserver en op test.fillem.nl, nooit in de app. Dus gebruikt niets buiten zijn eigen
// map die map of hls.js (de app kent alleen het adres, core/bioscoop.js), en neemt vite.config.js de pagina niet mee: hij heeft een eigen build (tools/website.mjs).
for (const pad of [...bestanden, 'index.html', 'vite.config.js']) {
  if (!pad.startsWith('src/features/bioscoopavond/')) zoek(pad, /['"`][^'"`]*(\bhls\.js\b|bioscoopavond(\/|\.html))/, 'de bioscoopavond is een losse pagina met een eigen build (tools/website.mjs): nooit in de app');
}

if (fouten.length) {
  console.error(`Regels: ${fouten.length} overtreding(en)\n` + fouten.map((f) => '  ' + f).join('\n'));
  process.exit(1);
}
console.log(`Regels: ok (${bestanden.length} bestanden)`);
