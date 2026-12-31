// Zoeken naar vrienden, onder de knop Vrienden (waar.js). Nog niets getypt: wie jou vroeg, wie jij vroeg, en iemand toevoegen met een code.
// Typ je, dan eerst je eigen vrienden, en vanaf drie letters ook andere mensen, met een knop om ze te vragen. Alleen tekenen: wie er zijn weet bron().
import { S } from '../../core/shell.js';
import { t } from '../../core/i18n/index.js';
import { bron } from '../vrienden/bron.js';
import { codeRijen, mensen, mensRij, metKnop, verstuurdHtml } from '../vrienden/mensrij.js';
import { geenProfiel, laadFout, standHtml } from '../vrienden/stand.js';
import { verzoekenHtml } from '../chat/lijst-screen.js';
import { zoekMensen } from '../chat/gesprek-logic.js';
import { melding } from './melding.js';

const tw = k => t('zoeken.waar.' + k), zin = tekst => `<p class="nleeg">${tekst}</p>`;
const code = () => `<div class="ndoen">${codeRijen()}</div>`;

/** Er is getypt. → {html, bezig, zeg} */
function gevonden(q) {
  const eigen = zoekMensen(bron().vrienden().lijst, q), z = bron().anderen(), n = eigen.length + z.lijst.length, bezig = z.stand === 'bezig';
  const jouw = mensen(t('vrienden.echt.jeVrienden'), eigen, mensRij);
  if (z.stand === 'leeg' || z.stand === 'kort') return { html: jouw + zin(tw('meer')), zeg: eigen.length ? t('zoeken.gevonden', { n }) : tw('meer') };
  if (z.stand === 'fout') { const vol = z.fout === 'te-veel-gezocht', zeg = laadFout(z.fout); return { html: jouw + melding(zeg, !vol && 'zoekopnieuw') + (vol ? code() : ''), zeg } }   // nog eens proberen helpt vandaag niet, een code wel
  const ander = mensen(t('chat.andereMensen'), z.lijst, metKnop);
  if (bezig) return { html: jouw + (ander || (jouw ? '' : zin(t('vrienden.echt.zoek.bezig')))), bezig };   // het balkje in het veld loopt ook
  if (n) return { html: jouw + ander, zeg: t('zoeken.gevonden', { n }) };
  const niemand = t('vrienden.echt.zoek.geen');
  return { html: `<div class="zniets"><p>${niemand}<br><span>${tw('hoe')}</span></p></div>${code()}`, zeg: niemand };
}

/** Wat er onder het veld komt. → {html, bezig: er wordt nog gezocht, zeg: voor VoiceOver} */
export function vriendenUit() {
  const s = bron().toegang(), q = S.q.trim();
  if (s.stand === 'geen-profiel') return { html: geenProfiel() };
  if (s.stand !== 'ok') return { html: standHtml(s, laadFout, 'vriendenOpnieuw') };
  const uit = q ? gevonden(q) : { html: verzoekenHtml() + verstuurdHtml() + code() + zin(tw('begin')) };
  return { zeg: '', ...uit, html: `<div class="zmensen">${uit.html}${bron().voorbeeld ? `<p class="vvoorbeeld">${t('vrienden.voorbeeld')}</p>` : ''}</div>` };
}
