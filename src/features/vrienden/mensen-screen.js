// Voor echte vrienden: het kleine venster om iemands code in te vullen ('vriendCode'), en wie je blokkeerde: op de pagina 'Wie ziet je films' van Instellingen
// (blokRegel), en zonder flags.instellingenLijst in een eigen scherm ('geblokkeerden'). Alleen tekenen; de knoppen staan in echt-actions.js.
import { openScherm } from '../../ui/scherm.js';
import { esc } from '../../core/format.js';
import { $ } from '../../core/dom.js';
import { t } from '../../core/i18n/index.js';
import { openSheet } from '../../core/sheets.js';
import { button } from '../../ui/button.js';
import { instelLijn, instelRij } from '../../ui/instelrij.js';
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

/** Wie je blokkeerde, op de pagina 'Wie ziet je films'. Een tik klapt ze uit (desc.blokOpen). desc.blokNog = de lijst van zonet: wie je net deblokkeerde staat er
 *  nog even in, met 'Mag weer'. */
export function blokRegel(desc, herteken) {
  if (!desc.blokGeladen) { desc.blokGeladen = true; laadBlok(herteken) }
  const s = blokStand(), nu = s.lijst || [], lijst = desc.blokNog || nu, geblokkeerd = p => nu.some(x => x.gebruikersnaam === p.gebruikersnaam), valtTeZien = s.stand === 'fout' || lijst.length;
  const rij = p => `<li>${avatar(p.weergavenaam, p.gebruikersnaam, { maat: 38 })}<span>${esc(p.weergavenaam)}<span class="vo"> @${esc(p.gebruikersnaam)}</span></span>${geblokkeerd(p)
    ? `<button data-vr-deblok="${esc(p.gebruikersnaam)}" aria-label="${tk('blok.deblokkeer', { naam: esc(p.weergavenaam) })}"><span>${tk('deblokkeren')}</span></button>` : `<b data-vr-weer="${esc(p.gebruikersnaam)}"><span>${tk('blok.magWeer')}</span></b>`}</li>`;
  const inhoud = s.stand === 'fout' ? standHtml(s, laadFout, 'blokOpnieuw') : `<ul>${lijst.map(rij).join('')}</ul>`;
  return instelLijn + instelRij({ icoon: 'blok', tekst: tk('blok.knop'), waarde: s.stand !== 'ok' ? '' : lijst.length ? String(lijst.length) : tk('blok.niemand'), pijl: false, soort: valtTeZien ? 'button' : 'div',
    attr: valtTeZien ? `data-act="blokOpen" aria-expanded="${!!desc.blokOpen}"` : '' }) + (valtTeZien ? `<div class="irblok">${inhoud}</div>` : '');
}
