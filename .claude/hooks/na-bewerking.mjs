// Claude Code-hook (PostToolUse op Edit/Write): na een codewijziging
// automatisch de controles draaien. Stil als alles goed is; bij een fout
// exit 2, zodat Claude de melding ziet en het meteen kan herstellen.
import { execSync } from 'node:child_process';
import { relative } from 'node:path';

let invoer = '';
for await (const stuk of process.stdin) invoer += stuk;

const project = process.env.CLAUDE_PROJECT_DIR || process.cwd();
let pad = '';
try {
  pad = relative(project, JSON.parse(invoer).tool_input?.file_path || '');
} catch {
  process.exit(0);
}

const relevant = /^(src|test|tools)\//.test(pad) && /\.(m?js|css|json)$/.test(pad);
if (!relevant) process.exit(0);

const controles = [
  ['npm run check', 'niet-gedeclareerde namen'],
  ['npm test', 'tests'],
  ['npm run regels', 'architectuurregels'],
];

const fouten = [];
for (const [cmd, naam] of controles) {
  try {
    execSync(cmd, { cwd: project, stdio: 'pipe', encoding: 'utf8' });
  } catch (e) {
    const uit = `${e.stdout || ''}${e.stderr || ''}`.trim().split('\n').slice(-40).join('\n');
    fouten.push(`✗ ${naam} (${cmd}):\n${uit}`);
  }
}

if (fouten.length) {
  console.error(`Controles na wijziging van ${pad} faalden:\n\n${fouten.join('\n\n')}`);
  process.exit(2);
}
