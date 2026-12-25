// De stand van een quiz, hoe goed elke vraag gemaakt is, en één speler of één vraag van dichtbij. Alleen tekenen.
import { openSheet } from '../../core/sheets.js';
import { esc } from '../../core/format.js';
import { fmtGetal, locale } from '../../core/i18n/index.js';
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
import { laatGroeien } from './plek.js';

/** Zoveel spelers staan er in het scherm van de week. De rest staat in het venster met iedereen. */
const EERSTE = { nakijken: 10, uitslag: 5 };
const seconden = ms => (ms / 1000).toLocaleString(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });

// ---------- de spelers ----------
/** 'Hoeveel goed, hoe snel, en hoe vaak uit de app' in één regel. De tijd telt alleen de goede antwoorden. */
function hoeGing(s) {
  if (s.uitgesloten) return tk('speler.uit'); if (s.geschorst) return tk('speler.geschorst'); if (!s.gespeeld) return tk('speler.niet');
  const goed = s.goed ? tk('speler.goed', { n: s.goed, s: seconden(s.ms) }) : tk('speler.nul');
  return goed + (s.weg ? ', ' + tk('speler.weg', { n: s.weg }) : '');
}
/** Eén speler. voor = de quiz is nog niet geweest: dan staat er alleen een naam. */
const spelerRij = (id, voor) => s => {
  const uit = s.uitgesloten || s.geschorst, nr = voor ? '' : `<span class="qbnr">${s.plek ?? ''}</span>`, hoe = voor && !uit ? '' : `<small>${hoeGing(s)}</small>`;
  return `<button class="qbrij${uit ? ' uit' : ''}" ${attr('qb-speler', id + '/' + s.gebruikersnaam)}>${nr}<span class="qbwat"><b>${naamVan(s)}</b>${hoe}</span>
    ${s.plek ? `<span class="qbhoe">${fmtGetal(s.punten)}</span>` : ''}${svg('chev', 2.2)}</button>`;
};
/** De eerste n spelers, met een knop naar iedereen. */
function standDeel(heel, kop, n) {
  const { week: q, spelers } = heel, rest = spelers.length > n; if (!spelers.length) return `${sectieKop(kop)}<p class="small">${tk('speler.wegna')}</p>`;
  const alle = rest ? `<div class="acts">${button({ label: tk('alleSpelers', { n: spelers.length }), attrs: { 'data-qb-spelers': q.id } })}</div>` : '';
  return sectieKop(kop, `<span class="qbkant">${tk('punten')}</span>`) + spelers.slice(0, n).map(spelerRij(q.id)).join('') + alle;
}
/** Venster 'qbSpelers': iedereen die meedoet. desc: {id}. */
export function drawSpelers(d) {
  const heel = heleWeek(d.id), q = weekVan(d.id), voor = !!q && nu() < q.startOp;
  const kop = { titel: tk(voor ? 'rij.mensen' : q?.uitslag ? 'rij.uitslag' : 'voorlopig') };
  if (!heel) return openScherm(kop, laadt(stand().mis.get(d.id)), { smal: true });
  const lijst = heel.spelers.map(spelerRij(d.id, voor)).join('') || `<p class="nleeg">${tk(q?.uitslag ? 'speler.wegna' : 'speler.geen')}</p>`;
  openScherm({ ...kop, onder: tk(voor ? 'mensen' : 'spelers', { n: heel.spelers.length }) }, lijst, { smal: true });
}

// ---------- de vragen ----------
/** Bijna niemand had hem goed: dan klopt er misschien iets niet aan de vraag. */
const verdacht = v => !v.geschrapt && v.gespeeld >= 8 && v.goedDoor / v.gespeeld < .25;
/** Hoeveel mensen een vraag goed hadden, als balk met de telling erachter. */
const telling = v => (v.gespeeld
  ? `<span class="qbdeel"><i style="--deel:${Math.round(100 * v.goedDoor / v.gespeeld)}%"></i><span>${tk('hadGoed', { n: v.goedDoor, max: v.gespeeld })}</span></span>`
  : `<small>${tk('vraag.niemand')}</small>`);
const vraagRij = q => v => `<button class="qbrij qbna${v.geschrapt ? ' uit' : ''}" ${attr('qb-nakijk', q.id + '/' + v.nr)}><span class="qbnr">${v.nr}</span>
  <span class="qbwat"><b>${esc(v.vraag)}</b><small>${v.geschrapt ? tk('vraag.geschrapt') : esc(v.antwoorden[v.goed - 1])}</small>
  ${verdacht(v) ? `<small class="qblet">${tk('vraag.verdacht')}</small>` : ''}${telling(v)}</span>${svg('chev', 2.2)}</button>`;
/** Na de quiz, tot de uitslag: de voorlopige stand en alle vragen. */
export function nakijkDeel(heel) {
  return standDeel(heel, tk('voorlopig'), EERSTE.nakijken) + sectieKop(tk('rij.vragen')) + heel.vragen.map(vraagRij(heel.week)).join('');
}
/** Na de uitslag, onder de prijs. */
export function uitslagDeel(d, heel) {
  const vragen = d.vragenOpen ? heel.vragen.map(vraagRij(heel.week)).join('') : '';
  return standDeel(heel, tk('rij.uitslag'), EERSTE.uitslag) + uitklap('qbVragenOpen', tk('rij.vragen'), d.vragenOpen) + vragen;
}

// ---------- van dichtbij ----------
const knopTekst = (d, label, act, variant) => `<div class="acts">${button({ label: d.bezig ? tk('bezig') : label, act, variant })}</div>`;
const SPELER_FOUT = { 'te-laat': 'speler.nietTerug', leeg: 'speler.leeg' };
/** Hoe het ging: elke regel los, want hier kijk je echt even naar. */
function cijfers(s) {
  if (!s.gespeeld) return [];
  return [
    ...(s.plek ? [[tk('speler.plek'), s.plek]] : []), [hoofd(tk('punten')), fmtGetal(s.punten)], [tk('speler.goedKop'), s.goed],
    [tk('speler.tijd'), tk('speler.sec', { s: seconden(s.ms) })], [tk('speler.wegKop'), tk('speler.keer', { n: s.weg })]
  ];
}
/** Uitsluiten vraagt eerst waarom, want diegene krijgt dat te lezen. wint = de kaartjes zijn nu voor diegene, en nog niet verstuurd. */
function uitsluitDeel(d, s, mis, wint) {
  if (!d.uit) return mis + knopTekst(d, tk('speler.uitsluiten'), 'qbUitsluiten', 'dng');
  const uitleg = tk('speler.leest', { naam: hoofd(naamVan(s)) }) + (wint ? ' ' + tk('speler.winnaar') : '');
  return `<label class="lab" for="qb-reden">${tk('speler.waarom')}</label>
    <textarea class="field" id="qb-reden" data-groei rows="2" maxlength="200" placeholder="${tk('speler.voorbeeld')}">${esc(d.tekst || '')}</textarea>
    <p class="small">${uitleg}</p>${mis}${knopTekst(d, tk('speler.sluit', { naam: naamTekst(s) }), 'qbUitsluiten', 'dng')}`;
}
/** Venster 'qbSpeler'. desc: {id, naam, uit: het vak voor de reden staat open, tekst, bezig, fout}. Bij het typen van een reden gaan de cijfers weg: zo passen
 *  de naam, de reden, wie dat leest en de knop samen boven het toetsenbord. */
export function drawSpeler(d) {
  const heel = heleWeek(d.id), s = heel?.spelers.find(x => x.gebruikersnaam === d.naam); if (!s) return openSheet(`<h3>${tk('speler.weg0')}</h3>`);
  const p = huidigePrijs(heel), wint = p?.gebruikersnaam === s.gebruikersnaam && p.stand !== 'gestuurd';
  const mis = foutRegel(d.fout, f => (SPELER_FOUT[f] ? tk(SPELER_FOUT[f]) : foutTekst(f)), ' data-fout');
  const weer = wint ? `<p class="small">${tk('speler.weerWinnaar', { naam: naamVan(s) })}</p>` : '';
  const terug = `<p class="small">${tk('speler.reden')} ${esc(s.uitgesloten)}</p>${mis}${knopTekst(d, tk('speler.terug'), 'qbTerugzetten', '')}${weer}`;
  openSheet(`<h3>${naamVan(s)}</h3>${s.weergavenaam ? `<p class="small">@${esc(s.gebruikersnaam)}</p>` : ''}
    ${d.uit ? '' : cijfers(s).map(([wat, waarde]) => regel({ wat, waarde })).join('')}${s.uitgesloten ? terug : uitsluitDeel(d, s, mis, wint)}`); laatGroeien();
}
/** Venster 'qbNakijk': één vraag, na de quiz. desc: {id, nr, bezig, fout}. */
export function drawNakijk(d) {
  const heel = heleWeek(d.id), v = heel?.vragen.find(x => x.nr === d.nr); if (!v) return openSheet(`<h3>${tk('vraag.kop', { n: d.nr })}</h3>`);
  const goed = `${svg('check', 2.6)}<span class="vo">${tk('vraag.isGoed')}</span>`;
  const antwoord = (a, i) => (i === v.goed - 1 ? `<li class="goed">${esc(a)}${goed}</li>` : `<li>${esc(a)}</li>`);
  const knop = magSchrappen(heel.week, nu()) ? knopTekst(d, tk(v.geschrapt ? 'vraag.terug' : 'vraag.schrap'), 'qbSchrap', '') : '';
  const uitleg = v.geschrapt ? tk('vraag.isGeschrapt') : knop ? tk('vraag.schrapUitleg') : '';
  openSheet(`<h3>${tk('vraag.kop', { n: v.nr })}</h3><p class="qbzin">${esc(v.vraag)}</p><ul class="qbantw">${v.antwoorden.map(antwoord).join('')}</ul>
    <p class="small">${v.gespeeld ? tk('vraag.door', { n: v.goedDoor, max: v.gespeeld }) : tk('vraag.niemand') + '.'}</p>
    ${bronLink(v.bron)}${foutRegel(d.fout, foutTekst, ' data-fout')}
    ${knop}${uitleg ? `<p class="small qbuitleg">${uitleg}</p>` : ''}`);
}
