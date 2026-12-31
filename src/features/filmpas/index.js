// Je filmpas: aanmelden. Wat er op de kaart staat: logic.js; hoe hij eruitziet: ui/pas.js.
import { onBackupImport } from '../dev/logic.js';
import { uitBackup } from './logic.js';

onBackupImport(data => { if (data?.overMij) uitBackup(data.overMij).catch(e => console.warn('De kleur van je pas uit de backup mislukt:', e)) });
