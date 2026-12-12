// Feature snel raten: swipe door bekende films (knopje #tsnel rechtsboven op Start, eigen laag #swipe).
import { addTexts } from '../../core/i18n/index.js';
import { $ } from '../../core/dom.js';
import { S, onRender } from '../../core/shell.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { onBackupImport } from '../dev/logic.js';
import { importNee, tmdbOn } from './logic.js';
import './actions.js';

addTexts('nl', nl, 'snelraten'); addTexts('en', en, 'snelraten');
// het knopje naast de titel: alleen op Start, en alleen als er filmgegevens zijn (zonder TMDB geen films om te raten)
onRender(() => { $('#tsnel').hidden = S.tab !== 'zoek' || !tmdbOn() });
onBackupImport(data => { if (data && !Array.isArray(data)) importNee(data.swipeNee) });
