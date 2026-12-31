// De uitslag van de filmquiz: de top 5 in de grote cijfers van de Top 10 op Start, met jou in het geel. Alleen tekenen; de namen en de punten komen uit pagina.js.
import { t } from '../../core/i18n/index.js';
import { esc } from '../../core/format.js';
import { maskeer } from '../../core/moderatie/woordfilter.js';

const tk = (k, v) => t('quiz.pagina.' + k, v);

/** Hoe breed een stuk tekst ongeveer is, geteld in gewone letters: hoofdletters zijn breder, en een m of w nog meer. */
const breedte = s => [...s].reduce((n, c) => n + (/[mw@]/i.test(c) ? 1.6 : c === c.toLowerCase() ? 1 : 1.25), 0);
/** Zoveel moet er op één regel passen om deze naam in hooguit twee regels te zetten. uitslag.css maakt de letters daarop, zodat de hele naam te lezen is. */
export function regelBreedte(naam) {
  const w = naam.trim().split(/\s+/), deel = (a, b) => breedte(w.slice(a, b).join(' '));
  return Math.max(1, Math.min(...w.map((_, i) => Math.max(deel(0, i + 1), deel(i + 1)))));
}

/** Eén rij. Het cijfer, de naam en de punten zijn drie losse vakken, maar een schermlezer krijgt ze in één keer: '1, Zeynep, 1.932 punten'. Is de naam
 *  verborgen, dan staat dat er zacht: het is geen naam. */
function rij(x) {
  const tekst = x.jij ? x.naam : maskeer(x.naam), naam = esc(tekst);
  return `<li${x.jij ? ' class="jij"' : ''} style="--tekens:${regelBreedte(tekst).toFixed(1)}"><span class="vo">${x.plek}, ${naam}, ${t('quiz.punten', { n: 2, p: x.punten })}</span>
    <i aria-hidden="true">${x.plek}</i><b aria-hidden="true"${x.jij || x.id ? '' : ' class="qnaamloos"'}>${naam}</b><em aria-hidden="true">${x.punten}</em></li>`;
}
/** De top 5. rustig: kleiner, voor een quiz die al voorbij is. */
export const topVijf = (u, rustig = false) => `<ol class="qlijst${rustig ? ' rustig' : ''}" role="list">${u.top.map(rij).join('')}</ol>`;

const zonderPlek = u => tk(u.speelde ? 'teltNiet' : 'erNiet');
/** Jouw plek, groot: '23e van de 143, met 1.486 punten'. Speelde je niet, of tel je niet mee, dan staat dat er. */
export const mijnPlek = u => (u.plek ? `<p class="qplek"><b>${u.groot}</b> <span>${u.rest.join('<br>')}</span></p>` : `<p class="qplek geen">${zonderPlek(u)}</p>`);

/** 'De vorige quiz', onder de volgende: dezelfde top 5, maar rustig. Won je, dan staat dat al op het doek en bovenaan de lijst. */
export function vorige(u) {
  const kop = `<h2>${tk('kop.vorige')}</h2>`; if (!u.top.length) return `${kop}<p class="qmijn">${tk('niemand')}</p>`;
  return kop + topVijf(u, true) + (u.won ? '' : `<p class="qmijn">${u.plek ? `<b>${u.groot}</b> ${u.rest.join(' ')}` : zonderPlek(u)}</p>`);
}
