// Het oude scherm van Instellingen, 'Gegevens' (flags.instellingenLijst uit), en 'Mijn diensten'. Het nieuwe: lijst-screen.js.
import { sectieKop } from '../../ui/balk.js';
import { openScherm } from '../../ui/scherm.js';
import { button } from '../../ui/button.js';
import { APP_NAME, VERSION } from '../../app.config.js';
import { flags } from '../../flags.js';
import { $ } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { isBezoeker } from '../../core/bezoek.js';
import { IMG } from '../../core/tmdb/images.js';
import { refreshSheet, keepTop } from '../../core/sheets.js';
import { zodraLos } from '../../core/vinger.js';
import { metAccount, overzicht, isPersisted, tmdbStatus, mijnDienstNamen, settingsParts, dienstKeuzes, laadDiensten, taalKeuzes, toestelTaal, regioKeuzes, watLoopt, bezigAttrs } from './logic.js';

export const kv = (label, waarde, attr = '') => `<div class="kv"><span>${label}</span><b${attr}>${waarde}</b></div>`;
const link = (href, tekst) => `<a class="linkbtn" style="margin:0" href="${href}" target="_blank" rel="noopener">${tekst}</a>`;

function tmdbBlok() {
  const st = tmdbStatus();
  if (st === 'uit') return `<p class="small" style="margin-top:0">${t('instellingen.tmdbUit')}</p>`;
  const namen = mijnDienstNamen(), lang = namen == null ? '' : 'max-width:60%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';   // een rij namen kappen we af, 'Nog niet gekozen' niet
  return kv(t('instellingen.tmdb'), st === 'fout' ? t('instellingen.tmdbFout') : t('instellingen.tmdbOk'))
    + `<button class="kv" style="width:100%;text-align:left" data-act="services"><span>${t('instellingen.mijnDiensten')}</span><b style="${lang}text-align:right">${esc(namen ?? t('instellingen.nietGekozen'))} ›</b></button>`;
}


let getoond = '';   // wat er nu staat: de aantallen en je diensten
const watErStaat = () => JSON.stringify([overzicht(), mijnDienstNamen()]);
/** Er kwamen nieuwe gegevens (een import is klaar, films van een ander toestel, posters). Alleen opnieuw tekenen als er iets anders moet staan. */
export const verversInstellingen = () => { if (watErStaat() !== getoond) keepTop() };

/** De regel over YouTube, zolang Clips aan staat (flags.clips). */
export const youtube = klasse => (flags.clips ? `<p class="${klasse}">${t('instellingen.youtube', { voorwaarden: link('https://www.youtube.com/t/terms', t('instellingen.ytVoorwaarden')), privacy: link('https://policies.google.com/privacy', t('instellingen.ytPrivacy')) })}</p>` : '');

const aantallen = o => kv(t('instellingen.filmsMetCijfer'), o.rated) + kv(t('instellingen.kijkbeurten'), o.logs) + kv(t('instellingen.opKijklijst'), o.watch) + kv(t('instellingen.lijsten'), o.lijsten);
/** De pagina 'Je films en gegevens'. */
export const gegevens = desc => `<div>${aantallen(overzicht())}</div>${settingsParts('films', desc)}${wissen(desc)}`;
/** Je gegevens, en wat andere features toevoegen (je account, je profiel…). */
function mijnGegevens(desc) {
  const o = overzicht(); getoond = watErStaat();
  return `<p class="small">${t(metAccount() ? 'instellingen.subAccount' : 'instellingen.sub')}</p>
  <div>
  ${aantallen(o)}
  ${settingsParts('rijen', desc)}
  ${kv(t('instellingen.opslag'), o.reserve ? t('instellingen.opslagReserve') : t('instellingen.opslagToestel'), ' id="pers"')}
  ${flags.meten ? kv(t('instellingen.scherm'), o.scherm, ' style="font-weight:500;font-size:var(--tekst-xs)"') : ''}
  </div>
  ${settingsParts('acties', desc)}${settingsParts('beheer', desc)}`;
}
const wisTekst = desc => t('instellingen.' + (watLoopt() === 'wissen' ? 'wissenBezig' : !desc?.confirm ? 'wissen' : metAccount() ? 'wissenBevestigAccount' : 'wissenBevestig'));
const wissen = desc => `<div class="acts">${button({ label: wisTekst(desc), act: 'wipe', variant: 'dng', attrs: bezigAttrs('wissen') })}</div>
  ${metAccount() ? `<p class="small">${t(flags.vrienden ? 'instellingen.wissenAccountVrienden' : 'instellingen.wissenAccountUitleg')}</p>` : ''}`;

export function drawSettings(desc) {
  const gast = isBezoeker(); if (gast) getoond = watErStaat();
  openScherm({ titel: t(gast ? 'profiel.instellingen' : 'instellingen.titel') }, `${gast ? '' : mijnGegevens(desc)}
  ${sectieKop(t('instellingen.taalKop'))}
  <div class="seg keuzerij" style="margin-top:0">${taalKeuzes().map(o => `<button class="${o.aan ? 'on' : ''}" data-taal="${o.k}" aria-pressed="${o.aan}"><span class="ktekst">${o.k === 'auto' ? t('instellingen.taalAuto') : t('instellingen.taalNaam.' + o.k)}</span></button>`).join('')}</div>
  <p class="small">${t('instellingen.taalUitleg', { taal: t('instellingen.taalNaam.' + toestelTaal()) })}</p>
  ${flags.regioUS ? `${sectieKop(t('instellingen.regioKop'))}
  <div class="seg keuzerij" style="margin-top:0">${regioKeuzes().map(o => `<button class="${o.aan ? 'on' : ''}" data-regio="${o.k}" aria-pressed="${o.aan}"><span class="ktekst">${esc(o.naam)}</span></button>`).join('')}</div>
  <p class="small">${t('instellingen.regioUitleg')}</p>` : ''}
  ${gast ? '' : sectieKop(t('instellingen.postersKop')) + tmdbBlok()}
  ${sectieKop(t('instellingen.overKop', { app: APP_NAME }))}
  <div class="credit"><img src="/icons/tmdb.svg" alt="TMDB" data-weg-bij-fout><p class="small">This application uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.</p></div>
  <p class="small">${t('instellingen.bronnen')}</p>
  ${settingsParts('over', desc)}
  ${youtube('small')}
  ${gast ? '' : wissen(desc)}
  <p class="small">${t('instellingen.versie', { app: APP_NAME, v: VERSION })}</p>`, { smal: true });
  isPersisted().then(p => { const e = $('#pers'); if (e && p) e.textContent = t('instellingen.opslagBeschermd') });
}

/** desc: {fout: laden lukte niet (dan vraagt hij pas opnieuw als je op de knop tikt)} */
export function drawServices(desc) {
  const st = desc.fout && !dienstKeuzes().length ? 'mislukt' : laadDiensten({ klaar: () => zodraLos(refreshSheet), fout: () => { desc.fout = true; zodraLos(refreshSheet) } });
  const lijst = dienstKeuzes();
  const leeg = st === 'uit' ? t('instellingen.tmdbUit') : st === 'offline' ? t('instellingen.dienstenOffline') : st === 'mislukt' ? t('instellingen.dienstenMislukt') : t('instellingen.dienstenLaden');
  openScherm({ titel: t('instellingen.dienstenTitel') }, `<p class="small">${t('instellingen.dienstenSub')}</p>
  ${lijst.length ? `<div class="svcgrid">${lijst.map(p => `<button class="svc${p.aan ? ' on' : ''}" data-svc="${p.id}" aria-pressed="${p.aan}"><img src="${IMG}w92${p.logo}" alt="">${esc(p.naam)}</button>`).join('')}</div>` : `<p class="small" role="status">${leeg}</p>${st === 'mislukt' ? `<div class="acts">${button({ label: t('ui.opnieuwProberen'), act: 'dienstenOpnieuw' })}</div>` : ''}`}`, { smal: true });
}
