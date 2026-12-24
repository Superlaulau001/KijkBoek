// De quizpagina. (Eerste versie: alleen de tekst, tot de schetsen gekozen zijn.)
import { t } from '../../core/i18n/index.js';
import { esc } from '../../core/format.js';
import { button } from '../../ui/button.js';
import { openScherm } from '../../ui/scherm.js';
import { bron } from './bron.js';
import { beeldVan } from './logic.js';
import { genreOver } from './genres.js';
import { kijkMee } from './leven.js';

export function drawQuiz() {
  kijkMee();
  const b = beeldVan(bron().stand(), bron().nu());
  openScherm({ titel: t('quiz.naam') }, `<p>${esc(b.stand)} ${esc(b.fase || '')}</p><p>${b.doel ? esc(genreOver(b.doel.genre)) : ''}</p>
    ${b.zaal ? button({ label: 'Speel', act: 'quizSpeel' }) : ''}${button({ label: 'Oefen', act: 'quizOefen' })}`, { smal: true });
}
