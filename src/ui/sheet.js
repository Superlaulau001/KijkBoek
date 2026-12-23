// Bovenkant van een sheet: greep om te vegen en (als je dieper zit) een terugknop. Op een groot scherm geen greep, maar een kruisje.
// De greep is een knop: wie niet kan vegen (schakelbediening, stembediening, VoiceOver) kan het venster er ook mee sluiten.
import { svg } from './icon.js';
import { t } from '../core/i18n/index.js';

export const sheetTop = kanTerug => `<button class="grab" data-act="close" aria-label="${t('ui.sluiten')}"></button><button class="vsluit" data-act="close" aria-label="${t('ui.sluiten')}">${svg('x', 2.2)}</button>` + (kanTerug ? `<button class="back" data-act="back">${svg('back', 2.2)}${t('ui.terug')}</button>` : '');
