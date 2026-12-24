// Het spelen van de filmquiz: een laag over de hele app. Hier staat wat er gebeurt (openen, kiezen, weggaan, klaar); spel.js weet wat er moet staan, en
// spel-screen.js tekent het. Een laag en geen venster: een venster veeg je omlaag weg, en dat mag tijdens een vraag niet per ongeluk.
import { focusKnop } from '../../core/dom.js';
import { bovenlaag } from '../../core/sheets.js';
import { genavigeerd, registerLaag } from '../../core/router.js';
import { isVerborgen, opOnline, opVerborgen, opZichtbaar } from '../../core/levensloop.js';
import { blijfWakker, magSlapen } from '../../core/wakker.js';
import { feedback } from '../../core/feedback/index.js';
import { lang } from '../../core/i18n/index.js';
import OEFENVRAGEN from './oefenvragen.json' with { type: 'json' };
import { ZAAL_OPEN, aftelTekst } from './klok.js';
import { husselAlles, maakLokaal } from './lokaal.js';
import { maakSpel } from './spel.js';
import { bron, opWijziging } from './bron.js';
import { kijkMee, zetInZaal } from './leven.js';
import { weekVan } from './logic.js';
import { bouw, deelVan, werkBij } from './spel-screen.js';

/** Zo lang (ms) tot de eerste oefenvraag, en zo vaak kijken we hoeveel tijd er nog is. */
const OEFEN_START = 3000, TEL = 100;
/** {el, quiz, spel, oefenen, deel, bezig (de vraag die open staat), sluitVraag, terug, klok} */
let los = null;

/** De tijd in elk vak met data-spel. Het tekenen laat die vakken leeg: zo hoeft er niets opnieuw te worden getekend als er een seconde om is. */
const VAKKEN = { start: p => aftelTekst(p.totVolgende()), volgende: p => Math.ceil(p.totVolgende() / 1000), tijd: p => Math.ceil(p.tijdOver() / 1000) };
function tel() {
  if (!los) return;
  for (const el of los.el.querySelectorAll('[data-spel]')) { const nu = String(VAKKEN[el.dataset.spel](los.spel)); if (el.textContent !== nu) el.textContent = nu }
}

/** Trillen op het moment zelf: een nieuwe vraag, en of je het goed had. */
function voel(s) {
  if (s.deel === 'vraag' && s.vraag && los.gevoeld !== s.nr) { los.gevoeld = s.nr; feedback('quiz-vraag') }
  if (s.uitkomst && los.geweten !== s.nr) { los.geweten = s.nr; if (s.uitkomst.punten) feedback('quiz-goed'); else if (s.keuze) feedback('quiz-fout') }
}
/** Tekenen. Binnen een vraag blijven de knoppen staan en verandert alleen hoe ze eruitzien: een knop die je onder een duim vervangt, telt de tik niet. */
function teken() {
  if (!los) return;
  const { el, spel, oefenen, quiz } = los, s = spel.s, o = { quiz, oefenen, week: oefenen ? null : weekVan(bron().stand(), bron().nu()), nu: bron().nu(), tijdOver: spel.tijdOver() };
  if (s.deel !== 'vraag' || s.keuze || s.weg) los.sluitVraag = false;
  const deel = deelVan(s); if (deel !== los.deel) { los.deel = deel; el.innerHTML = bouw(s, o) }
  werkBij(el, s, { ...o, sluitVraag: los.sluitVraag }); tel(); voel(s);
}

function open(quiz, vanWaar, oefenen) {
  if (los) return;
  const terug = focusKnop(), spel = maakSpel({ quiz, bron: vanWaar, bij: teken, zichtbaar: () => !isVerborgen(), anders: () => setTimeout(() => bron().kijk({ opnieuw: true }), Math.random() * 2000) });
  document.body.insertAdjacentHTML('beforeend', '<div class="qspel" role="dialog" tabindex="-1"></div>');
  los = { el: document.body.lastElementChild, quiz, spel, oefenen, deel: null, sluitVraag: false, terug, klok: setInterval(tel, TEL) };
  bovenlaag(true, 'quiz', () => sluitSpel()); blijfWakker('quiz');
  teken(); spel.begin(); los.el.focus({ preventScroll: true });
  genavigeerd(); if (!oefenen) kijkMee();
}
/** De quiz van deze week in, vanaf een kwartier voor de start. */
export const openSpel = quiz => open(quiz, bron().spelBron(quiz), false);
/** Drie vragen die niet meetellen, elke keer met de antwoorden in een andere volgorde. */
export function openOefenen() {
  const quiz = { startOp: Date.now() + OEFEN_START, aantal: OEFENVRAGEN[lang()].length };
  open(quiz, maakLokaal({ quiz, vragen: husselAlles(OEFENVRAGEN, lang()) }), true);
}
/** Weg uit het spel. Staat er een vraag open waar je nog niet op antwoordde, dan telt die niet: anders zoek je het antwoord even op in de app zelf. */
export function sluitSpel() {
  if (!los) return;
  const { el, spel, klok, terug } = los; spel.verborgen(); spel.stop(); clearInterval(klok); los = null;
  bovenlaag(false, 'quiz'); magSlapen('quiz'); el.remove();
  if (terug) (terug.isConnected ? terug : document.querySelector('[data-act="quizSpeel"],[data-act="quizOefen"]'))?.focus({ preventScroll: true });
  genavigeerd();
}
export const isOefenen = () => !!los?.oefenen;

/** Het kruisje. Midden in een vraag vraagt hij het eerst: dan ben je die vraag kwijt. */
export function vraagSluiten() {
  const s = los?.spel.s; if (!s) return;
  if (!los.oefenen && s.deel === 'vraag' && s.vraag && !s.keuze && !s.weg && !los.sluitVraag) { los.sluitVraag = true; teken() } else sluitSpel();
}
export function blijf() { if (los) { los.sluitVraag = false; teken() } }
export function kies(nr) { if (los?.spel.kies(nr)) feedback('quiz-gekozen') }

/** De stand van de server is anders: de quiz kan verzet of afgezegd zijn, of je doet niet meer mee. */
function bijStand() {
  if (!los || los.oefenen || los.spel.s.stop) return;
  const st = bron().stand(), q = st.stand === 'ok' && weekVan(st, bron().nu()); if (!q || q.id !== los.quiz.id) return;
  const eerder = los.quiz; los.quiz = q;
  if (q.uitgesloten) return los.spel.stopOm('uitgesloten');
  if (q.afgezegd) return los.spel.stopOm('afgezegd');
  if (bron().nu() < q.startOp - ZAAL_OPEN) return los.spel.stopOm('verzet');
  if (q.startOp !== eerder.startOp) los.spel.kijk(q); else if (los.spel.s.deel === 'na') teken();   // je punten zoals de server ze telde
}

zetInZaal(() => !!los && !los.oefenen); opWijziging(bijStand);
opVerborgen(() => los?.spel.verborgen()); for (const op of [opZichtbaar, opOnline]) op(() => los?.spel.kijk());
registerLaag('quizspel', { open: () => !!los, sluit: sluitSpel });
// Op een laptop antwoord je met de toetsen 1 tot en met 4. Escape hoort bij de bovenste laag: niet ook het venster eronder sluiten (core/sheets.js).
document.addEventListener('keydown', e => {
  if (!los || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (los.sluitVraag) blijf(); else vraagSluiten() } else if (/^[1-4]$/.test(e.key) && !e.repeat) { e.preventDefault(); kies(+e.key) }
}, true);
