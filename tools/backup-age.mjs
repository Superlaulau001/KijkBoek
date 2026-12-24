// De versleuteling van de server-backup (age) als één vast bestand in de functie: supabase/functions/backup/vast/age.js.
//
// Waarom een vaste kopie: het pakket age-encryption leunt op vijf andere, en daarvan zou Supabase bij elke deploy vanzelf de nieuwste nemen.
// Bij versleutelen willen we dat niet. Een nieuwe versie komt er dus alleen als iemand dit script draait.
//
// Gebruik, vanuit de projectmap (de pakketten horen niet in dit project, dus in een map erbuiten, bijvoorbeeld de kladmap):
//   mkdir -p <map> && cd <map> && npm init -y && npm install --ignore-scripts --save-exact <de zes hieronder, als naam@versie>
//   node tools/backup-age.mjs <map>
// Daarna: npm test (test/backup.test.js doet een bestand op slot en maakt het weer open).
import { readFileSync, readdirSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build } from 'vite';

// Alle zes minstens een paar maanden oud, zonder bekende lekken (npm audit, 24 december 2026).
const VERSIES = { 'age-encryption': '0.3.1', '@noble/ciphers': '2.1.1', '@noble/curves': '2.0.1', '@noble/hashes': '2.0.1', '@noble/post-quantum': '0.5.4', '@scure/base': '2.0.0' };
const DOEL = 'supabase/functions/backup/vast';

const map = process.argv[2] && resolve(process.argv[2]);
if (!map) { console.error('Gebruik: node tools/backup-age.mjs <map met node_modules>'); process.exit(1) }
const pakket = naam => join(map, 'node_modules', naam);
for (const [naam, hoort] of Object.entries(VERSIES)) {
  const is = JSON.parse(readFileSync(join(pakket(naam), 'package.json'), 'utf8')).version;
  if (is !== hoort) { console.error(`${naam} is ${is}, hoort ${hoort} te zijn`); process.exit(1) }
}

const bron = join(map, 'age-ingang.js');
writeFileSync(bron, "export { Encrypter, Decrypter, generateHybridIdentity, identityToRecipient } from 'age-encryption';\n");
const uit = await build({
  configFile: false, logLevel: 'warn', root: map,
  build: { write: false, target: 'es2022', minify: false, lib: { entry: bron, formats: ['es'], fileName: 'age' } }
});
rmSync(bron);
const code = [uit].flat()[0].output[0].code.replace(/^\/\/ .*node_modules\//gm, '// ');   // zonder het pad van de map: dan is de uitkomst overal gelijk
if (/^\s*import\b/m.test(code)) { console.error('Er is nog een import over: het bestand staat niet op zichzelf.'); process.exit(1) }

const licentie = naam => readFileSync(join(pakket(naam), readdirSync(pakket(naam)).find(f => /^licen[sc]e/i.test(f))), 'utf8').trim();
mkdirSync(DOEL, { recursive: true });
writeFileSync(join(DOEL, 'age.js'), `// Niet met de hand wijzigen: gemaakt door tools/backup-age.mjs. Vaste kopie van:\n${Object.entries(VERSIES).map(([n, v]) => `//   ${n} ${v}`).join('\n')}\n// Licenties: zie licenties.txt.\n${code}`);
writeFileSync(join(DOEL, 'licenties.txt'), Object.entries(VERSIES).map(([n, v]) => `${n} ${v}\n${'-'.repeat(60)}\n${licentie(n)}\n`).join('\n\n'));
console.log(`${DOEL}/age.js: ${Math.round(code.length / 1024)} kB, ${code.split('\n').length} regels`);
