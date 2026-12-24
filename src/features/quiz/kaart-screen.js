// De kaart van de filmquiz, bovenaan Vrienden, deel Groepen. (Eerste versie: alleen de tekst, tot de schetsen gekozen zijn.)
import { esc } from '../../core/format.js';
import { bron, quizAan } from './bron.js';
import { beeldVan } from './logic.js';
import { quizNaam } from './genres.js';
import { kijkMee } from './leven.js';

/** De kaart, of '' als er geen quiz is. */
export function quizKaart() {
  if (!quizAan()) return '';
  kijkMee();
  const b = beeldVan(bron().stand(), bron().nu()), q = b.q || b.doel;
  return q ? `<button class="qkaart" data-act="quiz">${esc(quizNaam(q.genre))}</button>` : '';
}
