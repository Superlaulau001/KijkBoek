// Feature bezoek (alleen de website, flags.zonderAccount): rondkijken zonder account. Of er iemand rondkijkt weet core/bezoek.js; hier staat wat je dan
// ziet: de vraag na een tik op iets waar een account voor nodig is, de uitleg op Vrienden en Profiel, en de weg naar inloggen.
import './style.css';
import { registerSheet, opAccountNodig } from '../../core/router.js';
import { bewaakAccount, registerAttrs } from '../../core/actions.js';
import { show, back, topS } from '../../core/sheets.js';
import { isBezoeker } from '../../core/bezoek.js';
import { naarPoort } from '../../core/sessie.js';
import { addTexts } from '../../core/i18n/index.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { drawVraag, drawVenster, tekenPagina } from './screen.js';

addTexts('nl', nl, 'bezoek'); addTexts('en', en, 'bezoek');
registerSheet('accountNodig', drawVraag);
// een knop: de vraag. Een tab of een venster (via een link): de uitleg op die plek zelf
bewaakAccount(wat => { if (!isBezoeker()) return false; show({ k: 'accountNodig', wat, over: true }); return true });
opAccountNodig((wat, soort) => (!isBezoeker() ? null : soort === 'tab' ? m => tekenPagina(m, wat) : () => drawVenster(wat)));
// de vraag gaat eerst weg: kom je terug zonder in te loggen, dan sta je weer bij de film
registerAttrs({ naarPoort(b, e, scherm) { if (topS()?.k === 'accountNodig') back(); naarPoort(scherm) } });
