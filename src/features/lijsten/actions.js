// Lijsten: knoppen in de lijst-sheets en 'Aan lijst toevoegen' (savebar na 'Zet op kijklijst').
import { $ } from '../../core/dom.js';
import { registerActions, registerAttrs, zeker } from '../../core/actions.js';
import { show, back, topS, belowTop, stackSize, keepTop } from '../../core/sheets.js';
import { hideSaveBar } from '../../core/savebar.js';
import { toast } from '../../core/toast.js';
import { t } from '../../core/i18n/index.js';
import { lists, listOf, inList, listToggle, sameName, cleanName, createList, renameList, deleteList } from './logic.js';
import { focusLn } from './screen.js';
import { feedback } from '../../core/feedback/index.js';

/** Boven een venster dat over een pagina ligt (het menu van een film) komt ook dit over die pagina: sluiten brengt je dan terug bij de film. */
const over = () => !!topS()?.over;
/** Lijst kiezen voor film id (geen lijsten → meteen 'Nieuwe lijst'). */
export function openLPick(id) { show({ k: lists().length ? 'lpick' : 'lmake', id, over: over() }) }

function listSave() {
  const desc = topS(), el = $('#ln'); if (!desc || !el) return;
  const name = cleanName(el.value); if (!name) { el.focus(); return }
  if (desc.k === 'list') {
    const L = listOf(desc.lid); if (!L) return;
    if (sameName(name, L)) { toast(t('lijsten.bestaatAl')); return }
    renameList(L, name); feedback('lijst-gewijzigd'); desc.ren = false; el.blur(); keepTop(); return;
  }
  if (sameName(name)) { toast(t('lijsten.bestaatAl')); return }
  const L = createList(name, desc.id); if (!L) return;
  feedback('lijst-gewijzigd');
  el.blur();
  if (desc.id != null) {
    toast(t('lijsten.toegevoegd', { naam: name }));
    if (stackSize() > 1 && belowTop().k === 'lpick') back(); else show({ k: 'lpick', id: desc.id, over: over() }, { replace: true });
  } else { toast(t('lijsten.gemaakt', { naam: name })); show({ k: 'list', lid: L.id }, { replace: true }) }
}

registerAttrs({
  lpick: (b, e, v) => { hideSaveBar(); openLPick(+v || v) },
  list: (b, e, v) => show({ k: 'list', lid: v }),
  ltog(b, e, v) {
    const L = listOf(v), desc = topS(); if (!L || !desc) return; const was = inList(L, desc.id);
    if (listToggle(L, desc.id)) { desc.net = was ? null : L.id; feedback('lijst-gewijzigd'); toast(t(was ? 'lijsten.uitGehaald' : 'lijsten.toegevoegd', { naam: L.name })) } keepTop();
  },
  lrm(b, e, v) { const desc = topS(), L = desc && listOf(desc.lid); if (!L) return; listToggle(L, +v || v); feedback('lijst-gewijzigd'); if (!L.items.length) desc.edit = false; keepTop() }
}, { account: 'lijst' });
registerActions({
  lmake: () => show({ k: 'lmake' }),
  lnew: () => show({ k: 'lmake', id: topS().id, over: over() }),
  lsave: listSave,
  lren() { const d = topS(); d.ren = !d.ren; d.naam = undefined; d.confirm = false; keepTop(); if (d.ren) focusLn() },
  ledit() { const d = topS(); d.edit = !d.edit; d.confirm = false; keepTop() },
  ldel() {
    const d = topS(), L = listOf(d.lid); if (!L) return;
    if (!zeker(d, 'confirm')) { keepTop(); return }
    deleteList(L); feedback('lijst-gewijzigd'); toast(t('lijsten.verwijderd', { naam: L.name })); back();
  }
}, { account: 'lijst' });
// wat je typt onthouden: komen er titels of posters binnen, dan tekent het venster opnieuw
document.addEventListener('input', e => { const d = topS(); if (d && e.target?.id === 'ln') d.naam = e.target.value });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'ln') { e.preventDefault(); listSave() } });
