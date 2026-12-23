// Persoon openen (vanaf elke data-person-knop of route 'persoon') en het hartje.
import { registerActions, registerAttrs } from '../../core/actions.js';
import { show, topS, keepTop, refreshSheet } from '../../core/sheets.js';
import { S, render } from '../../core/shell.js';
import { toast } from '../../core/toast.js';
import { t } from '../../core/i18n/index.js';
import { zodraLos } from '../../core/vinger.js';
import { genavigeerd } from '../../core/router.js';
import { likeToggle, loadCredits, naamVan, laadNaam } from './logic.js';

const binnen = () => zodraLos(refreshSheet);
/** Open het persoonsscherm en laad op de achtergrond de andere films. */
export function openPerson(id, name) { show({ k: 'person', id, name }); loadCredits(id, binnen) }
/** Het persoonsscherm bij een id uit een adres (tekst), of null. De naam staat niet in het adres: die zoeken we erbij. */
export function persoonVan(id) {
  if (!/^\d{1,9}$/.test(id)) return null;
  const desc = { k: 'person', id: +id, name: naamVan(+id) };
  loadCredits(desc.id, binnen); if (!desc.name) laadNaam(desc, () => zodraLos(() => { if (topS() === desc) keepTop(); genavigeerd() }));
  return desc;
}

registerAttrs({ person: (b, e, v) => openPerson(+v, b.dataset.pname || '') });
registerActions({
  popnieuw() { const d = topS(); if (!d || d.k !== 'person') return; loadCredits(d.id, binnen) },
  plike() {
    const d = topS(); if (!d || d.k !== 'person') return;
    const on = likeToggle(d); keepTop(); if (S.tab === 'profiel') render(false);
    toast(on ? t('persoon.likeAan', { naam: d.name }) : t('persoon.likeUit'));
  }
}, { account: { plike: 'favoriet' } });
