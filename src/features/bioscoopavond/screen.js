// De pagina en de speler op het scherm. Wat er moet staan, bepaalt actions.js.
import { APP_NAME } from '../../app.config.js';
import { ZAAL } from '../../core/bioscoop.js';
import { t } from '../../core/i18n/index.js';
import { esc } from '../../core/format.js';
import { ICON, svg } from '../../ui/icon.js';
import { balkRond, naamBalk } from '../../ui/balk.js';
import { button } from '../../ui/button.js';
import { tabbarHtml } from '../../ui/tabbar.js';

// Iconen die alleen de speler heeft. Ze staan hier zodat de app niet verandert door de proef; gaat de speler door, dan horen ze in ui/icon.js.
Object.assign(ICON, {
  pauze: '<path d="M9 6v12M15 6v12"/>',
  speel: '<path d="M8 5.5v13l10.5-6.5z"/>',
  ondertitel: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M6.8 14.8h5.4M15.4 14.8h1.8M6.8 11h1.8M11.8 11h5.4"/>',
  airplay: '<path d="M6 17H4.5A1.5 1.5 0 0 1 3 15.5v-9A1.5 1.5 0 0 1 4.5 5h15A1.5 1.5 0 0 1 21 6.5v9a1.5 1.5 0 0 1-1.5 1.5H18"/><path d="m12 14.5 4.5 5.5h-9z"/>'
});

const T = (sleutel, vars) => t('bioscoopavond.' + sleutel, vars);
const $ = id => document.getElementById(id);
const link = (adres, tekst) => `<a href="${esc(adres)}" target="_blank" rel="noopener">${esc(tekst)}</a>`;

/** Het menu van de app, voor op een groot scherm. Hier zijn het links, want de app is een andere pagina. test/bioscoopavond.test.js vergelijkt dit met de tabs. */
export const MENU = [
  { id: 'zoek', href: '/' }, { id: 'ontdek', href: '/ontdek' }, { id: 'browse', href: '/zoeken' }, { id: 'sociaal', href: '/vrienden' }, { id: 'profiel', href: '/profiel' },
  { id: 'bioscoop', href: ZAAL }
];

/** De knoppen van de speler: pauze, geluid en de tijd, en aan de andere kant ondertitels, tv en volledig scherm. Ook de zaal gebruikt ze (zaal/screen.js). */
export const knoppenLinks = () => `${balkRond('pauze', 'id="b-pauze" data-act="bioPauze"', T('pauze'))}
      ${balkRond('vol', 'id="b-geluid" data-act="bioGeluid"', T('geluidUit'))}
      <span class="btijd" id="b-tijd"></span>`;
export const knoppenRechts = () => `<label class="rond bkeuze" id="b-ondertitels" hidden>${svg('ondertitel', 2)}<select id="b-taal" aria-label="${T('ondertitels')}"></select></label>
      ${balkRond('airplay', 'id="b-tv" data-act="bioTv" hidden', T('opTv'))}
      ${balkRond('expand', 'id="b-vol" data-act="bioVol"', T('volScherm'))}`;
/** Van wie de film is en met welke licentie. Dat moet erbij staan van de maker. */
export const bronHtml = film => T('bron', { van: link(film.site, film.van), licentie: link(film.licentieSite, film.licentie) });
export const wieHtml = film => T('wie', { maker: esc(film.maker), jaar: film.jaar, n: film.minuten });

export const paginaHtml = film => `<nav class="tabs">${tabbarHtml(MENU, 'bioscoop')}</nav>
${naamBalk(APP_NAME)}
<main>
  <div class="bspeler" id="b-speler" role="group" aria-label="${T('speler')}">
    <video id="b-film" data-act="bioBeeld" playsinline preload="none" aria-label="${esc(film.titel)}"></video>
    <div class="bmidden" id="b-midden" role="status"></div>
    <div class="bbalk" data-balk hidden>
      ${knoppenLinks()}
      ${knoppenRechts()}
    </div>
  </div>
  <div class="bover">
    <h1>${esc(film.titel)}</h1>
    <p>${wieHtml(film)}</p>
    <p>${T('over')}</p>
    <p class="bklein">${bronHtml(film)}</p>
    <p class="bklein">${T('proef')}</p>
  </div>
</main>`;

const knop = (label, act, variant) => button({ label: T(label), act, variant });
const MIDDEN = {
  start: () => knop('neemPlaats', 'bioStart', 'pri'),
  einde: () => knop('nogEens', 'bioNogEens'),
  klik: () => knop('startFilm', 'bioStart', 'pri'),
  laden: () => `<p class="bladen">${t('ui.laden')}</p>`,
  offline: () => `<p>${T('offline')}</p>`,
  fout: () => `<p>${T('fout')}</p>${knop('opnieuw', 'bioOpnieuw')}`,
  kanNiet: () => `<p>${T('kanNiet')}</p>`
};

/** Een knop die van icoon wisselt; het label zegt wat er gebeurt als je erop drukt. */
function zetKnop(id, icoon, label) {
  const b = $(id); if (b.dataset.icoon === icoon) return;
  b.dataset.icoon = icoon; b.innerHTML = svg(icoon, 2.4); b.setAttribute('aria-label', T(label));
}

/** stand: { midden, balk, stil, speelt, dempt, vol, tv, minuten }. balk = er is een film om te bedienen; stil = de knoppen zijn weg omdat je alleen kijkt. */
export function toon({ midden, balk, stil, speelt, dempt, vol, tv, minuten }) {
  const m = $('b-midden');
  if (m.dataset.nu !== midden) { m.dataset.nu = midden; m.innerHTML = MIDDEN[midden]?.() ?? '' }
  $('b-speler').classList.toggle('stil', stil);
  for (const deel of document.querySelectorAll('[data-balk]')) deel.hidden = !balk;
  $('b-tv').hidden = !tv;
  zetKnop('b-pauze', speelt ? 'pauze' : 'speel', speelt ? 'pauze' : 'verder');
  zetKnop('b-geluid', dempt ? 'mute' : 'vol', dempt ? 'geluidAan' : 'geluidUit');
  zetKnop('b-vol', vol ? 'shrink' : 'expand', vol ? 'volSchermUit' : 'volScherm');
  const tijd = minuten ? T('nog', { n: minuten }) : ''; if ($('b-tijd').textContent !== tijd) $('b-tijd').textContent = tijd;
}

/** Het menu Ondertitels. lijst = [{sleutel, naam}], keuze = de sleutel die aan staat ('' = geen). Heeft de film er geen, dan is er ook geen knop. */
export function toonOndertitels(lijst, keuze) {
  $('b-ondertitels').hidden = !lijst.length; $('b-ondertitels').classList.toggle('aan', !!keuze);
  $('b-taal').innerHTML = [{ sleutel: '', naam: T('zonder') }, ...lijst].map(o => `<option value="${esc(o.sleutel)}"${o.sleutel === keuze ? ' selected' : ''}>${esc(o.naam)}</option>`).join('');
}
