// Klopt een quizvraag? Fouten houden hem tegen (de server weigert hem ook), tips zeggen alleen waar je nog eens naar moet kijken. Rekenwerk, zonder scherm:
// er komt een lijst {wat, …} uit, en de woorden staan in nl.json en en.json.
import { VRAGEN } from '../quiz/klok.js';

export const MAX = { vraag: 120, antwoord: 40, bron: 300 }, LETTERS = ['A', 'B', 'C', 'D'];
/** Zoveel van elk niveau. */
export const NIVEAUS = { makkelijk: 4, gemiddeld: 7, moeilijk: 4 };
/** Lengte zoals de server hem telt: een emoji is één teken. */
export const lengte = s => [...s].length;
const ONZICHTBAAR = /[\u00AD\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g;
/** Tekst zoals de server hem bewaart: alle witruimte één spatie, en niets wat je niet ziet (dat komt mee bij plakken, en de server weigert het). */
export const net = s => String(s ?? '').normalize('NFC').replace(ONZICHTBAAR, '').replace(/[\s\u0085\p{Cc}]+/gu, ' ').trim();

/** film = de titel zoals hij in de tekst stond, zolang we niet weten welke film dat is (filmId). goed: 1–4, of 0 zolang niemand zei welk antwoord het is. */
export const legeVraag = () => ({ vraag: '', antwoorden: ['', '', '', ''], goed: 0, filmId: null, film: '', bron: '', niveau: null });
export const isLeeg = v => !v || !(v.vraag || v.antwoorden.some(Boolean) || v.bron || v.film || v.filmId || v.niveau);
const klein = s => s.toLocaleLowerCase('nl');

/** Wat er aan een vraag niet klopt. Leeg = hij kan naar de server. */
export function fouten(v) {
  const uit = [], { vraag, antwoorden: a } = v, leeg = LETTERS.filter((_, i) => !a[i]);
  if (!vraag) uit.push({ wat: 'vraagLeeg' }); else if (lengte(vraag) > MAX.vraag) uit.push({ wat: 'vraagLang', n: lengte(vraag), max: MAX.vraag });
  if (leeg.length) uit.push({ wat: 'antwoordLeeg', letters: leeg });
  a.forEach((x, i) => {
    const letter = LETTERS[i], als = x ? a.findIndex(y => klein(y) === klein(x)) : i;
    if (lengte(x) > MAX.antwoord) uit.push({ wat: 'antwoordLang', letter, n: lengte(x), max: MAX.antwoord });
    if (als < i) uit.push({ wat: 'antwoordDubbel', a: LETTERS[als], b: letter });
  });
  if (!v.goed && leeg.length < a.length) uit.push({ wat: 'goedOnbekend' });
  if (lengte(v.bron) > MAX.bron) uit.push({ wat: 'bronLang', n: lengte(v.bron), max: MAX.bron });
  return uit;
}

/**
 * Wat het formulier daarvan zegt terwijl je nog bezig bent. Een veld waar je nog niet aan toe was zie je zo: daar hoort geen rode regel bij. Sloeg je er een
 * over, dan wel. En hoeveel tekens er te veel zijn, staat al bij het veld zelf. De lijst met alle vragen zegt wel alles.
 */
export function bijTypen(v) {
  const a = v.antwoorden, overgeslagen = l => a.slice(LETTERS.indexOf(l)).some(Boolean);
  const mag = { vraagLeeg: a.some(Boolean), goedOnbekend: a.every(Boolean), vraagLang: false, antwoordLang: false };
  return fouten(v).map(f => (f.letters ? { ...f, letters: f.letters.filter(overgeslagen) } : f)).filter(f => (mag[f.wat] ?? true) && f.letters?.length !== 0);
}

// Elke speler ziet een eigen volgorde: 'de bovenstaande' en 'A en B' slaan dan nergens op.
const VERWIJST = /\b(?:boven|onder)(?:staande?|genoemde?)\b|\b(?:alledrie|allevier)\b/i;
const ALLEMAAL = /\b(?:alle|geen van|all|none|both)\b.*\b(?:drie|vier|above|below|antwoorden|answers)\b/i;
const LETTERPAAR = /(?:^|\s)\(?[A-D]\)?\s*(?:en|of|and|or|&|\+|,)\s*\(?[A-D]\)?(?=$|[\s,.])|\b[Aa](?:ntwoord|nswer)\s+[A-D]\b/;
/** Het antwoord dat opvallend langer is dan de andere drie (vaak verraadt dat het goede), of -1. */
function uitschieter(antwoorden) {
  const l = antwoorden.map(lengte), i = l.indexOf(Math.max(...l)), rest = Math.max(...l.filter((_, j) => j !== i));
  return l[i] - rest >= 12 && l[i] >= rest * 1.7 ? i : -1;
}
/** Waar je nog even naar moet kijken. films = de TMDB-nummers van deze week. */
export function tips(v, films) {
  const uit = [], lang = v.antwoorden.every(Boolean) ? uitschieter(v.antwoorden) : -1;
  if (lang >= 0 && lengte(v.antwoorden[lang]) <= MAX.antwoord) uit.push({ wat: 'langer', letter: LETTERS[lang] });
  v.antwoorden.forEach((x, i) => { if ([VERWIJST, ALLEMAAL, LETTERPAAR].some(r => r.test(x))) uit.push({ wat: 'volgorde', letter: LETTERS[i] }) });
  if (v.filmId ? !films.includes(v.filmId) : v.film) uit.push({ wat: 'andereFilm', film: v.film, filmId: v.filmId });
  for (const [k, wat] of [['bron', 'geenBron'], ['niveau', 'geenNiveau']]) if (!v[k]) uit.push({ wat });
  if (!v.filmId && !v.film) uit.push({ wat: 'geenFilm' });
  return uit;
}

/** Hoeveel er van elk niveau zijn: {makkelijk, gemiddeld, moeilijk}. */
export const verdeling = vragen => Object.fromEntries(Object.keys(NIVEAUS).map(n => [n, vragen.filter(v => v.niveau === n).length]));
/** Wat je pas ziet als je alle vragen naast elkaar legt. vragen = [{nr, …vraag}], zonder de lege. */
export function lijstTips(vragen) {
  const uit = [], n = verdeling(vragen), woorden = s => ` ${klein(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
  if (vragen.length === VRAGEN && Object.entries(NIVEAUS).some(([k, hoort]) => n[k] !== hoort)) uit.push({ wat: 'verdeling', ...n });
  const titels = vragen.map(v => woorden(v.film));
  vragen.forEach((v, i) => {
    const eerder = vragen.slice(0, i).find(x => v.vraag && woorden(x.vraag) === woorden(v.vraag)); if (eerder) uit.push({ wat: 'zelfde', a: eerder.nr, b: v.nr });
    // een kort woord of een filmtitel komt vanzelf vaker voor
    const goed = woorden(v.antwoorden[v.goed - 1] || ''); if (goed.length < 7 || titels.includes(goed)) return;
    const elders = vragen.find(x => x !== v && woorden(x.vraag).includes(goed)); if (elders) uit.push({ wat: 'verklapt', a: v.nr, b: elders.nr });
  });
  return uit;
}
