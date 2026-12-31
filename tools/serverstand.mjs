// Lopen de twee projecten bij Supabase achter op de code? Leest alleen, verandert niets. Gebruik: npm run serverstand
// Een migratie is achter als hij hier wel in git staat en daar niet. Een functie is achter als er na zijn laatste plaatsing nog iets aan veranderde.
import { execFile } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { PROJECTEN } from '../src/core/auth/project.js';

const voer = (wat, args) => new Promise((ok, mis) => execFile(wat, args, { maxBuffer: 1e7 }, (e, uit) => e ? mis(new Error(`${args.slice(0, 3).join(' ')} lukte niet`)) : ok(uit)));
/** Wat we het programma van Supabase vragen. Zonder --output-format=json schrijft het in een gewone terminal een tabel voor mensen. */
export const VRAAG = {
  migraties: ref => ['supabase', 'migration', 'list', `--remote=${ref}`, '--output-format=json'], functies: ref => ['supabase', 'functions', 'list', `--remote=${ref}`, '--output-format=json']
};
/** De lijst wat ('migrations' of 'functions') uit zijn antwoord. Staat die er niet in, dan is dat een fout: dan weten we niet of alles bij is. */
export function lees(uit, wat) {
  let lijst = null; try { lijst = JSON.parse(uit.split('\n').find(r => r.startsWith('{')))[wat] } catch { /* geen gegevens */ }
  if (!Array.isArray(lijst)) throw new Error(`Supabase gaf geen lijst (${wat})`); return lijst;
}

/** → [{naam, soort: 'nieuw' | 'achter'}]; hier: [{naam, tijd: laatste wijziging in ms}], daar: [{slug, updated_at}] */
export const functiesAchter = (hier, daar) => hier.flatMap(({ naam, tijd }) => {
  const f = daar.find(d => d.slug === naam);
  return !f ? [{ naam, soort: 'nieuw' }] : f.updated_at < tijd ? [{ naam, soort: 'achter' }] : [];
});
/** → {achter: [versies die daar nog niet staan], vreemd: [versies die hier niet in git staan]} */
export const migratiesAchter = lijst => ({ achter: lijst.filter(m => m.local && !m.remote).map(m => m.local), vreemd: lijst.filter(m => m.remote && !m.local).map(m => m.remote) });

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const namen = readdirSync('supabase/functions', { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name);
  const hier = await Promise.all(namen.map(async naam => ({ naam, tijd: +(await voer('git', ['log', '-1', '--format=%ct', '--', `supabase/functions/${naam}`])).trim() * 1000 })));
  const standen = await Promise.all(Object.values(PROJECTEN).map(async p => {
    try {
      const [m, f] = await Promise.all([voer('npx', VRAAG.migraties(p.ref)), voer('npx', VRAAG.functies(p.ref))]);
      return { p, ...migratiesAchter(lees(m, 'migrations')), functies: functiesAchter(hier, lees(f, 'functions')) };
    } catch (e) { return { p, fout: e.message } }
  }));
  for (const s of standen) {
    console.log(`\n${s.p.naam}${s.p === PROJECTEN.echt ? ' (echt)' : ''}`);
    if (s.fout) { console.log(`  niet na te kijken: ${s.fout}`); continue }
    console.log(s.achter.length ? `  ${s.achter.length} migraties achter:\n${s.achter.map(v => '    ' + readdirSync('supabase/migrations').find(b => b.startsWith(v))).join('\n')}` : '  migraties: bij');
    if (s.vreemd.length) console.log(`  LET OP, niet in git: ${s.vreemd.join(', ')}`);
    console.log(s.functies.length ? `  functies: ${s.functies.map(f => `${f.naam} ${f.soort === 'nieuw' ? 'staat er nog niet' : 'is achter'}`).join(', ')}` : '  functies: bij');
  }
  process.exit(standen.some(s => s.fout || s.vreemd.length) ? 1 : 0);
}
