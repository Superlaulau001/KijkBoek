// Wat er tijdens het spel op het doek staat, en in de zaal eronder zolang er geen vraag is. Alleen html; welk soort doek het is bepaalt spel-stand.js.
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { maskeer } from '../../core/moderatie/woordfilter.js';
import { button } from '../../ui/button.js';
import { gehaald, goedeAntwoord, isGoed, zinVan } from './spel-stand.js';
import { hoofd, wanneer } from './tijden.js';
import { puntenDoek, voorsteRij } from './zaal.js';

/** De tijd zelf vult spelen.js in, elke seconde: zo hoeft er niets opnieuw te worden getekend. */
const tijd = (wat, klasse = '') => `<b data-spel="${wat}" role="timer"${klasse && ` class="${klasse}"`}></b>`;

/** De film waar de vraag over ging, met je punten erop. Zonder beeld staan je punten groot in het midden, of anders het goede antwoord. */
export const opFilm = (s, o) => (o.beeld || '') + (isGoed(s) ? `<p class="qerbij">${t('quiz.spel.erbij', { n: s.uitkomst.punten })}</p>` : o.beeld ? '' : `<p class="qwas">${esc(goedeAntwoord(s))}</p>`);

const streep = (goed, van) => `<div class="qstreep" aria-hidden="true">${'<i></i>'.repeat(goed)}${'<i class="leeg"></i>'.repeat(Math.max(0, van - goed))}</div>`;
/** Wat er voor het gordijn hangt: het cijfer, een zin, of wat je haalde. */
export function ervoor(doek, s, o) {
  if (doek === 'klok') return tijd('tijd', 'qtel');
  if (doek === 'wacht') return `<h2 class="qstraks">${t(o.oefenen ? 'quiz.spel.oefenBegint' : 'quiz.spel.begint')} ${tijd('start')}</h2>`;
  if (doek !== 'punten') {
    const zin = zinVan(doek, s, o), soort = doek === 'stop' || doek === 'laatste' ? 'h2' : 'p';   // gestopt of klaar: er is geen vraag meer, dus dit is de kop
    return zin && `<${soort} class="qzin">${esc(zin).replace(/([.!?]) /g, '$1<br>')}</${soort}>`;   // elke zin op zijn eigen regel
  }
  const g = gehaald(s, o);
  return o.oefenen ? `<div class="qdoek zwart"><h2 class="qgeoefend">${t('quiz.spel.goedVan', { n: g.goed, van: g.van })}</h2>${streep(g.goed, g.van)}</div>` : puntenDoek(g);
}

const knoppen = (...l) => `<div class="qknoppen">${l.map(([sleutel, act, variant = '']) => button({ label: t(sleutel), act, variant })).join('')}</div>`;
/** Onder het doek: de voorste rij met jou erop, en wat je moet weten of kunt doen. */
export function inZaal(s, o) {
  const rij = voorsteRij({ buren: Math.max(0, (o.quiz.bezet || 1) - 1) }), sluit = knoppen(['quiz.spel.sluiten', 'quizSluit']);
  if (s.stop === 'uitgesloten' && o.week?.uitgesloten) return `<p class="qreden">${esc(maskeer(o.week.uitgesloten))}</p>${sluit}`;   // een mens schreef dit, en het kan lang zijn
  if (s.stop) return rij + sluit;
  if (s.deel === 'voor') return `${rij}<p>${o.blijf}</p>`;
  if (o.oefenen) return `${rij}<p>${t('quiz.spel.oefenKlaar')}</p>${knoppen(['quiz.spel.nogEens', 'quizOefen', 'pri'], ['quiz.spel.klaar', 'quizSluit'])}`;
  return `${rij}<p>${hoofd(t('quiz.pagina.top5', { w: wanneer(o.quiz.uitslagOp, o.nu) }))}</p>${knoppen(['quiz.pagina.knop.chat', 'quizChat', 'pri'])}`;
}
