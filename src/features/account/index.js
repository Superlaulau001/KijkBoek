// Feature account (fase 1, flags.accounts): de inlogpoort (#poort) en het stuk 'Account' in Instellingen.
// De sessie zelf (inloggen, sync, uitloggen) staat in core/sessie.js; deze feature is alleen het gezicht ervan.
import './style.css';
import './groot.css';
import { flags } from '../../flags.js';
import { $ } from '../../core/dom.js';
import { registerActions, registerAttrs } from '../../core/actions.js';
import { addTexts, t } from '../../core/i18n/index.js';
import { opPoort, poortDicht } from '../../core/sessie.js';
import { beginBezoek, isBezoeker } from '../../core/bezoek.js';
import { isNative } from '../../core/platform.js';
import { registerLaag, genavigeerd, getTab } from '../../core/router.js';
import { EERSTE_TAB } from '../../core/adressen.js';
import { S, render } from '../../core/shell.js';
import { topS, drawTop, closeSheet } from '../../core/sheets.js';
import { feedback } from '../../core/feedback/index.js';
import { toast } from '../../core/toast.js';
import { shareFile } from '../../core/share.js';
import { APP_NAME } from '../../app.config.js';
import { registerSettingsPart } from '../instellingen/logic.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { P, SCHERMEN, verstuur, stuurOpnieuw, uitloggen, verwijderAccount, gegevensBestand, gooiGeweigerdWeg } from './logic.js';
import { tekenPoort, sluitPoort, formulier, zetFout, zetMelding, zetBezig, accountBlok, toonPagina, sluitPrivacy } from './screen.js';

addTexts('nl', nl, 'account'); addTexts('en', en, 'account');

let bezigUit = false;   // uitloggen, downloaden of verwijderen bezig: niet twee keer tegelijk
function naarScherm(s) { if (SCHERMEN.includes(s)) { P.scherm = s; tekenPoort(); genavigeerd() } }
/** De poort gaat weg: er is iemand ingelogd, of je kijkt rond zonder account. */
function naarApp() { P.scherm = 'inloggen'; sluitPoort(); poortDicht() }
/** Escape, zoals bij een venster (core/sheets.js): het privacybeleid dicht, of terug naar de app als je rondkeek. Typte je iets, dan gaat eerst alleen de cursor eruit. */
function escape(e) {
  if (e.key !== 'Escape' || e.isComposing || !P.open || P.bezig) return;
  e.stopImmediatePropagation();   // anders sluit dezelfde tik ook nog wat eronder ligt
  if ($('#poort .poort-privacy')) { sluitPrivacy(); genavigeerd() }
  else if (!P.basis) { if (e.target.matches?.('#poort .field') && e.target.value) e.target.blur(); else naarApp() }
}

async function opVersturen(e) {
  e.preventDefault();
  if (P.bezig) return;
  zetFout(null); zetBezig(true);
  let r;
  try { r = await verstuur(P.scherm, formulier()) } catch (err) { console.error(err); r = { fout: 'onbekend' } }
  zetBezig(false);
  if (r.herteken) tekenPoort();
  if (r.fout) { feedback('fout'); return zetFout(r.fout) }
  if (r.naar) return naarScherm(r.naar);
  if (!r.klaar) return;
  feedback('ingelogd');
  if (!P.basis) { closeSheet(); render() }   // je keek rond: alles opnieuw, met jouw films. Waar je was zet core/adres.js zo weer neer
  naarApp();
}

if (flags.accounts) {
  // op de website eerst de welkomstpagina (flags.welkom), behalve als je al was ingelogd en alleen je sessie kwijt bent
  opPoort(({ kwijt, scherm } = {}) => {
    P.kwijt = !!kwijt;
    if (scherm) { P.scherm = scherm; P.basis = null; tekenPoort(); return genavigeerd() }   // je kijkt rond: de app blijft eronder staan
    closeSheet(); P.scherm = P.basis = flags.welkom && !isNative() && !kwijt ? 'welkom' : 'inloggen'; tekenPoort();
  });
  // de terugknop van de browser: van 'Account maken' terug naar waar je begon (of naar de app, als je rondkeek), en het privacybeleid dicht
  registerLaag('poort', { poort: true, open: () => P.open && P.scherm !== P.basis, sluit: () => (P.basis ? naarScherm(P.basis) : naarApp()) });
  registerLaag('poort-privacy', { poort: true, open: () => !!$('#poort .poort-privacy'), sluit: sluitPrivacy });
  // Enter/Ga op het toetsenbord en de hoofdknop: allebei een 'submit' van het formulier
  $('#poort').addEventListener('submit', opVersturen);
  document.addEventListener('keydown', escape);
  registerAttrs({ poort: (b, e, v) => naarScherm(v) });
  registerActions({
    /** Verder zonder account: de app in, of terug naar waar je was. */
    rondkijken() {
      const nieuw = !isBezoeker(); beginBezoek();
      if (P.kwijt) return location.reload();   // wat er van je account nog in het geheugen staat, hoort er dan niet meer bij
      if (nieuw) { if (getTab(S.tab)?.account) S.tab = EERSTE_TAB; render() }
      naarApp();
    },
    async poortOpnieuw() {
      const r = await stuurOpnieuw(P.scherm);
      if (r.fout) zetFout(r.fout); else zetMelding(t('account.opnieuwGestuurd'));
    },
    async mijnGegevens() {
      if (bezigUit) return;
      bezigUit = true;
      try {
        const b = await gegevensBestand();
        await shareFile(b.blob, b.naam, 'application/json', APP_NAME);
        toast(t(b.volledig ? 'account.gedownload' : 'account.gedownloadOnvolledig'));
      } catch (e) { toast(t(e && e.name === 'AbortError' ? 'account.nietBewaard' : 'account.downloadMislukt')) }
      finally { bezigUit = false }
    },
    async accountVerwijderen() {
      const desc = topS(); if (!desc || bezigUit) return;
      if (!desc.verwijderBevestig) { desc.verwijderBevestig = true; drawTop(); return }
      bezigUit = true;
      try {
        P.email = '';
        const r = await verwijderAccount();
        if (r.fout) { desc.verwijderBevestig = false; drawTop(); feedback('fout'); toast(t('account.verwijderFout.' + r.fout)); return }
        zetMelding(t('account.verwijderd'));   // de poort staat nu open (core/sessie toonPoort)
      } finally { bezigUit = false }
    },
    async geweigerdWeg() {
      const desc = topS(); if (!desc) return;
      if (!desc.geweigerdBevestig) { desc.geweigerdBevestig = true; drawTop(); return }
      desc.geweigerdBevestig = false;
      await gooiGeweigerdWeg();
      drawTop(); toast(t('account.geweigerdWeggegooid'));
    },
    poortPrivacy() { toonPagina('privacy', t('account.privacyLink')); genavigeerd() },
    poortVoorwaarden() { toonPagina('voorwaarden', t('welkom.voorwaarden')); genavigeerd() },
    poortPrivacyDicht() { sluitPrivacy(); genavigeerd() },
    async uitloggen() {
      if (bezigUit) return;   // twee keer tikken: één keer uitloggen
      const desc = topS(), toch = !!(desc && desc.uitWaarschuwing);
      bezigUit = true;
      try {
        P.email = '';   // gedeelde telefoon: het adres niet laten staan in de poort
        const r = await uitloggen({ toch });
        if (r.nietVerstuurd) { desc.uitWaarschuwing = r.nietVerstuurd; drawTop(); return }
        if (desc) desc.uitWaarschuwing = 0;
      } finally { bezigUit = false }
    }
  }, { account: { mijnGegevens: 'profiel', accountVerwijderen: 'profiel', geweigerdWeg: 'profiel', uitloggen: 'profiel' } });
  registerSettingsPart('acties', accountBlok);
}
