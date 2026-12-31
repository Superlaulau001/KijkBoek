// 'Opnieuw beginnen': wat er dan weggaat, wat er blijft, en het wissen zelf. Zonder scherm (dat is films-screen.js).
import { flags } from '../../flags.js';
import { store } from '../../core/store/index.js';
import { SERV, setServ } from '../../core/diensten.js';
import { bekendProfiel } from '../../core/gedeeld/profiel.js';
import { bijUitloggen } from '../../core/sessie.js';
import { metAccount, overzicht, wisAlles } from './logic.js';

const heeft = naam => !!store.prefs.get(naam, '');
/** Wat er weggaat. → {films, lijsten: aantallen, makers: heb je favoriete makers?} */
export function watWeg() { const o = overzicht(); return { films: o.gezien, lijsten: o.lijsten, makers: !!store.prefs.get('mensen', []).length } }
/** Wat over jou gaat: ['account', 'naam', …]. Dat blijft als je opnieuw begint, en gaat weg met je account. Zonder account is er niets. */
export const vanJou = () => (metAccount() ? ['account', (heeft('profielnaam') || bekendProfiel()) && 'naam', heeft('profielfoto') && 'foto', flags.vrienden && 'vrienden'].filter(Boolean) : []);

/* Het wissen haalt al je eigen gegevens weg, ook je voorkeuren (wis_alles op de server). Wat over jou gaat en niet over je films, zetten we daarna weer neer. */
const OVER_JOU = ['profielnaam', 'profielzin', 'profielfoto', 'paskleur'];
function onthoudJou() {
  const was = OVER_JOU.map(naam => [naam, store.prefs.get(naam, '')]).filter(([, v]) => v), diensten = [...SERV];
  return async () => { for (const [naam, v] of was) await store.prefs.set(naam, v); if (diensten.length) setServ(diensten) };
}
let straks = null;   // we weten niet of de server gewist heeft: blijkt dat later uit de sync, dan zetten we het dán terug
const zetTerug = async terug => { straks = null; try { await terug?.() } catch (e) { console.warn('Je naam en foto terugzetten mislukt:', e) } };
store.subscribe(e => { if (straks && e.type === 'sync' && e.gewist) zetTerug(straks) });
bijUitloggen(() => { straks = null });

/** Alles wissen, behalve wie je bent. → {ok} of {fout}, zoals wisAlles */
export async function beginOpnieuw() {
  const terug = metAccount() ? onthoudJou() : null, r = await wisAlles();
  if (r.ok) await zetTerug(terug); else if (r.fout === 'onzeker') straks = terug;
  return r;
}
