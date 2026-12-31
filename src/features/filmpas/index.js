// Je filmpas: aanmelden. Wat er op de kaart staat: logic.js; hoe hij op je account komt: maken.js; hoe hij eruitziet: ui/pas.js.
import { opOnline, opVoorgrond } from '../../core/levensloop.js';
import { opRustigMoment } from '../../core/rust.js';
import { bijWachten } from '../../core/wachten.js';
import { onBackupImport } from '../dev/logic.js';
import { uitBackup } from './logic.js';
import { maakAf, pasWacht } from './maken.js';

onBackupImport(data => { if (data?.overMij) uitBackup(data.overMij).catch(e => console.warn('De kleur van je pas uit de backup mislukt:', e)) });

// Kwam je pas nog niet op je account (geen internet, of je sloot de app)? Dan gaat het vanzelf verder. Log je uit terwijl alleen 'Alleen vrienden' nog niet gelukt is,
// dan zegt de app dat eerst: anders zag iedereen je films, terwijl jij iets anders koos.
const verder = () => maakAf();
opRustigMoment(verder); opOnline(verder); opVoorgrond(verder);
bijWachten({ tel: () => (pasWacht()?.gemaakt ? 1 : 0), stuur: verder });
