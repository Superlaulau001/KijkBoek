// De voorkant van de website: wat je ziet als je nog niet bent ingelogd (flags.welkom), en hetzelfde blad zonder die knoppen als de noodknop
// aan staat (core/dicht.js). Rechts een vel postzegels, zoals op Start: twee gestempeld met jouw cijfer, één op je kijklijst.
// De films zijn verzonnen en getekend: zonder account laten we niets van TMDB zien.
import { APP_NAME, APP_STORE, CONTACT } from '../../app.config.js';
import { t } from '../../core/i18n/index.js';
import { esc } from '../../core/format.js';
import { magRondkijken } from '../../core/bezoek.js';
import { isNative } from '../../core/platform.js';
import { svg } from '../../ui/icon.js';
import { naamBalk } from '../../ui/balk.js';
import { onderschrift, stempel } from '../start/vel.js';

const beeld = naam => new URL(`./beeld/${naam}.webp`, import.meta.url).href;
/** [tekening, land, jaar, wat ermee is: jouw cijfer, of 'weg' = op je kijklijst]. */
const ZEGELS = [['bus', 'nl', 2026], ['okapi', 'be', 2024, 90], ['radio', 'no', 2023], ['kaas', 'nl', 2026], ['maan', 'dk', 2025], ['walvis', 'fr', 2026],
  ['saturnus', 'de', 2021, 76], ['duif', 'be', 2025, 'weg'], ['goudvis', 'jp', 2026]];
const zegel = ([naam, land, y, wat]) => `<span class="zg ${wat === 'weg' ? 'weg' : wat ? 'gezien' : ''}"><span class="po"><img src="${beeld(naam)}" alt=""></span><span class="zi">${onderschrift({ land: t('welkom.land.' + land), y: String(y) })}${
  wat === 'weg' ? `<span class="zgat">${svg('kijk', 1.9)}<span>${t('welkom.opKijklijst')}</span></span>` : wat ? stempel(wat) : ''}</span></span>`;

const link = (act, tekst) => `<button type="button" class="linkbtn" data-act="${act}">${tekst}</button>`;
const voet = () => `<footer class="wvoet">
    <p>${link('poortPrivacy', t('welkom.privacy'))} ${link('poortVoorwaarden', t('welkom.voorwaarden'))} <a class="linkbtn" href="mailto:${CONTACT}">${CONTACT}</a></p>
    <div class="credit"><img src="/icons/tmdb.svg" alt="TMDB" data-weg-bij-fout><p class="small" lang="en">This application uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.</p></div>
  </footer>`;
const knoppen = () => `<div class="wknoppen"><button type="button" class="btn pri" data-poort="registreren">${t('welkom.maken')}</button>
    <button type="button" class="btn" data-poort="inloggen">${t('welkom.inloggen')}</button></div>
    ${magRondkijken() ? `<p class="wrond">${link('rondkijken', t('bezoek.rondkijken'))}<span>${t('bezoek.welkom')}</span></p>` : ''}
    ${APP_STORE ? `<p class="wstore"><a class="linkbtn" href="${esc(APP_STORE)}">${t('welkom.appStore')}</a></p>` : ''}`;

/** De iOS-app kun je bijwerken; de website haalt zelf de nieuwste. */
const naarStore = store => `<div class="wknoppen"><a class="btn pri" href="${esc(store)}">${t('welkom.naarStore')}</a></div>`;
/** Het hele blad. dicht = de noodknop staat aan (app: in de iOS-app). p-melding: hier komt bijvoorbeeld dat je account is verwijderd (features/account). */
export const welkomHtml = ({ dicht = false, app = isNative(), store = APP_STORE } = {}) => `<div class="welkom">
    ${naamBalk(APP_NAME)}
    <div class="wtekst">
      <h1>${t(dicht ? 'welkom.dichtKop' : 'welkom.kop', { app: APP_NAME })}</h1>
      <p>${t(!dicht ? 'welkom.uitleg' : app ? 'welkom.dichtApp' : 'welkom.dichtUitleg')}</p>
      <p class="poort-melding" id="p-melding" role="status" hidden></p>
      ${!dicht ? knoppen() : app && store ? naarStore(store) : ''}
    </div>
    <div class="wvel" aria-hidden="true"><div class="wvak"><div class="wrij">${ZEGELS.map(zegel).join('')}</div></div></div>
    ${voet()}
  </div>`;

/** De website op een telefoon (core/telefoon.js): alleen een knop naar de App Store. soort 'anders' = geen iPhone, en daar is geen app voor. */
export const telefoonHtml = (soort, { icoon = '/icons/icon-512.png', store = APP_STORE } = {}) => `<div class="wtel">
    <img src="${icoon}" alt="">
    <h1>${t('welkom.kop')}</h1>
    <p>${t(soort === 'iphone' ? 'welkom.telefoon.uitleg' : 'welkom.telefoon.anders')}</p>
    ${soort === 'iphone' ? `<a class="btn pri" href="${esc(store)}">${t('welkom.telefoon.download')}</a>` : ''}
  </div>`;
