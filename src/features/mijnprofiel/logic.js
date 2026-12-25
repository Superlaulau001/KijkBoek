// Mijn profiel (fase 2, blok S1): wat de schermen nodig hebben, bovenop core/gedeeld/profiel.js.
// Staat achter flags.vrienden en werkt alleen met een account. Online-first: zonder internet geen profiel.
import { flags } from '../../flags.js';
import { onthoudenAccount } from '../../core/auth/index.js';
import { bekendProfiel, laadProfiel, naamVrij, maakProfiel, zetProfiel, wijzigGebruikersnaam, nieuweCode } from '../../core/gedeeld/profiel.js';
import { naamVormGoed, normaliseerNaam, weergaveGoed, toonCode, BIO_MAX } from '../../core/gedeeld/naam.js';
import { wachtend } from '../../core/gedeeld/wachtend.js';

export { BIO_MAX, NAAM_MAX, WEERGAVE_MAX } from '../../core/gedeeld/naam.js';

/** Staat het profiel aan? (vlag, accounts en ingelogd) */
export const aan = () => !!(flags.vrienden && flags.accounts && onthoudenAccount());

let laadt = false, laadFout = null;
const wacht = wachtend();

/** Wat het Instellingen-blok moet tonen. → {stand: 'laden' | 'fout' | 'geen' | 'ok', profiel?, fout?} */
export function profielStand() {
  const p = bekendProfiel();
  if (p !== undefined) return p ? { stand: 'ok', profiel: p } : { stand: 'geen' };
  if (laadFout) return { stand: 'fout', fout: laadFout };
  return { stand: 'laden' };
}

/** Het profiel ophalen als dat nog niet gebeurd is; klaar() als het antwoord er is. */
export function laadAlsNodig(klaar) {
  if (laadFout || bekendProfiel() !== undefined) return;
  wacht.erbij(klaar); if (laadt) return;
  laadt = true;
  laadProfiel().then(r => { laadt = false; laadFout = r.fout || null; wacht.klaar() });
}
export function laadOpnieuw(klaar) { laadFout = null; laadAlsNodig(klaar) }

let naamTimer = 0, naamNr = 0;
/**
 * Terwijl je typt: is de gebruikersnaam vrij? klaar(status) met '' (leeg), 'naam-vorm', 'bezig', 'ok', 'naam-bezet',
 * 'naam-niet-toegestaan' of 'fout'. Pas na een korte pauze in het typen naar de server, en alleen het laatste antwoord telt.
 */
export function controleerNaam(naam, klaar, { wacht = 400 } = {}) {
  clearTimeout(naamTimer);
  const nr = ++naamNr, n = normaliseerNaam(naam);
  if (!n) return klaar('');
  if (!naamVormGoed(n)) return klaar('naam-vorm');
  klaar('bezig');
  naamTimer = setTimeout(async () => {
    const r = await naamVrij(n);
    if (nr === naamNr) klaar(r.fout ? 'fout' : r.status);
  }, wacht);
}

/** Profiel maken vanuit het formulier. → {ok} of {fout}. al: je had er al een, op een ander toestel gemaakt. Dan heb je die gewoon, met de naam van toen. */
export async function maak({ gebruikersnaam, weergavenaam }) {
  if (!naamVormGoed(gebruikersnaam)) return { fout: 'naam-vorm' };
  if (!weergaveGoed(weergavenaam)) return { fout: 'weergavenaam' };
  const r = await maakProfiel(gebruikersnaam, weergavenaam);
  return r.fout === 'al-profiel' && (await laadProfiel()).profiel ? { ok: true, al: true } : r;
}

/** Bewerken: eerst de gebruikersnaam (alleen als die anders is), dan naam en bio. → {ok} of {fout} */
export async function bewaar({ gebruikersnaam, weergavenaam, bio }) {
  const p = bekendProfiel(); if (!p) return { fout: 'geen-profiel' };
  if (!naamVormGoed(gebruikersnaam)) return { fout: 'naam-vorm' };
  if (!weergaveGoed(weergavenaam)) return { fout: 'weergavenaam' };
  const naam = String(weergavenaam).trim(), tekst = String(bio ?? '').trim().slice(0, BIO_MAX) || null;
  if (normaliseerNaam(gebruikersnaam) !== p.gebruikersnaam) {
    const r = await wijzigGebruikersnaam(gebruikersnaam); if (r.fout) return r;
  }
  if (naam !== p.weergavenaam || tekst !== (p.bio || null)) return zetProfiel({ weergavenaam: naam, bio: tekst });
  return { ok: true };
}

let keuzes = Promise.resolve();
/** Openbaar (true) of alleen vrienden (false). Na elkaar: tik je er snel twee aan, dan geldt altijd de laatste. → {ok} of {fout} */
export const zetOpenbaar = openbaar => (keuzes = keuzes.then(() => zetProfiel({ openbaar: !!openbaar })));
/** Nieuwe code. → {ok, code} of {fout} */
export const vernieuwCode = () => nieuweCode();
/** Je code zoals je hem doorgeeft (ABCD-EFGH), of ''. */
export const mijnCode = () => toonCode(bekendProfiel()?.code);
/** Je code om te delen; is je profiel nog niet opgehaald, dan eerst dat. → {code} of {fout} */
export async function haalCode() {
  const r = mijnCode() ? {} : await laadProfiel(), code = mijnCode();
  return code ? { code } : { fout: r.fout || 'geen-profiel' };
}
/** Het bekende profiel (of null/undefined), voor het bewerkscherm. */
export const huidigProfiel = () => bekendProfiel();

/** Bij uitloggen: wat er laadt, foutmeldingen en een lopende naamcontrole vergeten. */
export function vergeetMijnProfiel() { laadt = false; laadFout = null; wacht.leeg(); clearTimeout(naamTimer); naamNr += 1 }
