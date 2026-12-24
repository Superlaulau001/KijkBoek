// Eén week van de filmquiz (venster quizWeek), met bovenaan wat er op dat moment het belangrijkste is, en het venster om hem te verzetten (qbTijd).
// Alleen tekenen.
import { openSheet } from '../../core/sheets.js';
import { esc } from '../../core/format.js';
import { locale } from '../../core/i18n/index.js';
import { button } from '../../ui/button.js';
import { sectieKop } from '../../ui/balk.js';
import { svg } from '../../ui/icon.js';
import { openScherm } from '../../ui/scherm.js';
import { VRAGEN, faseVan } from '../quiz/klok.js';
import { genreNaam, genreOver } from '../quiz/genres.js';
import { MAX_FILMS, MIN_FILMS, botstMet, keurStart, magAfzeggen, magGenre, magVerzetten, takenVan, terugTot, terugWeg, tijdenBij, vragenVoor } from './taken.js';
import { heleWeek, nu, stand, weekVan, weken } from './logic.js';
import { dagTekst, datumTekst, hoofd, klokTekst, tijdstip, totWanneer, wanneer } from './tijd.js';
import { genreKop, standKop, taakKop, tk, weekNaam } from './woorden.js';
import { attr, foutRegel, foutVan, kopDeel, laadt, regel, tijdUitleg, zekerKnop } from './delen.js';
import { nakijkDeel, uitslagDeel } from './uitslag-screen.js';
import { prijsDeel } from './prijs-screen.js';

// ---------- ook voor het overzicht ----------
/** Waar een taak je heen brengt: rechtstreeks naar de films of de vragen, en anders naar de week. */
const NAAR = { films: 'qb-films', vragen: 'qb-vragen' };
export const taakNaar = taak => attr(NAAR[taak.wat] || 'qb-week', taak.q.id);
/** Een taak, bovenaan een scherm. metKnop: false als je al bent waar het moet gebeuren. q = de week waar dit scherm over gaat: hoort de taak bij een andere
 *  week, dan staat dat erbij. */
export function taakDeel(taak, { q = taak.q, metKnop = true } = {}) {
  const { kop, zin, knop } = taakKop(taak, nu(), heleWeek(taak.q.id)), ander = taak.q === q ? '' : tk('ander', { genre: esc(genreOver(taak.q.genre)) });
  return kopDeel({ kop, zin: [ander, zin].filter(Boolean).join(' '), knop: metKnop ? `<button class="btn pri" ${taakNaar(taak)}>${knop}</button>` : '' });
}
/** Films, vragen en aanmeldingen van een week die nog moet beginnen. */
export function klaarzetRegels(q, minimum) {
  const t = nu(), films = q.films.length, wanneerKlaar = ms => (t < ms ? tk('rij.voor', { tot: totWanneer(ms, t) }) : tk('rij.laat'));
  const mensen = t < q.openOp ? tk('rij.vanaf', { wanneer: totWanneer(q.openOp, t) }) : t >= q.dichtOp ? tk('rij.dicht')
    : tk(q.bezet < minimum ? 'rij.minstens' : 'rij.tot', { n: minimum, tot: totWanneer(q.dichtOp, t) });
  return regel({ wat: tk('rij.films'), klaar: films >= MIN_FILMS, waarde: tk('rij.van', { n: films, max: MAX_FILMS }), bij: films < MIN_FILMS ? wanneerKlaar(q.filmsOp) : '', naar: attr('qb-films', q.id) })
    + regel({ wat: tk('rij.vragen'), klaar: q.vragen >= VRAGEN, waarde: tk('rij.van', { n: q.vragen, max: VRAGEN }), bij: q.vragen < VRAGEN ? wanneerKlaar(vragenVoor(q)) : '', naar: attr('qb-vragen', q.id) })
    + regel({ wat: tk('rij.mensen'), klaar: q.bezet >= minimum, waarde: q.bezet, bij: mensen, naar: q.bezet ? attr('qb-spelers', q.id) : '' });
}

// ---------- de week ----------
function genreRegel(d, q) {
  if (!magGenre(q, nu())) return regel({ wat: tk('rij.genre'), klaar: true, waarde: genreKop(q) });
  const gekozen = d.genre ?? q.genre, lijst = (stand().beheer?.genres || [q.genre]).map(g => [g, genreNaam(g)]).sort((a, b) => a[1].localeCompare(b[1], locale()));
  const keuze = `<span class="qbkies"><select id="qb-genre" aria-label="${tk('rij.genre')}">${lijst.map(([g, naam]) => `<option value="${esc(g)}"${g === gekozen ? ' selected' : ''}>${esc(hoofd(naam))}</option>`).join('')}</select>${svg('down', 2)}</span>`;
  return regel({ wat: tk('rij.genre'), klaar: true, bij: tk('rij.tot', { tot: totWanneer(q.openOp, nu()) }), keuze }) + foutVan(d, 'genre');
}
/** Wanneer alles is, met verzetten en afzeggen. */
function tijdenDeel(d, q) {
  const t = nu(), straks = t < q.openOp, gespeeld = t >= q.startOp, af = straks ? 'overslaan' : gespeeld ? 'gespeeld' : 'afzeggen';
  const nog = [['open', q.dichtOp, tk('tijden.van', { van: totWanneer(q.openOp, t), tot: klokTekst(q.dichtOp) })], ...['films', 'quiz', 'uitslag'].map((k, i) => { const ms = [q.filmsOp, q.startOp, q.uitslagOp][i]; return [k, ms, wanneer(ms, t)] })];
  return `${sectieKop(tk('tijden.kop'))}${nog.filter(([, ms]) => ms > t).map(([k, , waarde]) => regel({ wat: tk('tijden.' + k), waarde })).join('')}
    <div class="acts">${magVerzetten(q, t) ? button({ label: tk('verzet.knop'), attrs: { 'data-qb-tijd': q.id } }) : ''}
    ${magAfzeggen(q, t) ? zekerKnop(d, 'zekerAf', { act: 'qbAf', label: tk(`af.${af}.knop`), zeker: tk(`af.${af}.zeker`), uitleg: tk(`af.${af}.uitleg`, { tot: totWanneer(terugTot(q, stand().beheer?.minimum ?? 0), t) }) }) : ''}</div>${foutVan(d, 'zekerAf')}`;
}
/** Een week die niet doorgaat: waarom niet, en of dat nog anders kan. */
function afDeel(d, q) {
  const weg = terugWeg(q, nu(), stand().beheer?.minimum ?? 0), { kop, zin } = standKop(q, nu());
  const knop = weg === 'door' ? button({ label: d.bezig === 'door' ? tk('bezig') : tk('terug.door'), act: 'qbDoor', variant: 'pri' })
    : weg === 'verzet' ? button({ label: tk('terug.verzet'), variant: 'pri', attrs: { 'data-qb-tijd': q.id } }) : weg === 'vragen' ? button({ label: tk('doe.vragen.knop'), variant: 'pri', attrs: { 'data-qb-vragen': q.id } }) : '';
  return kopDeel({ kop, zin: [zin, weg === 'verzet' || weg === 'vragen' ? tk('terug.' + weg + 'Uitleg') : ''].filter(Boolean).join(' '), knop }) + foutVan(d, 'door');
}
/** Venster 'quizWeek'. desc: {id, genre, tekst, alle, bezig, fout, …}. */
export function drawQuizWeek(d) {
  const q = weekVan(d.id), heel = heleWeek(d.id), { beheer, fout, mis } = stand(), waarom = mis.get(d.id) || fout;
  if (!q) return openScherm({ titel: tk('titel') }, laadt(waarom), { smal: true });
  const t = nu(), [taak] = takenVan(q, t, heel), fase = faseVan(q, t), voor = t < q.startOp, delen = [];
  if (q.afgezegd) delen.push(afDeel(d, q));
  else {
    delen.push(taak ? taakDeel({ q, ...taak }, { metKnop: voor }) : kopDeel(standKop(q, t, heel)));
    if (voor) delen.push(genreRegel(d, q), klaarzetRegels(q, beheer?.minimum ?? 0));
    else if (!heel) delen.push(laadt(mis.get(d.id)));
    else if (q.uitslag) delen.push(prijsDeel(d, q, heel), uitslagDeel(d, heel));
    else if (fase !== 'bezig') delen.push(nakijkDeel(heel));
    if (!q.uitslag) delen.push(tijdenDeel(d, q), tijdUitleg(t));
  }
  openScherm({ titel: genreKop(q), onder: datumTekst(q.startOp) }, foutRegel(heel || voor ? waarom : null) + delen.join(''), { smal: true });
}

// ---------- verzetten ----------
/** Wat er verandert als je dit moment kiest, of waarom het niet kan. */
export function tijdUit(d) {
  const q = weekVan(d.id), t = nu(), startOp = tijdstip(d.dag, d.tijd), alle = weken(), mis = keurStart(q, startOp, { nu: t, weken: alle });
  if (mis === 'zelfde') return ''; if (mis === 'leeg') return `<p class="small">${tk('verzet.leeg')}</p>`;
  if (mis) return `<p class="poort-fout" role="alert">${tk('verzet.mis.' + mis, { week: mis === 'botst' ? weekNaam(botstMet(q, startOp, alle), t).toLowerCase() : '', tot: totWanneer(mis === 'dicht' ? q.dichtOp : q.filmsOp, t) })}</p>`;
  const { uitslagOp, sluitOp } = tijdenBij(q, startOp, alle), ergens = tk('verzet.dan', { uitslag: wanneer(uitslagOp, t), dicht: dagTekst(sluitOp, t) === dagTekst(uitslagOp, t) ? tk('verzet.om', { k: klokTekst(sluitOp) }) : wanneer(sluitOp, t) });
  const merken = t >= q.startOp ? tk('verzet.opnieuw') : t >= q.openOp ? tk('verzet.merken') : ''; return `<p class="small">${ergens} ${merken}</p>`;
}
/** Venster 'qbTijd'. desc: {id, dag, tijd, bezig, fout}. */
export function drawTijd(d) {
  const q = weekVan(d.id); if (!q) return;
  openSheet(`<h3>${tk(q.afgezegd ? 'verzet.nieuw' : 'verzet.kop')}</h3><p class="small">${tk(nu() < q.startOp && !q.afgezegd ? 'verzet.nu' : 'verzet.was', { wanneer: wanneer(q.startOp, nu()) })}</p>
    <div class="qbnaast"><div><label class="lab" for="qb-dag">${tk('verzet.dag')}</label><input class="field" type="date" id="qb-dag" value="${esc(d.dag)}"></div>
    <div><label class="lab" for="qb-uur">${tk('verzet.tijd')}</label><input class="field" type="time" id="qb-uur" value="${esc(d.tijd)}"></div></div>
    ${tijdUitleg(nu())}<div id="qb-tijduit">${tijdUit(d)}</div>${foutRegel(d.fout)}
    <div class="acts">${button({ label: d.bezig ? tk('bezig') : d.zekerTijd ? tk('verzet.zeker') : tk('verzet.doe'), act: 'qbVerzet', variant: 'pri' })}</div>`);
}
