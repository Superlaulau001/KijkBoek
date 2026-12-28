// Lijsten: openen, een nieuwe beginnen, en een film erin zetten of eruit halen (het venster 'In welke lijst?').
import { registerActions, registerAttrs } from '../../core/actions.js';
import { show, topS, keepTop } from '../../core/sheets.js';
import { hideSaveBar } from '../../core/savebar.js';
import { feedback } from '../../core/feedback/index.js';
import { lists, listOf, listToggle } from './logic.js';

/** Boven een venster dat over een pagina ligt (het menu van een film) komt ook dit over die pagina: sluiten brengt je dan terug bij de film. */
const over = () => !!topS()?.over;
/** Lijst kiezen voor film id (nog geen lijsten → meteen een nieuwe). */
export function openLPick(id) { show({ k: lists().length ? 'lpick' : 'lmake', id, over: over() }) }

registerAttrs({
  lpick: (b, e, v) => { hideSaveBar(); openLPick(+v || v) },
  list: (b, e, v) => show({ k: 'list', lid: v }),
  ltog(b, e, v) {
    const L = listOf(v), desc = topS(); if (!L || !desc) return;
    listToggle(L, desc.id); feedback('lijst-gewijzigd'); keepTop();   // geen melding: in de rij zelf staat meteen op welk nummer hij staat
  }
}, { account: 'lijst' });
registerActions({
  lmake: () => show({ k: 'lmake' }),
  lnew: () => show({ k: 'lmake', id: topS().id, over: over() })
}, { account: 'lijst' });
