// Wat er bij elke stand van het spel hoort: het doek, het gordijn, hoe een antwoord eruitziet, en wat VoiceOver zegt. Alleen rekenwerk: spel.js weet waar we
// zijn (s), spelen.js wat er gebeurt, en spel-screen.js tekent wat hier uitkomt.
import { t } from '../../core/i18n/index.js';
import { aantalVan } from './klok.js';
import { puntenTekst, wanneer } from './tijden.js';

/** Je koos het goede antwoord. Een geschrapte vraag is voor niemand goed of fout. */
export const isGoed = s => !!s.uitkomst && !s.uitkomst.geschrapt && s.keuze === s.uitkomst.goed;
/** Het goede antwoord, in woorden. */
export const goedeAntwoord = s => s.antwoorden[s.uitkomst.goed - 1];

/**
 * Wat er op het doek staat. beeld: is er een beeld van de film? Niet als het te laat binnen is, of als de vraag niet over een film gaat. komt: de server moet je
 * punten nog tellen (logic.js).
 *   wacht   de quiz begint over …                klok    het licht is aan, en het gordijn schuift dicht
 *   film    de film waar de vraag over ging      zwart   dezelfde uitkomst, zonder beeld
 *   dicht   de tijd is om, de uitkomst komt zo   punten  klaar: wat je haalde
 *   stop, weg, mislukt, geschrapt, storing en laatste: een zin op het dichte gordijn
 */
export function doekVan(s, beeld, komt) {
  if (s.stop) return 'stop';
  if (s.deel === 'voor') return 'wacht';
  if (s.deel === 'na') return komt && !s.uitkomst ? 'laatste' : 'punten';   // zonder de laatste uitkomst is wat we telden misschien te laag
  const u = s.uitkomst;
  if (u?.geschrapt) return 'geschrapt';
  if (s.weg) return 'weg';
  if (s.deel === 'vraag') return 'klok';
  if (!u) return s.storing ? 'storing' : 'dicht';
  if (s.mislukt && !s.keuze) return 'mislukt';   // kende de server je antwoord toch, dan kwam alleen zijn bericht terug niet aan
  return beeld ? 'film' : 'zwart';
}
const OPEN = new Set(['film', 'zwart', 'punten']);
/** Het gordijn bij wat er op het doek staat: 'klok', 'open' of 'dicht' (gordijn.js). */
export const gordijnBij = doek => (doek === 'klok' ? 'klok' : OPEN.has(doek) ? 'open' : 'dicht');
/** De regel onderaan het doek, terwijl de vraag nog open staat: waarom je hem niet ziet. In een ander venster (o.elders) halen we hem pas op als je terug bent. */
export const hapertTekst = (doek, s, o) => (doek !== 'klok' ? '' : o.elders && !s.vraag ? t('quiz.spel.elders') : s.storing ? t('quiz.spel.storing') : '');
/** De zin op het dichte gordijn, of '' als er niets te zeggen valt. o = {week, nu} (spelen.js) */
export function zinVan(doek, s, o) {
  if (doek === 'stop') return t('quiz.spel.stop.' + s.stop, { w: o.week ? wanneer(o.week.startOp, o.nu) : '' });
  return ['weg', 'mislukt', 'geschrapt', 'storing', 'laatste'].includes(doek) ? t('quiz.spel.' + doek) : '';
}
/** Wat je haalde: {punten, goed, van}. Van de server zodra die geteld heeft, en tot dan (en bij het oefenen) wat je onderweg zag. */
export const gehaald = (s, o) => o.week?.punten || { punten: s.totaal, goed: s.aantalGoed, van: aantalVan(o.quiz) };

/** Hoe antwoord nr eruitziet: '' (nog te kiezen), 'mijn' (gekozen; of het goed is weet je nog niet), 'goed', 'mis' (gekozen, en fout) of 'uit'. */
export function soortVan(s, nr) {
  const u = s.uitkomst, bekend = !!u && !u.geschrapt, mijn = s.keuze === nr;
  if (bekend && u.goed === nr) return 'goed';
  if (mijn) return bekend ? 'mis' : 'mijn';
  return u || s.keuze || s.weg ? 'uit' : '';
}
/** Een tik op een antwoord doet niets (meer). */
export const staatVast = s => !s.vraag || !!s.keuze || s.weg || s.deel !== 'vraag';
/** Hoe antwoord nr heet voor VoiceOver: het nummer, het antwoord, of het van jou is en of het goed is. */
export const naamVan = (s, nr) => [`${nr}. ${s.antwoorden?.[nr - 1] ?? ''}`, s.keuze === nr && t('quiz.spel.jouw'), soortVan(s, nr) === 'goed' && t('quiz.spel.goed')].filter(Boolean).join(', ');

/** Wat VoiceOver uit zichzelf zegt, één keer per verandering. Een nieuwe vraag leest hij al voor, en de tijd noemt hij niet: dan hoor je de vraag niet meer. */
export function meldingVan(doek, s, o) {
  if (doek === 'punten') { const e = gehaald(s, o), goed = t('quiz.spel.goedVan', { n: e.goed, van: e.van }); return o.oefenen ? goed : `${puntenTekst(e.punten)}. ${goed}` }
  const zin = zinVan(doek, s, o) || hapertTekst(doek, s, o), u = s.uitkomst;
  if (!u || u.geschrapt || s.stop) return zin;
  const goed = isGoed(s) ? t('quiz.spel.meld.goed', { n: u.punten }) : t(s.keuze ? 'quiz.spel.meld.fout' : 'quiz.spel.meld.was', { a: goedeAntwoord(s) });
  return doek === 'mislukt' ? `${zin} ${goed}` : goed;
}
