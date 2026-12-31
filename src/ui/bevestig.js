// Een half venster voor iets dat niet terug kan: wat er weggaat, wat er blijft, en pas na een tweede tik gebeurt het (docs/stijl.md). Alleen tekenen: de vraag zelf
// staat in core/actions.js (zeker), en wat de knop doet bij het onderdeel. Opmaak: bevestig.css.
import { esc } from '../core/format.js';
import { t } from '../core/i18n/index.js';
import { button } from './button.js';
import { svg } from './icon.js';
import { instelLink } from './instelrij.js';

const lijstje = (kop, regels, icoon, klasse) => (regels.length ? `<h4 class="bvkop">${esc(kop)}</h4><ul class="bvlijst ${klasse}">${regels.map(r => `<li>${svg(icoon, 2.3)}<span>${esc(r)}</span></li>`).join('')}</ul>` : '');
/**
 * titel = de vraag; weg en blijft = [tekst, …]; uitleg; eerst = html van wat je beter eerst kunt doen (een knop om je gegevens te bewaren).
 * knop = {tekst, act, gevraagd: de vraag staat er al, bezig: wat er nu gebeurt, of niets, attrs}. Alles gewone tekst: hier wordt het ge-escaped.
 */
export const bevestigVenster = ({ titel, weg, blijft = [], uitleg, eerst = '', knop }) => `<div class="bevestig"><h3 class="mq">${esc(titel)}</h3>
  ${lijstje(t('ui.gaatWeg'), weg, 'x', 'weg')}${lijstje(t('ui.blijft'), blijft, 'check', 'blijft')}
  <p class="bvuitleg">${esc(uitleg)}</p>
  ${eerst}${button({ label: knop.bezig || (knop.gevraagd ? t('ui.tikNog') : knop.tekst), act: knop.act, variant: knop.gevraagd || knop.bezig ? 'dng vol' : 'dng', attrs: knop.attrs })}
  ${instelLink({ tekst: t('ui.tochNiet'), attr: 'data-act="back"' })}</div>`;
