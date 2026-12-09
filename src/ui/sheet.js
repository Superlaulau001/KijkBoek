// Bovenkant van een sheet: greep om te vegen en (als je dieper zit) een terugknop.
import { svg } from './icon.js';
import { t } from '../core/i18n/index.js';

export const sheetTop = kanTerug => '<div class="grab"></div>' + (kanTerug ? `<button class="back" data-act="back">${svg('back', 2.2)}${t('ui.terug')}</button>` : '');
