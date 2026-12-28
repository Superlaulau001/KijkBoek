// De pagina van een lijst: bovenaan zijn affiche over de hele breedte, met de ronde knop die het menu opent (menu.js), en daaronder de films. Je kijklijst
// (features/kijklijst) en de lijst van een vriend (vrienden/alles-screen.js) zien er net zo uit en gebruiken lijstPagina() van hier. Elk deel wordt apart gevuld:
// komt er een poster binnen, dan blijft de rest staan.
import { $, zetHtml, kern } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { openSheet, noemVenster } from '../../core/sheets.js';
import { vensterHtml } from '../../core/venster.js';
import { openScherm } from '../../ui/scherm.js';
import { svg } from '../../ui/icon.js';
import { afficheKnop } from '../film/parts.js';
import { volgKnop } from '../film/knop.js';
import { afficheStijl, beeldHtml } from './affiche.js';
import { alsFilm, afficheVan, filmsVan, gezien, itemTitle, listOf } from './logic.js';

const schil = () => `<header class="fbalk"><button class="kn" data-act="back" aria-label="${t('ui.terug')}">${svg('back', 2.2)}</button></header>
  <div class="lkop"><div id="lbeeld"></div><div id="fknop"></div><div id="ltekst"></div></div><div id="lfilms"></div><div class="fdok" id="fdok"></div>`;
const vul = (id, html) => { const el = $('#panel #' + id); return zetHtml(el, html, kern(html)) };
const zet = (el, naam, waarde) => { if (el.getAttribute(naam) !== waarde) el.setAttribute(naam, waarde) };
const pil = (act, icoon, tekst) => `<button data-act="${act}">${icoon ? svg(icoon, 2) : ''}${tekst}</button>`;
/** Op de film van 'Kies er een' na wordt alles vaag. Weer terug naar de hele lijst: 'Toon alles'. */
export const keuzeRegel = titel => ({ onder: t('lijsten.vanavond', { t: esc(titel) }), knoppen: pil('lijstKies', 'dice', t('lijsten.andere')) + pil('lijstAlles', '', t('lijsten.toonAlles')) });
export const toonAlles = () => pil('lijstAlles', '', t('lijsten.toonAlles'));

/** Een film op de muur, met jouw cijfer als je dat gaf. */
const eigen = f => afficheKnop(f.id, f.t, { custom: f.custom });
/**
 * a = het affiche: {naam, kleur, beeld} (logic.js). blok = naam voor core/venster.js. films = [{id, t, custom}] zoals ze staan. onder = de regel onder de naam,
 * knoppen = knoppen daaronder. menu = de actie van de ronde knop; op de lijst van een ander valt er niets te wijzigen, dus dan is er geen knop. gekozen = de film
 * van 'Kies er een': die staat vooraan. leeg en na = wat er staat als er geen films zijn, en onder de films. teken = hoe één film eruitziet.
 */
export function lijstPagina({ a, blok, films, onder, knoppen = '', menu = '', gekozen = null, leeg = '', na = '', teken = eigen }) {
  openSheet(schil(), { kaal: true, tabs: true });
  const beeld = beeldHtml(a.beeld, 'w1280'), knop = menu && `<button class="frond" data-act="${menu}" aria-haspopup="dialog" aria-label="${t('lijsten.opties')}">${svg('plus', 2)}</button>`;
  zet($('#panel .lkop'), 'style', afficheStijl(a, 'kop')); zet($('#panel #lbeeld'), 'class', beeld ? '' : 'zonder');
  vul('lbeeld', beeld); vul('fknop', knop); vul('fdok', knop);
  vul('ltekst', `<h1>${esc(a.naam)}</h1><p role="status">${onder}</p>${knoppen ? `<div class="lpillen">${knoppen}</div>` : ''}`);
  const zelfde = f => String(f.id) === String(gekozen), rij = gekozen == null ? films : [...films.filter(zelfde), ...films.filter(f => !zelfde(f))];
  const film = f => { const h = teken(f); return gekozen != null && zelfde(f) ? h.replace('class="affk"', 'class="affk gekozen"') : h };
  zet($('#panel #lfilms'), 'class', gekozen == null ? '' : 'kiest');
  vul('lfilms', (rij.length ? vensterHtml(blok, rij, film, { cls: 'drie lwand' }) : leeg) + na);
  noemVenster(); volgKnop();
}
/** '9 films, jij zag er 6'. */
function regel(items) {
  const n = items.length, z = items.filter(it => gezien(it.id)).length, films = t('lijsten.aantal', { n });
  return !z ? films : z === n ? t('lijsten.allesGezien', { films }) : t('lijsten.jijZag', { films, n: z });
}

/** Venster 'list'. desc: {lid, gekozen} */
export function drawList(desc) {
  const L = listOf(desc.lid);
  if (!L) { openScherm({ titel: '' }, `<div class="empty"><b>${t('lijsten.bestaatNiet')}</b></div>`); return }
  const keus = desc.gekozen != null && L.items.find(it => String(it.id) === String(desc.gekozen)); if (!keus) desc.gekozen = null;
  lijstPagina({ a: afficheVan(L), blok: 'lijst-' + L.id, films: filmsVan(L).map(alsFilm), menu: 'lijstMenu', gekozen: desc.gekozen,
    ...(keus ? keuzeRegel(itemTitle(keus)) : { onder: regel(L.items) }), leeg: `<p class="lleeg">${t('lijsten.tikPlus')}</p>` });
}
