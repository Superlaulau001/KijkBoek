// Dev-onderdelen: regel en knoppen in Instellingen, herinnering op Start.
import { flags } from '../../flags.js';
import { fmtDate, iso } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { lastBackup, backupHerinnering } from './logic.js';

export function backupRij() {
  const last = lastBackup();
  return `<div class="kv"><span>${t('dev.laatsteBackup')}</span><b>${last ? fmtDate(iso(new Date(last))) : t('dev.nogNooit')}</b></div>`;
}

export const backupKnoppen = () => `<div class="acts"><button class="btn pri" data-act="export">${t('dev.maken')}</button><button class="btn" data-act="import">${t('dev.terugzetten')}</button></div>
  <p class="small">${t('dev.uitleg')}</p>`;

/** Melding op Start als je backup oud is ('' als hij niet nodig is). */
export function backupNotice() {
  if (!flags.devBackup) return '';
  const h = backupHerinnering(); if (!h) return '';
  const txt = h.dagen ? t('dev.oud', { n: h.dagen }) : t('dev.nooit');
  return `<div class="notice"><span>${txt}</span><button data-act="export">${t('dev.maken')}</button></div>`;
}
