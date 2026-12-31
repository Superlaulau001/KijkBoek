// Je kijklijst: openen, het menu en 'Mijn diensten'. 'Kies er een', de volgorde en 'Toon alles' doet lijsten/menu-actions.js.
import { registerActions } from '../../core/actions.js';
import { keepTop, show, topS } from '../../core/sheets.js';
import { S } from '../../core/shell.js';
import { feedback } from '../../core/feedback/index.js';
import { t } from '../../core/i18n/index.js';
import { naarPagina, registerLijstSoort, toonErbij } from '../lijsten/menu-actions.js';
import { registerErbij } from '../lijsten/erbij-actions.js';
import { toggleWatchId } from '../film/logic.js';
import { dienstenScherm } from '../instellingen/open.js';
import { hasServices, heleKijklijst, kijkVolg, pickRandom, dienstenOnbekend } from './logic.js';
import { opVolg, tekenTypen } from './screen.js';

registerLijstSoort('kijklijst', { kies: pickRandom, niets: () => dienstenOnbekend() || (S.onMine ? 'kijklijst.nietsOpDienstenKort' : 'kijklijst.leeg'), alles() { S.onMine = false },
  deel() { const films = opVolg(heleKijklijst()).map(it => it.id); return { naam: t('ui.kijklijst'), aantal: films.length, films } } });
/** 'Mijn diensten' gaat dan uit: misschien staat de nieuwe film nergens, en dan zou je hem niet zien. */
registerErbij('kijklijst', { teken: tekenTypen, async zet(d, id) {
  if (heleKijklijst().some(f => String(f.id) === String(id)) || !await toggleWatchId(id)) return; d.gekozen = null; S.onMine = false; if (topS() === d) { keepTop(); toonErbij(id, kijkVolg()) }
} });
/** De kijklijst openen, over de pagina waar je bent. */
export const openKijklijst = () => show({ k: 'kijklijst' });
registerActions({
  kijklijst: openKijklijst,
  kijkMenu: () => show({ k: 'kijkMenu', over: true }),
  /** Weten we nog niet welke diensten je hebt, dan kies je die eerst; daarna staat de knop aan. */
  kijkDiensten() {
    S.onMine = !S.onMine; feedback('lijst-gewijzigd');
    if (S.onMine && !hasServices()) show(dienstenScherm(), { replace: true }); else naarPagina();
  }
}, { account: 'kijklijst' });
