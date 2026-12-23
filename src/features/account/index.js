// Feature account (fase 1, flags.accounts): de inlogpoort (#poort) en het stuk 'Account' in Instellingen.
// De sessie zelf (inloggen, sync, uitloggen) staat in core/sessie.js; deze feature is alleen het gezicht ervan.
import './style.css';
import './groot.css';
import { flags } from '../../flags.js';
import { $ } from '../../core/dom.js';
import { registerActions, registerAttrs, zeker, vraagZeker } from '../../core/actions.js';
import { addTexts, t } from '../../core/i18n/index.js';
import { opPoort, poortDicht, bijUitloggen } from '../../core/sessie.js';
import { isNative } from '../../core/platform.js';
import { registerLaag, genavigeerd } from '../../core/router.js';
import { topS, keepTop, closeSheet, sluitLagen } from '../../core/sheets.js';
import { feedback } from '../../core/feedback/index.js';
import { toast } from '../../core/toast.js';
import { shareFile, teLaat } from '../../core/share.js';
import { APP_NAME } from '../../app.config.js';
import { registerSettingsPart, metBezig, watLoopt } from '../instellingen/logic.js';
import { hertekenInstellingen } from '../instellingen/screen.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { P, SCHERMEN, kiesScherm, beginPoort, verstuur, stuurOpnieuw, uitloggen, verwijderAccount, gegevensBestand, bestandKlaar, legKlaar, gooiGeweigerdWeg } from './logic.js';
import { tekenPoort, sluitPoort, formulier, zetFout, zetMelding, zetBezig, accountBlok, privacyRegel, toonPagina, sluitPrivacy } from './screen.js';

addTexts('nl', nl, 'account'); addTexts('en', en, 'account');

function naarScherm(s) {
  if (!SCHERMEN.includes(s)) return;
  const { email } = formulier(); if (email !== undefined) P.email = email.trim();   // al getypt: niet nog een keer hoeven doen
  kiesScherm(s); tekenPoort(); genavigeerd();
}
const dicht = () => { const was = sluitPrivacy(); if (was) genavigeerd(); return was };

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
  if (r.klaar) { feedback('ingelogd'); kiesScherm('inloggen'); sluitPoort(); poortDicht() }
}

if (flags.accounts) {
  // op de website eerst de welkomstpagina (flags.welkom), behalve als je al was ingelogd en alleen je sessie kwijt bent
  opPoort(({ kwijt } = {}) => { sluitLagen(); closeSheet(); beginPoort(flags.welkom && !isNative() && !kwijt ? 'welkom' : 'inloggen'); tekenPoort() });
  bijUitloggen(() => legKlaar(null));
  // de terugknop van de browser: van 'Account maken' terug naar waar je begon, en het privacybeleid dicht (op de poort of in Instellingen)
  registerLaag('poort', { poort: true, open: () => P.open && P.scherm !== P.basis, sluit: () => naarScherm(P.basis) });
  registerLaag('poort-privacy', { poort: true, open: () => P.open && !!$('.poort-privacy'), sluit: sluitPrivacy });
  registerLaag('privacy', { open: () => !P.open && !!$('.poort-privacy'), sluit: sluitPrivacy });
  // Enter/Ga op het toetsenbord en de hoofdknop: allebei een 'submit' van het formulier
  $('#poort').addEventListener('submit', opVersturen);
  registerAttrs({ poort: (b, e, v) => naarScherm(v) });
  registerActions({
    async poortOpnieuw() {
      if (P.bezig) return;
      zetBezig(true); let r; try { r = await stuurOpnieuw(P.scherm) } catch (e) { r = { fout: 'onbekend' } } zetBezig(false);
      if (r.fout) zetFout(r.fout); else zetMelding(t('account.opnieuwGestuurd'));
    },
    async mijnGegevens() {
      if (watLoopt()) return;
      let b = bestandKlaar();
      try {
        if (!b) b = await metBezig('downloaden', hertekenInstellingen, gegevensBestand);
        await shareFile(b.blob, b.naam, 'application/json', APP_NAME);
        legKlaar(null); toast(t(b.volledig ? 'account.gedownload' : 'account.gedownloadOnvolledig'));
      } catch (e) {
        const nogEens = b && teLaat(e); legKlaar(nogEens ? b : null);   // het ophalen duurde te lang voor het deelmenu: de volgende tik deelt meteen
        toast(t(nogEens ? 'account.downloadNogEens' : e && e.name === 'AbortError' ? 'account.nietBewaard' : 'account.downloadMislukt'));
      }
      hertekenInstellingen();
    },
    async accountVerwijderen() {
      const desc = topS(); if (!desc || watLoopt()) return;
      if (!zeker(desc, 'verwijderBevestig')) { keepTop(); return }
      desc.verwijderBevestig = false; P.email = '';
      const r = await metBezig('verwijderen', hertekenInstellingen, verwijderAccount);
      if (r.fout) { feedback('fout'); toast(t('account.verwijderFout.' + r.fout)) }
      else zetMelding(t('account.verwijderd'));   // de poort staat nu open (core/sessie toonPoort)
    },
    async geweigerdWeg() {
      const desc = topS(); if (!desc) return;
      if (!zeker(desc, 'geweigerdBevestig')) { keepTop(); return }
      desc.geweigerdBevestig = false;
      await gooiGeweigerdWeg();
      hertekenInstellingen(); toast(t('account.geweigerdWeggegooid'));
    },
    poortPrivacy() { toonPagina('privacy', t('account.privacyLink')); genavigeerd() },
    poortVoorwaarden() { toonPagina('voorwaarden', t('welkom.voorwaarden')); genavigeerd() },
    poortPrivacyDicht: dicht,
    async uitloggen() {
      if (watLoopt()) return;   // twee keer tikken: één keer uitloggen
      const desc = topS(), toch = !!(desc && desc.uitWaarschuwing);
      if (toch && !zeker(desc, 'uitWaarschuwing', desc.uitWaarschuwing)) return;   // de waarschuwing staat er nog maar net
      P.email = '';   // gedeelde telefoon: het adres niet laten staan in de poort
      const r = await metBezig('uitloggen', hertekenInstellingen, () => uitloggen({ toch }));
      if (!r.nietVerstuurd) return;
      if (desc && topS() === desc) { vraagZeker(desc, 'uitWaarschuwing', r.nietVerstuurd); keepTop() } else toast(t('account.uitWaarschuwing', { n: r.nietVerstuurd }));
    }
  });
  // het privacybeleid ligt over alles heen: Escape sluit dat, en niet het venster eronder
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && dicht()) { e.preventDefault(); e.stopPropagation() } }, true);
  registerSettingsPart('acties', accountBlok); registerSettingsPart('over', privacyRegel);
}
