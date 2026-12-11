// Feature profiel: de tab 'profiel' (je getallen, films, jaren). Sorteren en wisselen via data-sort / data-cv.
import { $, stopScroll } from '../../core/dom.js';
import { registerTab } from '../../core/router.js';
import { registerAttrs } from '../../core/actions.js';
import { S, render } from '../../core/shell.js';
import { addTexts } from '../../core/i18n/index.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { viewRatings } from './screen.js';
import { beginStand } from './logic.js';

addTexts('nl', nl, 'profiel'); addTexts('en', en, 'profiel');
registerTab({ id: 'profiel', view: viewRatings, reset: beginStand, order: 50 });
registerAttrs({
  sort(b, e, v) { S.sort = v; render() },
  cv(b, e, v) { if (S.cv !== v) { S.cv = v; render(); stopScroll($('#scroller'), 0) } }
});
