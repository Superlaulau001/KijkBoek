// npm test: alle tests in test/ draaien. Nieuwere Node-versies hebben een eigen localStorage en waarschuwen
// ('ExperimentalWarning: localStorage is not available…') omdat de tests een nep-versie zetten. Die eigen
// localStorage zetten we uit met --no-experimental-webstorage, maar alleen als deze Node die vlag kent
// (anders zou Node weigeren te starten, bijv. in GitHub Actions met een andere versie).
//
// De tests die de opslag gebruiken draaien twee keer, tegelijk: zoals op de website (er kunnen meer tabbladen zijn) en zoals in de iOS-app
// (één venster). Dat zijn twee verschillende manieren van bewaren, zie src/core/store/bewaren.js.
import { spawn, spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';

const VLAG = '--no-experimental-webstorage';
const kent = spawnSync(process.execPath, [VLAG, '-e', '0'], { stdio: 'ignore' }).status === 0;
/** Tests draaien. → {code, uit} (uit = de tekst, alleen als stil aan staat) */
const draai = (wat, vooraf = [], stil = false) => new Promise(klaar => {
  let uit = '';
  const p = spawn(process.execPath, [...(kent ? [VLAG] : []), ...vooraf, '--test', ...wat, ...process.argv.slice(2)], { stdio: stil ? 'pipe' : 'inherit' });
  if (stil) for (const s of [p.stdout, p.stderr]) s.on('data', d => { uit += d });
  p.on('close', code => klaar({ code: code ?? 1, uit }));
});
const metOpslag = readdirSync('test').filter(f => f.endsWith('.test.js') && !f.startsWith('tabbladen')).map(f => 'test/' + f).filter(f => readFileSync(f, 'utf8').includes('core/store/'));

const [alles, app] = await Promise.all([draai(['test/']), draai(metOpslag, ['--import', './test/hulp/een-venster.js'], true)]);
const tel = naam => (app.uit.match(new RegExp(`^\\S+ ${naam} (\\d+)`, 'm')) || [])[1] ?? '?';
if (app.code) console.log(app.uit);
console.log(`Opslagtests zoals in de iOS-app (één venster): ${tel('pass')} goed, ${tel('fail')} fout`);
process.exit(alles.code || app.code);
