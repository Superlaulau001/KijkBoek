// Feature profiel: de tab 'profiel' (je getallen, films, jaren). Sorteren via #psort, wisselen van onderdeel via data-cv.
import { $, stopScroll } from '../../core/dom.js';
import { registerTab } from '../../core/router.js';
import { registerAttrs } from '../../core/actions.js';
import { S, render } from '../../core/shell.js';
import { addTexts } from '../../core/i18n/index.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import './style.css';
import { viewRatings } from './screen.js';
import { beginStand } from './logic.js';

addTexts('nl', nl, 'profiel'); addTexts('en', en, 'profiel');
registerTab({ id: 'profiel', view: viewRatings, reset: beginStand, thuis: () => S.cv !== 'films' && !!(S.cv = 'films'), order: 50 });
registerAttrs({
  cv(b, e, v) { if (S.cv !== v) { S.cv = v; render(); stopScroll($('#scroller'), 0) } }
});
document.addEventListener('change', e => { if (e.target.id === 'psort') { S.sort = e.target.value; render() } });
