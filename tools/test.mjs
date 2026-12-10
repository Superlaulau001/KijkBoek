// npm test: alle tests in test/ draaien. Nieuwere Node-versies hebben een eigen localStorage en waarschuwen
// ('ExperimentalWarning: localStorage is not available…') omdat de tests een nep-versie zetten. Die eigen
// localStorage zetten we uit met --no-experimental-webstorage, maar alleen als deze Node die vlag kent
// (anders zou Node weigeren te starten, bijv. in GitHub Actions met een andere versie).
import { spawnSync } from 'node:child_process';

const VLAG = '--no-experimental-webstorage';
const kent = spawnSync(process.execPath, [VLAG, '-e', '0'], { stdio: 'ignore' }).status === 0;
const r = spawnSync(process.execPath, [...(kent ? [VLAG] : []), '--test', 'test/', ...process.argv.slice(2)], { stdio: 'inherit' });
process.exit(r.status ?? 1);
