// De films van een week kiezen (venster qbFilms): bovenaan acht vakken met wat je koos, daaronder zoeken of bekende films in het genre. Eén tik zet een
// film erbij of haalt hem weg. Alleen tekenen. De plaatjes blijven staan als je iets kiest: alleen de vinkjes en de vakken veranderen.
import { $, zetHtml } from '../../core/dom.js';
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
import { filmStand, filmsVan, titelVan, voorstellen } from './films.js';
import { totWanneer } from './tijd.js';
import { foutTekst, genreKop, tk } from './woorden.js';
import { laadt } from './delen.js';

/** Eén regel onder de vakken: hoeveel er nog moeten, of dat het bewaard is. */
function standRegel(d) {
  const q = weekVan(d.id), n = filmsVan(d.id).length, s = filmStand(d.id), open = nu() >= q.filmsOp;
  if (s !== 'bezig' && s !== 'bewaard') {
    return `<p class="poort-fout" role="alert">${foutTekst(s)}</p><div class="acts">${button({ label: tk('opnieuw'), act: 'qbFilmsNog' })}</div>`;
  }
  const nog = n < MIN_FILMS ? tk(open ? 'films.nogLaat' : 'films.nog', { n: MIN_FILMS - n, tot: totWanneer(q.filmsOp, nu()) }) : '';
  const klaar = tk(s === 'bezig' ? 'bewaren' : 'bewaard') + (open ? ' ' + tk('films.zichtbaar') : '');
  return `<p class="small" role="status">${d.vol ? tk('films.vol') : nog || klaar}</p>`;
}
const kaart = f => `<button data-qb-film="${f.id}" aria-pressed="false">${bigPoster(f.id, f.t)}<i>${svg('check', 3)}</i><span class="vo">${esc(f.t)}</span></button>`;
const raster = films => `<div class="fkgrid qbfilms">${films.map(kaart).join('')}</div>`;
/** Wat je zoekt. */
function gezocht(q) {
  const s = titelStand(q); if (s.films.length) return `<div class="qbzoek${s.oud ? ' verouderd' : ''}">${raster(s.films)}</div>`;
  return `<p class="nleeg" role="status">${!s.klaar ? t('zoeken.zoeken') : s.offline ? foutTekst('offline') : t('zoeken.nietsGevondenKort')}</p>`;
}
/** Zoek je niets: bekende films in dit genre. */
function bekend(genre) {
  const { ids, stand: s, meer } = voorstellen(genre); if (s === 'uit') return '';
  const knop = label => button({ label: tk(label), act: 'qbMeerFilms' });
  const eronder = s === 'laden' ? `<p class="small" role="status">${tk('laden')}</p>`
    : s === 'fout' ? `<p class="small">${tk('films.fout')}</p>${knop('opnieuw')}` : meer ? knop('films.meer') : '';
  return `${sectieKop(tk('films.bekend', { genre: genreOver(genre) }))}${raster(ids.map(id => ({ id, t: titelVan(id) })))}
    <div class="acts">${eronder}</div>`;
}
const keuze = d => (d.q?.trim() ? gezocht(d.q) : bekend(weekVan(d.id).genre));
/** De acht vakken. Een film die er al stond houdt zijn eigen plaatje: dan flitst er niets als je er een weghaalt. */
function zetVakken(d) {
  const ul = $('#qb-vakken'), films = filmsVan(d.id); if (!ul) return;
  const er = new Map([...ul.children].map(li => [li.dataset.film, li])), nieuw = () => document.createElement('li');
  const vol = id => {
    const titel = titelVan(id), li = er.get(String(id)) || nieuw(), label = tk('films.weg', { film: esc(titel || tk('deFilm')) });
    li.dataset.film = id; zetHtml(li, `<button data-qb-film="${id}" aria-label="${label}">${bigPoster(id, titel)}<i>${svg('x', 2.6)}</i></button>`);
    return li;
  };
  const leeg = () => { const li = nieuw(); li.setAttribute('aria-hidden', 'true'); return li };
  ul.replaceChildren(...films.map(vol), ...Array.from({ length: Math.max(0, MAX_FILMS - films.length) }, leeg));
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
