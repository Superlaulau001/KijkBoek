// Een lijst zelf op volgorde zetten en films eruit halen: openen vanuit het menu, loslaten na het slepen, de pijltjestoetsen en het kruisje (rijen-screen.js).
import { $, rolNodig } from '../../core/dom.js';
import { registerActions, registerAttrs } from '../../core/actions.js';
import { show, topS, belowTop } from '../../core/sheets.js';
import { toast } from '../../core/toast.js';
import { t } from '../../core/i18n/index.js';
import { feedback } from '../../core/feedback/index.js';
import { listOf } from './logic.js';
import { beginSlepen, sleep, weg } from './rijen-logic.js';
import { tekenRijen } from './rijen-screen.js';
import { initSlepen } from './rijen-sleep.js';

const desc = () => (topS()?.k === 'lijstRijen' ? topS() : null);
/** De pagina van de lijst eronder begint daarna weer bovenaan: zo zie je je nieuwe volgorde vanaf nummer 1. */
const gewijzigd = () => { feedback('lijst-gewijzigd'); const p = belowTop(); if (p?.k === 'list') Object.assign(p, { sc: 0, gekozen: null }) };
const verzet = (d, van, naar) => { if (sleep(d, van, naar)) gewijzigd(); if (topS() === d) tekenRijen(d) };
initSlepen(verzet);

/** Vanuit het menu van een lijst. zelf = je koos 'Zelf op volgorde slepen'. */
export function naarRijen({ zelf = false } = {}) {
  const { lid } = topS(), L = listOf(lid); if (!L) return; if (!L.items.length) { toast(t('lijsten.leeg')); return }
  if (zelf) beginSlepen(L); show({ k: 'lijstRijen', lid }, { replace: true });
}
registerActions({ lijstRijen: () => naarRijen() }, { account: 'lijst' });
registerAttrs({ lrweg(b, e, v) { const d = desc(); if (!d) return; weg(d, v); gewijzigd(); tekenRijen(d) } }, { account: 'lijst' });

/** Op de greep: met de pijltjes een plek omhoog of omlaag, met Home en End helemaal naar boven of onder. Zo werkt het ook met VoiceOver (omhoog of omlaag vegen) en met een toetsenbord. */
document.addEventListener('keydown', e => {
  const stap = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1, Home: -Infinity, End: Infinity }[e.key], greep = stap && !e.altKey && !e.ctrlKey && !e.metaKey && desc() && e.target.closest?.('[data-lrgreep]'); if (!greep) return;
  e.preventDefault(); const van = +greep.closest('.lrij').dataset.lr; verzet(desc(), van, Math.max(0, van + stap));
  const nu = $(`#panel [data-lrgreep="${CSS.escape(greep.dataset.lrgreep)}"]`), p = $('#panel'); if (nu) p.scrollTop += rolNodig(nu.getBoundingClientRect(), $('#panel .kopbalk').getBoundingClientRect().bottom, p.getBoundingClientRect().bottom);
});
