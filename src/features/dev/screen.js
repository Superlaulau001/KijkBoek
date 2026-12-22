// Dev-onderdelen: regel en knoppen in Instellingen.
import { fmtDate, iso } from '../../core/format.js';
import { sectieKop } from '../../ui/balk.js';
import { t } from '../../core/i18n/index.js';
import { lastBackup } from './logic.js';

export function backupRij() {
  const last = lastBackup();
  return `<div class="kv"><span>${t('dev.laatsteBackup')}</span><b>${last ? fmtDate(iso(new Date(last))) : t('dev.nogNooit')}</b></div>`;
}

export const backupKnoppen = () => `${sectieKop(t('dev.kop'))}<div class="acts"><button class="btn" data-act="export">${t('dev.maken')}</button><button class="btn" data-act="import">${t('dev.terugzetten')}</button></div>
  <p class="small">${t('dev.uitleg')}</p>`;
