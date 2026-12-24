// Rustig tekenen. De quizpagina wordt elke paar seconden bijgewerkt (leven.js), terwijl jij leest of net ergens op tikt. Daarom bestaat ze uit vaste vakken:
// alleen een vak dat veranderde krijgt nieuwe inhoud, en wat je las blijft op zijn plek staan. Wat er in de vakken komt, bepaalt pagina-screen.js.
import { $, onthoudFocus, zetHtml } from '../../core/dom.js';
import { noemVenster } from '../../core/sheets.js';
import { openScherm } from '../../ui/scherm.js';
import { bron } from './bron.js';
import { aftelTekst } from './klok.js';

/** Een vak waar de resterende tijd in komt. Leeg in de html: stond de tijd erin, dan was die elke seconde anders, en werd alles eromheen vervangen. */
export const klokVak = tot => `<b class="qtot" role="timer" data-tot="${tot}"></b>`;
/** De tijd in de vakken die nog leeg zijn, meteen na het tekenen. Daarna houdt leven.js ze bij. */
export function vulKlokken() { const nu = bron().nu(); for (const el of document.querySelectorAll('.qtot:empty')) el.textContent = aftelTekst(+el.dataset.tot - nu) }

/** De vakken van de pagina, van boven naar beneden. Een leeg vak neemt geen plaats in. */
const VAKKEN = ['leeg', 'prijs', 'doek', 'rij', 'stand', 'knop', 'goud', 'onder', 'hier', 'films', 'uitslag', 'week', 'uitleg', 'meer', 'balk'];
let staat = null;   // wat er in beeld staat: {d, titel, delen, vak, eerst: [titel, html]}
/** Het vak van een deel, om er zelf iets aan te zetten. */
export const vakVan = naam => staat?.vak?.querySelector(`[data-deel="${naam}"]`) || null;

/** Hier kijk je naar: het bovenste vak in beeld dat blijft zoals het was, of dat met zijn bovenrand in beeld staat. Bovenaan de pagina is er geen: daar begint alles. */
function ankerVan(p, delen) {
  if (p.scrollTop < 8) return null;
  const boven = $('.kopbalk', p).getBoundingClientRect().bottom, onder = p.getBoundingClientRect().bottom;
  return [...staat.vak.children].find(el => {
    const naam = el.dataset.deel, r = el.getBoundingClientRect();
    return !el.hidden && delen[naam] && naam !== 'balk' && r.bottom > boven && r.top < onder && (delen[naam] === staat.delen[naam] || r.top >= boven);
  }) || null;
}

/**
 * De pagina tekenen, of bijwerken als ze er al staat. d = het venster (core/sheets.js), titel = in de balk bovenaan, soort = klasse op het geheel, bezig = er is
 * iets onderweg, delen = {naam: html} voor de vakken waar iets in staat. → true als de pagina er al stond.
 */
export function tekenDelen(d, { titel, soort = '', bezig = false, delen }) {
  const bij = staat?.d === d && !!staat.vak?.isConnected;   // ook als er een klein venster overheen ligt: dan staat ze in een tweede vak (core/sheets.js)
  if (!bij) {
    const html = `<div class="qpag ${soort}">${VAKKEN.map(naam => `<div data-deel="${naam}"${delen[naam] ? '' : ' hidden'}>${delen[naam] || ''}</div>`).join('')}</div>`;
    openScherm({ titel }, html, { smal: true }); staat = { d, titel, delen, vak: $('#panel .qpag'), eerst: [titel, html] };
  } else {
    openScherm({ titel: staat.eerst[0] }, staat.eerst[1], { smal: true });   // dezelfde html als de eerste keer, dus er wordt niets vervangen
    const p = $('#panel'), anker = ankerVan(p, delen), was = anker?.getBoundingClientRect().top, focus = onthoudFocus(staat.vak, '.qstand :is(h2, p)');
    for (const el of staat.vak.children) { const h = delen[el.dataset.deel] || ''; if (h !== (staat.delen[el.dataset.deel] || '')) { zetHtml(el, h); el.hidden = !h } }
    if (titel !== staat.titel) { $('.kopbalk h1', p).innerHTML = titel; noemVenster() }
    staat.vak.className = 'qpag ' + soort; Object.assign(staat, { titel, delen }); focus?.();
    // pas na keepTop (core/sheets.js), want die zet de oude rolplek terug
    if (anker) queueMicrotask(() => { const weg = anker.getBoundingClientRect().top - was; if (Math.abs(weg) > .5) p.scrollTop += weg });
  }
  staat.vak?.setAttribute('aria-busy', String(!!bezig)); vulKlokken(); return bij;
}
