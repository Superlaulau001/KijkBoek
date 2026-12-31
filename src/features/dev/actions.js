// Knoppen van dev: backup maken en terugzetten.
import { APP_NAME } from '../../app.config.js';
import { $ } from '../../core/dom.js';
import { registerActions } from '../../core/actions.js';
import { stackSize, topS, drawTop } from '../../core/sheets.js';
import { render } from '../../core/shell.js';
import { wantAllDocs } from '../../core/tmdb/meta.js';
import { shareFile } from '../../core/share.js';
import { toast } from '../../core/toast.js';
import { t } from '../../core/i18n/index.js';
import { backupBlob, backupName, markBackup, importBackup, MAX_BACKUP } from './logic.js';
import { feedback } from '../../core/feedback/index.js';

const settingsBoven = () => stackSize() && topS().k === 'settings';

async function exportBackup() {
  try {
    await shareFile(backupBlob(), backupName(), 'application/json', APP_NAME + ' backup');
    markBackup(); feedback('gelukt'); toast(t('dev.gemaakt'));
  } catch (e) { toast(e && e.name === 'AbortError' ? t('dev.nietBewaard') : t('dev.makenMislukt')) }
  if (settingsBoven()) drawTop();
  render();
}

async function terugzetten(file) {
  // te groot: niet eens inlezen (anders loopt het geheugen vol voordat importBackup het kan weigeren)
  let r;
  try { r = file.size > MAX_BACKUP ? { ok: false, reden: 'teGroot' } : await importBackup(await file.text()) } catch (e) { r = { ok: false, reden: 'mislukt' } }
  if (!r.ok) { feedback('fout'); toast(r.reden === 'geenBackup' ? t('dev.geenBackup', { app: APP_NAME }) : r.reden === 'geenFilms' ? t('dev.geenFilms') : r.reden === 'teGroot' ? t('dev.teGroot') : r.reden === 'eerstOphalen' ? t('dev.eerstOphalen') : t('dev.terugzettenMislukt')); return }
  feedback('gelukt'); toast(t('dev.toegevoegd', { n: r.added }) + (r.updated ? t('dev.bijgewerkt', { n: r.updated }) : '') + (r.lijsten ? t('dev.lijstenTerug', { n: r.lijsten }) : ''));
  wantAllDocs(); render(); if (settingsBoven()) drawTop();
}

/** Alleen aanroepen als flags.devBackup aan staat. */
export function initDevActions() {
  registerActions({
    export: () => exportBackup(),
    import: () => { $('#file').value = ''; $('#file').click() }
  }, { account: 'profiel' });
  $('#file').addEventListener('change', e => { const f = e.target.files && e.target.files[0]; if (f) terugzetten(f) });
}
