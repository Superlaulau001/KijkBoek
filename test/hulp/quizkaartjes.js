// Hulp voor test/quizbeheer-kaartjes.test.js en quizbeheer-versturen.test.js: Sanne won de filmquiz, en Laurens stuurt haar de kaartjes.
import assert from 'node:assert/strict';
import {
  L, begin, closeSheet, denk, druk, drukZeker, foto, fotos, houdVast, kiesFotos, loop, open, rust, staat, tikOp, typ
} from './quizbeheerscherm.js';

/** De server en de week, vanaf gewonnen(). */
export let s, w;
export const WACHT = 'Oh wacht, kan het ook een dag later?', KAARTJES = 'Hier zijn je kaartjes. Veel plezier bij de film!';
export const ONDERWEG = ['De kaartjes worden verstuurd', 'Bezig…'], MIS = 'Kaartjes versturen lukte niet Ze staan nog klaar.';
export const FOUT = 'De server reageert niet. Probeer het zo opnieuw.';
/** Naar de week, zoals het in de app gaat: vanuit het overzicht. */
export const naarWeek = async () => { await open('quizBeheer'); await tikOp('qbWeek', w.id) };
export const kies = async n => { if (n) await kiesFotos(...Array.from({ length: n }, (_, i) => foto(i + 1))) };
/** Het toestel is nog bezig met een plaatje openen. → nu is het open */
export async function kiesTraag(n) {
  let klaar; fotos.wacht = new Promise(r => { klaar = r }); await kiesFotos(foto(n));
  return () => { klaar(); fotos.wacht = null; return rust(200) };
}
/** Sanne won en vulde haar kaartje in. De week staat open, en er zijn n schermafbeeldingen gekozen. → haar prijs, zoals de server hem kent */
export async function gewonnen(n = 0, o = {}) {
  ({ s, w } = await begin('2027-01-21', '12:01', { speel: true })); await L.laadWeek(w.id); s.vulIn(w, o); await naarWeek(); await kies(n); return s.huidige(w);
}
/** Hoe vaak er kaartjes gingen, hoeveel mails daarover, en hoeveel plaatjes er in de bak staan. */
export const weg = p => [p.berichten.filter(b => b.kaart === 'kaartjes').length, s.mails.filter(m => m[0] === 'kaartjes').length, Object.keys(s.bak).length];
/** Een berichtje aan de winnaar. */
export async function antwoord(p, zin = 'Dat kan!') {
  await typ('input', { dataset: { qbAntwoord: p.id }, value: zin, nextElementSibling: null }); await tikOp('qbStuur', p.id);
}
/** De app opnieuw geopend: wat in het geheugen stond is weg, wat op het toestel staat niet. */
export const herstart = async () => { closeSheet(); await loop(400); L.vergeetBeheer(); await L.laad() };
/** Verstuurd, en het antwoord van de server laat op zich wachten. → laat het komen */
export async function verstuur(wacht) {
  await druk('qbStuurBeelden'); denk(); const los = houdVast(s, wacht); await druk('qbStuurBeelden'); staat('Bezig…'); return los;
}
/** Verstuurd, en het gaat mis. hoe: 'voor' (ze kwamen niet aan), of 'na' (wel, maar het antwoord van de server niet). */
export async function mislukt(hoe = 'voor') {
  s.stuk = naam => (naam === 'quiz_stuur' ? hoe : null); await drukZeker('qbStuurBeelden'); s.stuk = null; assert.ok(s.keren('quiz_stuur')); staat(MIS);
}
