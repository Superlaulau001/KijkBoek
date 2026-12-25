// De kaart van de filmquiz, bovenaan Vrienden, deel Groepen: dezelfde kaart als die van een groep (features/groepen/kaart-screen.js), met op het doek het beeld
// van een bekende film uit het genre. Alleen tekenen: wat erop staat en wie er zit, bepaalt pagina.js.
import { $ } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { S } from '../../core/shell.js';
import { registerNaast } from '../../core/sheets.js';
import { META, want } from '../../core/tmdb/meta.js';
import { avatar } from '../../ui/avatar.js';
import { posterImg } from '../../ui/poster.js';
import { EERSTE_DEEL } from '../vrienden/delen.js';
import { ikPersoon } from '../vrienden/ik.js';
import { bron, quizAan } from './bron.js';
import { klokVak, vulKlokken } from './delen.js';
import { beeldFilm } from './genres.js';
import { beeldVan } from './logic.js';
import { kaartVan, stoelenVan } from './pagina.js';
import { kaartVerwacht, kijkMee } from './leven.js';

/** Het beeld bij het genre. Leeg zolang het er niet is: het doek is altijd even groot, dus er verspringt niets als het binnenkomt. */
function beeld(genre) {
  const id = beeldFilm(genre); if (!id) return '';
  want(id, false); const b = META.get(id)?.b;
  return b ? `<span class="po">${posterImg(b, 'w780')}</span>` : '';
}
/** Iemand anders is een hoofd zonder letter: de server zegt hoeveel mensen er meedoen, niet wie. */
const stoel = (wie, ik) => (wie === 'ik' ? `<span class="gstoel${ik.goud ? ' goud' : ''}">${avatar(ik.naam, ik.id, { maat: 32, jij: true })}<i></i></span>`
  : `<span class="gstoel">${wie ? '<span class="av m32"></span>' : ''}<i></i></span>`);
const opDoek = k => (k.dicht ? `<span class="qkgordijn">${k.tot ? klokVak(k.tot) : ''}</span>` : beeld(k.genre));
const zaaltje = k => `<span class="gzaaltje" aria-hidden="true">${opDoek(k)}<span class="gstoelen">${k.stoelen.map(w => stoel(w, ikPersoon())).join('')}</span></span>`;
/** Zonder punt, zoals bij de groepen eronder. Een schermlezer krijgt hem wel: dan leest hij de drie regels als losse zinnen voor. Een lege regel houdt zijn hoogte. */
const zin = s => (!s ? '&nbsp;' : /[!?]$/.test(s) ? esc(s) : esc(s.replace(/\.$/, '')) + '<span class="vo">.</span>');
/** Zolang we de stand niet weten, staat dezelfde kaart er al: een leeg doek en lege stoelen. Anders kwam hij later binnen, en schoof hij je groepen onder je vinger weg. */
const nogLeeg = b => ({ naam: t('quiz.naam'), genre: null, kop: b.stand === 'fout' ? t('quiz.pagina.kaart.fout') : '', regel: '', stoelen: stoelenVan(0, 1, false) });

/** De kaart, of '' als er geen quiz is. */
export function quizKaart() {
  if (!quizAan()) return '';
  kijkMee();
  const nu = bron().nu(), b = beeldVan(bron().stand(), nu), k = b.stand === 'ok' ? kaartVan(b, nu) : b.stand !== 'uit' && kaartVerwacht() && nogLeeg(b); if (!k) return '';
  queueMicrotask(() => { vulKlokken(); markeer() });   // meteen na het tekenen van de lijst (vrienden/screen.js)
  return `<div class="qkaartvak"><button class="gkaart qkaart" data-act="${k.meteen ? 'quizSpeel' : 'quiz'}">${zaaltje(k)}
    <span class="gonder"><span><b>${zin(k.naam)}</b><small>${zin(k.kop)}</small><small>${zin(k.regel)}</small></span></span></button></div>`;
}

/* Op een laptop staat de quizpagina naast de lijst waar je haar koos, net als een groep (features/vrienden/naast.js). Aan de kaart zie je dat hij openstaat. */
let open = false;
function markeer() { const k = $('#v-sociaal .qkaart'); if (open) k?.setAttribute('aria-current', 'true'); else k?.removeAttribute('aria-current') }
registerNaast(d => S.tab === 'sociaal' && S.soc !== EERSTE_DEEL && d.k === 'quiz', d => { const nu = d?.k === 'quiz'; if (nu !== open) { open = nu; markeer() } });
