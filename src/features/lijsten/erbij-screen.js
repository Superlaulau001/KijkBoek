// De films die je kunt kiezen om in een lijst te zetten: een rij per film, met helder wat je typte (erbij-logic.js). Wat een tik doet: erbij-actions.js.
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { phHtml, poster } from '../film/parts.js';
import { gemerkt, metMaker, vondsten } from './erbij-logic.js';

/** Een klein postertje voor in een regel. Heeft de film er geen, of voegde je hem zelf toe: de eerste letter op een vlak. */
export const klein = f => (!f.custom && poster(f.id, 'w154', f.t)) || phHtml(f.t, true);
function rij(id, q) {
  const f = metMaker(id), [voor, raak, na] = gemerkt(f.t, q);
  return `<button class="lvond" data-lerbij="${esc(id)}" aria-label="${esc(t('lijsten.zetErbij', { t: f.t }))}">${klein(f)}<span class="lvt"><b>${esc(voor)}<i>${esc(raak)}</i>${esc(na)}</b>${f.onder ? `<small>${esc(f.onder)}</small>` : ''}</span></button>`;
}
export const vondstRijen = (ids, q = '') => ids.map(id => rij(id, q)).join('');
/** Wat er bij q te kiezen is (hooguit max), of waarom er niets is. */
export function vondstHtml(q, erin, max) { const { ids, oud, zin } = vondsten(q, erin, max); return zin ? `<p class="lvniets" role="status">${t(zin)}</p>` : `<div class="lvonden${oud ? ' verouderd' : ''}">${vondstRijen(ids, q)}</div>` }
/** Het veld waarin je een film typt. */
export const typVeld = tekst => `<input id="lerbij" type="text" placeholder="${tekst}" aria-label="${tekst}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search">`;
