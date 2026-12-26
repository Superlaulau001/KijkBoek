// De films van een week kiezen (venster qbFilms): bovenaan acht vakken met wat je koos, daaronder zoeken of bekende films in het genre. Eén tik zet een
// film erbij of haalt hem weg. Alleen tekenen. De plaatjes blijven staan als je iets kiest: alleen de vinkjes en de vakken veranderen.
import { $, focusKnop, zetHtml } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { button } from '../../ui/button.js';
import { sectieKop } from '../../ui/balk.js';
import { svg } from '../../ui/icon.js';
import { openScherm } from '../../ui/scherm.js';
import { zoekVeld } from '../chat/nieuw-screen.js';
import { bigPoster } from '../film/parts.js';
import { genreOver } from '../quiz/genres.js';
import { titelStand } from '../zoeken/titels.js';
import { MAX_FILMS, MIN_FILMS, magKlaarzetten } from './taken.js';
import { nu, stand, weekVan } from './logic.js';
import { filmStand, filmsHier, filmsVan, titelVan, voorstellen, zonderTitel } from './films.js';
import { totWanneer } from './tijd.js';
import { filmsTekst, foutTekst, genreKop, tk } from './woorden.js';
import { foutRegel, laadt, misRegel } from './delen.js';

/** Waarom je keuze zo niet kan: samen met een ander toestel te veel, een negende, of te weinig om te bewaren. Anders niets. */
const kanNiet = (hier, vol) => (vol && hier?.wat !== 'veel' ? tk('films.vol') : filmsTekst(hier));
const isMis = id => !['bezig', 'bewaard'].includes(filmStand(id));
/** Waarom je keuze niet bewaard is, voor een melding: die gaat snel weer weg, dus zonder titels. */
export function filmMis(id, vol) {
  const hier = filmsHier(id); return kanNiet(hier && { ...hier, over: [] }, vol) || (isMis(id) ? foutTekst(filmStand(id)) : '');
}
/** Eén regel onder de vakken: wat er niet kan of misging, hoeveel er nog moeten, of dat het bewaard is. */
function standRegel(d) {
  const q = weekVan(d.id), n = filmsVan(d.id).length, open = nu() >= q.filmsOp, mis = kanNiet(filmsHier(d.id), d.vol);
  if (!mis && isMis(d.id)) return misRegel(filmStand(d.id), 'qbFilmsNog');
  const nog = n < MIN_FILMS ? tk(open ? 'films.nogLaat' : 'films.nog', { n: MIN_FILMS - n, tot: totWanneer(q.filmsOp, nu()) }) : '';
  const klaar = tk(filmStand(d.id) === 'bezig' ? 'bewaren' : 'bewaard') + (open ? ' ' + tk('films.zichtbaar') : '');
  return `<p class="small" role="status">${mis || nog || klaar}</p>`;
}
const kaart = f => `<button data-qb-film="${f.id}" aria-pressed="false">${bigPoster(f.id, f.t)}<i>${svg('check', 3)}</i>
  <span class="vo">${esc(f.t)}</span></button>`;
const raster = films => `<div class="fkgrid qbfilms">${films.map(kaart).join('')}</div>`;
const niets = tekst => `<p class="nleeg" role="status">${tekst}</p>`;
/** TMDB gaf geen antwoord: dat het niet lukte, en nog eens proberen. */
const mislukt = (tekst, act) => `<div class="acts">${foutRegel(tekst, x => x)}${button({ label: tk('opnieuw'), act })}</div>`;
/** Wat je zoekt. Lukt het zoeken zelf niet, dan staat dat er, met eronder wat er van eerder nog past: 'Niets gevonden' is dan niet waar. */
function gezocht(q) {
  const s = titelStand(q), lijst = s.films.length ? `<div class="qbzoek${s.oud ? ' verouderd' : ''}">${raster(s.films)}</div>` : '';
  if (s.fout) return mislukt(t('zoeken.zoekFout'), 'qbZoekNog') + lijst; if (lijst) return lijst;
  return niets(!s.klaar ? t('zoeken.zoeken') : s.offline ? foutTekst('offline') : t(s.uit ? 'zoeken.sleutelWerktNiet' : 'zoeken.nietsGevondenKort'));
}
/** Zoek je niets: bekende films in dit genre. */
function bekend(genre) {
  const { ids, stand: s, meer } = voorstellen(genre); if (s === 'uit') return niets(t('zoeken.sleutelWerktNiet'));
  const eronder = s === 'laden' ? `<p class="small" role="status">${tk('laden')}</p>` : s === 'fout' ? mislukt(tk('films.fout'), 'qbMeerFilms')
    : meer ? `<div class="acts">${button({ label: tk('films.meer'), act: 'qbMeerFilms' })}</div>` : '';
  return sectieKop(tk('films.bekend', { genre: genreOver(genre) })) + raster(ids.map(id => ({ id, t: titelVan(id) }))) + eronder;
}
const keuze = d => (d.q?.trim() ? gezocht(d.q) : bekend(weekVan(d.id).genre));
/** Wat er in een vak staat. Weten we nog niet welke film het is, dan kun je hem ook niet weghalen. Komt de titel er nooit, dan wel, met zijn nummer. */
function vakHtml(id) {
  const titel = titelVan(id) || (zonderTitel(id) ? tk('prijs.filmNr', { nr: id }) : '');
  if (!titel) return `${bigPoster(id, '')}<span class="vo">${tk('laden')}</span>`;
  return `<button data-qb-film="${id}" aria-label="${tk('films.weg', { film: esc(titel) })}">${bigPoster(id, titel)}<i>${svg('x', 2.6)}</i></button>`;
}
/** De acht vakken. Een film die er al stond houdt zijn eigen plaatje: dan flitst er niets als je er een weghaalt. Stond je met het toetsenbord of VoiceOver
 *  op een vak, dan sta je daarna op het vak dat op die plek kwam. */
function zetVakken(d) {
  const ul = $('#qb-vakken'), films = filmsVan(d.id); if (!ul) return;
  const er = new Map([...ul.children].map(li => [li.dataset.film, li])), nieuw = () => document.createElement('li');
  const nr = [...ul.children].indexOf(focusKnop()?.closest('li')), vol = id => {
    const li = er.get(String(id)) || nieuw(); li.dataset.film = id; zetHtml(li, vakHtml(id)); return li;
  };
  const leeg = () => { const li = nieuw(); li.setAttribute('aria-hidden', 'true'); return li };
  ul.replaceChildren(...films.map(vol), ...Array.from({ length: Math.max(0, MAX_FILMS - films.length) }, leeg)); if (nr < 0) return;
  const over = ul.querySelectorAll('button'); (over[Math.min(nr, over.length - 1)] || $('#qb-keuze button'))?.focus({ preventScroll: true });
}
/** Alles wat kan veranderen terwijl het zoekveld blijft staan, met het toetsenbord erbij. */
export function zetFilms(d) {
  const onder = $('#qb-keuze'), er = new Set(filmsVan(d.id).map(String)); if (!onder) return;
  zetVakken(d); zetHtml($('#qb-filmstand'), standRegel(d)); zetHtml(onder, keuze(d));
  for (const b of onder.querySelectorAll('[data-qb-film]')) {
    const aan = er.has(b.dataset.qbFilm); b.classList.toggle('on', aan); b.setAttribute('aria-pressed', aan);
  }
}
/** Venster 'qbFilms'. desc: {id, q: waar je op zoekt, vol: je tikte een negende film aan}. */
export function drawFilms(d) {
  const q = weekVan(d.id), kop = { titel: tk('rij.films'), onder: q ? genreKop(q) : '' };
  if (!q) return openScherm(kop, laadt(stand().fout), { smal: true });
  if (!magKlaarzetten(q, nu())) return openScherm(kop, `<p class="nleeg">${tk('films.vast')}</p>`, { smal: true });
  openScherm(kop, `<ul class="qbvakken" id="qb-vakken" aria-label="${tk('films.gekozen')}"></ul><div id="qb-filmstand"></div>
    ${zoekVeld('qb-zoek', tk('films.zoek'), d.q)}<div id="qb-keuze"></div>`, { smal: true });
  zetFilms(d);
}
