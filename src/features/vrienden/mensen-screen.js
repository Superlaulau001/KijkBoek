// Twee kleine vensters voor echte vrienden: iemands code invullen ('vriendCode') en wie je blokkeerde ('geblokkeerden', vanuit
// Instellingen). Alleen tekenen; de knoppen staan in echt-actions.js.
import { openScherm } from '../../ui/scherm.js';
import { esc } from '../../core/format.js';
import { $ } from '../../core/dom.js';
import { t } from '../../core/i18n/index.js';
import { openSheet } from '../../core/sheets.js';
import { button } from '../../ui/button.js';
import { avatar } from '../../ui/avatar.js';
import { leesCode, toonCode } from '../../core/gedeeld/naam.js';
import { blokStand, laadBlok } from './echt-logic.js';
import { standHtml, laadFout } from './stand.js';

const tk = (k, v) => t('vrienden.echt.' + k, v);

/** Een code is 9 tekens lang (ABCD-EFGH), maar het hele bericht waar hij in staat moet er ook in passen. */
const PLAK_MAX = 500;
/** desc: {code, fout, bezig} */
export function drawVriendCode(desc) {
  openSheet(`<h3 class="mq">${tk('code.titel')}</h3><div class="sub">${tk('code.uitleg')}</div>
  <label class="lab" for="vr-code">${tk('code.label')}</label>
  <input class="field" id="vr-code" value="${esc(desc.code || '')}" maxlength="${PLAK_MAX}" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="ABCD-EFGH">
  <p class="poort-fout" role="alert"${desc.fout ? '' : ' hidden'}>${desc.fout ? tk('fout.' + desc.fout) : ''}</p>
  <div class="acts">${button({ label: tk('code.stuur'), act: 'vriendCodeStuur', variant: 'pri', attrs: desc.bezig ? { disabled: 'disabled' } : {} })}</div>`);
}
export const codeWaarde = () => $('#vr-code')?.value ?? '';
/** Na plakken: staat er meer dan een code, dan alleen de code die erin staat. Zo zie je wat je verstuurt. */
export function zetCode(veld) { const c = leesCode(veld.value); if (veld.value.trim().length > toonCode(c).length && c.length === 8) veld.value = toonCode(c) }

const blokRij = p => `<li class="nrij">${avatar(p.weergavenaam, p.gebruikersnaam, { maat: 46 })}<span><b>${esc(p.weergavenaam)}</b><small>@${esc(p.gebruikersnaam)}</small></span><button class="ndoe" data-vr-deblok="${esc(p.gebruikersnaam)}">${tk('deblokkeren')}</button></li>`;
/** herteken: het venster opnieuw tekenen als de lijst binnen is. */
export function drawGeblokkeerden(desc, herteken) {
  if (!desc.geladen) { desc.geladen = true; laadBlok(herteken) }
  const s = blokStand();
  const inhoud = s.stand === 'laden' ? `<p class="small" role="status">${tk('blok.laden')}</p>` : s.stand === 'fout' ? standHtml(s, laadFout, 'blokOpnieuw')
    : s.lijst.length ? `<ul class="nlijst">${s.lijst.map(blokRij).join('')}</ul>` : `<p class="small">${tk('blok.leeg')}</p>`;
  openScherm({ titel: tk('blok.kop') }, `<p class="small">${tk('blok.uitleg')}</p>${inhoud}`, { smal: true });
}
/** Knop in Instellingen (onder 'Profiel'). */
export const blokInstellingen = () => `<div class="acts">${button({ label: tk('blok.knop'), act: 'geblokkeerden' })}</div>`;
