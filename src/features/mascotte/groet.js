// Groet van het maatje (flags.maatjeGroet), op elk scherm (niet alleen op een lege Start), even bovenaan in beeld:
// - elke keer dat de app volledig opnieuw start (helemaal gesloten en weer geopend);
// - als je terugkomt uit de achtergrond, alleen de eerste keer op een nieuwe dag.
// Beweging verminderen: hij zwaait niet en schuift niet in beeld (stil), de groet zelf blijft.
// Niet als er een sheet of de inlogpoort open staat: dan bij de volgende keer dat de app voorop komt.
import { flags } from '../../flags.js';
import { $ } from '../../core/dom.js';
import { stackSize } from '../../core/sheets.js';
import { opVoorgrond, isVoorgrond } from '../../core/levensloop.js';
import { punt } from '../../core/meting/index.js';
import { magGroeten, gegroet, welkomNodig } from './logic.js';
import { dagGroetHtml } from './screen.js';

const IN_BEELD = 3500;      // ms dat de groet staat
const NA_INTRO = 2600;      // ms na de start: het openingsscherm is dan weg
const WEG = 400;            // ms om uit te faden (gelijk aan --duur-traag + marge)
const stil = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** koud = net opgestart (dan altijd), anders terug uit de achtergrond (dan alleen op een nieuwe dag). */
function probeer(koud) {
  if (!magGroeten(koud) || !isVoorgrond() || stackSize() || !$('#poort')?.hidden) return;
  gegroet(); punt('groet');   // opstartmeting
  const plek = $('#toast')?.parentElement || document.body;
  plek.insertAdjacentHTML('beforeend', dagGroetHtml(stil()));
  const el = plek.lastElementChild;
  setTimeout(() => { el.classList.add('weg'); setTimeout(() => el.remove(), stil() ? 0 : WEG) }, IN_BEELD);
}

/** Eén keer bij het opstarten (features/mascotte/index.js). */
export function startDagGroet() {
  if (!flags.mascotte || !flags.maatjeGroet) return;
  if (welkomNodig()) gegroet();   // allereerste start: het keuzescherm zwaait al (en dat toont groet niet: sheet open)
  setTimeout(() => probeer(true), Math.max(0, NA_INTRO - performance.now()));
  opVoorgrond(() => setTimeout(() => probeer(false), 600));
}
