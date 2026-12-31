// Je filmpas: aanmelden. Wat er op de kaart staat: stand.js en films.js; hoe hij op je account komt: maken.js; hoe hij eruitziet: ui/pas.js. Twee plekken: 'Je pas is
// klaar' na een nieuw account (klaar.js), en daarna de pagina achter je naam in Instellingen (pagina.js).
import './style.css';
import { flags } from '../../flags.js';
import { addTexts } from '../../core/i18n/index.js';
import { opOnline, opVoorgrond } from '../../core/levensloop.js';
import { registerSheet } from '../../core/router.js';
import { opRustigMoment } from '../../core/rust.js';
import { keepTop, registerSheetRefresh } from '../../core/sheets.js';
import { bijWachten } from '../../core/wachten.js';
import { onBackupImport } from '../dev/logic.js';
import { registerInstelling } from '../instellingen/lijst.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import './actions.js';
import { drawPasFilm, zetKeuze } from './films-screen.js';
import { drawPasKlaar } from './klaar.js';
import { uitBackup } from './logic.js';
import { maakAf, pasWacht } from './maken.js';
import { pasRegel } from './pagina.js';

addTexts('nl', nl, 'filmpas'); addTexts('en', en, 'filmpas');
if (flags.filmpas) {
  registerInstelling(pasRegel);
  registerSheet('pasKlaar', drawPasKlaar); registerSheetRefresh('pasKlaar', keepTop);   // geen eigen adres: je ziet hem één keer
  registerSheet('pasFilm', drawPasFilm); registerSheetRefresh('pasFilm', zetKeuze);
}
onBackupImport(data => { if (data?.overMij) uitBackup(data.overMij).catch(e => console.warn('De kleur van je pas uit de backup mislukt:', e)) });

// Kwam je pas nog niet op je account (geen internet, of je sloot de app)? Dan gaat het vanzelf verder. Log je uit terwijl alleen 'Alleen vrienden' nog niet gelukt is,
// dan zegt de app dat eerst: anders zag iedereen je films, terwijl jij iets anders koos.
const verder = () => maakAf();
opRustigMoment(verder); opOnline(verder); opVoorgrond(verder);
bijWachten({ tel: () => (pasWacht()?.gemaakt ? 1 : 0), stuur: verder });
