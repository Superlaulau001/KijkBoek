// Je kijklijst: openen, het menu en 'Mijn diensten'. 'Kies er een', de volgorde en 'Toon alles' doet lijsten/menu-actions.js.
import { registerActions } from '../../core/actions.js';
import { show } from '../../core/sheets.js';
import { S } from '../../core/shell.js';
import { feedback } from '../../core/feedback/index.js';
import { naarPagina, registerLijstSoort } from '../lijsten/menu-actions.js';
import { afficheKijklijst } from '../lijsten/logic.js';
import { hasServices, heleKijklijst, pickRandom, dienstenOnbekend } from './logic.js';
import { opVolg } from './screen.js';

registerLijstSoort('kijklijst', { kies: pickRandom, niets: () => dienstenOnbekend() || (S.onMine ? 'kijklijst.nietsOpDienstenKort' : 'kijklijst.leeg'), alles() { S.onMine = false },
  deel: () => ({ a: afficheKijklijst(), films: opVolg(heleKijklijst()).map(it => it.id) }) });
/** De kijklijst openen, over de pagina waar je bent. */
export const openKijklijst = () => show({ k: 'kijklijst' });
registerActions({
  kijklijst: openKijklijst,
  kijkMenu: () => show({ k: 'kijkMenu', over: true }),
  /** Weten we nog niet welke diensten je hebt, dan kies je die eerst; daarna staat de knop aan. */
  kijkDiensten() {
    S.onMine = !S.onMine; feedback('lijst-gewijzigd');
    if (S.onMine && !hasServices()) show({ k: 'services' }, { replace: true }); else naarPagina();
  }
}, { account: 'kijklijst' });
