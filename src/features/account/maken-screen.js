// Een account maken met je filmpas: drie korte stappen, en dan de code uit je mail. De pas blijft staan en vult zich terwijl je typt; alleen wat eronder staat
// wisselt. Alleen tekenen: of iets klopt weet maken-logic.js, wat je invulde staat in maken-stand.js, en wat de knoppen doen in maken-actions.js.
import { APP_NAME } from '../../app.config.js';
import { CODE_CIJFERS } from '../../core/auth/project.js';
import { $ } from '../../core/dom.js';
import { esc, fmtDate, today } from '../../core/format.js';
import { WEERGAVE_MAX } from '../../core/gedeeld/naam.js';
import { t } from '../../core/i18n/index.js';
import { beginWeer } from '../../core/toetsenbord.js';
import { codeVak } from '../../ui/codevak.js';
import { datumVak } from '../../ui/datumvak.js';
import { doeTekst, onthoudDoe, zetDoe } from '../../ui/doeknop.js';
import { svg } from '../../ui/icon.js';
import { invulVeld, zetGoed, zetVeldNaam } from '../../ui/invulveld.js';
import { kleurKeuze, pas, zetPas } from '../../ui/pas.js';
import { an, mag, naElkaar } from '../../ui/beweeg/basis.js';
import { DUUR, VAART } from '../../ui/beweeg/stappen.js';
import { onthoudPas } from '../../ui/beweeg/pas.js';
import { onthoudKleur, onthoudTeken } from '../../ui/beweeg/teken.js';
import { onthoudWoord, tekenWoorden } from '../../ui/beweeg/woord.js';
import { wieKeuze, zetWieUitleg } from '../filmpas/wie.js';
import { andereNaam, leeftijd, MIN_LEEFTIJD, VELD, welkomOp } from './maken-logic.js';
import { C } from './maken-stand.js';
import { MIN_WACHTWOORD, P } from './logic.js';

const w = (sleutel, extra) => t('account.pas.' + sleutel, extra);
/** Hoe ver de streep bovenaan is. De code hoort nog bij de derde stap. */
const NR = { registreren: 1, geboren: 2, gegevens: 3, code: 3, naam: 3 };
/** Voor een vinger, zonder muis: dan komt het toetsenbord over het scherm. */
export const metVinger = () => matchMedia('(pointer:coarse)').matches;
/** De vraag bovenaan. Zo heet het venster ook voor VoiceOver. */
export const vraagVan = () => w('vraag.' + (P.scherm === 'naam' ? andereNaam(C.fout) : P.scherm));

// ---------- de velden ----------
const linkje = (attr, tekst) => `<button type="button" class="pmlink" ${attr}>${esc(tekst)}</button>`;
const oogKnop = () => `<button type="button" data-act="pasOog" aria-label="${w('toon')}">${svg('oogdicht')}</button>`;
const INVOER = {
  naam: () => ({ waarde: C.naam, attrs: { autocomplete: 'name', autocapitalize: 'words', maxlength: WEERGAVE_MAX } }),
  gebruikersnaam: () => ({ waarde: C.gebruikersnaam, voor: '@', attrs: { autocomplete: 'off', autocapitalize: 'none', autocorrect: 'off' } }),
  email: () => ({ type: 'email', waarde: P.email, leeg: t('account.adresLeeg'), attrs: { inputmode: 'email', autocomplete: 'username', autocapitalize: 'none' } }),
  // wat je al koos zet vulIn() erin: een wachtwoord hoort niet in de html
  wachtwoord: () => ({ type: 'password', leeg: w('leeg.wachtwoord', { n: MIN_WACHTWOORD }), knop: oogKnop(), attrs: { autocomplete: 'new-password', autocapitalize: 'none' } })
};
/** Wat er op de Enter-toets van je telefoon staat. Wat hij doet: volgend in maken-actions.js. */
const TOETS = { gebruikersnaam: 'done', wachtwoord: 'go' };
function veld(naam) {
  const { leeg = w('leeg.' + naam), attrs, ...rest } = INVOER[naam]();
  return invulVeld({ id: 'p-' + naam, naam: w('veld.' + naam), leeg, goed: P.scherm !== 'naam' && VELD[naam].goed(rest.waarde || ''), ...rest, attrs: { name: naam, spellcheck: 'false', enterkeyhint: P.scherm === 'naam' ? 'go' : TOETS[naam] || 'next', ...attrs } });
}
const perDeel = soort => ({ dag: w(soort + '.dag'), maand: w(soort + '.maand'), jaar: w(soort + '.jaar') });

/** Wat er mis is of gelukt is, direct onder de velden waar het over gaat. */
const melding = () => '<p class="pmfout" id="p-fout" role="alert" hidden></p><p class="pmuitleg" id="p-melding" role="status" hidden></p>';
/** Is de app intussen opnieuw geopend, dan is je wachtwoord er niet meer. Dat vragen we dan nog een keer. */
const code = () => `${codeVak({ id: 'p-code', naam: w('veld.code'), aantal: CODE_CIJFERS, attrs: { name: 'code' } })}
  ${P.wachtwoord ? '' : `${veld('wachtwoord')}<p class="pmuitleg">${t('account.codeWachtwoord')}</p>`}${melding()}
  <div class="ivlinks"><button type="button" data-act="poortOpnieuw"><span>${t('account.opnieuw')}</span></button><button type="button" data-poort="gegevens">${t('account.anderAdres')}</button></div>`;

/** Per scherm: de velden, wat er klein onder de vraag staat, en wat er vlak boven de knop staat. */
const STAP = {
  registreren: { velden: () => veld('naam') + veld('gebruikersnaam') + kleurKeuze(C.kleur) + melding(), onder: () => `<p class="pmwissel">${t('account.alWel')} ${linkje('data-poort="inloggen"', t('account.inloggen'))}</p>` },
  geboren: { uitleg: () => w('uitleg.geboren'), velden: () => datumVak({ id: 'p-', naam: perDeel('veld'), leeg: perDeel('leeg'), waarde: C }) + melding() + wieKeuze('p-wie', C.openbaar) },
  gegevens: { uitleg: () => w('uitleg.gegevens'), velden: () => veld('email') + veld('wachtwoord') + melding(),
    onder: () => `<p class="pmklein">${w('akkoord', { voorwaarden: linkje('data-act="poortVoorwaarden"', w('voorwaarden')), privacy: linkje('data-act="poortPrivacy"', t('account.privacyLink')) })}</p>` },
  code: { uitleg: () => t('account.codeNaar', { email: esc(P.email) }), velden: code, onder: () => `<p class="pmklein">${w('geenMail', { inloggen: linkje('data-poort="inloggen"', w('logIn')) })}</p>` },
  naam: { uitleg: () => w('uitleg.naam'), velden: () => veld(andereNaam(C.fout)) + melding(), onder: () => `<p class="pmwissel">${linkje('data-act="pasLater"', w('later'))}</p>` }
};

// ---------- het scherm ----------
const KNOP = { registreren: ['pas.volgende'], geboren: ['pas.volgende'], gegevens: ['maken', 'doet.registreren'], code: ['wijzig.verder', 'doet.code'], naam: ['wijzig.opslaan', 'wijzig.opslaanBezig'] };
const jong = () => P.scherm === 'geboren' && leeftijd() === 'jong';
/** Wat er op de hoofdknop staat. bezig = er is een verzoek onderweg. */
export const knopTekst = bezig => t('account.' + (jong() ? 'pas.totDan' : KNOP[P.scherm][bezig ? 1 : 0]));
const stapHtml = () => {
  const { uitleg, velden, onder } = STAP[P.scherm];
  return `<div class="pmin" data-los><h1 id="p-vraag" tabindex="-1">${esc(vraagVan())}</h1>${uitleg ? `<p class="pmuitleg">${uitleg()}</p>` : ''}
    <div class="pmvelden" role="group" aria-labelledby="p-vraag">${velden()}</div><div class="pmruimte"></div>${onder ? onder() : ''}<button type="submit" class="btn pri doe${jong() ? ' grijs' : ''}" id="p-knop">${doeTekst(knopTekst())}</button></div>`;
};
const kopHtml = () => `<header class="pmkop"><button type="button" class="pmterug" data-act="pasTerug" aria-label="${w('terug')}">${svg('back', 2.2)}</button>
  <div class="pmstreep" role="progressbar" aria-label="${w('ver')}" aria-valuemin="1" aria-valuemax="3"><i></i></div></header>`;
/** De streep loopt door naar de stap waar je nu bent. */
function zetStreep(form) {
  const vak = form.querySelector('.pmstreep'), i = vak.firstElementChild, n = NR[P.scherm], was = i.offsetWidth; vak.setAttribute('aria-valuenow', n); vak.setAttribute('aria-valuetext', w('stap', { n }));
  if (!i.style.getPropertyValue('--n')) return i.style.setProperty('--n', n);
  i.style.setProperty('--n', n); if (was !== i.offsetWidth && mag()) an(i, [{ transform: `scaleX(${was / i.offsetWidth})` }, { transform: 'scaleX(1)' }], DUUR.streep, { vaart: VAART.sterk });
}
/** Wat niet in de html hoort, of meteen al iets te zeggen heeft. */
function vulIn(stap) {
  const ww = stap.querySelector('#p-wachtwoord'); if (ww && P.scherm === 'gegevens') { ww.value = P.wachtwoord; zetGoed(ww, VELD.wachtwoord.goed(ww.value)) }
  if (P.scherm === 'naam') zetMist(andereNaam(C.fout), { k: { 'naam-bezet': 'bezet', weergavenaam: 'naamNiet' }[C.fout] || 'magNiet' }, true);
  toonLeeftijd();
}
const KOMT = [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'translateY(0)' }];
/** De hoofdknop kan van woord en van kleur veranderen ('Tot dan' is grijs). */
function onthoudKnop(k) { const kleur = onthoudKleur(k), woord = onthoudDoe(k); return nieuw => { woord(nieuw); kleur(nieuw) } }
/** Wat er na de vraag binnenkomt, van boven naar beneden. De regel boven de knop en de knop staan er meteen: daar zit je duim. */
const komt = stap => naElkaar([...stap.querySelectorAll(':scope > .pmuitleg, .pmvelden > :not([hidden])')], KOMT, { stap: 55, duur: DUUR.film, vaart: VAART.uit });

/** Dit scherm tekenen. Stond er al een stap van de pas, dan blijven de pas en de streep staan. typte = je was aan het typen: dan blijft het toetsenbord open. */
export function tekenMaken(el) {
  const typte = !!document.activeElement?.matches?.('#poort input'), form = el.querySelector('.pmaak'), oud = form?.querySelector('.pmin'), y = form?.querySelector('.pmrol').scrollTop ?? 0; let vraag, knop;
  if (oud) {
    vraag = onthoudWoord(oud.querySelector('h1')); knop = onthoudKnop(oud.querySelector('#p-knop')); oud.insertAdjacentHTML('afterend', stapHtml()); oud.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
  } else el.innerHTML = `<form class="pmaak" id="p-form" novalidate>${kopHtml()}<div class="pmrol"><div class="pmpas">${pas({ naam: C.naam, gebruikersnaam: C.gebruikersnaam, kleur: C.kleur, open: C.openbaar, sinds: today(), alleenBeeld: true })}</div>${stapHtml()}</div></form>`;
  const f = $('#p-form'), stap = f.querySelector('.pmin:last-child'); f.classList.remove('bezig'); f.classList.toggle('vast', P.scherm === 'naam'); vulIn(stap); zetStreep(f);
  // eerst de focus naar het nieuwe veld en dan pas het oude weg: anders klapt het toetsenbord even dicht
  const open = [...stap.querySelectorAll('input')], veld = open.find(i => !i.value) || open[0], daar = veld && (typte || !metVinger()) ? veld : stap.querySelector('h1');
  daar.focus({ preventScroll: true }); if (P.scherm === 'naam' && daar === veld) veld.setSelectionRange(veld.value.length, veld.value.length);
  oud?.remove(); beginWeer(f.querySelector('.pmrol'), y); vraag?.(stap.querySelector('h1')); knop?.(stap.querySelector('#p-knop')); komt(stap);
}

/** Vóór 'Je pas is klaar' (features/filmpas/klaar.js): wat er van deze stap blijft staan of overgaat. Elk is een functie die straks het nieuwe element krijgt. */
export const onthoudStap = () => ({ pas: onthoudPas($('#poort .pas')), vraag: onthoudWoord($('#p-vraag')), knop: onthoudDoe($('#p-knop')) });

// ---------- bijwerken terwijl je typt of kiest ----------
/** Wat er op de pas staat: {naam, gebruikersnaam, kleur, open}, alleen wat er verandert. */
export const zetOpPas = wat => zetPas($('#poort .pas'), wat);
/** Wat er in dit veld nog mist (zie VELD in maken-logic.js) komt in de plaats van zijn naam. Niets = weer gewoon de naam. fout = je wilde al verder. */
export function zetMist(naam, mist, fout = false) { zetVeldNaam($('#p-' + naam), w('veld.' + naam), mist ? w('mist.' + mist.k, { n: mist.n, naam: C.gebruikersnaam }) : '', fout) }
/** Klopt je datum (nog)? Ben je te jong, dan staat er wanneer je welkom bent, en stopt het hier. */
export function toonLeeftijd() {
  if (P.scherm !== 'geboren') return; const l = leeftijd(), fout = $('#p-fout'), k = $('#p-knop'), te = l === 'jong';
  fout.textContent = te ? w('jong', { app: APP_NAME, n: MIN_LEEFTIJD, d: fmtDate(welkomOp()) }) : l === 'fout' ? t('account.fout.datum') : ''; fout.hidden = !fout.textContent;
  if (k.classList.contains('grijs') === te) return;
  const erna = onthoudKnop(k); k.classList.toggle('grijs', te); k.innerHTML = doeTekst(knopTekst()); erna(k);
}
export function zetWie() { zetWieUitleg('p-wie', C.openbaar); zetOpPas({ open: C.openbaar }) }
/** Je wachtwoord laten zien, of juist weer niet. */
export function wisselOog(knop) {
  const veld = $('#p-wachtwoord'), toon = veld.type === 'password', erna = onthoudTeken(knop); veld.type = toon ? 'text' : 'password';
  knop.innerHTML = svg(toon ? 'oog' : 'oogdicht'); knop.setAttribute('aria-label', w(toon ? 'verberg' : 'toon')); erna(knop);
}
/** 'Stuur opnieuw' zegt even dat het gelukt is. */
export function zetOpnieuw(gestuurd) { const e = $('#poort [data-act="poortOpnieuw"] span'); if (e) tekenWoorden(() => [e], () => { e.textContent = t(gestuurd ? 'account.wijzig.opnieuwGestuurd' : 'account.opnieuw') }) }
/** De hoofdknop vertelt wat er loopt, en terug kan zolang even niet. */
export function zetMakenBezig(aan) { $('#p-form').classList.toggle('bezig', aan); return zetDoe($('#p-knop'), knopTekst(aan), aan ? 'bezig' : 'rust') }
