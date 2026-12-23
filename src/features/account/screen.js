// Account: de inlogpoort (eigen laag #poort over de hele app, niet weg te vegen) en het stuk in Instellingen.
// Alleen tekenen; wat de knoppen doen staat in logic.js.
import { sectieKop } from '../../ui/balk.js';
import { APP_NAME } from '../../app.config.js';
import { $, zetAchterPoort } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { magRondkijken } from '../../core/bezoek.js';
import { t, lang } from '../../core/i18n/index.js';
import { button } from '../../ui/button.js';
import { welkomHtml } from '../welkom/screen.js';
import { P, MIN_WACHTWOORD, ingelogd, nietVerstuurd, geweigerd, opTestproject } from './logic.js';

const veld = (naam, type, auto, extra = '') =>
  `<label class="lab" for="p-${naam}">${t('account.veld.' + naam)}</label><input class="field" id="p-${naam}" name="${naam}" type="${type}" autocomplete="${auto}" ${extra}>`;
const emailVeld = () => veld('email', 'email', 'username', `inputmode="email" autocapitalize="off" spellcheck="false" value="${esc(P.email)}"`);
const codeVeld = () => veld('code', 'text', 'one-time-code', 'inputmode="numeric" pattern="[0-9]*" maxlength="10"');
const naar = (scherm, tekst) => `<button type="button" class="linkbtn" data-poort="${scherm}">${tekst}</button>`;
// de hoofdknop, met direct daaronder de plek voor een fout of melding
const knop = tekst => `<button type="submit" class="btn pri" id="p-knop">${esc(tekst)}</button>
    <p class="poort-fout" id="p-fout" role="alert" hidden></p><p class="poort-melding" id="p-melding" role="status" hidden></p>`;
/** Op de website kun je ook verder zonder account (core/bezoek.js). Zonder P.basis deed je dat al. */
const zonder = () => (magRondkijken() ? `<p class="poort-zonder"><button type="button" class="linkbtn" data-act="rondkijken">${t(P.basis ? 'bezoek.rondkijken' : 'bezoek.verder')}</button></p>` : '');

const SCHERM = {
  inloggen: () => `${emailVeld()}${veld('wachtwoord', 'password', 'current-password')}
    ${knop(t('account.inloggen'))}
    <div class="poort-links">${naar('vergeten', t('account.vergeten'))}</div>
    <p class="poort-wissel">${t('account.nogGeen')} ${naar('registreren', t('account.maken'))}</p>${zonder()}`,
  registreren: () => `${emailVeld()}${veld('wachtwoord', 'password', 'new-password', `minlength="${MIN_WACHTWOORD}"`)}
    <p class="small">${t('account.wachtwoordEis', { n: MIN_WACHTWOORD })}</p>
    <label class="poort-vink"><input type="checkbox" name="leeftijd16"><span>${t('account.leeftijd16')}</span></label>
    <p class="small">${t('account.privacy', { link: `<button type="button" class="linkbtn" data-act="poortPrivacy">${t('account.privacyLink')}</button>` })}</p>
    ${knop(t('account.maken'))}
    <p class="poort-wissel">${t('account.alWel')} ${naar('inloggen', t('account.inloggen'))}</p>${zonder()}`,
  code: () => `<p class="poort-uitleg">${t('account.codeGestuurd', { email: `<b>${esc(P.email)}</b>` })}</p>
    <p class="small">${t('account.codeAlAccount')}</p>${codeVeld()}
    ${knop(t('account.bevestigen'))}
    <div class="poort-links"><button type="button" class="linkbtn" data-act="poortOpnieuw">${t('account.opnieuw')}</button>${naar('inloggen', t('account.anderAdres'))}</div>`,
  vergeten: () => `<p class="poort-uitleg">${t('account.vergetenUitleg')}</p>${emailVeld()}
    ${knop(t('account.stuurCode'))}
    <div class="poort-links">${naar('inloggen', t('account.terug'))}</div>`,
  nieuw: () => `${P.codeGoed ? `<p class="poort-uitleg">${t('account.codeGoed')}</p>` : `<p class="poort-uitleg">${t('account.codeGestuurd', { email: `<b>${esc(P.email)}</b>` })}</p>${codeVeld()}`}
    ${veld('wachtwoord', 'password', 'new-password', `minlength="${MIN_WACHTWOORD}"`)}
    <p class="small">${t('account.wachtwoordEis', { n: MIN_WACHTWOORD })}</p>
    ${knop(t('account.opslaan'))}
    <div class="poort-links">${P.codeGoed ? '' : `<button type="button" class="linkbtn" data-act="poortOpnieuw">${t('account.opnieuw')}</button>`}${naar('inloggen', t('account.terug'))}</div>`
};

/** De poort tekenen (of opnieuw, bij een ander scherm). */
export function tekenPoort() {
  const el = $('#poort'), welkom = P.scherm === 'welkom'; el.hidden = false; P.open = true; zetAchterPoort(true);
  el.setAttribute('aria-label', t(welkom ? 'welkom.label' : 'account.poortLabel')); el.scrollTop = 0;
  if (welkom) { el.innerHTML = welkomHtml(); return }
  el.innerHTML = `<form class="poort-kaart" id="p-form" novalidate>
    <h1 class="mq">${P.basis === 'inloggen' ? esc(APP_NAME) : `<button type="button" ${P.basis ? 'data-poort="welkom"' : 'data-act="rondkijken"'}>${esc(APP_NAME)}</button>`}</h1>
    <h2>${t('account.kop.' + P.scherm)}</h2>
    ${P.scherm === 'inloggen' ? `<p class="poort-uitleg">${t('account.waarom')}</p>` : ''}
    ${SCHERM[P.scherm]()}
  </form>`;
  const eerste = el.querySelector(P.email && P.scherm !== 'registreren' ? 'input:not([name=email])' : 'input');
  if (eerste && !matchMedia('(pointer:coarse)').matches) eerste.focus();   // op de telefoon geen toetsenbord ongevraagd
}

/** Het privacybeleid of de voorwaarden binnen de app (in de iOS-app opent een link naar privacy.html geen Safari: dat adres bestaat alleen in de app). */
export function toonPagina(pagina, naam) {
  const el = $('#poort'); if (!el || el.querySelector('.poort-privacy')) return;
  el.insertAdjacentHTML('beforeend', `<div class="poort-privacy" role="dialog" aria-modal="true" aria-label="${esc(naam)}">
    <div class="poort-privacy-balk">${button({ label: t('account.sluiten'), act: 'poortPrivacyDicht' })}</div>
    <iframe src="/${pagina}.html?lang=${lang() === 'en' ? 'en' : 'nl'}" title="${esc(naam)}"></iframe></div>`);
}
export function sluitPrivacy() { $('#poort .poort-privacy')?.remove() }

export function sluitPoort() { const el = $('#poort'); el.hidden = true; el.innerHTML = ''; P.open = false; zetAchterPoort(false) }

/** Wat er in het formulier staat. */
export function formulier() {
  const f = $('#p-form'); if (!f) return {};
  const v = {}; f.querySelectorAll('input[name]').forEach(i => { v[i.name] = i.type === 'checkbox' ? i.checked : i.value });
  return v;
}

/** Fout of melding tonen zonder opnieuw te tekenen (dan blijft wat je typte staan). soort null = weg. */
export function zetFout(soort) { zet('#p-fout', soort && t('account.fout.' + soort, { n: MIN_WACHTWOORD })); if (soort) zet('#p-melding', null) }
export function zetMelding(tekst) { zet('#p-melding', tekst); if (tekst) zet('#p-fout', null) }
function zet(sel, tekst) { const e = $(sel); if (!e) return; e.hidden = !tekst; e.textContent = tekst || '' }

export function zetBezig(aan) {
  P.bezig = aan; const k = $('#p-knop'); if (!k) return;
  k.disabled = aan; k.classList.toggle('bezig', aan); k.setAttribute('aria-busy', aan);
}

/** Wijzigingen die de server blijvend weigert: uitleg en weggooien (tweede tik = zeker). */
function geweigerdHtml(desc) {
  const g = geweigerd(); if (!g) return '';
  const zeker = desc && desc.geweigerdBevestig;
  return `<p class="small poort-let">${t('account.geweigerd', { n: g })}</p>
  <div class="acts">${button({ label: t(zeker ? 'account.geweigerdBevestig' : 'account.geweigerdWeg', { n: g }), act: 'geweigerdWeg', variant: zeker ? 'dng' : '' })}</div>`;
}

/** Instellingen, slot 'acties': wie is ingelogd, hoe staat de sync (en wat de server weigert), uitloggen (met een tweede tik als er iets niet verstuurd is). */
export function accountBlok(desc) {
  const a = ingelogd(); if (!a) return '';
  const n = nietVerstuurd(), w = desc && desc.uitWaarschuwing;
  return `${sectieKop(t('account.blokKop'))}
  <div class="kv"><span>${t('account.ingelogdAls')}</span><b>${esc(a.email)}</b></div>
  ${opTestproject ? `<div class="kv"><span>${t('account.project')}</span><b>${t('account.testproject')}</b></div>` : ''}
  <div class="kv"><span>${t('account.syncKop')}</span><b>${n ? t('account.nietVerstuurd', { n }) : t('account.allesVerstuurd')}</b></div>
  ${geweigerdHtml(desc)}
  ${w ? `<p class="small poort-let">${t('account.uitWaarschuwing', { n: w })}</p>` : ''}
  <div class="acts">${button({ label: w ? t('account.uitTochKnop') : t('account.uitloggen'), act: 'uitloggen', variant: w ? 'dng' : '' })}</div>
  <div class="acts">${button({ label: t('account.downloaden'), act: 'mijnGegevens' })}</div>
  ${desc && desc.verwijderBevestig ? `<p class="small poort-let">${t('account.verwijderUitleg')}</p>` : ''}
  <div class="acts">${button({ label: desc && desc.verwijderBevestig ? t('account.verwijderBevestig') : t('account.verwijderen'), act: 'accountVerwijderen', variant: 'dng' })}</div>`;
}
