// Feature start: de startpagina (tab 'zoek', eerste knop in de tabbalk).
import { registerTab } from '../../core/router.js';
import { S, render } from '../../core/shell.js';
import { addTexts } from '../../core/i18n/index.js';
import { appDay, weekNr } from '../../core/tijd.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import './style.css';
import './zegel.css';
import './groot.css';
import './actions.js';
import { viewHome } from './screen.js';
import { haalTop } from './logic.js';
import { haalVel } from './vellen.js';
import { vergeetEerder } from './zegel-logic.js';
import { opVoorgrond } from '../../core/levensloop.js';
import { bijUitloggen } from '../../core/sessie.js';

addTexts('nl', nl, 'start'); addTexts('en', en, 'start');
// tekenen, en daarna ophalen wat er nog ontbreekt (haalTop en haalVel tekenen zelf opnieuw als er iets binnenkomt)
registerTab({ id: 'zoek', view: m => { viewHome(m); haalTop(); haalVel(weekNr()) }, order: 10, adres: { pad: '' } });

/* om middernacht (NL) de startpagina opnieuw opbouwen, ook als de app open bleef of uit de slaapstand komt: op maandag is er een
   nieuwe Top 10 en een nieuw vel */
let shownDay = appDay();
function dayCheck() { const d = appDay(); if (d !== shownDay) { shownDay = d; S.ver++; render(false) } }
setInterval(dayCheck, 30000);
opVoorgrond(dayCheck);
bijUitloggen(vergeetEerder);
