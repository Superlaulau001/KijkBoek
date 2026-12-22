// Persoon openen (vanaf elke data-person-knop of route 'persoon') en het hartje.
import { registerActions, registerAttrs } from '../../core/actions.js';
import { show, topS, keepTop, refreshSheet } from '../../core/sheets.js';
import { S, render } from '../../core/shell.js';
import { toast } from '../../core/toast.js';
import { t } from '../../core/i18n/index.js';
import { zodraLos } from '../../core/vinger.js';
import { likeToggle, loadCredits } from './logic.js';

const binnen = () => zodraLos(refreshSheet);
/** Open het persoonsscherm en laad op de achtergrond de andere films. */
export function openPerson(id, name) { show({ k: 'person', id, name }); loadCredits(id, binnen) }

registerAttrs({ person: (b, e, v) => openPerson(+v, b.dataset.pname || '') });
registerActions({
  popnieuw() { const d = topS(); if (!d || d.k !== 'person') return; loadCredits(d.id, binnen) },
  plike() {
    const d = topS(); if (!d || d.k !== 'person') return;
    const on = likeToggle(d); keepTop(); if (S.tab === 'profiel') render(false);
    toast(on ? t('persoon.likeAan', { naam: d.name }) : t('persoon.likeUit'));
  }
});
