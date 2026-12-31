// Feature account (fase 1, flags.accounts): de inlogpoort (#poort). Het account in Instellingen staat in instelling-actions.js.
// De sessie zelf (inloggen, sync, uitloggen) staat in core/sessie.js; deze feature is alleen het gezicht ervan.
import './style.css';
import './maken.css';
import './groot.css';
import { flags } from '../../flags.js';
import { $ } from '../../core/dom.js';
import { registerActions, registerAttrs } from '../../core/actions.js';
import { addTexts, t } from '../../core/i18n/index.js';
import { opPoort, bijUitloggen } from '../../core/sessie.js';
import { beginBezoek, isBezoeker } from '../../core/bezoek.js';
import { isNative } from '../../core/platform.js';
import { registerLaag, genavigeerd, getTab } from '../../core/router.js';
import { EERSTE_TAB } from '../../core/adressen.js';
import { S, render } from '../../core/shell.js';
import { closeSheet, sluitLagen } from '../../core/sheets.js';
import { feedback } from '../../core/feedback/index.js';
import nl from './nl.json' with { type: 'json' };
import en from './en.json' with { type: 'json' };
import { P, inMaken, beginPoort, verstuur, stuurOpnieuw, legKlaar } from './logic.js';
import { nieuweCode, registerStappen, terug, verder } from './maken-actions.js';   // een account maken met je filmpas
import { gaBinnen, naarApp, naarScherm, netGewisseld, nieuweBeurt, vraag } from './poort.js';
import { tekenPoort, formulier, zetFout, zetMelding, toonPagina, sluitPrivacy } from './screen.js';
import './instelling-actions.js';   // het account in Instellingen
import './wijzig-actions.js';   // en daar je wachtwoord of je e-mailadres veranderen

addTexts('nl', nl, 'account'); addTexts('en', en, 'account');

const dicht = () => { const was = sluitPrivacy(); if (was) genavigeerd(); return was };
/** Escape: het privacybeleid dicht (dat ligt over alles heen), of terug naar de app als je rondkeek. Typte je net iets, dan gaat eerst alleen de cursor eruit. */
function escape(e) {
  if (e.key !== 'Escape' || e.isComposing || !(P.open || $('.poort-privacy'))) return;
  e.preventDefault(); e.stopPropagation();   // anders sluit dezelfde tik ook nog wat eronder ligt
  if (dicht() || P.basis || P.bezig) return;
  if (e.target.matches?.('#poort input') && e.target.value !== e.target.defaultValue) e.target.blur(); else if (inMaken()) terug(); else naarApp();
}

async function opVersturen(e) {
  e.preventDefault(); if (inMaken()) return netGewisseld() ? undefined : verder();
  const r = await vraag(() => verstuur(P.scherm, formulier()), true); if (!r) return;
  Object.assign(P, r.zet); if (r.naar) naarScherm(r.naar);
  if (r.fout && !r.klaar) { feedback('fout'); return zetFout(r.fout) }
  if (r.klaar) return gaBinnen();
}

if (flags.accounts) {
  // op de website eerst de welkomstpagina (flags.welkom), behalve als je al was ingelogd en alleen je sessie kwijt bent
  opPoort(({ kwijt, bezig, bericht, scherm } = {}) => {
    nieuweBeurt(); P.kwijt = !!kwijt;
    if (scherm) { beginPoort(null, '', scherm); tekenPoort(); return genavigeerd() }   // je kijkt rond: de app blijft eronder staan
    const basis = flags.welkom && !isNative() && !kwijt ? 'welkom' : 'inloggen';
    sluitLagen(); closeSheet(); beginPoort(basis, bezig, bericht ? 'inloggen' : basis); tekenPoort();
    if (bericht) zetMelding(t('account.' + bericht));   // 'verwijderd', 'misschienVerwijderd', …; op de welkomstpagina is daar geen plek voor
  });
  bijUitloggen(() => legKlaar(null));
  // de terugknop van de browser: van 'Account maken' terug naar waar je begon (of naar de app, als je rondkeek), en het privacybeleid dicht (op de poort of in Instellingen)
  registerLaag('poort', { poort: true, open: () => P.open && ![P.basis, 'bezig'].includes(P.scherm), sluit: () => (P.scherm === 'naam' ? terug() : P.basis ? naarScherm(P.basis) : naarApp()) });
  registerStappen();
  registerLaag('poort-privacy', { poort: true, open: () => P.open && !!$('.poort-privacy'), sluit: sluitPrivacy });
  registerLaag('privacy', { open: () => !P.open && !!$('.poort-privacy'), sluit: sluitPrivacy });
  // Enter/Ga op het toetsenbord en de hoofdknop: allebei een 'submit' van het formulier
  $('#poort').addEventListener('submit', opVersturen);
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
      const r = await vraag(() => stuurOpnieuw(P.scherm)); if (!r) return;
      if (r.fout) zetFout(r.fout); else if (inMaken()) nieuweCode(); else zetMelding(t('account.opnieuwGestuurd'));
    },
    poortPrivacy() { toonPagina('privacy', t('account.privacyLink')); genavigeerd() },
    poortVoorwaarden() { toonPagina('voorwaarden', t('welkom.voorwaarden')); genavigeerd() },
    poortPrivacyDicht: dicht
  }, { wacht: ['poortOpnieuw'] });
  document.addEventListener('keydown', escape, true);
}
