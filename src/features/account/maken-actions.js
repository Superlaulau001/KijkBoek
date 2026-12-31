// De knoppen en het typen bij een account maken met je filmpas. De velden worden tijdens het typen nooit opnieuw getekend: dan zou het toetsenbord dichtklappen.
import { flags } from '../../flags.js';
import { registerActions, registerAttrs } from '../../core/actions.js';
import { $ } from '../../core/dom.js';
import { feedback } from '../../core/feedback/index.js';
import { t } from '../../core/i18n/index.js';
import { registerLaag } from '../../core/router.js';
import { naarVeld } from '../../core/toetsenbord.js';
import { toast, zeg } from '../../core/toast.js';
import { leegCode, zetCode } from '../../ui/codevak.js';
import { naarVak, typDatum, wisTerug } from '../../ui/datumvak.js';
import { typSchoon, volgendVeld, zetGoed } from '../../ui/invulveld.js';
import { kiesKleur } from '../../ui/pas.js';
import { kiesKnop } from '../../ui/beweeg/vak.js';
import { alsGebruikersnaam } from '../../core/gedeeld/naam.js';
import { kiestKleur, kiestWie } from '../filmpas/actions.js';
import { controleerNaam } from '../mijnprofiel/logic.js';
import { inMaken, P } from './logic.js';
import { andereNaam, eersteMist, leeftijd, naamMist, stuur, VELD, zetGebruikersnaam, zetNaam } from './maken-logic.js';
import { metVinger, toonLeeftijd, wisselOog, zetMist, zetOpnieuw, zetOpPas, zetWie } from './maken-screen.js';
import { C, leegPas } from './maken-stand.js';
import { gaBinnen, naarApp, naarKlaar, naarScherm, vraag } from './poort.js';
import { formulier, zetFout, zetMelding } from './screen.js';

const VORIGE = { geboren: 'registreren', gegevens: 'geboren', code: 'gegevens' }, DATUM = ['dag', 'maand', 'jaar'];
/** Een stap terug, of van de eerste stap naar waar je begon. Kon alleen je naam nog niet op je pas, dan ben je al ingelogd: dan is terug de app in. */
export function terug() {
  if (P.scherm === 'naam') return gaBinnen();
  if (VORIGE[P.scherm]) return naarScherm(VORIGE[P.scherm]); if (P.basis) naarScherm(P.basis); else naarApp();
}
/** Nog geen 16: er is niets bewaard, en ook in het geheugen blijft er niets staan. Naar Inloggen: op de welkomstpagina is geen plek voor de melding. */
function totDan() {
  leegPas(); P.email = ''; const tekst = t('account.pas.nietsBewaard');
  if (P.basis) { naarScherm('inloggen'); zetMelding(tekst) } else { naarApp(); toast(tekst) }
}
/** Er mist nog iets: het veld zegt zelf wat, en je kunt het meteen invullen. */
function toonMist([naam, mist]) {
  feedback('fout'); naarVeld($('#p-' + naam)); if (naam === 'code') return zetFout('codevorm');
  zetMist(naam, mist, true); zeg($('#p-' + naam).getAttribute('aria-label'));
}
function toonDatumMist(soort) {
  const veld = DATUM.find(k => (soort === 'fout' ? k === 'dag' : k === 'jaar' ? C.jaar.length < 4 : !C[k]));
  feedback('fout'); naarVak($('#p-' + veld), soort === 'fout'); zetFout(soort === 'fout' ? 'datum' : 'datumMist');
}

/** De hoofdknop, of 'Ga' op het toetsenbord. */
export async function verder() {
  if (P.bezig) return; const scherm = P.scherm, v = formulier();
  if (scherm === 'geboren') {
    const l = leeftijd(); if (l === 'jong') return totDan(); if (l !== 'goed') return toonDatumMist(l);
    C.oud = true; return naarScherm('gegevens');
  }
  const mist = eersteMist(v); if (mist) return toonMist(mist);
  if (scherm === 'registreren') return naarScherm('geboren');
  const r = await vraag(() => stuur(scherm, v), true); if (!r) return;
  Object.assign(P, r.zet); if (r.klaar && !r.fout) return naarKlaar();
  if (r.klaar && !andereNaam(r.fout)) { await gaBinnen(); return toast(t('filmpas.klaar.later')) }   // geen internet meer? Dan maakt de app je pas later af (features/filmpas)
  if (r.klaar) { feedback('fout'); C.fout = r.fout; return naarScherm('naam') }
  if (r.naar) naarScherm(r.naar); if (!r.fout) return;
  feedback('fout'); if (andereNaam(r.fout)) { C.fout = r.fout; return naarScherm('naam') }
  zetFout(r.fout); if (r.fout === 'code') { leegCode($('#p-code')); naarVeld($('#p-code')) }
}

// ---------- typen ----------
const rondje = (naam, waarde) => { zetGoed($('#p-' + naam), VELD[naam].goed(waarde)); zetMist(naam) };
/** Is deze gebruikersnaam nog vrij? Dat weet alleen de server, en die zegt het als je bent ingelogd: dus pas na de code. */
function kijkOfVrij() {
  controleerNaam(C.gebruikersnaam, status => {
    const el = $('#p-gebruikersnaam'); if (!el || P.scherm !== 'naam') return;
    const mist = naamMist(status); zetGoed(el, status === 'ok'); zetMist('gebruikersnaam', mist, !!mist && status !== 'bezig');
  });
}
function datum(w, veld, wis) {
  const { klaar, ...nu } = typDatum(veld, C, { wis, vinger: metVinger() }); Object.assign(C, nu, { oud: false }); toonLeeftijd();
  if (klaar && metVinger() && ['goed', 'jong'].includes(leeftijd())) document.activeElement?.blur();   // het toetsenbord weg: eronder staat nog een keuze
}
const TYP = {
  naam(w) {
    zetNaam(w); rondje('naam', w); const g = $('#p-gebruikersnaam'); if (g && !C.zelf) { g.value = C.gebruikersnaam; rondje('gebruikersnaam', g.value) }
    zetOpPas({ naam: C.naam, gebruikersnaam: C.gebruikersnaam });
  },
  gebruikersnaam(w, veld) {
    zetGebruikersnaam(typSchoon(veld, alsGebruikersnaam)); zetOpPas({ gebruikersnaam: C.gebruikersnaam }); if (P.scherm === 'naam') kijkOfVrij(); else rondje('gebruikersnaam', C.gebruikersnaam);
  },
  email(w) { rondje('email', w) },
  wachtwoord(w) {
    if (P.scherm === 'gegevens') P.wachtwoord = w; rondje('wachtwoord', w);
    if (w && !VELD.wachtwoord.goed(w)) zetMist('wachtwoord', VELD.wachtwoord.mist(w));   // hoe ver je bent, terwijl je typt
  },
  code(w, veld) {   // het laatste cijfer verstuurt hem vanzelf
    if (!zetCode(veld).vol) return; const ww = $('#p-wachtwoord'); if (!ww || VELD.wachtwoord.goed(ww.value)) verder(); else naarVeld(ww);
  },
  dag: datum, maand: datum, jaar: datum
};

/** 'Volgende' op het toetsenbord gaat naar het volgende veld, zonder te klagen over wat je daar nog moet invullen. In het laatste veld verstuurt het, en ook als er in dit
 *  veld nog iets mist: dan zie je wat. Alleen na je gebruikersnaam gaat op een telefoon het toetsenbord weg, want eronder kies je nog een kleur. */
function volgend(e) {
  const veld = e.target, n = volgendVeld(veld);
  if (!(VELD[veld.name] ? VELD[veld.name].goed(veld.value) : veld.value) || (!n && (P.scherm !== 'registreren' || !metVinger()))) return;
  e.preventDefault(); if (!n) return veld.blur(); naarVeld(n); if (!metVinger()) n.select();
}

if (flags.accounts) {
  $('#poort').addEventListener('input', e => {
    const veld = e.target, k = veld.name; if (!inMaken() || !TYP[k]) return;
    if (!DATUM.includes(k)) zetFout(null);   // die ging over wat er eerst stond
    TYP[k](veld.value, veld, /^delete/.test(e.inputType || ''));
  });
  $('#poort').addEventListener('keydown', e => {
    if (!inMaken() || e.isComposing || !TYP[e.target.name]) return; if (e.key === 'Enter') return volgend(e);
    if (e.key === 'Backspace' && DATUM.includes(e.target.name) && wisTerug(e.target)) e.preventDefault();
  });
  // dezelfde knoppen staan bij je pas in Instellingen (features/filmpas)
  registerAttrs({
    paskleur: b => { const kleur = kiesKleur(b); if (!inMaken()) return kiestKleur(kleur); C.kleur = kleur; zetOpPas({ kleur }) },
    wieziet: (b, e, v) => { const open = v === 'iedereen'; kiesKnop(b); if (!inMaken()) return kiestWie(open); C.openbaar = open; zetWie() }
  });
  registerActions({ pasTerug: terug, pasLater: gaBinnen, pasOog: wisselOog });
}
/** De terugknop van de browser gaat ook stap voor stap terug: elke stap is een laag op de vorige. Aanmelden na de laag 'poort' (index.js): die ligt eronder. */
export function registerStappen() {
  const erop = { registreren: ['geboren', 'gegevens', 'code'], geboren: ['gegevens', 'code'], gegevens: ['code'] };
  for (const [naar, open] of Object.entries(erop)) registerLaag('poort-' + naar, { poort: true, open: () => P.open && inMaken() && open.includes(P.scherm), sluit: () => naarScherm(naar) });
}

let weer = 0;
/** Er is een nieuwe code onderweg: dat zegt de link zelf even. */
export function nieuweCode() {
  zetOpnieuw(true); zeg(t('account.wijzig.opnieuwGestuurd')); leegCode($('#p-code')); clearTimeout(weer); weer = setTimeout(() => zetOpnieuw(false), 2600);
}
