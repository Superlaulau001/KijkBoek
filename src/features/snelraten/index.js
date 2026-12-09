// Feature snel raten: swipe door bekende films (knop op Start, eigen laag #swipe).
import { addTexts } from '../../core/i18n/index.js';
import { registerHomeCard } from '../start/screen.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { swipeCta } from './screen.js';
import './actions.js';

addTexts('nl', nl, 'snelraten'); addTexts('en', en, 'snelraten');
registerHomeCard(swipeCta, 10);
