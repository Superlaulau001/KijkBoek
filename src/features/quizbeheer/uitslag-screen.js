// De stand van een quiz, hoe goed elke vraag gemaakt is, en één speler of één vraag van dichtbij. Alleen tekenen.
import { openSheet } from '../../core/sheets.js';
import { esc } from '../../core/format.js';
import { locale } from '../../core/i18n/index.js';
import { button } from '../../ui/button.js';
import { sectieKop } from '../../ui/balk.js';
import { svg } from '../../ui/icon.js';
import { openScherm } from '../../ui/scherm.js';
import { heleWeek, nu, stand, weekVan } from './logic.js';
import { huidigePrijs, magSchrappen } from './taken.js';
import { hoofd } from './tijd.js';
import { foutTekst, naamTekst, naamVan, tk } from './woorden.js';
import { attr, foutRegel, laadt, regel, uitklap } from './delen.js';
import { bronLink } from './vraag-screen.js';

const EERSTE = { nakijken: 10, uitslag: 5 };
const getal = n => n.toLocaleString(locale()), tel = ms => (ms / 1000).toLocaleString(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
/** 'Hoeveel goed, hoe snel, en hoe vaak uit de app' in één regel. */
function hoeGing(s) {
  if (s.uitgesloten) return tk('speler.uit'); if (s.geschorst) return tk('speler.geschorst'); if (!s.gespeeld) return tk('speler.niet');
  return [tk('speler.goed', { n: s.goed, s: tel(s.ms) }), s.weg ? tk('speler.weg', { n: s.weg }) : ''].filter(Boolean).join(', ');
}
/** Eén speler. Voor de quiz staan er alleen namen. */
const spelerRij = (id, voor) => s => `<button class="qbrij${s.uitgesloten || s.geschorst ? ' uit' : ''}" ${attr('qb-speler', id + '/' + s.gebruikersnaam)}>${voor ? '' : `<span class="qbnr">${s.plek ?? ''}</span>`}
  <span class="qbwat"><b>${naamVan(s)}</b>${voor && !s.uitgesloten && !s.geschorst ? '' : `<small>${hoeGing(s)}</small>`}</span>${s.plek ? `<span class="qbhoe">${getal(s.punten)}</span>` : ''}</button>`;
function standDeel(heel, kop, n) {
  const { week: q, spelers } = heel; if (!spelers.length) return `${sectieKop(kop)}<p class="small">${tk('speler.wegna')}</p>`;
  return `${sectieKop(kop, `<span>${tk('punten')}</span>`)}${spelers.slice(0, n).map(spelerRij(q.id)).join('')}${spelers.length > n ? `<div class="acts">${button({ label: tk('alleSpelers', { n: spelers.length }), attrs: { 'data-qb-spelers': q.id } })}</div>` : ''}`;
}

/** Bijna niemand had hem goed: dan klopt er misschien iets niet aan de vraag. */
const verdacht = v => v.gespeeld >= 8 && v.goedDoor / v.gespeeld < .25;
const vraagRij = q => v => `<button class="qbrij qbna${v.geschrapt ? ' uit' : ''}" ${attr('qb-nakijk', q.id + '/' + v.nr)}><span class="qbnr">${v.nr}</span><span class="qbwat"><b>${esc(v.vraag)}</b>
  <small>${v.geschrapt ? tk('vraag.geschrapt') : esc(v.antwoorden[v.goed - 1])}</small>${verdacht(v) && !v.geschrapt ? `<small class="qblet">${tk('vraag.verdacht')}</small>` : ''}
  <i class="qbstaaf" style="--deel:${v.gespeeld ? Math.round(100 * v.goedDoor / v.gespeeld) : 0}%"></i></span><span class="qbhoe">${tk('rij.van', { n: v.goedDoor, max: v.gespeeld })}</span></button>`;

/** Na de quiz, tot de uitslag: de voorlopige stand en alle vragen. */
export const nakijkDeel = heel => standDeel(heel, tk('voorlopig'), EERSTE.nakijken) + sectieKop(tk('rij.vragen'), `<span>${tk('hadGoed')}</span>`) + heel.vragen.map(vraagRij(heel.week)).join('');
/** Na de uitslag, onder de prijs. */
export const uitslagDeel = (d, heel) => standDeel(heel, tk('rij.uitslag'), EERSTE.uitslag) + uitklap('qbVragenOpen', tk('rij.vragen'), d.vragenOpen) + (d.vragenOpen ? heel.vragen.map(vraagRij(heel.week)).join('') : '');

/** Venster 'qbSpelers': iedereen die meedoet. desc: {id}. */
export function drawSpelers(d) {
  const heel = heleWeek(d.id), q = weekVan(d.id), voor = !!q && nu() < q.startOp, kop = { titel: tk(voor ? 'rij.mensen' : q?.uitslag ? 'rij.uitslag' : 'voorlopig') };
  if (!heel) return openScherm(kop, laadt(stand().mis.get(d.id)), { smal: true });
  openScherm({ ...kop, onder: tk('mensen', { n: heel.spelers.length }) }, heel.spelers.map(spelerRij(d.id, voor)).join('') || `<p class="nleeg">${tk('speler.wegna')}</p>`, { smal: true });
}

const knopTekst = (d, label, act, variant) => button({ label: d.bezig ? tk('bezig') : label, act, variant });
/** Venster 'qbSpeler'. desc: {id, naam, uit: het vak voor de reden staat open, tekst, bezig, fout}. */
export function drawSpeler(d) {
  const heel = heleWeek(d.id), s = heel?.spelers.find(x => x.gebruikersnaam === d.naam); if (!s) return openSheet(`<h3>${tk('speler.weg0')}</h3>`);
  const naam = naamVan(s), rijen = s.gespeeld ? [...(s.plek ? [[tk('speler.plek'), s.plek]] : []), [hoofd(tk('punten')), getal(s.punten)], [tk('speler.goedKop'), s.goed], [tk('speler.tijd'), tk('speler.sec', { s: tel(s.ms) })], [tk('speler.wegKop'), tk('speler.keer', { n: s.weg })]] : [];
  const wint = heel.week.uitslag && huidigePrijs(heel)?.gebruikersnaam === s.gebruikersnaam, mis = foutRegel(d.fout, f => (f === 'te-laat' ? tk('speler.nietTerug') : f === 'leeg' ? tk('speler.leeg') : foutTekst(f)));
  const veld = `<label class="lab" for="qb-reden">${tk('speler.waarom')}</label><textarea class="field" id="qb-reden" rows="3" maxlength="200" placeholder="${tk('speler.voorbeeld')}">${esc(d.tekst || '')}</textarea>
    <p class="small">${tk('speler.leest', { naam: hoofd(naam) })}${wint ? ' ' + tk('speler.winnaar') : ''}</p>`;
  const doe = s.uitgesloten ? `<p class="small">${tk('speler.reden')} ${esc(s.uitgesloten)}</p>${mis}<div class="acts">${knopTekst(d, tk('speler.terug'), 'qbTerugzetten', '')}</div>`
    : `${d.uit ? veld : ''}${mis}<div class="acts">${knopTekst(d, d.uit ? tk('speler.sluit', { naam: naamTekst(s) }) : tk('speler.uitsluiten'), 'qbUitsluiten', 'dng')}</div>`;
  openSheet(`<h3>${naam}</h3>${s.weergavenaam ? `<p class="small">@${esc(s.gebruikersnaam)}</p>` : ''}${rijen.map(([wat, waarde]) => regel({ wat, waarde })).join('')}${doe}`);
}

/** Venster 'qbNakijk': één vraag, na de quiz. desc: {id, nr, bezig, fout}. */
export function drawNakijk(d) {
  const heel = heleWeek(d.id), v = heel?.vragen.find(x => x.nr === d.nr); if (!v) return openSheet(`<h3>${tk('vraag.kop', { n: d.nr })}</h3>`);
  openSheet(`<h3>${tk('vraag.kop', { n: v.nr })}</h3><p class="qbzin">${esc(v.vraag)}</p><ul class="qbantw">${v.antwoorden.map((a, i) => `<li${i === v.goed - 1 ? ' class="goed"' : ''}>${esc(a)}${i === v.goed - 1 ? `${svg('check', 2.6)}<span class="vo">${tk('vraag.isGoed')}</span>` : ''}</li>`).join('')}</ul>
    <p class="small">${tk('vraag.door', { n: v.goedDoor, max: v.gespeeld })}</p>${bronLink(v.bron)}${foutRegel(d.fout)}
    ${magSchrappen(heel.week, nu()) ? `<div class="acts">${button({ label: d.bezig ? tk('bezig') : tk(v.geschrapt ? 'vraag.terug' : 'vraag.schrap'), act: 'qbSchrap' })}</div><p class="small qbuitleg">${tk(v.geschrapt ? 'vraag.isGeschrapt' : 'vraag.schrapUitleg')}</p>` : v.geschrapt ? `<p class="small">${tk('vraag.isGeschrapt')}</p>` : ''}`);
}
