// De regels van Instellingen die bij niemand anders horen: streamingdiensten, taal, je films en gegevens, over Fillem, en Beheer. De rest melden de onderdelen
// zelf aan (lijst.js). Alleen tekenen: wat een knop doet staat in actions.js.
import { APP_NAME, VERSION } from '../../app.config.js';
import { flags } from '../../flags.js';
import { $ } from '../../core/dom.js';
import { t } from '../../core/i18n/index.js';
import { refreshSheet } from '../../core/sheets.js';
import { zodraLos } from '../../core/vinger.js';
import { button } from '../../ui/button.js';
import { sectieKop } from '../../ui/balk.js';
import { instelLijn, keuzeLijst, vinkRij } from '../../ui/instelrij.js';
import { registerInstelling } from './lijst.js';
import { dienstKeuzes, gekozenDiensten, isPersisted, laadDiensten, overzicht, regioKeuzes, settingsParts, taalKeuzes, tmdbStatus, toestelTaal } from './logic.js';
import { gegevens, kv, youtube } from './screen.js';

const tk = (k, v) => t('instellingen.' + k, v), taalNaam = k => tk('taalNaam.' + k);

/* --- streamingdiensten --- */
/** desc: {fout: laden lukte niet (dan vraagt hij pas opnieuw als je op de knop tikt)} */
function diensten(desc) {
  const st = desc.fout && !dienstKeuzes().length ? 'mislukt' : laadDiensten({ klaar: () => zodraLos(refreshSheet), fout: () => { desc.fout = true; zodraLos(refreshSheet) } });
  const lijst = dienstKeuzes(), leeg = { uit: 'tmdbUit', offline: 'dienstenOffline', mislukt: 'dienstenMislukt' }[st] || 'dienstenLaden';
  return `<p class="iuitleg">${tk('dienstenUitleg')}</p>${lijst.length ? `<div class="irvakken">${lijst.map(p => vinkRij({ naam: p.naam, aan: p.aan, attr: `data-svc="${p.id}"` })).join('')}</div>`
    : `<p class="iuitleg ruim" role="status">${tk(leeg)}</p>${st === 'mislukt' ? `<div class="acts">${button({ label: t('ui.opnieuwProberen'), act: 'dienstenOpnieuw' })}</div>` : ''}`}
    <p class="iklein">${tk('dienstenBron')}</p>`;
}
registerInstelling({
  id: 'diensten', plek: 13, icoon: 'tv', account: 'diensten', naam: () => tk('dienstenKop'), pagina: diensten,
  waarde() { const n = gekozenDiensten(); return n ? tk('aantalDiensten', { n }) : tk('geenDiensten') }
});

/* --- taal --- */
registerInstelling({
  id: 'taal', plek: 14, icoon: 'wereld', naam: () => tk('taalKop'), waarde: () => { const k = taalKeuzes().find(o => o.aan).k; return taalNaam(k === 'auto' ? toestelTaal() : k) },
  pagina: () => keuzeLijst(tk('taalKop'), taalKeuzes().map(o => ({ naam: o.k === 'auto' ? tk('taalAuto') : taalNaam(o.k), onder: o.k === 'auto' ? tk('taalVolgt', { taal: taalNaam(toestelTaal()) }) : '', aan: o.aan, attr: `data-taal="${o.k}"` })))
    + (flags.regioUS ? `${sectieKop(tk('regioKop'))}${keuzeLijst(tk('regioKop'), regioKeuzes().map(o => ({ naam: o.naam, aan: o.aan, attr: `data-regio="${o.k}"` })))}<p class="iklein">${tk('regioUitleg')}</p>` : '')
});

/* --- je films en gegevens --- */
registerInstelling({ id: 'films', plek: 22, icoon: 'affiche', account: 'profiel', naam: () => tk('filmsKop'), waarde: () => tk('aantalFilms', { n: overzicht().gezien }), pagina: gegevens });

/* --- over Fillem --- */
registerInstelling({
  id: 'over', plek: 24, icoon: 'info', naam: () => tk('overKop', { app: APP_NAME }), waarde: () => tk('versieKort', { v: VERSION }),
  pagina: desc => `<img class="itmdb" src="/icons/tmdb.svg" alt="TMDB" width="96" height="41" data-weg-bij-fout>
    <p class="iuitleg">This application uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.</p><p class="iuitleg ruim">${tk('bronJustWatch')}</p>${youtube('iuitleg ruim')}
    ${instelLijn}${settingsParts('over', desc)}<p class="iklein">${tk('versie', { app: APP_NAME, v: VERSION })}</p>`
});

/* --- beheer: alleen voor wie de app maakt --- */
/** Hoe dit toestel ervoor staat. Alleen om te testen (flags.meten). */
function toestel() {
  if (!flags.meten) return '';
  const o = overzicht(), st = tmdbStatus();
  return sectieKop(tk('toestelKop')) + kv(tk('opslag'), tk(o.reserve ? 'opslagReserve' : 'opslagToestel'), ' id="pers"') + kv(tk('scherm'), o.scherm) + kv(tk('tmdb'), tk({ ok: 'tmdbOk', fout: 'tmdbFout', uit: 'tmdbNiet' }[st]));
}
registerInstelling({
  id: 'beheer', plek: 32, icoon: 'schuiven', account: 'profiel', naam: () => tk('beheerKop'), teZien: desc => !!settingsParts('beheer', desc), pagina: desc => settingsParts('beheer', desc) + toestel(),
  na: () => { isPersisted().then(p => { const e = $('#pers'); if (e && p) e.textContent = tk('opslagBeschermd') }) }
});
