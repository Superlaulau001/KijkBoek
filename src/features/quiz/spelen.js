// Het spelen van de filmquiz: een laag over de hele app. Hier staat wat er gebeurt (openen, kiezen, weggaan, klaar, en wat er elke seconde beweegt); spel.js weet
// waar we zijn, spel-stand.js wat er dan hoort te staan, en spel-screen.js tekent het. Een laag en geen venster: een venster veeg je omlaag weg, en dat mag
// tijdens een vraag niet per ongeluk.
import { $, focusKnop } from '../../core/dom.js';
import { bovenlaag } from '../../core/sheets.js';
import { genavigeerd, registerLaag } from '../../core/router.js';
import { isVerborgen, isVoorgrond, opOnline, opVerborgen, opZichtbaar } from '../../core/levensloop.js';
import { blijfWakker, magSlapen } from '../../core/wakker.js';
import { feedback } from '../../core/feedback/index.js';
import { lang, t } from '../../core/i18n/index.js';
import { isNative } from '../../core/platform.js';
import { opGroot } from '../../core/groot.js';
import { onMetaChange } from '../../core/tmdb/meta.js';
import { zodraLos } from '../../core/vinger.js';
import OEFENVRAGEN from './oefenvragen.json' with { type: 'json' };
import { volgVingers } from './aanraken.js';
import { beeldVoorDoek, voorraad } from './beelden.js';
import { gordijnNaar } from './gordijn.js';
import { ZAAL_OPEN, aftelTekst } from './klok.js';
import { hussel, husselAlles, maakLokaal } from './lokaal.js';
import { maakSpel } from './spel.js';
import { bron, opWijziging } from './bron.js';
import { kijkMee, zetInZaal } from './leven.js';
import { puntenKomen, weekVan } from './logic.js';
import { pasLetters, schil, werkBij, zetGordijn, zetPunten, zetTijd } from './spel-screen.js';
import { gordijnBij } from './spel-stand.js';

/** Zo lang (ms) tot de eerste oefenvraag, en zo vaak kijken we op zijn minst hoeveel tijd er nog is. */
const OEFEN_START = 3000, TEL = 100;
/** De laatste zoveel seconden tikt het cijfer, en trilt je telefoon mee als je nog niet koos. */
const TIKT = 3;
/** Zo lang (ms) telt een tweede tik niet: op het kruisje, en op de rij die onder 'Blijf' vandaan komt. */
const DUBBEL = 400;
/** Zoveel ms mag de klok van je toestel verspringen voordat we de server opnieuw vragen hoe laat het is. */
const SPRONG = 400;
/** Zoveel ms (een minuut) mag je te vroeg in de zaal zitten voordat de quiz verzet heet. Kwam je precies een kwartier ervoor binnen met een klok die iets
 *  voorliep, dan is het na de volgende meting ineens nog geen kwartier ervoor. */
const MARGE_ZAAL = 60_000;
/** Je punten lopen in zoveel ms op naar het nieuwe totaal, als het gordijn open is. */
const OPTELLEN = 600, EVEN = 300;
/**
 * Wat er nu openstaat, of null: {el, quiz, spel, oefenen (telt het niet mee: wat 'Nog een keer' doet), terug (de knop waar je vandaan komt), klok, films (de
 * beelden die al in de laag staan)}, en verder: sluitVraag (je tikte op het kruisje), op (wanneer dat vlak kwam of ging), beeld (de film bij deze uitkomst),
 * doek (wat er op het doek staat), gordijn (zijn doel), verschil (de klok van het toestel, zie tel), totaal, gestopt (dat hoorden we al, en de stand is
 * opgehaald), hoorde (hoe laat het spel dat zelf hoorde), dicht (waarom je volgens de laatste stand niet verder kon, zie stopBij), weer (zie bijStand), en wat je
 * al voelde: gevoeld, geweten, tikte.
 */
let los = null;

// ---------- de tijd ----------
/** De klok van het toestel naast een klok die altijd doorloopt. Verandert dit, dan is de eerste verzet (door jou, of vanzelf). */
const verschil = () => Date.now() - performance.now();
/** De tijd in beeld zetten en het gordijn laten lopen. Komt terug op het moment dat er iets verandert: zo springt het cijfer op de tel. */
function tel() {
  if (!los) return;
  clearTimeout(los.klok);
  if (Math.abs(verschil() - los.verschil) > SPRONG) { los.verschil = verschil(); if (!los.oefenen) haalStand(true) }   // dan klopt ook niet meer hoe laat het op de server is
  const { el, spel, doek } = los, s = spel.s, over = spel.tijdOver(), rest = spel.totVolgende(), sec = Math.max(1, Math.ceil(over / 1000)), nog = doek === 'klok' && sec <= TIKT ? sec : 0;
  zetTijd(el, { start: aftelTekst(rest), volgende: Math.ceil(rest / 1000), tijd: sec }, nog);
  const g = gordijnNaar(gordijnBij(doek), over);
  if (g.doel !== los.gordijn) {
    if (los.gordijn == null) { zetGordijn(el, { ...g, dicht: g.nu, duur: 0 }); void el.offsetWidth }   // net binnen, of terug in de app: eerst meteen goed, en dan pas bewegen
    los.gordijn = g.doel; zetGordijn(el, g);
  }
  if (nog && los.tikte !== nog) { los.tikte = nog; if (s.vraag && !s.keuze) feedback('quiz-tik') } else if (!nog) los.tikte = 0;
  if (!s.stop && s.deel !== 'na') los.klok = setTimeout(tel, Math.min(TEL, rest % 1000 || 1000, doek === 'klok' ? g.duur : 1000) + 1);
}
const rustig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Het totaal rechtsboven. Had je het goed, dan loopt het op naar het nieuwe totaal. */
function telOp(s) {
  const van = los.totaal, naar = s.totaal, { el } = los; if (van === naar) return;
  los.totaal = naar; if (!s.uitkomst?.punten || rustig()) return zetPunten(el, naar);
  const begin = performance.now() + EVEN;
  requestAnimationFrame(function stap(nu) {
    if (los?.el !== el || los.totaal !== naar) return;
    const deel = Math.min(1, Math.max(0, (nu - begin) / OPTELLEN)); zetPunten(el, Math.round(van + (naar - van) * (1 - (1 - deel) ** 3)));
    if (deel < 1) requestAnimationFrame(stap);
  });
}

// ---------- tekenen ----------
/** Trillen op het moment zelf: een nieuwe vraag, en of je het goed had. */
function voel(s) {
  if (s.deel === 'vraag' && s.vraag && los.gevoeld !== s.nr) { los.gevoeld = s.nr; feedback('quiz-vraag') }
  if (!s.uitkomst || los.geweten === s.nr) return;
  los.geweten = s.nr; if (s.uitkomst.punten) feedback('quiz-goed'); else if (s.keuze && !s.uitkomst.geschrapt) feedback('quiz-fout');
}
/** Je kunt deze vraag niet meer kwijtraken: dan hoeft het kruisje het ook niet eerst te vragen. */
const maaktNietUit = s => los.oefenen || !!s.stop || s.deel !== 'vraag' || !s.vraag || !!s.keuze || s.weg;
/** De tijd is om terwijl 'Ga je nu weg …' er nog staat: dat vlak kan weg, zodra er geen vinger meer op ligt. */
const ruimOp = () => { if (los?.sluitVraag && maaktNietUit(los.spel.s)) zetVlak(false) };
/** De app staat nog in beeld, maar je bent in een ander venster bezig: dan halen we geen vraag op. De iOS-app heeft geen andere vensters. */
const elders = () => !isNative() && isVerborgen() && isVoorgrond();
function teken() {
  if (!los) return;
  const { el, spel, oefenen, quiz } = los, s = spel.s, stond = [['vraag', '.qspeelvak'], ['zaal', '.qzaalvak']].find(([, vak]) => el.querySelector(vak).contains(document.activeElement))?.[0];
  if (los.sluitVraag && maaktNietUit(s)) zodraLos(ruimOp);
  // het beeld van de film kiezen we één keer, als de uitkomst er is: komt het later binnen, dan wisselt het deze vraag niet meer
  if (!s.uitkomst) los.beeld = null; else los.beeld ??= beeldVoorDoek(s.uitkomst.filmId);
  const st = bron().stand(), nu = bron().nu();
  los.doek = werkBij(el, s, {
    quiz, oefenen, week: oefenen ? null : weekVan(st, nu), komt: !oefenen && puntenKomen(st, quiz), nu, blijf: t(isNative() ? 'quiz.spel.blijf' : 'quiz.spel.blijfWeb'),
    elders: elders(), beeld: los.beeld || '', sluitVraag: los.sluitVraag
  });
  if (stond && (stond !== el.dataset.vak || !el.contains(document.activeElement))) el.focus({ preventScroll: true });   // waar je met het toetsenbord of VoiceOver op stond, is weg
  telOp(s); tel(); voel(s);
  if (s.stop && !los.gestopt) { los.gestopt = true; los.hoorde = nu; if (!oefenen) haalStand(s.stop === 'uitgesloten') }   // dan wil je meteen weten waarom
}
/** De stand opnieuw ophalen, want het spel hoort het soms eerder als er iets anders is. Niet iedereen op dezelfde tel, behalve als het alleen over jou gaat. */
const haalStand = alleenJij => setTimeout(() => bron().kijk({ opnieuw: true }), alleenJij ? 0 : Math.random() * 2000);
/** De beelden van alle films van deze week alvast laden, onzichtbaar en door elkaar: hieraan zie je niet welke film bij de vraag hoort. */
function vulBeelden() {
  if (!los) return;
  const vak = los.el.querySelector('.qbeelden'), ids = los.quiz.films || [];
  for (const id of [...new Set(ids)].sort((a, b) => a - b)) if (!los.films.has(id)) { const html = voorraad([id]); if (html) { los.films.add(id); vak.insertAdjacentHTML('beforeend', html) } }
}

// ---------- openen en sluiten ----------
function open(quiz, vanWaar, oefenen) {
  if (los) return;
  const terug = focusKnop(), spel = maakSpel({ quiz, bron: vanWaar, bij: teken, zichtbaar: () => !isVerborgen(), anders: () => haalStand() });
  document.body.insertAdjacentHTML('beforeend', `<div class="qspel" role="dialog" aria-label="${t('quiz.naam')}" tabindex="-1">${schil()}</div>`);
  los = { el: document.body.lastElementChild, quiz, spel, oefenen, terug, klok: 0, films: new Set(), sluitVraag: false, op: -DUBBEL, beeld: null, doek: null, gordijn: null, verschil: verschil(), totaal: 0 };
  volgVingers(los.el, vraagNu, geef);
  vulBeelden();
  bovenlaag(true, 'quiz', () => sluitSpel()); blijfWakker('quiz');
  spel.begin(); teken(); los.el.focus({ preventScroll: true });   // eerst kijken waar we zijn: wie midden in een vraag binnenkomt, ziet niet eerst het wachten
  genavigeerd(); if (!oefenen) kijkMee();
}
/** De quiz van deze week in, vanaf een kwartier voor de start. */
export const openSpel = quiz => open(quiz, bron().spelBron(quiz), false);
/** Een quiz die niet meetelt en waar niets van bewaard wordt. nogEens: hoe hij opnieuw begint. */
function openLos(vragen, nogEens) {
  const quiz = { startOp: Date.now() + OEFEN_START, aantal: vragen.length, films: vragen.map(v => v.filmId).filter(Boolean) };
  open(quiz, maakLokaal({ quiz, vragen }), nogEens);
}
/** Drie oefenvragen, elke keer met de antwoorden in een andere volgorde. */
export const openOefenen = () => openLos(husselAlles(OEFENVRAGEN, lang()), openOefenen);
/** De vragen van een week zoals een speler ze ziet, voor wie ze maakt (quizbeheer). vragen: [{vraag, antwoorden: [4], goed (1 t/m 4), filmId}] */
export function openProef(vragen) {
  const rij = vragen.map(v => hussel([v.vraag, v.antwoorden[v.goed - 1], ...v.antwoorden.filter((_, i) => i !== v.goed - 1)], v.filmId));
  openLos(rij, () => openProef(vragen));
}
/** 'Nog een keer' na het oefenen: dezelfde vragen. Is er niets open, dan de drie oefenvragen. */
export function oefenWeer() { const weer = los?.oefenen || openOefenen; sluitSpel(); weer() }
/** Weg uit het spel. Staat er een vraag open waar je nog niet op antwoordde, dan telt die niet: anders zoek je het antwoord even op in de app zelf. */
export function sluitSpel() {
  if (!los) return;
  const { el, spel, terug } = los; spel.verborgen(); spel.stop(); clearTimeout(los.klok); los = null;
  bovenlaag(false, 'quiz'); magSlapen('quiz'); el.remove();
  if (terug) zetTerug(terug);
  genavigeerd();
}
/** Met het toetsenbord of VoiceOver sta je daarna weer op de knop van eerst. Tekende de pagina zich intussen opnieuw, dan op dezelfde knop (hij kan er ook nog een
 *  keer staan, onder dit venster), en is die er niet meer, omdat de quiz voorbij is, dan aan het begin van de pagina. */
function zetTerug(terug) {
  const vak = $($('#sheet').hidden ? '#scroller' : '#panel'), knoppen = [...document.querySelectorAll('[data-act="quizSpeel"],[data-act="quizOefen"],[data-qb-speel]')];
  const naar = terug.isConnected ? terug : knoppen.find(b => !b.closest('[inert]')) || vak;
  if (naar === vak) vak.tabIndex = -1;
  naar.focus({ preventScroll: true });
}

// ---------- wat je doet ----------
const pasNet = () => performance.now() - los.op < DUBBEL;
/** 'Ga je nu weg, dan telt deze vraag niet.' over de antwoorden heen, of weer weg. De focus gaat mee, voor VoiceOver en het toetsenbord. */
function zetVlak(aan) {
  const erin = los.el.querySelector('.qweg').contains(document.activeElement);
  los.sluitVraag = aan; los.op = performance.now(); teken();
  if (aan || erin) los.el.querySelector(aan ? '[data-act="quizBlijf"]' : '.qsluit').focus({ preventScroll: true });
}
/** Het kruisje. Midden in een vraag vraagt hij het eerst: dan ben je die vraag kwijt. */
export function vraagSluiten() {
  if (!los) return;
  if (!los.sluitVraag && !maaktNietUit(los.spel.s)) zetVlak(true);
  else if (!los.sluitVraag || !pasNet()) sluitSpel();   // twee keer snel op het kruisje is nog geen 'Toch weg'
}
export function blijf() { if (los?.sluitVraag) zetVlak(false) }
const geef = nr => { if (!los.sluitVraag && los.spel.kies(nr)) feedback('quiz-gekozen') };
/** Waar een vinger op een antwoord bij hoort (aanraken.js): de antwoorden die er nu staan. Vlak na 'Blijf' nergens bij: die knop lag over de antwoorden heen. */
const vraagNu = () => (los && los.spel.s.deel === 'vraag' && !los.sluitVraag && !pasNet() ? los.spel.s.antwoorden : null);
/** Een antwoord kiezen zonder het aan te raken: met VoiceOver, of met Enter. */
export function kies(nr) { if (los && !pasNet()) geef(nr) }

/** Waarom je niet verder kunt spelen, of ''. 'ongeldig': de quiz was al bezig toen hij werd afgezegd. */
const stopBij = q => (q.uitgesloten ? 'uitgesloten' : q.afgezegd ? (q.afgezegd === 'ongeldig' ? 'ongeldig' : 'afgezegd') : bron().nu() < q.startOp - ZAAL_OPEN - MARGE_ZAAL ? 'verzet' : '');
/** De stand van de server is anders: de quiz kan verzet of afgezegd zijn, of je doet niet meer mee. */
function bijStand() {
  if (!los || los.oefenen) return;
  const st = bron().stand(), q = st.stand === 'ok' && weekVan(st, bron().nu()); if (!q || q.id !== los.quiz.id) return;
  const { spel, quiz: eerder, dicht } = los, stop = stopBij(q); los.quiz = q; los.dicht = stop; vulBeelden();
  if (spel.s.stop) {
    if (stop) spel.s.stop = stop;   // dat wisten we al, en nu ook waarom
    // Hij gaat toch door, of je mag weer meedoen: dan ook hier. Hoorde het spel zelf dat het niet kon, en zei de stand dat nog niet, dan moet deze van daarna
    // zijn. Dat geloven we één keer: anders ging het steeds open en weer dicht.
    else if (q.meedoen && (dicht || (!los.weer && st.nu > los.hoorde))) { los.weer = true; spel.s.stop = null; los.gestopt = false; los.gevoeld = los.geweten = 0; spel.kijk(q); spel.begin() }
    return zodraLos(teken);
  }
  if (stop) { los.gestopt = true; return spel.stopOm(stop) }
  if (q.startOp !== eerder.startOp) { los.gevoeld = los.geweten = 0; spel.kijk(q); spel.begin(); return teken() }   // begin: ook wie al klaar was, doet weer mee
  if (spel.s.deel === 'voor' || spel.s.deel === 'na') zodraLos(teken);   // wie er naast je zit, of je punten zoals de server ze telde
}

zetInZaal(() => !!los && !los.oefenen); opWijziging(bijStand); onMetaChange(vulBeelden);
opVerborgen(() => { los?.spel.verborgen(); setTimeout(teken) });   // zo meteen: dan weten we ook of het een ander venster is, of een ander tabblad (elders)
opOnline(() => los?.spel.kijk());
// Een iPhone zet de beweging stil zolang de app verborgen is: het gordijn meteen weer goed zetten.
opZichtbaar(() => { if (los) { los.gordijn = null; los.spel.kijk(); teken() } });
registerLaag('quizspel', { open: () => !!los, sluit: () => vraagSluiten() });   // de terugknop van de browser doet hetzelfde als het kruisje
addEventListener('resize', () => { if (los) pasLetters(los.el) });   // een tablet die je draait, of een venster dat je kleiner maakt
// Vanaf 700 pixels breed hoort er een grotere maat van de filmbeelden bij (beelden.js): dan halen we ze opnieuw.
opGroot(() => { if (los) { los.films.clear(); los.el.querySelector('.qbeelden').replaceChildren(); vulBeelden() } });
// Op een laptop antwoord je met de toetsen 1 tot en met 4. Escape hoort bij de bovenste laag: niet ook het venster eronder sluiten (core/sheets.js). Houd je Enter
// ingedrukt, dan tikt de browser steeds opnieuw: zonder deze regel was dat ook je antwoord op de volgende vraag.
document.addEventListener('keydown', e => {
  if (!los || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'Enter' && e.repeat && e.target.closest?.('.qantw')) return e.preventDefault();
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (los.sluitVraag) blijf(); else vraagSluiten() } else if (/^[1-4]$/.test(e.key) && !e.repeat) { e.preventDefault(); geef(+e.key) }
}, true);
