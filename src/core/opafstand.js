// Vlaggen op afstand (tabel app_vlaggen, migratie 3): zo kan een functie uit (of aan) zonder nieuwe App Store-versie.
// - Bij het laden van deze module gelden de laatst bekende waarden (kb-vlaggen). main.js importeert dit bestand als
//   eerste, zodat alle andere modules de bijgewerkte flags al zien (veel modules lezen flags bij het laden).
// - Na het eerste scherm haalt haalVlaggen() de nieuwe waarden op en bewaart ze: die gelden vanaf de volgende start.
//   Een paar gelden meteen: tmdbUit (noodknop, core/tmdb/noodknop.js), websiteDicht en appDicht (de noodknop van de website en die van de iOS-app,
//   core/dicht.js) en min_versie ('Werk de app bij').
// - In de kolom waarde kan een versie staan, bijvoorbeeld '14.0'. Dan geldt 'aan' pas vanaf die versie, en 'uit' alleen in versies ervoor. Zonder dat
//   ging een nieuwe functie ook aan in een oude app op iemands iPhone, en die heeft er alleen de onaffe code van toen van.
// - Alleen vlaggen die in src/flags.js staan. Wat commercieel is of alleen voor tijdens het bouwen, kan op afstand
//   alleen uit, nooit aan (ALLEEN_UIT).
import { flags } from '../flags.js';
import { VERSION } from '../app.config.js';
import { cacheSet } from './cache.js';
import { isNative } from './platform.js';
import { supabase } from './auth/index.js';

const SLEUTEL = 'kb-vlaggen';
const STANDAARD = { ...flags };
export const ALLEEN_UIT = new Set(['devBackup', 'vriendenDemo', 'ontdekDemo', 'ontdekBekend', 'quizDemo', 'meten', 'gesponsord', 'donaties']);
const NOODKNOP = new Set(['tmdbUit', 'websiteDicht']);   // daar telt alleen aan of uit, voor elke versie

/** Geldt deze rij in deze versie van de app? */
function geldt({ naam, aan, waarde }, versie) {
  const grens = NOODKNOP.has(naam) ? '' : String(waarde ?? '').trim();
  if (!grens) return true;
  if (naam === 'appDicht') return !aan || verouderd(versie, grens);   // de noodknop van de iOS-app is juist voor alles vóór die versie
  return /^\d+(\.\d+)*$/.test(grens) ? aan !== verouderd(versie, grens) : !aan;   // een typefout ('14,0') zet nooit iets aan
}

/** Rijen [{naam, aan, waarde}] toepassen op doel (de flags). Onbekende namen en rare waarden tellen niet. */
export function pasToe(rijen, doel = flags, standaard = STANDAARD, versie = VERSION) {
  for (const r of Array.isArray(rijen) ? rijen : []) {
    if (!r || typeof r.naam !== 'string' || !Object.hasOwn(standaard, r.naam) || typeof r.aan !== 'boolean' || !geldt(r, versie)) continue;
    doel[r.naam] = ALLEEN_UIT.has(r.naam) ? standaard[r.naam] && r.aan : r.aan;
  }
  return doel;
}

/** Is versie ouder dan min? Versies als '10.21' of '1.4.0' (getallen per deel). Rare invoer: nee. */
export function verouderd(versie, min) {
  const deel = s => String(s || '').split('.').map(x => (/^[0-9]+$/.test(x) ? +x : NaN));
  const a = deel(versie), b = deel(min);
  if (!min || a.some(isNaN) || b.some(isNaN)) return false;
  for (let i = 0; i < Math.max(a.length, b.length); i++) { const x = a[i] || 0, y = b[i] || 0; if (x !== y) return x < y }
  return false;
}

/** De min_versie-rij: moet deze app bijgewerkt worden? */
export const moetBijwerken = (rijen, versie = VERSION) => {
  const r = (Array.isArray(rijen) ? rijen : []).find(x => x && x.naam === 'min_versie');
  return !!(r && r.aan === true && verouderd(versie, r.waarde));
};

/** Na een reparatie staat websiteDicht weer uit, met in waarde de eerste goede versie. Is deze website ouder (de browser had hem nog bewaard), dan moet hij de
 *  nieuwste ophalen (core/dicht.js). → die goede versie, of '' */
export function goedeVersie(rijen, versie = VERSION) {
  const r = isNative() || !Array.isArray(rijen) ? null : rijen.find(x => x?.naam === 'websiteDicht' && x.aan === false), grens = String(r?.waarde ?? '').trim();
  return verouderd(versie, grens) ? grens : '';
}

/** Moet Fillem hier dicht? websiteDicht voor de website, appDicht voor de iOS-app (core/dicht.js). */
export const moetDicht = (rijen, versie = VERSION) => pasToe(rijen, {}, STANDAARD, versie)[isNative() ? 'appDicht' : 'websiteDicht'] === true;

export function bewaardeRijen() {
  try { const v = JSON.parse(localStorage.getItem(SLEUTEL)); return Array.isArray(v && v.rijen) ? v.rijen : [] } catch (e) { return [] }
}
const bewaar = rijen => cacheSet(SLEUTEL, { at: Date.now(), rijen });   // is de opslag vol, dan maakt cacheSet eerst ruimte: een noodknop moet ook dan aan en uit kunnen

/** Eén vlag op dit toestel onthouden (de noodknop zet zo tmdbUit, ook als het seintje van de Edge Function kwam). */
export function onthoudVlag(naam, aan) {
  const rijen = bewaardeRijen().filter(r => r && r.naam !== naam);
  bewaar([...rijen, { naam, aan, waarde: null }]);
}

pasToe(bewaardeRijen());

/**
 * Nieuwe waarden ophalen (alleen met accounts: dan is er een Supabase-client; app_vlaggen mag ook zonder inloggen).
 * bijTmdbUit(), bijDicht(): die noodknop staat (nu) aan. bijBijwerken(): deze versie is te oud. bijOud(versie): zie goedeVersie. → de rijen, of null (offline e.d.)
 */
export async function haalVlaggen({ bijTmdbUit, bijDicht, bijBijwerken, bijOud } = {}) {
  if (!flags.accounts) return null;
  let rijen;
  try { rijen = await (await supabase()).leesVlaggen() } catch (e) { rijen = null }
  if (!Array.isArray(rijen)) return null;
  // `accounts` kan op afstand niet uit: dan had iedereen een lege app, en was hij ook niet meer aan te zetten (deze functie doet dan niets)
  rijen = rijen.filter(r => !r || r.naam !== 'accounts');
  bewaar(rijen);
  const aan = naam => rijen.some(r => r && r.naam === naam && r.aan === true);
  if (aan('tmdbUit') && bijTmdbUit) bijTmdbUit();
  if (moetDicht(rijen) && bijDicht) bijDicht();
  if (moetBijwerken(rijen) && bijBijwerken) bijBijwerken();
  if (goedeVersie(rijen) && bijOud) bijOud(goedeVersie(rijen));
  return rijen;
}
