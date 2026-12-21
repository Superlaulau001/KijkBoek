// Mascotte: welk maatje de gebruiker koos. Bewaard als voorkeur in core/store ('mascotte'): lokaal op het toestel
// en (fase 1) via sync in het account, zodat de keuze meekomt naar een nieuwe telefoon.
import { store } from '../../core/store/index.js';
import { cacheGet, cacheSet } from '../../core/cache.js';
import { MAATJES, kiesFiguur } from '../../ui/mascotte.js';
import { allLogs } from '../../core/films.js';
import { appDay } from '../../core/tijd.js';

/** Het gekozen maatje ('klapper' als er nog niets gekozen is of de waarde onbekend is). */
export const gekozenMaatje = () => { const m = store.prefs.get('mascotte', MAATJES[0]); return MAATJES.includes(m) ? m : MAATJES[0] };

/** Keuzes voor Instellingen en het keuzescherm. */
export const maatjeKeuzes = () => MAATJES.map(k => ({ k, aan: gekozenMaatje() === k }));

/** Maatje kiezen. Geeft true als het veranderde. Ook de standaard (klapper) wordt bewaard als je hem echt kiest. */
export function kiesMaatje(k) {
  if (!MAATJES.includes(k) || store.prefs.get('mascotte', null) === k) return false;
  store.prefs.set('mascotte', k).catch(e => console.error('Maatje bewaren mislukt:', e));
  return true;
}

/** Houdt de motor gelijk met de bewaarde keuze: bij het opstarten (vóór het eerste scherm), bij wijzigen en na 'Alles wissen'. */
export function volgKeuze() {
  store.subscribe(e => { if (e.type === 'init' || e.type === 'wis' || e.type === 'sync' || (e.type === 'prefs' && e.name === 'mascotte')) kiesFiguur(gekozenMaatje()) });
}

// Keuzescherm bij de eerste start: één keer per toestel (in fase 1 wordt dit deel van het welkom na het inloggen).
const WELKOM = 'kb-maatje-welkom';
export const welkomNodig = () => !cacheGet(WELKOM, false);
/** Het keuzescherm is getoond: niet meer vragen, ook niet als je het wegveegt (dan blijft de klapper). */
export const welkomGezien = () => cacheSet(WELKOM, true);
/** 'Klaar': de keuze bewaren, ook als je de standaard liet staan. */
export const welkomKlaar = () => kiesMaatje(gekozenMaatje());

// Groet (flags.maatjeGroet, features/mascotte/groet.js): bij elke volledige start, en bij terugkomen alleen de eerste keer
// op een nieuwe dag (dag van de app, NL-tijd).
const GROET = 'kb-maatje-groet';
/** Nog niet gegroet op deze dag? laatst = de dag van de vorige groet ('' = nog nooit). */
export const groetNodig = (laatst, vandaag) => !!vandaag && laatst !== vandaag;
/** Groeten? koud = de app is net (opnieuw) opgestart: dan altijd. Terug uit de achtergrond: alleen op een nieuwe dag. */
export const moetGroeten = ({ koud, laatst, vandaag }) => !!koud || groetNodig(laatst, vandaag);
export const magGroeten = (koud = false, vandaag = appDay()) => moetGroeten({ koud, laatst: cacheGet(GROET, ''), vandaag });
export const gegroet = (vandaag = appDay()) => cacheSet(GROET, vandaag);

/** Groet op Start, naar het uur van de dag: sleutel in nl.json/en.json. */
export function groet(uur = new Date().getHours()) {
  return uur < 6 ? 'groet.nacht' : uur < 12 ? 'groet.ochtend' : uur < 18 ? 'groet.middag' : 'groet.avond';
}

const dagenTussen = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
/**
 * Stemming op Start, passend bij jouw situatie: {staat, actie, kop, tekst, n}. kop/tekst = sleutels in nl.json.
 * 's nachts slaperig, vandaag al gelogd = juichen, een week niets = verdrietig, anders zwaaien.
 */
export function startStemming({ uur = new Date().getHours(), vandaag = appDay(), logs = allLogs() } = {}) {
  const laatst = logs.length ? logs[logs.length - 1].d : '', n = laatst ? dagenTussen(laatst, vandaag) : 0;
  if (uur < 6) return { staat: 'slapen', kop: 'groet.nacht', tekst: 'stemming.nacht' };
  if (laatst === vandaag) return { staat: 'rust', actie: 'juich', kop: groet(uur), tekst: 'stemming.vandaag' };
  if (laatst && n >= 7) return { staat: 'verdrietig', kop: 'stemming.misKop', tekst: 'stemming.mis', n };
  return { staat: 'rust', actie: 'hallo', kop: groet(uur), tekst: 'groet.vraag' };
}

/** Stemming bij een cijfer (10–100): {groep, staat, actie}. De actie speelt bij loslaten (zonder actie: klappen). */
export function cijferStemming(r) {
  if (r < 32) return { groep: 'laag', staat: 'verdrietig' };          // tot 1,5 ster
  if (r < 60) return { groep: 'twijfel', staat: 'denken' };            // tot 3 sterren
  if (r < 90) return { groep: 'goed', staat: 'rust' };
  if (r < 100) return { groep: 'top', staat: 'rust', actie: 'klap' };  // 4,5 ster
  return { groep: 'vijf', staat: 'rust', actie: 'juich' };             // 5 sterren
}

/** Tikken op een testmaatje: eerst de bewegingen, dan de stemmingen, dan terug naar zijn eigen stemming. */
export const TIKKEN = [{ actie: 'hallo' }, { actie: 'klap' }, { actie: 'juich' }, { staat: 'denken' }, { staat: 'slapen' }, { staat: 'verdrietig' }, { staat: null }];
