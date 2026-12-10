// Feature start: de startpagina (tab 'zoek', eerste knop in de tabbalk).
import { registerTab } from '../../core/router.js';
import { S, render } from '../../core/shell.js';
import { addTexts } from '../../core/i18n/index.js';
import { appDay } from '../../core/tijd.js';
import { registerReleaseDate } from '../film/logic.js';
import { backupNotice } from '../dev/screen.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { viewHome, registerHomeCard } from './screen.js';
import { soonDateOf, fetchAll } from './logic.js';

addTexts('nl', nl, 'start'); addTexts('en', en, 'start');
// tekenen, en daarna de planken ophalen die nog ontbreken (fetchAll tekent zelf opnieuw als er iets binnenkomt)
registerTab({ id: 'zoek', view: m => { viewHome(m); fetchAll() }, order: 10 });
registerReleaseDate(soonDateOf);
registerHomeCard(backupNotice, 20);

/* om middernacht (NL) de startpagina opnieuw opbouwen, ook als de app open bleef of uit de slaapstand komt */
let shownDay = appDay();
function dayCheck() { const d = appDay(); if (d !== shownDay) { shownDay = d; S.ver++; render(false) } }
setInterval(dayCheck, 30000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') dayCheck() });
