// Persoon openen (vanaf elke data-person-knop of route 'persoon') en het hartje.
import { registerActions, registerAttrs } from '../../core/actions.js';
import { show, topS, keepTop, refreshSheet } from '../../core/sheets.js';
import { S, render } from '../../core/shell.js';
import { toast } from '../../core/toast.js';
import { t } from '../../core/i18n/index.js';
import { zodraLos } from '../../core/vinger.js';
import { genavigeerd } from '../../core/router.js';
import { opOnline, opVoorgrond } from '../../core/levensloop.js';
import { likeToggle, loadCredits, naamVan, laadNaam } from './logic.js';

const binnen = () => zodraLos(refreshSheet);
/** Open het persoonsscherm en laad op de achtergrond de andere films. ph = zijn foto, als de plek waar je vandaan komt die al had (een zoekresultaat). */
export function openPerson(id, name, ph = '') { show({ k: 'person', id, name, ph }); loadCredits(id, binnen) }
/** De naam erbij zoeken als die nog ontbreekt (het scherm ging open via een link). */
const naamErbij = desc => { if (!desc.name && !desc.onbekend) laadNaam(desc, () => zodraLos(() => { if (topS() === desc) keepTop(); genavigeerd() })) };
/** Weer internet, terug in de app, of 'Opnieuw': alles van dit scherm wat er nog niet is. */
function nogEens() { const d = topS(); if (d?.k !== 'person') return; naamErbij(d); loadCredits(d.id, binnen) }
opOnline(nogEens); opVoorgrond(nogEens);
/** Het persoonsscherm bij een id uit een adres (tekst), of null. De naam staat niet in het adres: die zoeken we erbij. */
export function persoonVan(id) {
  if (!/^\d{1,9}$/.test(id)) return null;
  const desc = { k: 'person', id: +id, name: naamVan(+id) };
  loadCredits(desc.id, binnen); naamErbij(desc);
  return desc;
}

registerAttrs({ person: (b, e, v) => openPerson(+v, b.dataset.pname || '', b.dataset.pfoto) });
registerActions({
  popnieuw: nogEens,
  plike() {
    const d = topS(); if (!d || d.k !== 'person') return;
    const on = likeToggle(d); keepTop(); if (S.tab === 'profiel') render(false);
    toast(on ? t('persoon.likeAan', { naam: d.name }) : t('persoon.likeUit'));
  }
}, { account: { plike: 'favoriet' } });
