// Account: de inlogpoort (eigen laag #poort over de hele app, niet weg te vegen) en het stuk in Instellingen.
// Alleen tekenen; wat de knoppen doen staat in logic.js.
import { sectieKop } from '../../ui/balk.js';
import { APP_NAME, CONTACT } from '../../app.config.js';
import { dispatch } from '../../core/actions.js';
import { $, focusKnop } from '../../core/dom.js';
import { esc } from '../../core/format.js';
import { magRondkijken } from '../../core/bezoek.js';
import { t, lang } from '../../core/i18n/index.js';
import { bovenlaag } from '../../core/sheets.js';
import { button } from '../../ui/button.js';
import { doeTekst, zetDoe, zetKlaar } from '../../ui/doeknop.js';
import { watLoopt, bezigAttrs } from '../instellingen/logic.js';
import { welkomHtml } from '../welkom/screen.js';
import { tekenMaken, vraagVan, zetMakenBezig } from './maken-screen.js';
import { P, inMaken, MIN_WACHTWOORD, MAX_WACHTWOORD, ingelogd, nietVerstuurd, waaromWacht, geweigerd, nogOphalen, opTestproject, bestandKlaar } from './logic.js';

const veld = (naam, type, auto, extra = '') =>
  `<label class="lab" for="p-${naam}">${t('account.veld.' + naam)}</label><input class="field" id="p-${naam}" name="${naam}" type="${type}" autocomplete="${auto}" ${extra}>`;
const emailVeld = () => veld('email', 'email', 'username', `inputmode="email" autocapitalize="off" spellcheck="false" value="${esc(P.email)}"`);
const codeVeld = () => veld('code', 'text', 'one-time-code', 'inputmode="numeric" pattern="[0-9]*" maxlength="10"');
const naar = (scherm, tekst) => `<button type="button" class="linkbtn" data-poort="${scherm}">${tekst}</button>`;
// de hoofdknop (die ook vertelt wat er loopt: account.doet), met direct daaronder de plek voor een fout of melding
const KNOP = { inloggen: 'inloggen', registreren: 'maken', code: 'bevestigen', vergeten: 'stuurCode', nieuw: 'opslaan' };
const knop = scherm => `<button type="submit" class="btn pri doe" id="p-knop">${doeTekst(t('account.' + KNOP[scherm]))}</button>
    <p class="poort-fout" id="p-fout" role="alert" hidden></p><p class="poort-melding" id="p-melding" role="status" hidden></p>`;
/** Op de website kun je ook verder zonder account (core/bezoek.js). Zonder P.basis deed je dat al. */
const zonder = () => (magRondkijken() ? `<p class="poort-zonder"><button type="button" class="linkbtn" data-act="rondkijken">${t(P.basis ? 'bezoek.rondkijken' : 'bezoek.verder')}</button></p>` : '');

const SCHERM = {
  inloggen: () => `${emailVeld()}${veld('wachtwoord', 'password', 'current-password')}
    ${knop('inloggen')}
    <div class="poort-links">${naar('vergeten', t('account.vergeten'))}</div>
    <p class="poort-wissel">${t('account.nogGeen')} ${naar('registreren', t('account.maken'))}</p>${zonder()}`,
  registreren: () => `${emailVeld()}${veld('wachtwoord', 'password', 'new-password', `minlength="${MIN_WACHTWOORD}"`)}
    <p class="small">${t('account.wachtwoordEis', { n: MIN_WACHTWOORD })}</p>
    <label class="poort-vink"><input type="checkbox" name="leeftijd16"><span>${t('account.leeftijd16')}</span></label>
    <p class="small">${t('account.privacy', { link: `<button type="button" class="linkbtn" data-act="poortPrivacy">${t('account.privacyLink')}</button>` })}</p>
    ${knop('registreren')}
    <p class="poort-wissel">${t('account.alWel')} ${naar('inloggen', t('account.inloggen'))}</p>${zonder()}`,
  code: () => `<p class="poort-uitleg">${t('account.codeGestuurd', { email: `<b>${esc(P.email)}</b>` })}</p>
    <p class="small">${t('account.codeAlAccount')}</p>${codeVeld()}
    ${P.wachtwoord ? '' : `${veld('wachtwoord', 'password', 'new-password', `minlength="${MIN_WACHTWOORD}"`)}<p class="small">${t('account.codeWachtwoord')}</p>`}
    ${knop('code')}
    <div class="poort-links"><button type="button" class="linkbtn" data-act="poortOpnieuw">${t('account.opnieuw')}</button>${naar('inloggen', t('account.anderAdres'))}</div>`,
  vergeten: () => `<p class="poort-uitleg">${t('account.vergetenUitleg')}</p>${emailVeld()}
    ${knop('vergeten')}
    <div class="poort-links">${naar('inloggen', t('account.terug'))}</div>`,
  nieuw: () => `${P.codeGoed ? `<p class="poort-uitleg">${t('account.codeGoed')}</p>` : `<p class="poort-uitleg">${t('account.codeGestuurd', { email: `<b>${esc(P.email)}</b>` })}</p>${codeVeld()}`}
    ${veld('wachtwoord', 'password', 'new-password', `minlength="${MIN_WACHTWOORD}"`)}
    <p class="small">${t('account.wachtwoordEis', { n: MIN_WACHTWOORD })}</p>
    ${knop('nieuw')}
    <div class="poort-links">${P.codeGoed ? '' : `<button type="button" class="linkbtn" data-act="poortOpnieuw">${t('account.opnieuw')}</button>`}${naar('inloggen', t('account.terug'))}</div>`
};

/** De poort tekenen (of opnieuw, bij een ander scherm). */
export function tekenPoort() {
  const el = $('#poort'), welkom = P.scherm === 'welkom', maken = inMaken(); el.hidden = false; P.open = true; el.classList.toggle('metpas', maken);
  bovenlaag(true, 'poort');   // de app erachter is er even niet, ook niet voor VoiceOver en het toetsenbord
  // voor VoiceOver heet het venster net als het scherm dat erin staat
  el.setAttribute('aria-label', maken ? vraagVan() : t(welkom ? 'welkom.label' : P.scherm === 'bezig' ? 'account.loopt.' + P.loopt : 'account.kop.' + P.scherm)); el.scrollTop = 0;
  if (maken) return tekenMaken(el);
  if (welkom) { el.innerHTML = welkomHtml(); return }
  if (P.scherm === 'bezig') { el.innerHTML = `<div class="poort-kaart"><h1 class="mq">${esc(APP_NAME)}</h1><p class="poort-uitleg" role="status">${t('account.loopt.' + P.loopt)}</p></div>`; return }
  el.innerHTML = `<form class="poort-kaart" id="p-form" novalidate>
    <h1 class="mq">${P.basis === 'inloggen' ? esc(APP_NAME) : `<button type="button" ${P.basis ? 'data-poort="welkom"' : 'data-act="rondkijken"'}>${esc(APP_NAME)}</button>`}</h1>
    <h2>${t('account.kop.' + P.scherm)}</h2>
    ${P.scherm === 'inloggen' ? `<p class="poort-uitleg">${t('account.waarom')}</p>` : ''}
    ${SCHERM[P.scherm]()}
  </form>`;
  const eerste = el.querySelector(P.email && P.scherm !== 'registreren' ? 'input:not([name=email])' : 'input');
  if (eerste && !matchMedia('(pointer:coarse)').matches) eerste.focus();   // op de telefoon geen toetsenbord ongevraagd
}

/** Het privacybeleid of de voorwaarden binnen de app, over alles heen (in de iOS-app opent een link naar privacy.html geen Safari: dat adres
 *  bestaat alleen in de app). Vanaf de poort en vanuit Instellingen. */
export function toonPagina(pagina, naam) {
  if ($('.poort-privacy')) return;
  const terug = focusKnop();
  document.body.insertAdjacentHTML('beforeend', `<div class="poort-privacy" role="dialog" aria-modal="false" aria-label="${esc(naam)}">
    <div class="poort-privacy-balk">${button({ label: t('account.sluiten'), act: 'poortPrivacyDicht' })}</div>
    <iframe src="/${pagina}.html?lang=${lang() === 'en' ? 'en' : 'nl'}" title="${esc(naam)}"></iframe></div>`);
  $('.poort-privacy').__terug = terug; bovenlaag(true, 'privacy', sluitPrivacy); $('#poort').inert = true;
  if (terug) $('.poort-privacy button').focus();
  // sta je met de focus in de pagina zelf, dan komt Escape niet bij de app aan
  const kader = $('.poort-privacy iframe'); kader.addEventListener('load', () => kader.contentWindow.addEventListener('keydown', e => { if (e.key === 'Escape') dispatch('poortPrivacyDicht') }));
}
/** → true als het open stond. */
export function sluitPrivacy() {
  const el = $('.poort-privacy'); if (!el) return false;
  el.remove(); bovenlaag(false, 'privacy'); $('#poort').inert = false; el.__terug?.focus({ preventScroll: true }); return true;
}
/** Onder 'Over Fillem' in Instellingen: het privacybeleid, de voorwaarden en ons adres moeten ook na het inloggen te vinden zijn (regels van Apple). Dezelfde
 *  drie als onderaan de welkomstpagina, ook voor wie rondkijkt zonder account. */
export const paginaRegel = () => `<p class="bzlinks"><button type="button" data-act="poortPrivacy">${t('welkom.privacy')}</button> <button type="button" data-act="poortVoorwaarden">${t('welkom.voorwaarden')}</button> <a href="mailto:${CONTACT}">${CONTACT}</a></p>`;

export function sluitPoort() { const el = $('#poort'); el.hidden = true; el.innerHTML = ''; P.open = false; bovenlaag(false, 'poort') }

/** Wat er in het formulier staat. */
export function formulier() {
  const f = $('#p-form'); if (!f) return {};
  const v = {}; f.querySelectorAll('input[name]').forEach(i => { v[i.name] = i.type === 'checkbox' ? i.checked : i.value });
  return v;
}

/** Fout of melding tonen zonder opnieuw te tekenen (dan blijft wat je typte staan). soort null = weg. */
export function zetFout(soort) { zet('#p-fout', soort && t('account.fout.' + soort, { n: soort === 'lang' ? MAX_WACHTWOORD : MIN_WACHTWOORD })); if (soort) zet('#p-melding', null) }
export function zetMelding(tekst) { zet('#p-melding', tekst); if (tekst) zet('#p-fout', null) }
function zet(sel, tekst) {
  const e = $(sel), vv = window.visualViewport; if (!e) return;
  e.hidden = !tekst; e.textContent = tekst || '';
  // Komt de regel achter het toetsenbord of onder de rand terecht, dan lijkt het of er niets gebeurt: toetsenbord dicht en de regel in beeld.
  if (!tekst || e.getBoundingClientRect().bottom <= (vv ? vv.offsetTop + vv.height : innerHeight)) return;
  if (matchMedia('(pointer:coarse)').matches) document.activeElement?.blur();
  e.scrollIntoView({ block: 'nearest' });
}

/** Er loopt een verzoek: de hoofdknop doet het even niet. vertel = het is zijn eigen verzoek, dus hij zegt wat er gebeurt ('Even inloggen…'); anders wordt hij doffer. */
export function zetBezig(aan, vertel) {
  P.bezig = aan; const k = $('#p-knop'); if (!k) return;
  k.disabled = aan; k.setAttribute('aria-busy', aan); k.classList.toggle('bezig', aan && !vertel);
  if (vertel && inMaken()) zetMakenBezig(aan); else if (vertel) zetDoe(k, t(aan ? 'account.doet.' + P.scherm : 'account.' + KNOP[P.scherm]), aan ? 'bezig' : 'rust');
}
/** Je bent binnen: de knop zegt het nog net, en dan gaat de poort weg. */
export const zetBinnen = () => zetKlaar($('#p-knop'), t('account.binnen'));

/** Wijzigingen die de server blijvend weigert: uitleg en weggooien (tweede tik = zeker). */
function geweigerdHtml(desc) {
  const g = geweigerd(); if (!g) return '';
  const zeker = desc && desc.geweigerdBevestig;
  return `<p class="small poort-let">${t('account.geweigerd', { n: g })}</p>
  <div class="acts">${button({ label: t(zeker ? 'account.geweigerdBevestig' : 'account.geweigerdWeg', { n: g }), act: 'geweigerdWeg', variant: zeker ? 'dng' : '' })}</div>`;
}

/** Een knop die even kan duren: 'Bezig…' erop zolang hij loopt, en de andere wachten zolang. */
const knopMet = (wat, act, label, variant = '') => `<div class="acts">${button({ label: watLoopt() === wat ? t('account.loopt.' + wat) : label, act, variant, attrs: bezigAttrs(wat) })}</div>`;

/** Wat je kwijt bent als je nu uitlogt. Ligt het niet aan het internet, dan staat erbij waaraan wel. */
export function uitWaarschuwing(n) {
  const waarom = waaromWacht(); return t(waarom ? 'account.uitWaarschuwingOm' : 'account.uitWaarschuwing', { n, waarom });
}
/** Wat Instellingen over de sync laat zien. Verandert dat terwijl het open staat, dan tekent index.js opnieuw. */
export const syncStand = () => nietVerstuurd() + '|' + geweigerd() + '|' + nogOphalen();
/** Instellingen, slot 'acties': wie is ingelogd, hoe staat de sync (en wat de server weigert), uitloggen (met een tweede tik als er iets niet verstuurd is). */
export function accountBlok(desc) {
  const a = ingelogd(); if (!a) return '';
  const n = nietVerstuurd(); P.syncStand = syncStand(); if (desc && !n) desc.uitWaarschuwing = 0;   // intussen toch verstuurd: niets meer om voor te waarschuwen
  const w = desc?.uitWaarschuwing && n;
  return `${sectieKop(t('account.blokKop'))}
  <div class="kv"><span>${t('account.ingelogdAls')}</span><b>${esc(a.email)}</b></div>
  ${opTestproject ? `<div class="kv"><span>${t('account.project')}</span><b>${t('account.testproject')}</b></div>` : ''}
  <div class="kv"><span>${t('account.syncKop')}</span><b>${n ? t('account.nietVerstuurd', { n }) : t('account.allesVerstuurd')}</b></div>
  ${geweigerdHtml(desc)}
  ${w ? `<p class="small poort-let">${uitWaarschuwing(w)}</p>` : ''}
  ${knopMet('uitloggen', 'uitloggen', t(w ? 'account.uitTochKnop' : 'account.uitloggen'), w ? 'dng' : '')}
  ${knopMet('downloaden', 'mijnGegevens', t(bestandKlaar() ? 'account.downloadKlaar' : 'account.downloaden'), bestandKlaar() ? 'pri' : '')}
  ${desc && desc.verwijderBevestig ? `<p class="small poort-let">${t('account.verwijderUitleg')}</p>` : ''}
  ${knopMet('verwijderen', 'accountVerwijderen', t(desc && desc.verwijderBevestig ? 'account.verwijderBevestig' : 'account.verwijderen'), 'dng')}`;
}
