// De pagina van een lijst: de naam groot, hoeveel films je ervan zag, en de posters in rijen van vier. Alles wat je met de lijst kunt doen zit achter de drie
// puntjes (menu.js); onderin typ je een film om hem erbij te zetten. Je kijklijst (features/kijklijst) ziet er net zo uit en gebruikt programmaPagina() van hier.
// Elk deel wordt apart gevuld: komt er een poster binnen, of typ je, dan blijft de rest staan.
import { $, zetHtml, kern } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { openSheet, noemVenster, refreshSheet } from '../../core/sheets.js';
import { vensterHtml } from '../../core/venster.js';
import { kopBalk } from '../../ui/balk.js';
import { openScherm } from '../../ui/scherm.js';
import { svg } from '../../ui/icon.js';
import { onthoudGetal } from '../../ui/beweeg/teken.js';
import { afficheKnop } from '../film/parts.js';
import { zorgVoor } from '../zoeken/titels.js';
import { alsFilm, filmsVan, gezien, itemTitle, listOf } from './logic.js';
import { typVeld, vondstHtml } from './erbij-screen.js';

const schil = menu => `${kopBalk({ rechts: `<button class="kn" data-act="${menu}" aria-haspopup="dialog" aria-label="${t('lijsten.opties')}">${svg('puntjes', 1.6)}</button>` })}<div class="lblad"><div id="lnaam"></div><div id="lfilms"></div></div>
  <div class="lvoet"><div id="lvond"></div><label class="lveld">${svg('plus', 2.2)}${typVeld(t('lijsten.typErbij'))}</label></div>`;
const vul = (id, html) => { const el = $('#panel #' + id); return zetHtml(el, html, kern(html)) };
const zet = (el, naam, waarde) => { if (el.getAttribute(naam) !== waarde) el.setAttribute(naam, waarde) };
const pil = (act, icoon, tekst) => `<button data-act="${act}">${icoon ? svg(icoon, 2) : ''}${tekst}</button>`;
/** Op de film van 'Kies er een' na wordt alles vaag. Weer terug naar de hele lijst: 'Toon alles'. */
export const keuzeRegel = titel => ({ onder: t('lijsten.vanavond', { t: esc(titel) }), knoppen: pil('lijstKies', 'dice', t('lijsten.andere')) + pil('lijstAlles', '', t('lijsten.toonAlles')) });
export const toonAlles = () => pil('lijstAlles', '', t('lijsten.toonAlles'));

/** Wat je onderin typt, en wat er dan te kiezen is. q = wat er staat, erin = de ids (als tekst) die er al in staan. */
export function tekenErbij(q = '', erin) { const v = $('#lerbij'); if (!v) return; if (v.value !== q) v.value = q; if (q.trim()) zorgVoor(q, refreshSheet); vul('lvond', q.trim() ? vondstHtml(q, erin) : '') }
/**
 * naam = hoe de lijst heet. blok = naam voor core/venster.js. films = [{id, t, custom}] zoals ze staan. onder = de regel onder de naam, knoppen = knoppen
 * daaronder. menu = de actie van de drie puntjes. gekozen = de film van 'Kies er een': die staat vooraan. leeg en na = wat er staat als er geen films zijn, en
 * onder de films. q en erin: zie tekenErbij.
 */
export function programmaPagina({ naam, blok, films, onder, knoppen = '', menu, gekozen = null, leeg = '', na = '', q, erin }) {
  openSheet(schil(menu), { kaal: true, tabs: true });
  const erna = onthoudGetal($('#panel #lnaam p'));
  vul('lnaam', `<h1>${esc(naam)}</h1>${onder ? `<p role="status">${onder}</p>` : ''}${knoppen ? `<div class="lpillen">${knoppen}</div>` : ''}`); erna($('#panel #lnaam p'));
  const zelfde = f => String(f.id) === String(gekozen), rij = gekozen == null ? films : [...films.filter(zelfde), ...films.filter(f => !zelfde(f))];
  const film = f => { const h = afficheKnop(f.id, f.t, { custom: f.custom }); return gekozen != null && zelfde(f) ? h.replace('class="affk"', 'class="affk gekozen"') : h };
  zet($('#panel #lfilms'), 'class', gekozen == null ? '' : 'kiest');
  vul('lfilms', (rij.length ? vensterHtml(blok, rij, film, { cls: 'lvier' }) : leeg) + na); tekenErbij(q, erin); noemVenster();
}
/** '9 films, jij zag er 6'. */
function regel(items) {
  const n = items.length, z = items.filter(it => gezien(it.id)).length, films = t('lijsten.aantal', { n });
  return !n ? t('lijsten.leegTyp') : !z ? films : z === n ? t('lijsten.allesGezien', { films }) : t('lijsten.jijZag', { films, n: z });
}

/** Venster 'list'. desc: {lid, gekozen, q} */
export function drawList(desc) {
  const L = listOf(desc.lid);
  if (!L) { openScherm({ titel: '' }, `<div class="empty"><b>${t('lijsten.bestaatNiet')}</b></div>`); return }
  const keus = desc.gekozen != null && L.items.find(it => String(it.id) === String(desc.gekozen)); if (!keus) desc.gekozen = null;
  programmaPagina({ naam: L.name, blok: 'lijst-' + L.id, films: filmsVan(L).map(alsFilm), menu: 'lijstMenu', gekozen: desc.gekozen, q: desc.q, erin: erinVan(L.items),
    ...(keus ? keuzeRegel(itemTitle(keus)) : { onder: regel(L.items) }) });
}
export const erinVan = items => new Set(items.map(it => String(it.id)));
