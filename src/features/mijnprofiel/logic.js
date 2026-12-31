// Mijn profiel (fase 2, blok S1): wat de schermen nodig hebben, bovenop core/gedeeld/profiel.js.
// Voor vrienden (flags.vrienden) en voor je filmpas (flags.filmpas), en alleen met een account. Online-first: zonder internet geen profiel.
import { flags } from '../../flags.js';
import { onthoudenAccount } from '../../core/auth/index.js';
import { bekendProfiel, profielOpgehaald, laadProfiel, naamVrij, maakProfiel, zetProfiel, wijzigGebruikersnaam, nieuweCode } from '../../core/gedeeld/profiel.js';
import { naamVormGoed, normaliseerNaam, weergaveGoed, toonCode, BIO_MAX } from '../../core/gedeeld/naam.js';
import { wachtend } from '../../core/gedeeld/wachtend.js';
import { binnenTijd } from '../../core/netwerk.js';

export { BIO_MAX, NAAM_MAX, WEERGAVE_MAX } from '../../core/gedeeld/naam.js';

/** Staat het profiel aan? (een van de twee vlaggen, accounts en ingelogd) */
export const aan = () => !!((flags.vrienden || flags.filmpas) && flags.accounts && onthoudenAccount());

let laadt = false, laadFout = null, misOp = 0;   // misOp = wanneer het ophalen mislukte (ms)
const wacht = wachtend();

/** Wat het Instellingen-blok moet tonen. → {stand: 'laden' | 'fout' | 'geen' | 'ok', profiel?, fout?} */
export function profielStand() {
  const p = bekendProfiel();
  if (p !== undefined) return p ? { stand: 'ok', profiel: p } : { stand: 'geen' };
  if (laadFout) return { stand: 'fout', fout: laadFout };
  return { stand: 'laden' };
}

/** Het profiel ophalen als dat nog niet gebeurd is; klaar() als het antwoord er is. Ging het net mis, dan even niet: anders blijft een scherm zonder internet vragen. */
export function laadAlsNodig(klaar) {
  if (bekendProfiel() !== undefined || (laadFout && Math.abs(Date.now() - misOp) < VERS_MS)) return;
  wacht.erbij(klaar); if (laadt) return;
  laadt = true;
  laadProfiel().then(r => { laadt = false; laadFout = r.fout || null; misOp = Date.now(); wacht.klaar() });
}
export function laadOpnieuw(klaar) { laadFout = null; laadAlsNodig(klaar) }
/** Weer internet, of terug in de app: lukte het ophalen eerder niet, dan nog een keer. Je hoeft niet zelf op 'Opnieuw proberen' te tikken. */
export function herkans(klaar) { if (laadFout && aan()) laadOpnieuw(klaar) }

/** Zo kort (ms) nadat je profiel binnenkwam, of nadat het misging, vragen we het niet nog eens. */
export const VERS_MS = 5000;
let gekeken = 0, onderweg = null;
const vers = () => Math.abs(Date.now() - Math.max(gekeken, profielOpgehaald())) < VERS_MS;
/**
 * Klopt je profiel nog? Op een ander toestel kun je intussen iets veranderd hebben: wie je films ziet, je code of je naam. Dit vraagt het na, telkens als je
 * Instellingen of 'Profiel bewerken' opent. Is er iets anders, dan horen de schermen dat (opProfiel). Lukt het niet, dan blijft staan wat we wisten.
 */
export function ververs() {
  if (bekendProfiel() === undefined || vers()) return;
  gekeken = Date.now(); const vraag = onderweg = laadProfiel(); vraag.then(() => { if (onderweg === vraag) onderweg = null });
}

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

const VELDEN = { gebruikersnaam: 'naam', weergavenaam: 'weergave', bio: 'bio' };   // wat er in je profiel zit → hoe het heet in de beschrijving van het venster (d)
/** Heb je dit veld al veranderd sinds het venster openging? */
export const getypt = (d, veld) => d[VELDEN[veld]] !== undefined;
/** Wat er in het formulier stond voordat je typte. Een veld waar je nog niet aan kwam, volgt je profiel. */
export const beginVan = (p, d = {}) => Object.fromEntries(Object.keys(VELDEN).map(v => [v, d.begin && getypt(d, v) ? d.begin[v] : p?.[v] ?? '']));

/** Wat er in het formulier staat (w), zoals het venster het onthoudt. Een veld dat nog is zoals het begon, telt niet als getypt: dat blijft je profiel volgen. */
export const watGetypt = (w, begin) => Object.fromEntries(Object.entries(VELDEN).map(([v, k]) => [k, begin && w[v] === begin[v] ? undefined : w[v]]));

/**
 * Bewerken. Alleen wat jij veranderde gaat mee (anders dan begin, zie beginVan): paste je op een ander toestel iets anders aan, dan blijft dat zo.
 * Eerst je naam en bio, want die kun je altijd weer veranderen. Je gebruikersnaam komt pas als dat gelukt is: die kan maar eens per 30 dagen.
 * Zonder veld voor je bio (undefined, zie screen.js) blijft die zoals hij is.
 * → {ok} of {fout}. deels: je naam en bio staan er al wel, alleen je gebruikersnaam niet.
 */
export async function bewaar({ gebruikersnaam, weergavenaam, bio }, begin = beginVan(bekendProfiel())) {
  if (!bekendProfiel()) return { fout: 'geen-profiel' };
  if (!naamVormGoed(gebruikersnaam)) return { fout: 'naam-vorm' };
  if (!weergaveGoed(weergavenaam)) return { fout: 'weergavenaam' };
  const naam = String(weergavenaam).trim(), tekst = String(bio ?? '').trim().slice(0, BIO_MAX), rest = {};
  if (naam !== begin.weergavenaam) rest.weergavenaam = naam;
  if (bio !== undefined && tekst !== begin.bio) rest.bio = tekst || null;
  const deels = Object.keys(rest).length > 0;
  if (deels) { const r = await zetProfiel(rest); if (r.fout) return r }
  if (normaliseerNaam(gebruikersnaam) !== begin.gebruikersnaam) {
    const r = await wijzigGebruikersnaam(gebruikersnaam); if (r.fout) return deels ? { fout: r.fout, deels } : r;
  }
  return { ok: true };
}

let keuzes = Promise.resolve();
/** Openbaar (true) of alleen vrienden (false). Na elkaar: tik je er snel twee aan, dan geldt altijd de laatste. → {ok} of {fout} */
export const zetOpenbaar = openbaar => (keuzes = keuzes.then(() => zetProfiel({ openbaar: !!openbaar })));
/** Nieuwe code. → {ok, code} of {fout} */
export const vernieuwCode = () => nieuweCode();
/** Je code zoals je hem doorgeeft (ABCD-EFGH), of ''. */
export const mijnCode = () => toonCode(bekendProfiel()?.code);
/** Zo lang (ms) wacht 'Code delen' hooguit om te zien of je code nog klopt. Langer kan niet: het deelmenu mag alleen vlak na je tik open. */
export const CODE = { wachtMs: 1500 };
/** Je code om te delen. Maakte je op een ander toestel een nieuwe, dan werkt de oude niet meer: daarom kijken we eerst even. → {code} of {fout} */
export async function haalCode() {
  const r = !mijnCode() ? await laadProfiel() : !onderweg && vers() ? {} : await binnenTijd(onderweg || laadProfiel(), CODE.wachtMs), code = mijnCode();
  return code ? { code } : { fout: r.fout || 'geen-profiel' };
}
/** Het bekende profiel (of null/undefined), voor het bewerkscherm. */
export const huidigProfiel = () => bekendProfiel();

/** Bij uitloggen: wat er laadt, foutmeldingen en een lopende naamcontrole vergeten. */
export function vergeetMijnProfiel() { laadt = false; laadFout = null; gekeken = 0; onderweg = null; wacht.leeg(); clearTimeout(naamTimer); naamNr += 1 }
