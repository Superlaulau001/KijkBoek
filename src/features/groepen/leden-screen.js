// De leden van een groep, en het kleine venster van één lid: daarin haalt een beheerder iemand eruit of maakt hem ook beheerder. Alleen tekenen.
// 'groepLeden': {id, q: wat je zoekt, zoek: er staat een zoekveld}
// 'groepLid': {id, lid, naam, plek: de hoeveelste in de lijst, zeker: 'weg' | 'beheerder' (de vraag staat er), bezig, over: true}
import { esc } from '../../core/format.js';
import { $, vergeetHtml, zetHtml } from '../../core/dom.js';
import { keepTop, openSheet } from '../../core/sheets.js';
import { t } from '../../core/i18n/index.js';
import { maskeer } from '../../core/moderatie/woordfilter.js';
import { avatar } from '../../ui/avatar.js';
import { button } from '../../ui/button.js';
import { kopBalk } from '../../ui/balk.js';
import { svg } from '../../ui/icon.js';
import { bron } from '../vrienden/bron.js';
import { zoekMensen } from '../chat/gesprek-logic.js';
import { LETTERS_VANAF, metLetters, zoekVeld } from '../chat/nieuw-screen.js';
import { opRij } from './leden.js';
import { drawZonderGroep } from './weg-screen.js';
import { naamBij, teOpenen } from './zaal.js';

const tk = (k, v) => t('groepen.' + k, v);
/** Onder de titel: van welke groep, en hoeveel het er zijn. Een lange naam wordt korter, het aantal staat er altijd. */
const onder = g => `<span class="nvan">${tk('ledenVan', { naam: `<span>${esc(maskeer(g.naam))}</span>`, wie: tk('mensen', { n: g.leden.length }) })}</span>`;

/** Een beheerder krijgt met een tik het kleine venster, een ander gaat meteen naar het profiel. Bij jezelf valt niets te doen. */
function rij(p, baas) {
  const wie = `${avatar(p.naam, p.id, { maat: 46, jij: p.jij })}<span class="nwie"><span><b>${esc(naamBij(p))}</b>${p.jij ? '' : `<small>@${esc(p.gebruikersnaam)}</small>`}</span>${p.beheerder ? `<small>${tk('beheerder')}</small>` : ''}</span>`;
  if (p.jij || !(baas || teOpenen(p))) return `<li class="nrij">${wie}</li>`;
  return `<li><button class="nrij" ${baas ? 'aria-haspopup="dialog" data-groep-lid' : 'data-vriend'}="${esc(p.id)}">${wie}${baas ? svg('punten', 2.6) : svg('chev', 2.2)}</button></li>`;
}
function lijstHtml(d, g) {
  const { boven, rest } = opRij(g.leden), r = p => rij(p, g.beheerder), zoekt = !!d.q?.trim();
  if (!zoekt) return `<ul class="nlijst">${boven.map(r).join('')}${g.leden.length > LETTERS_VANAF ? metLetters(rest, r) : rest.map(r).join('')}</ul>`;
  const l = zoekMensen([...boven, ...rest], d.q); return l.length ? `<ul class="nlijst">${l.map(r).join('')}</ul>` : `<p class="nleeg" role="status">${t('chat.niemand')}</p>`;
}
export function drawGroepLeden(d) {
  const s = bron().groep(d.id), g = s.groep; if (!g) return drawZonderGroep(s);
  d.zoek ||= g.leden.length > LETTERS_VANAF;   // en dan blijft het staan, ook als er iemand uit gaat: anders verspringt alles
  openSheet(`${kopBalk({ titel: tk('leden'), onder: onder(g) })}<div class="kiesvak">${d.zoek ? zoekVeld('gl-zoek', tk('zoek'), d.q) : ''}<div class="gleden" id="gl-lijst">${lijstHtml(d, g)}</div></div>`, { kaal: true, tabs: true, smal: true });
}
/** Je typt, of er veranderde iets: alleen de lijst en het aantal. Het zoekveld blijft staan, en jij ook. */
export function zetLeden(d) {
  const g = bron().groep(d.id).groep, el = $('#gl-lijst'); if (!g || !el) return keepTop();
  zetHtml(el, lijstHtml(d, g)); zetHtml($('#panel .kopbalk .konder'), onder(g)); vergeetHtml($('#panel'));   // de pagina zelf weet niet dat hier iets veranderde
}

const DOE = { weg: { act: 'lidWeg', variant: 'dng' }, beheerder: { act: 'lidBeheerder', variant: 'pri' } };
/** Wat er nu met dit lid kan: [soort]. Iemand die al beheerder is, kun je alleen nog uit de groep halen. */
export const kanMet = (g, p) => (g.beheerder ? [...(p.beheerder ? [] : ['beheerder']), 'weg'] : []);
/** De tweede tik: wat er gebeurt, en 'Ja, …'. VoiceOver leest de uitleg voor bij de knop. */
const vraagHtml = (d, naam) => `<p class="nuitleg" id="gl-uitleg">${tk(`lid.${d.zeker}Uitleg`, { naam })}</p>
  <div class="acts">${button({ label: tk(d.bezig ? 'bezig' : `lid.${d.zeker}Ja`), ...DOE[d.zeker], attrs: { 'aria-describedby': 'gl-uitleg', ...(d.bezig ? { disabled: 'disabled' } : {}) } })}</div>`;
export function drawGroepLid(d) {
  const s = bron().groep(d.id), g = s.groep, p = g?.leden.find(x => x.id === d.lid), naam = esc(p?.naam ?? d.naam), kan = p ? kanMet(g, p) : [];
  if (s.was) return openSheet(`<h3 class="mq">${esc(maskeer(s.was.naam))}</h3><p class="nuitleg">${tk('eruit')}</p>`);
  if (!p) return openSheet(`<h3 class="mq">${naam}</h3><p class="nuitleg">${tk('lid.isWeg', { naam })}</p>`);   // intussen weg
  const keuzes = `<div class="acts">${teOpenen(p) ? button({ label: tk('lid.profiel'), attrs: { 'data-vriend': p.id } }) : ''}${kan.map(s => button({ label: tk('lid.' + s), act: DOE[s].act, variant: s === 'weg' ? 'dng' : '' })).join('')}</div>`;
  openSheet(`<h3 class="mq">${naam}</h3><p class="nbij">@${esc(p.gebruikersnaam)}</p>${kan.includes(d.zeker) ? vraagHtml(d, naam) : keuzes}`);
}
