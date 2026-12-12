// Echte vrienden (fase 2, blok S2): de Vrienden-tab met de vlag aan, en de sheets 'vriend', 'vriendCode' en
// 'geblokkeerden'. Vormgeving bewust eenvoudig: de echte komt in de ontwerpfase. Alleen tekenen; wat de knoppen doen
// staat in index.js.
import { esc } from '../../core/format.js';
import { $, zetHtml } from '../../core/dom.js';
import { t } from '../../core/i18n/index.js';
import { openSheet } from '../../core/sheets.js';
import { button } from '../../ui/button.js';
import { avatar } from '../../ui/avatar.js';
import { tabStand, laadAlsNodig, zoekStand, persoon, sindsDatum, blokStand, laadBlok } from './echt-logic.js';

const fout = f => t('vrienden.echt.fout.' + f);
const knop = (label, attr, naam, variant = '') => button({ label: t('vrienden.echt.' + label), variant, attrs: { ['data-' + attr]: naam } });

/** Wie het is: avatar, naam en @gebruikersnaam. Tik = de sheet 'vriend'. */
const wie = p => `<button class="vr-wie" data-vriend="${esc(p.gebruikersnaam)}">${avatar(p.weergavenaam, p.gebruikersnaam)}<span class="vr-namen"><b>${esc(p.weergavenaam)}</b><small>@${esc(p.gebruikersnaam)}</small></span></button>`;
const rij = (p, rechts = '') => `<li class="vr-rij">${wie(p)}${rechts ? `<span class="vr-knoppen">${rechts}</span>` : ''}</li>`;
const lijst = rijen => `<ul class="vr-lijst">${rijen.join('')}</ul>`;
const label = s => `<span class="vr-label">${t('vrienden.echt.status.' + s)}</span>`;

/** Wat er rechts in een zoekresultaat staat, afhankelijk van jullie relatie. */
function zoekRechts(p) {
  if (p.status === 'binnen') return knop('accepteren', 'vr-ja', p.gebruikersnaam, 'pri');
  if (p.status) return label(p.status);
  return knop('vraag', 'vr-vraag', p.gebruikersnaam, 'pri');
}

/** Alleen het stuk onder het zoekveld (los te tekenen, zodat het toetsenbord blijft staan). */
export function zoekUitkomstHtml(z = zoekStand()) {
  if (z.stand === 'leeg') return '';
  if (z.stand === 'ok') return z.lijst.length ? lijst(z.lijst.map(p => rij(p, zoekRechts(p)))) : `<p class="small">${t('vrienden.echt.zoek.geen')}</p>`;
  if (z.stand === 'fout') return `<p class="small">${fout(z.fout)}</p>`;
  return `<p class="small">${t('vrienden.echt.zoek.' + z.stand)}</p>`;
}
export function zetZoekUitkomst(z) { const el = $('#vr-uitkomst'); if (el) zetHtml(el, zoekUitkomstHtml(z)) }

/** De Vrienden-tab met echte vrienden. herteken: de tab opnieuw tekenen als er iets binnenkomt. */
export function viewEcht(m, herteken) {
  laadAlsNodig(herteken);
  const s = tabStand();
  if (s.stand === 'laden') return zetHtml(m, `<p class="small" role="status">${t('vrienden.echt.laden')}</p>`);
  if (s.stand === 'fout') return zetHtml(m, `<p class="small">${fout(s.fout)}</p><div class="acts">${button({ label: t('vrienden.echt.opnieuw'), act: 'vriendenOpnieuw' })}</div>`);
  if (s.stand === 'geen-profiel') return zetHtml(m, `<h2 class="sec">${t('vrienden.echt.geenProfielKop')}</h2><p class="small">${t('vrienden.echt.geenProfiel')}</p>
    <div class="acts">${button({ label: t('vrienden.echt.profielMaken'), act: 'profielMaken', variant: 'pri' })}</div>`);
  const z = zoekStand();
  const melding = s.fout ? `<div class="notice"><span>${fout(s.fout)}</span><button data-act="vriendenOpnieuw">${t('vrienden.echt.opnieuw')}</button></div>` : '';
  const zoeken = `<h2 class="sec">${t('vrienden.echt.toevoegen')}</h2>
    <input class="field" id="vr-zoek" type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"
      placeholder="${esc(t('vrienden.echt.zoekPlaats'))}" aria-label="${esc(t('vrienden.echt.zoekLabel'))}" value="${esc(z.tekst || '')}">
    <div id="vr-uitkomst" aria-live="polite">${zoekUitkomstHtml(z)}</div>
    <div class="vr-twee">${button({ label: t('vrienden.echt.metCode'), act: 'vriendCode' })}${button({ label: t('vrienden.echt.deelCode'), act: 'profielDeel' })}</div>`;
  const binnen = s.binnen.length ? `<h2 class="sec">${t('vrienden.echt.verzoeken')}</h2>` +
    lijst(s.binnen.map(p => rij(p, knop('accepteren', 'vr-ja', p.gebruikersnaam, 'pri') + knop('weigeren', 'vr-nee', p.gebruikersnaam)))) : '';
  const uit = s.verstuurd.length ? `<h2 class="sec">${t('vrienden.echt.verstuurd')}</h2>` +
    lijst(s.verstuurd.map(p => rij(p, knop('intrekken', 'vr-in', p.gebruikersnaam)))) : '';
  const vrienden = `<h2 class="sec">${t('vrienden.echt.jeVrienden')}${s.vrienden.length ? ` <span class="vr-aantal">${s.vrienden.length}</span>` : ''}</h2>` +
    (s.vrienden.length ? lijst(s.vrienden.map(p => rij(p))) : `<p class="small">${t('vrienden.echt.geenVrienden')}</p>`);
  zetHtml(m, melding + binnen + zoeken + uit + vrienden);
}

/** Sheet 'vriend': wie het is, jullie relatie en wat je kunt doen. desc: {naam, bevestig: 'ontvrienden' | 'blokkeren', bezig} */
export function drawVriend(desc) {
  const p = persoon(desc.naam), naam = esc(p.weergavenaam);
  const regel = p.status === 'vrienden' && p.sinds ? t('vrienden.echt.sinds', { datum: sindsDatum(p.sinds) }) : p.status ? t('vrienden.echt.status.' + p.status) : '';
  const uit = desc.bezig ? { disabled: 'disabled' } : {};
  let acties = '';
  if (desc.bevestig === 'blokkeren') {
    acties = `<p class="small">${t('vrienden.echt.blokkerenUitleg', { naam })}</p><div class="acts">${button({ label: t('vrienden.echt.blokkerenJa'), act: 'vriendBlokkeer', variant: 'dng', attrs: uit })}</div>`;
  } else if (desc.bevestig === 'ontvrienden') {
    acties = `<p class="small">${t('vrienden.echt.ontvriendenUitleg', { naam })}</p><div class="acts">${button({ label: t('vrienden.echt.ontvriendenJa'), act: 'vriendOntvriend', variant: 'dng', attrs: uit })}</div>`;
  } else {
    const n = p.gebruikersnaam;
    const hoofd = p.status === 'binnen' ? knop('accepteren', 'vr-ja', n, 'pri') + knop('weigeren', 'vr-nee', n)
      : p.status === 'verstuurd' ? knop('intrekken', 'vr-in', n)
      : p.status === 'vrienden' ? button({ label: t('vrienden.echt.ontvrienden'), act: 'vriendOntvriend' })
      : knop('vraag', 'vr-vraag', n, 'pri');
    acties = `<div class="acts">${hoofd}${button({ label: t('vrienden.echt.blokkeren'), act: 'vriendBlokkeer', variant: 'dng' })}</div>`;
  }
  openSheet(`<div class="chead">${avatar(p.weergavenaam, p.gebruikersnaam)}<div><h3 class="mq">${naam}</h3><div class="sub" style="margin-top:0">@${esc(p.gebruikersnaam)}</div></div></div>
  ${regel ? `<p class="small">${esc(regel)}</p>` : ''}${acties}`);
}

/** Sheet 'vriendCode': iemands code invullen. desc: {code, fout, bezig} */
export function drawVriendCode(desc) {
  openSheet(`<h3 class="mq">${t('vrienden.echt.code.titel')}</h3><div class="sub">${t('vrienden.echt.code.uitleg')}</div>
  <label class="lab" for="vr-code">${t('vrienden.echt.code.label')}</label>
  <input class="field" id="vr-code" value="${esc(desc.code || '')}" maxlength="12" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="ABCD-EFGH">
  <p class="poort-fout" role="alert"${desc.fout ? '' : ' hidden'}>${desc.fout ? fout(desc.fout) : ''}</p>
  <div class="acts">${button({ label: t('vrienden.echt.code.stuur'), act: 'vriendCodeStuur', variant: 'pri', attrs: desc.bezig ? { disabled: 'disabled' } : {} })}</div>`);
}
export const codeWaarde = () => $('#vr-code')?.value ?? '';

/** Sheet 'geblokkeerden' (vanuit Instellingen). herteken: de sheet opnieuw tekenen als de lijst binnen is. */
export function drawGeblokkeerden(desc, herteken) {
  if (!desc.geladen) { desc.geladen = true; laadBlok(herteken) }
  const s = blokStand();
  const inhoud = s.stand === 'laden' ? `<p class="small" role="status">${t('vrienden.echt.blok.laden')}</p>`
    : s.stand === 'fout' ? `<p class="small">${fout(s.fout)}</p>`
    : s.lijst.length ? lijst(s.lijst.map(p => `<li class="vr-rij"><span class="vr-wie">${avatar(p.weergavenaam, p.gebruikersnaam)}<span class="vr-namen"><b>${esc(p.weergavenaam)}</b><small>@${esc(p.gebruikersnaam)}</small></span></span><span class="vr-knoppen">${knop('deblokkeren', 'vr-deblok', p.gebruikersnaam)}</span></li>`))
    : `<p class="small">${t('vrienden.echt.blok.leeg')}</p>`;
  openSheet(`<h3 class="mq">${t('vrienden.echt.blok.kop')}</h3><div class="sub">${t('vrienden.echt.blok.uitleg')}</div>${inhoud}`);
}

/** Knop in Instellingen (onder 'Profiel'). */
export const blokInstellingen = () => `<div class="acts">${button({ label: t('vrienden.echt.blok.knop'), act: 'geblokkeerden' })}</div>`;
