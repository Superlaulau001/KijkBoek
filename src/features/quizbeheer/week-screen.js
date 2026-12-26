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
import {
  MIN_FILMS, botstMet, inDeWeg, keurStart, magAfzeggen, magGenre, magVerzetten, takenVan, terugTot, terugWeg, tijdenBij, valtAf, vragenKlaar, vragenTot
} from './taken.js';
import { heleWeek, nu, stand, weekVan, weken } from './logic.js';
import { alleenHier } from './vragen.js';
import { filmsHier } from './films.js';
import { dagTekst, datumTekst, hoofd, klokTekst, tijdstip, totWanneer, wanneer } from './tijd.js';
import { filmsBij, foutTekst, genreKop, hierBij, hierOud, hierTekst, misTekst, quizVan, standKop, taakKop, tk } from './woorden.js';
import { attr, foutRegel, foutVan, kopDeel, laadt, misRegel, regel, tijdUitleg, zekerKnop, zolang } from './delen.js';
import { nakijkDeel, uitslagDeel } from './uitslag-screen.js';
import { prijsDeel } from './prijs-screen.js';
import { laatGroeien } from './plek.js';

// ---------- ook voor het overzicht ----------
/** Waar een taak je heen brengt: rechtstreeks naar de films of de vragen, en anders naar de week. */
const NAAR = { films: 'qb-films', keuze: 'qb-films', vragen: 'qb-vragen', nieuw: 'qb-vragen', hier: 'qb-vragen' };
export const taakNaar = taak => attr(NAAR[taak.wat] || 'qb-week', taak.q.id);
/** 'Toch laten doorgaan', voor een afgezegde week. De fout ervan: foutVan(d, 'door'). */
export const doorKnop = d => button({ label: tk(d.bezig === 'door' ? 'bezig' : 'terug.door'), act: 'qbDoor', variant: 'pri' });
/** Een taak, bovenaan een scherm. metKnop: false als je al bent waar het moet gebeuren. q = de week waar dit scherm over gaat: hoort de taak bij een andere
 *  week, dan staat dat erbij. */
export function taakDeel(taak, { q = taak.q, metKnop = true } = {}) {
  const { kop, zin, knop } = taakKop(taak, nu(), heleWeek(taak.q.id));
  const ander = taak.q === q ? '' : tk(taak.q.uitslag ? 'vanQuiz' : 'voorQuiz', { genre: esc(genreOver(taak.q.genre)) });
  return kopDeel({ kop, zin: [ander, zin].filter(Boolean).join(' '), knop: metKnop ? `<button class="btn pri" ${taakNaar(taak)}>${knop}</button>` : '' });
}
/** Wat er bij de aanmeldingen staat: vanaf wanneer het kan, hoeveel er nodig zijn, of dat het dicht is. */
function mensenBij(q, minimum, t) {
  if (t < q.openOp) return tk('rij.vanaf', { wanneer: totWanneer(q.openOp, t) });
  if (t >= q.dichtOp) return tk('rij.dicht');
  return tk(q.bezet < minimum ? 'rij.nodig' : 'rij.tot', { n: minimum, tot: totWanneer(q.dichtOp, t) });
}
/** Films, vragen en aanmeldingen van een week die nog moet beginnen. Een open rondje is iets wat jij nog moet doen: bij de aanmeldingen staat het er dus nooit.
 *  Het getal is wat er op de server staat. Staat er iets alleen op dit toestel, dan staat dat eronder. */
export function klaarzetRegels(q, minimum) {
  const t = nu(), heel = heleWeek(q.id), bij = voor => (t < voor ? tk('rij.voor', { tot: totWanneer(voor, t) }) : tk('rij.laat'));
  const rij = (wat, n, { nodig, voor, mis, goed, hier = '', klaar = n >= nodig }) => regel({
    wat: tk('rij.' + wat), klaar, waarde: tk('rij.' + (n < nodig ? mis : goed), { n, max: nodig }),
    bij: [hier, n < nodig ? bij(voor) : ''].filter(Boolean).join(', '), naar: attr(NAAR[wat], q.id)
  });
  const genoeg = q.bezet >= minimum || t >= q.dichtOp, hier = alleenHier(q.id), vragen = vragenKlaar(q, t, heel);
  const keuze = filmsHier(q.id), films = q.films.length, gekozen = { klaar: films >= MIN_FILMS && !keuze, hier: filmsBij(keuze) };
  return rij('films', films, { nodig: MIN_FILMS, voor: q.filmsOp, mis: 'minstens', goed: 'gekozen', ...gekozen })
    + rij('vragen', vragen, { nodig: VRAGEN, voor: vragenTot(q, t, heel), mis: 'van', goed: 'van', hier: hierBij(hier), klaar: vragen >= VRAGEN && !hier })
    + regel({ wat: tk('rij.mensen'), klaar: genoeg || null, waarde: q.bezet, bij: mensenBij(q, minimum, t), naar: q.bezet ? attr('qb-spelers', q.id) : '' });
}

// ---------- de week ----------
function genreRegel(d, q) {
  const mis = foutVan(d, 'genre'); if (!magGenre(q, nu())) return regel({ wat: tk('rij.genre'), klaar: true, waarde: genreKop(q) }) + mis;
  const gekozen = d.genre ?? q.genre, lijst = (stand().beheer?.genres || [q.genre]).map(g => [g, genreNaam(g)]);
  lijst.sort((a, b) => a[1].localeCompare(b[1], locale()));
  const opties = lijst.map(([g, naam]) => `<option value="${esc(g)}"${g === gekozen ? ' selected' : ''}>${esc(hoofd(naam))}</option>`).join('');
  const keuze = `<span class="qbkies"><select id="qb-genre" aria-label="${tk('rij.genre')}">${opties}</select>${svg('down', 2)}</span>`;
  return regel({ wat: tk('rij.genre'), klaar: true, bij: tk('rij.wijzig', { tot: totWanneer(q.openOp, nu()) }), keuze }) + mis;
}
/** Valt er iets te winnen? Een schakelaar zolang de groep dicht is. Daarna staat het er alleen nog als het niet zo is. */
function kaartjesRegel(d, q) {
  const mis = foutVan(d, 'kaartjes'), wat = tk('rij.kaartjes'), aan = d.kaartjes ?? q.kaartjes;
  if (!magGenre(q, nu())) return q.kaartjes ? mis : regel({ wat, klaar: true, waarde: tk('zonder.geen') }) + mis;
  const bij = aan ? tk('rij.wijzig', { tot: totWanneer(q.openOp, nu()) }) : tk('zonder.uitleg');
  return `<label class="switch mini qbrij qbprijs"><i class="check on">${svg('check', 3)}</i><span class="qbwat"><b>${wat}</b><small>${bij}</small></span>
    <input type="checkbox" id="qb-kaartjes"${aan ? ' checked' : ''}><span class="sw"></span></label>${mis}`;
}
/** Wat de knop doet: 'overslaan', 'afzeggen', of na het begin 'gespeeld' (dan telt de quiz niet mee). */
export const afSoort = (q, t) => (t < q.openOp ? 'overslaan' : t >= q.startOp ? 'gespeeld' : 'afzeggen');
/** Afzeggen, of een week overslaan zolang niemand zich kon opgeven: dan raakt er ook niemand iets kwijt, dus die knop is niet rood. */
function afKnop(d, q, t) {
  if (!magAfzeggen(q, t)) return '';
  const af = afSoort(q, t), tot = totWanneer(terugTot(q, stand().beheer?.minimum ?? 0), t); zolang(d, af, 'zekerAf');
  return zekerKnop(d, 'zekerAf', {
    act: 'qbAf', label: tk(`af.${af}.knop`), zeker: tk(`af.${af}.zeker`), uitleg: tk(`af.${af}.uitleg`, { tot }), variant: af === 'overslaan' ? '' : 'dng'
  });
}
/** Wanneer alles is, met verzetten en afzeggen. */
function tijdenDeel(d, q) {
  const t = nu(), alle = [
    ['open', q.dichtOp, tk('tijden.van', { van: totWanneer(q.openOp, t), tot: klokTekst(q.dichtOp) })],
    ['films', q.filmsOp, wanneer(q.filmsOp, t)], ['quiz', q.startOp, wanneer(q.startOp, t)], ['uitslag', q.uitslagOp, wanneer(q.uitslagOp, t)]
  ];
  const komt = alle.filter(([, ms]) => ms > t).map(([k, , waarde]) => regel({ wat: tk('tijden.' + k), waarde })).join('');
  const verzet = magVerzetten(q, t) ? button({ label: tk('verzet.knop'), attrs: { 'data-qb-tijd': q.id } }) : '';
  return `${sectieKop(tk('tijden.kop'))}${komt}<div class="acts">${verzet}${afKnop(d, q, t)}</div>${foutVan(d, 'zekerAf')}`;
}
/** Wat erbij staat als een week niet doorgaat: tot wanneer hij nog kan, wat er dan eerst moet, of dat het niet meer kan. */
function afUitleg(q, weg, minimum, t) {
  if (!weg) return t < q.sluitOp && q.afgezegd !== 'te-weinig' ? tk('terug.tochNiet') : '';
  const week = weg === 'botst' ? quizVan(inDeWeg(q, q.sluitOp, weken(), t)) : '';
  return tk(`terug.${weg}Uitleg`, { week, tot: totWanneer(terugTot(q, minimum), t) });
}
/** Een week die niet doorgaat: waarom niet, en of dat nog anders kan. */
function afDeel(d, q) {
  const t = nu(), minimum = stand().beheer?.minimum ?? 0, weg = terugWeg(q, t, minimum, weken(), heleWeek(q.id)), { kop, zin } = standKop(q, t);
  const naar = (label, naam) => button({ label, variant: 'pri', attrs: { [naam]: q.id } });
  const knop = weg === 'door' ? doorKnop(d) : weg === 'verzet' ? naar(tk('terug.verzet'), 'data-qb-tijd')
    : ['vragen', 'nieuw'].includes(weg) ? naar(tk('doe.vragen.knop'), 'data-qb-vragen') : '';
  // stonden de vragen niet op tijd op de server omdat ze alleen hier staan, dan moet dat er wel bij. En gaat hij door, dan met die van de server
  const hier = alleenHier(q.id), alleen = !['vragen', 'nieuw'].includes(weg) ? '' : hier?.wat === 'weinig' ? misTekst(hier) : hierTekst(hier);
  const oud = weg === 'door' && q.vragen >= VRAGEN ? hierOud(hier) : '';
  return kopDeel({ kop, zin: [zin, alleen, afUitleg(q, weg, minimum, t), oud].filter(Boolean).join(' '), knop }) + foutVan(d, 'door');
}
/** Venster 'quizWeek'. desc: {id, genre, tekst, alle, bezig, fout, …}. */
export function drawQuizWeek(d) {
  const q = weekVan(d.id), heel = heleWeek(d.id), { beheer, fout, mis } = stand(), waarom = mis.get(d.id) || fout;
  if (!q) return openScherm({ titel: tk('titel') }, laadt(waarom), { smal: true });
  const t = nu(), [taak] = takenVan(q, t, heel, alleenHier(q.id), filmsHier(q.id)), fase = faseVan(q, t), voor = t < q.startOp, delen = [];
  if (q.afgezegd) delen.push(afDeel(d, q));
  else {
    delen.push(taak ? taakDeel({ q, ...taak }, { metKnop: voor }) : kopDeel(standKop(q, t, heel)));
    if (voor) delen.push(genreRegel(d, q), kaartjesRegel(d, q), klaarzetRegels(q, beheer?.minimum ?? 0));
    else if (!heel) delen.push(laadt(mis.get(d.id)));
    else if (q.uitslag) delen.push(prijsDeel(d, heel), uitslagDeel(d, heel));
    else if (fase !== 'bezig') delen.push(nakijkDeel(heel));
    // pas als de spelers en vragen er zijn: anders schuiven die straks tussen je vinger en 'Verzetten'
    if (!q.uitslag && (voor || heel || mis.has(d.id))) delen.push(tijdenDeel(d, q), tijdUitleg(t));
  }
  openScherm({ titel: genreKop(q), onder: datumTekst(q.startOp) }, (waarom && (heel || voor) ? misRegel(waarom, 'qbLaad') : '') + delen.join(''), { smal: true });
  laatGroeien();
}

// ---------- verzetten ----------
/** Waarom dit moment niet kan. */
function tijdMis(mis, q, startOp, alle, t) {
  if (mis === 'leeg') return `<p class="small">${tk('verzet.leeg')}</p>`;
  const week = mis === 'botst' ? quizVan(botstMet(q, startOp, alle, t)) : '', tot = totWanneer(mis === 'dicht' ? q.dichtOp : q.filmsOp, t);
  return `<p class="poort-fout" role="alert">${tk('verzet.mis.' + mis, { week, tot })}</p>`;
}
/** Speelde er al iemand? Dan gaan al die antwoorden weg, en zijn er nieuwe vragen nodig. Weten we het niet zeker, dan zeggen we het toch. */
function isGespeeld(q, t) {
  if (t < q.startOp) return false;
  const heel = heleWeek(q.id); return heel ? heel.spelers.some(s => s.gespeeld) : q.afgezegd !== 'geen-vragen';
}
/** Wat er verandert als je dit moment kiest, of waarom het niet kan. */
export function tijdUit(d) {
  const q = weekVan(d.id), t = nu(), startOp = tijdstip(d.dag, d.tijd), alle = weken();
  const mis = keurStart(q, startOp, { nu: t, weken: alle, d: heleWeek(d.id) });
  if (mis) return mis === 'zelfde' ? '' : tijdMis(mis, q, startOp, alle, t);
  const { uitslagOp, sluitOp } = tijdenBij(q, startOp, alle), zelfdeDag = dagTekst(sluitOp, t) === dagTekst(uitslagOp, t);
  const dicht = zelfdeDag ? tk('verzet.om', { k: klokTekst(sluitOp) }) : wanneer(sluitOp, t);
  const weg = isGespeeld(q, t), n = valtAf(q, t, heleWeek(q.id));
  const merken = n ? tk('verzet.nieuwe', { n }) : weg ? tk('verzet.opnieuw') : t >= q.openOp ? tk('verzet.merken') : '';
  return `${weg ? `<p class="qbverlies">${tk('verzet.weg')}</p>` : ''}<p class="small">${tk('verzet.dan', { uitslag: wanneer(uitslagOp, t), dicht })} ${merken}</p>`;
}
/** Waar je ja op zegt als je hem verzet: naar welk moment, en of er antwoorden weggaan. */
export const verzetVraag = (d, q) => `${tijdstip(d.dag, d.tijd)} ${isGespeeld(q, nu())}`;
/** Gaan er antwoorden weg, dan is de knop rood en zegt de tweede tik dat nog eens. */
function verzetKnop(d, q) {
  zolang(d, verzetVraag(d, q), 'zekerTijd');
  const weg = isGespeeld(q, nu()), label = tk(d.bezig ? 'bezig' : !d.zekerTijd ? 'verzet.doe' : weg ? 'verzet.zekerWeg' : 'verzet.zeker');
  return button({ label, act: 'qbVerzet', variant: weg ? 'dng' : 'pri' });
}
/** Venster 'qbTijd'. desc: {id, dag, tijd, bezig, fout}. */
export function drawTijd(d) {
  const q = weekVan(d.id); if (!q) return;
  const was = tk(nu() < q.startOp && !q.afgezegd ? 'verzet.nu' : 'verzet.was', { wanneer: wanneer(q.startOp, nu()) });
  const veld = (id, soort, label, waarde) => `<div><label class="lab" for="${id}">${tk(label)}</label>
    <input class="field" type="${soort}" id="${id}" value="${esc(waarde)}"></div>`;
  openSheet(`<h3>${tk(q.afgezegd ? 'verzet.nieuw' : 'verzet.kop')}</h3><p class="small">${was}</p>
    <div class="qbtijden">${veld('qb-dag', 'date', 'verzet.dag', d.dag)}${veld('qb-uur', 'time', 'verzet.tijd', d.tijd)}</div>
    ${tijdUitleg(nu())}<div id="qb-tijduit">${tijdUit(d)}</div>${foutRegel(d.fout, foutTekst, ' data-fout')}
    <div class="acts">${verzetKnop(d, q)}</div>`);
}
