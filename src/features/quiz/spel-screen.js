// Tekent het spelen van de filmquiz. Wat er bij een stand hoort staat in spel-stand.js, wanneer er iets verandert bepaalt spelen.js, en de maten en de beweging
// staan in spel.css. schil() is er één keer: het kruisje, het doek met het gordijn, de vraag en de vier antwoorden blijven van begin tot eind dezelfde elementen,
// en werkBij() verandert alleen hoe ze eruitzien. Zo verspringt er niets, en vervang je nooit een knop onder een duim (dan telt de tik niet).
import { zetHtml } from '../../core/dom.js';
import { fmtGetal, t } from '../../core/i18n/index.js';
import { esc } from '../../core/format.js';
import { avatar } from '../../ui/avatar.js';
import { button } from '../../ui/button.js';
import { svg } from '../../ui/icon.js';
import { ikPersoon } from '../vrienden/ik.js';
import { ervoor, inZaal, opFilm } from './spel-doek.js';
import { doekVan, hapertTekst, isGoed, meldingVan, naamVan, soortVan, staatVast } from './spel-stand.js';

const ANTWOORD = nr => `<button class="qantw" data-quiz-kies="${nr}"><kbd aria-hidden="true">${nr}</kbd><span></span><i class="qteken"></i><i class="qwie"></i></button>`;
/** De hele laag, leeg. Op het doek van achter naar voren: het licht, de film, het gordijn (de twee helften van .qgordijn), en wat ervoor hangt. */
export const schil = () => `<div class="qbinnen">
  <header class="qkop"><button class="qsluit" data-act="quizSluit" aria-label="${t('quiz.spel.sluiten')}">${svg('x', 2.2)}</button><p class="qnr"></p><p class="qpunten"></p></header>
  <div class="qscherm qgordijn"><i class="qlicht"></i><div class="qfilm" aria-hidden="true"></div><div class="qervoor"></div><p class="qhapert"></p></div>
  <div class="qvak"><div class="qzaalvak"></div><div class="qspeelvak"><div class="qvraag" aria-live="assertive"></div><div class="qantwoorden">${[1, 2, 3, 4].map(ANTWOORD).join('')}</div><div class="qweg" role="alertdialog" aria-labelledby="q-weg"></div></div></div>
</div><div class="qbeelden" aria-hidden="true"></div><p class="vo" aria-live="polite"></p>`;

/** De regel naast het kruisje. Is de uitkomst er, of komt hij niet, dan telt hij af naar de volgende vraag. Na de laatste komen je punten; oefenen levert er geen op. */
export function kop(s, oefenen) {
  const klaar = s.deel !== 'vraag' && (s.uitkomst || s.storing);
  if (klaar && s.nr < s.aantal) return t('quiz.spel.volgende', { nr: s.nr + 1, s: '<b data-spel="volgende"></b>' });
  return klaar && !oefenen ? t('quiz.spel.laatste') : t('quiz.spel.nr', { nr: s.nr, n: s.aantal });
}
/** Zoveel tekens passen er in de grote letter op vier regels. Daarboven is hij kleiner. */
const LANG = 70;
/** Het kruisje, midden in een vraag. 'Blijf' staat onderaan: onder je duim. */
const wegVraag = () => `<p id="q-weg">${t('quiz.spel.wegVraag')}</p>${button({ label: t('quiz.spel.tochWeg'), act: 'quizSluit' })}${button({ label: t('quiz.spel.blijven'), act: 'quizBlijf', variant: 'pri' })}`;

/** → of er iets anders kwam te staan */
const zetTekst = (el, tekst) => { const anders = el.textContent !== tekst; if (anders) el.textContent = tekst; return anders };
/** → of er een ander antwoord in deze rij kwam */
function antwoord(b, s, nr) {
  const soort = soortVan(s, nr), mijn = s.keuze === nr;
  b.className = `qantw${soort && ' ' + soort}${mijn && soort !== 'mijn' ? ' mijn' : ''}`;
  zetHtml(b.querySelector('.qteken'), soort === 'goed' ? svg('check', 2.6) : soort === 'mis' ? svg('x', 2.6) : '');
  const ik = mijn && ikPersoon(); zetHtml(b.querySelector('.qwie'), ik ? avatar(ik.naam, ik.id, { maat: 34, jij: true }) : '');
  b.setAttribute('aria-disabled', staatVast(s)); b.setAttribute('aria-label', naamVan(s, nr));
  return zetTekst(b.querySelector('span'), s.antwoorden?.[nr - 1] ?? '');
}

/**
 * De laag laten zien wat er nu hoort te staan. s = de stand (spel.js). o = {quiz, week, komt (de server moet je punten nog tellen), nu, oefenen, blijf (de zin
 * onder het wachten), elders (je bent in een ander venster bezig), beeld (de film bij deze uitkomst, of ''), sluitVraag (je tikte op het kruisje)}.
 * → wat er op het doek staat (doekVan)
 */
export function werkBij(el, s, o) {
  const vak = k => el.querySelector(k), doek = doekVan(s, !!o.beeld, o.komt), speelt = !s.stop && (s.deel === 'vraag' || s.deel === 'uitkomst');
  Object.assign(el.dataset, { deel: s.stop ? 'stop' : s.deel, doek, vak: speelt ? 'vraag' : 'zaal' });
  zetHtml(vak('.qnr'), speelt ? kop(s, o.oefenen) : '');
  if (doek === 'film' || doek === 'zwart') { vak('.qfilm').className = `qfilm ${doek}${isGoed(s) ? '' : ' donker'}`; zetHtml(vak('.qfilm'), opFilm(s, o)) }   // daarna dooft hij, met alles wat erop staat
  zetHtml(vak('.qervoor'), ervoor(doek, s, o));
  zetTekst(vak('.qhapert'), hapertTekst(doek, s, o));
  zetTekst(vak('p.vo'), meldingVan(doek, s, o));
  if (!speelt) { zetHtml(vak('.qzaalvak'), inZaal(s, o)); return doek }
  const antwoorden = vak('.qantwoorden');
  vak('.qspeelvak').className = `qspeelvak${s.vraag ? ' beurt' + s.nr % 2 : ''}${s.uitkomst ? ' klaar' : ''}`;
  const nieuw = zetHtml(vak('.qvraag'), s.vraag ? `<h2${s.vraag.length > LANG ? ' class="qlang"' : ''}>${esc(s.vraag)}</h2>` : '');
  antwoorden.inert = !!o.sluitVraag;
  if ([...antwoorden.children].map((b, i) => antwoord(b, s, i + 1)).includes(true) || nieuw) pasLetters(el);
  if ((zetHtml(vak('.qweg'), o.sluitVraag ? wegVraag() : '') && o.sluitVraag) || nieuw) vak('.qspeelvak').scrollTop = 0;   // flink ingezoomd rolt dit vak: dan lees je vanaf het begin
  return doek;
}

/** De letters van de antwoorden: alle vier even groot, en zo groot als het kan op hooguit twee regels. Ook nodig als het venster een andere maat krijgt. Past de vraag er
 *  met de antwoorden dan nog niet in (flink ingezoomd), dan mag je met je vinger op een antwoord ook rollen: .qrolt in spel-groot.css. */
export function pasLetters(el) {
  const vak = el.querySelector('.qantwoorden'), teksten = [...vak.querySelectorAll('.qantw > span')], past = e => e.offsetHeight < 2.6 * parseFloat(getComputedStyle(e).fontSize);
  const kan = maat => { vak.style.setProperty('--qmaat', maat / 100); return teksten.every(past) };
  if (!kan(100)) {
    let klein = 60, groot = 100;   // steeds halverwege proberen: zo is het na zes keer meten op een procent precies
    while (groot - klein > 1) { const maat = (klein + groot) >> 1; if (kan(maat)) klein = maat; else groot = maat }
    kan(klein);
  }
  const speelvak = el.querySelector('.qspeelvak'); vak.className = `qantwoorden${speelvak.scrollHeight > speelvak.clientHeight + 1 ? ' qrolt' : ''}`;
}

/** De tijd in de vakken met data-spel: {start, volgende, tijd}. nog: de laatste seconden, dan tikt het cijfer. */
export function zetTijd(el, tijden, nog = 0) {
  for (const v of el.querySelectorAll('[data-spel]')) zetTekst(v, String(tijden[v.dataset.spel]));
  const tel = el.querySelector('.qtel'); if (tel) tel.className = `qtel${nog ? ' tik' + nog % 2 : ''}`;
}
/** Je punten tot nu toe. Nul zeggen we niet. */
export const zetPunten = (el, n) => zetHtml(el.querySelector('.qpunten'), n ? `${fmtGetal(n)}<span class="vo"> ${t('quiz.punten', { n, p: '' }).trim()}</span>` : '');
/** Het gordijn een doel geven (gordijn.js). duur 0 = daar staat het meteen. */
export function zetGordijn(el, { dicht, stap, duur, soort }) {
  const stijl = el.querySelector('.qscherm').style;
  stijl.setProperty('--gordijnduur', Math.round(duur) + 'ms'); stijl.setProperty('--gordijnsoort', soort); stijl.setProperty('--stap', stap); stijl.setProperty('--dicht', dicht);
}
