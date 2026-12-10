// Schermen van Instellingen: 'Gegevens' en 'Mijn diensten'.
import { APP_NAME, VERSION } from '../../app.config.js';
import { flags } from '../../flags.js';
import { $ } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { t } from '../../core/i18n/index.js';
import { IMG } from '../../core/tmdb/images.js';
import { openSheet, refreshSheet } from '../../core/sheets.js';
import { toast } from '../../core/toast.js';
import { metAccount, overzicht, isPersisted, tmdbStatus, mijnDienstNamen, settingsParts, dienstKeuzes, laadDiensten, taalKeuzes, toestelTaal, regioKeuzes } from './logic.js';

const kv = (label, waarde, attr = '') => `<div class="kv"><span>${label}</span><b${attr}>${waarde}</b></div>`;
const link = (href, tekst) => `<a class="linkbtn" style="margin:0" href="${href}" target="_blank" rel="noopener">${tekst}</a>`;

function tmdbBlok() {
  const st = tmdbStatus();
  if (st === 'uit') return `<p class="small" style="margin-top:0">${t('instellingen.tmdbUit')}</p>`;
  const namen = mijnDienstNamen() ?? t('instellingen.nietGekozen');
  return kv(t('instellingen.tmdb'), st === 'fout' ? t('instellingen.tmdbFout') : t('instellingen.tmdbOk'))
    + `<button class="kv" style="width:100%;text-align:left" data-act="services"><span>${t('instellingen.mijnDiensten')}</span><b style="max-width:60%;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(namen)} ›</b></button>`;
}

export function drawSettings(desc) {
  const o = overzicht();
  openSheet(`<h3 class="mq">${t('instellingen.titel')}</h3><div class="sub">${t('instellingen.sub')}</div>
  <div style="margin-top:14px">
  ${kv(t('instellingen.filmsMetCijfer'), o.rated)}
  ${kv(t('instellingen.kijkbeurten'), o.logs)}
  ${kv(t('instellingen.opKijklijst'), o.watch)}
  ${kv(t('instellingen.lijsten'), o.lijsten)}
  ${settingsParts('rijen', desc)}
  ${kv(t('instellingen.opslag'), o.reserve ? t('instellingen.opslagReserve') : t('instellingen.opslagToestel'), ' id="pers"')}
  ${kv(t('instellingen.scherm'), o.scherm, ' style="font-weight:500;font-size:13px"')}
  </div>
  ${settingsParts('acties', desc)}
  <label class="lab">${t('instellingen.taalKop')}</label>
  <div class="seg" style="margin-top:0">${taalKeuzes().map(o => `<button class="${o.aan ? 'on' : ''}" data-taal="${o.k}" aria-pressed="${o.aan}">${o.k === 'auto' ? t('instellingen.taalAuto') : t('instellingen.taalNaam.' + o.k)}</button>`).join('')}</div>
  <p class="small">${t('instellingen.taalUitleg', { taal: t('instellingen.taalNaam.' + toestelTaal()) })}</p>
  ${flags.regioUS ? `<label class="lab">${t('instellingen.regioKop')}</label>
  <div class="seg" style="margin-top:0">${regioKeuzes().map(o => `<button class="${o.aan ? 'on' : ''}" data-regio="${o.k}" aria-pressed="${o.aan}">${esc(o.naam)}</button>`).join('')}</div>
  <p class="small">${t('instellingen.regioUitleg')}</p>` : ''}
  <label class="lab">${t('instellingen.postersKop')}</label>
  ${tmdbBlok()}
  <label class="lab">${t('instellingen.overKop', { app: APP_NAME })}</label>
  <div class="credit"><img src="icons/tmdb.svg" alt="TMDB" data-weg-bij-fout><p class="small">This application uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.</p></div>
  <p class="small">${t('instellingen.bronnen')}</p>
  ${flags.clips ? `<p class="small">${t('instellingen.youtube', { voorwaarden: link('https://www.youtube.com/t/terms', t('instellingen.ytVoorwaarden')), privacy: link('https://policies.google.com/privacy', t('instellingen.ytPrivacy')) })}</p>` : ''}
  <div class="acts"><button class="btn dng" data-act="wipe">${desc && desc.confirm ? t(metAccount() ? 'instellingen.wissenBevestigAccount' : 'instellingen.wissenBevestig') : t('instellingen.wissen')}</button></div>
  ${metAccount() ? `<p class="small">${t('instellingen.wissenAccountUitleg')}</p>` : ''}
  <p class="small">${t('instellingen.versie', { app: APP_NAME, v: VERSION })}</p>`);
  isPersisted().then(p => { const e = $('#pers'); if (e && p) e.textContent = t('instellingen.opslagBeschermd') });
}

export function drawServices() {
  const st = laadDiensten({ klaar: refreshSheet, fout: () => toast(t('instellingen.dienstenMislukt')) });
  const lijst = dienstKeuzes();
  const leeg = st === 'uit' ? t('instellingen.tmdbUit') : st === 'offline' ? t('instellingen.dienstenOffline') : t('instellingen.dienstenLaden');
  openSheet(`<h3 class="mq">${t('instellingen.dienstenTitel')}</h3><div class="sub">${t('instellingen.dienstenSub')}</div>
  ${lijst.length ? `<div class="svcgrid">${lijst.map(p => `<button class="svc${p.aan ? ' on' : ''}" data-svc="${p.id}"><img src="${IMG}w92${p.logo}" alt="">${esc(p.naam)}</button>`).join('')}</div>` : `<p class="small">${leeg}</p>`}
  <div class="acts"><button class="btn pri" data-act="back">${t('instellingen.klaar')}</button></div>`);
}
