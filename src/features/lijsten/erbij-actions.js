// Een film typen en erbij zetten (erbij-screen.js). Wie zo'n veld heeft (een lijst, je kijklijst, een lijst die je maakt) zegt met registerErbij wat er dan gebeurt.
import { $ } from '../../core/dom.js';
import { registerAttrs } from '../../core/actions.js';
import { topS } from '../../core/sheets.js';
import { feedback } from '../../core/feedback/index.js';
import { zoekTitel } from '../zoeken/titels.js';

const soorten = new Map();
/** k = het soort venster. teken(desc) = bijwerken terwijl je typt, zet(desc, id) = de film erbij; die tekent zelf. Wat je typte staat in desc.q. */
export const registerErbij = (k, soort) => { soorten.set(k, soort) };
const nu = () => { const d = topS(); return d && soorten.has(d.k) ? [d, soorten.get(d.k)] : [] };

let uitVeld = false;   // je kwam rechtstreeks uit het veld: dan typ je daarna verder. Had je het toetsenbord zelf al weggedaan, dan blijft het weg
document.addEventListener('focusout', e => { if (e.target.id === 'lerbij') uitVeld = !!e.relatedTarget?.closest?.('[data-lerbij]') });
function typ(q) { const [d, soort] = nu(); if (!d) return; d.q = q; zoekTitel(q, () => { if (topS() === d) soort.teken(d) }); soort.teken(d) }
document.addEventListener('input', e => { if (e.target.id === 'lerbij') typ(e.target.value) });
document.addEventListener('keydown', e => { if (e.target.id !== 'lerbij' || e.isComposing) return; if (e.key === 'Enter') e.target.blur(); else if (e.key === 'Escape' && e.target.value) { e.stopPropagation(); typ('') } });
registerAttrs({
  /** De film erbij. Het veld is dan weer leeg en houdt de cursor. */
  lerbij(b, e, v) { const [d, soort] = nu(); if (!d) return; d.q = ''; feedback('lijst-gewijzigd'); soort.zet(d, /^\d+$/.test(v) ? +v : v); if (uitVeld) $('#lerbij')?.focus({ preventScroll: true }); uitVeld = false }
}, { account: 'lijst', perStuk: ['lerbij'] });   // na een tik schuift de volgende film op die plek: een dubbeltik zette er twee bij
