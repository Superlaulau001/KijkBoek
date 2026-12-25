// De filmquiz in je agenda, voor de website: die kan geen meldingen klaarzetten. Een los bestand (.ics) dat elke agenda kan lezen. Rekenwerk.
// Let op: wordt de quiz verzet, dan verandert je agenda niet mee.
import { APP_NAME } from '../../app.config.js';
import { fmtKlok, lang, t } from '../../core/i18n/index.js';
import { quizNaam } from './genres.js';
import { weekInBeeld } from './pagina.js';

const MIN = 60_000;
const utc = ms => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, '');
const veilig = s => String(s).replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
/** Een regel mag hooguit 75 bytes zijn; wat langer is gaat verder op de volgende regel, na een spatie. */
export function vouw(regel) {
  const uit = ['']; let n = 0;
  for (const teken of regel) {
    const b = new TextEncoder().encode(teken).length;
    if (n + b > 75) { uit.push(' '); n = 1 }
    uit[uit.length - 1] += teken; n += b;
  }
  return uit.join('\r\n');
}

/** Wat er in je agenda hoort: doe je mee, dan de quiz; anders de volgende keer dat jij je kunt opgeven (won je net, dan is dat een week later). b = beeldVan()
 *  (logic.js). knop: hoe de knop heet waarmee je hem opslaat; gaat de pagina zelf over een andere quiz, dan staat er dat het de volgende keer is. → null als er
 *  niets komt */
export function afspraakVan(b) {
  if (b.stand !== 'ok') return null;
  const q = b.q, v = b.opnieuw;
  if (b.mee && ['open', 'wacht'].includes(b.fase)) {
    return { knop: 'agendaQuiz', id: q.id + '-quiz', begin: q.startOp, eind: q.startOp + 5 * MIN, titel: quizNaam(q.genre), uitleg: t('quiz.agenda.quiz') };
  }
  if (!v) return null;
  const knop = v === weekInBeeld(b) ? 'agendaOpgeven' : 'agendaVolgende', uitleg = t('quiz.agenda.opgevenUitleg', { k: fmtKlok(v.dichtOp) });
  return { knop, id: v.id + '-opgeven', begin: v.openOp, eind: v.openOp + 15 * MIN, titel: t('quiz.agenda.opgeven'), uitleg };
}

/** De inhoud van het bestand. Tijden in UTC, dus het klopt in elke tijdzone. Je agenda waarschuwt een dag en een kwartier van tevoren. */
export function agendaTekst({ id, begin, eind, titel, uitleg }, { nu = Date.now(), adres = '' } = {}) {
  const alarm = wanneer => ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + veilig(titel), 'TRIGGER:' + wanneer, 'END:VALARM'];
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${APP_NAME}//${t('quiz.naam')}//${lang().toUpperCase()}`, 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT', 'UID:' + id, 'DTSTAMP:' + utc(nu), 'DTSTART:' + utc(begin), 'DTEND:' + utc(eind), 'SUMMARY:' + veilig(titel), 'DESCRIPTION:' + veilig(uitleg), ...(adres ? ['URL:' + adres] : []),
    ...alarm('-P1D'), ...alarm('-PT15M'), 'END:VEVENT', 'END:VCALENDAR'].map(vouw).join('\r\n') + '\r\n';
}
