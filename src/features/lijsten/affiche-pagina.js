// De pagina van een lijst van een vriend (vrienden/alles-screen.js): bovenaan zijn affiche over de hele breedte, en daaronder de films. Je eigen lijsten zien er
// anders uit (screen.js). Elk deel wordt apart gevuld: komt er een poster binnen, dan blijft de rest staan.
import { $, zetHtml, kern } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { openSheet, noemVenster } from '../../core/sheets.js';
import { vensterHtml } from '../../core/venster.js';
import { svg } from '../../ui/icon.js';
import { volgKnop } from '../film/knop.js';
import { afficheStijl, beeldHtml } from './affiche.js';

// #fknop heeft geen knop, maar meldt wel dat het beeld voorbij is (film/knop.js): dan loopt wat je leest weg achter de klok en de terugknop
const schil = () => `<header class="fbalk"><button class="kn" data-act="back" aria-label="${t('ui.terug')}">${svg('back', 2.2)}</button></header>
  <div class="lkop"><div id="lbeeld"></div><div id="fknop"></div><div id="ltekst"></div></div><div id="lfilms"></div><div class="fdok" id="fdok"></div>`;
const vul = (id, html) => zetHtml($('#panel #' + id), html, kern(html));
const zet = (el, naam, waarde) => { if (el.getAttribute(naam) !== waarde) el.setAttribute(naam, waarde) };

/** a = het affiche: {naam, kleur, beeld} (logic.js). blok = naam voor core/venster.js. films = de films zoals ze staan, teken = hoe één film eruitziet. onder = de
 *  regel onder de naam. leeg en na = wat er staat als er geen films zijn, en onder de films. */
export function lijstPagina({ a, blok, films, teken, onder, leeg = '', na = '' }) {
  openSheet(schil(), { kaal: true, tabs: true });
  const beeld = beeldHtml(a.beeld, 'w1280'); zet($('#panel .lkop'), 'style', afficheStijl(a, 'kop')); zet($('#panel #lbeeld'), 'class', beeld ? '' : 'zonder');
  vul('lbeeld', beeld); vul('ltekst', `<h1>${esc(a.naam)}</h1><p role="status">${onder}</p>`); vul('lfilms', (films.length ? vensterHtml(blok, films, teken, { cls: 'drie lwand' }) : leeg) + na);
  noemVenster(); volgKnop();
}
