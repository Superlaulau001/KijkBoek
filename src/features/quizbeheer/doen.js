// Wat alle knoppen van het quizbeheer delen: iets op de server doen met 'Bezig…' en een fout op de plek zelf, een tweede tik vragen, en bijwerken wat er
// vanzelf binnenkomt zonder iemand te storen die typt of net op een knop drukt.
import { $ } from '../../core/dom.js';
import { zeker } from '../../core/actions.js';
import { keepTop, onShow, registerSheetRefresh, topS } from '../../core/sheets.js';
import { toast } from '../../core/toast.js';
import { feedback } from '../../core/feedback/index.js';
import { isVoorgrond } from '../../core/levensloop.js';
import { zodraLos } from '../../core/vinger.js';
import { hertekenInstellingen, inInstellingen } from '../instellingen/open.js';
import { laad, laadWeek, nu, stand, verander, volgendMoment, weekVan } from './logic.js';
import { foutTekst, tk } from './woorden.js';
import { isBovenaan, laatZien, opPlek } from './plek.js';

const MIJN = ['quizBeheer', 'quizWeek', 'qbFilms', 'qbVragen', 'qbPlak', 'qbVraag', 'qbTijd', 'qbSpelers', 'qbSpeler', 'qbNakijk'];
export const isTop = (...soorten) => soorten.includes(topS()?.k);
export const hier = () => isTop(...MIJN);
/** Er is iets nieuws te laten zien. d.bovenaan zegt het scherm dat dat nu bovenaan mag komen. */
function nieuws(d) { d.bovenaan = isBovenaan(); opPlek(); d.bovenaan = false }
/** Het bovenste scherm opnieuw, als dat nog dit scherm is. */
export const teken = d => { if (topS() === d) nieuws(d) };

// ---------- wat vanzelf binnenkomt ----------
const TYPT = '#panel :is(textarea, select, input:not([type="checkbox"], [type="file"]))';
/** Een leeg antwoordveld telt niet: na het versturen sta je daar nog in, en wacht je juist op wat de winnaar terugschrijft. */
const typt = () => { const a = document.activeElement; return !!a?.matches?.(TYPT) && !(a.dataset?.qbAntwoord && !a.value) };
let straks = false;
/** Opnieuw tekenen na iets wat vanzelf binnenkwam. Typt iemand, dan pas als die daar klaar is. Ook in Instellingen staat hoe het met de quiz gaat (quizBlok in
 *  overzicht-screen.js). */
export function herteken() { if (typt()) { straks = true; return } straks = false; if (hier() || inInstellingen()) zodraLos(tekenNu) }
function tekenNu() { if (hier()) nieuws(topS()); else hertekenInstellingen() }
$('#panel').addEventListener('focusout', () => { if (straks) setTimeout(() => { if (straks) herteken() }, 60) });
for (const k of ['quizWeek', 'qbVragen', 'qbVraag']) registerSheetRefresh(k, herteken);   // de titel van een film is binnen

/** Zo vaak (ms) kijken we of de winnaar iets terugschreef, zolang die week in beeld staat. En of de server het weer doet, als ophalen niet lukte. */
const PRAAT = 60_000;
let klok = 0;
/** Zet de wekker voor het moment waarop er iets verandert (de groep gaat open, de uitslag is er). Mag na elke stap in de app. */
export function wek() {
  clearTimeout(klok); klok = 0; if (!hier() || !isVoorgrond()) return;
  const d = topS(), { fout, mis } = stand(), vaak = fout || mis.has(d.id) || (d.k === 'quizWeek' && weekVan(d.id)?.prijs);
  const over = Math.min(volgendMoment() - nu() + 1500, vaak ? PRAAT : Infinity);
  if (over < Infinity) klok = setTimeout(ververs, Math.min(over, 2 ** 31 - 1));
}
/** Alles wat in beeld staat opnieuw ophalen. */
export async function ververs() {
  const id = topS()?.id; if (!hier()) return;
  await Promise.all([laad(), ...(id ? [laadWeek(id)] : [])]); herteken(); wek();
}

/** Op het klembord staan gewone spaties, ook waar het scherm een regel bij elkaar houdt ('30 januari'): die vindt elke website. → lukte het? */
export async function kopieer(tekst) {
  const gelukt = await Promise.resolve().then(() => navigator.clipboard.writeText(tekst.replace(/\u00a0/g, ' '))).then(() => true, () => false);
  feedback(gelukt ? 'gelukt' : 'fout'); toast(gelukt ? tk('gekopieerd') : foutTekst('geen-kopie')); return gelukt;
}

// ---------- een knop die het twee keer vraagt ----------
/** De eerste tik stelt de vraag en schuift in beeld wat er dan gebeurt (zekerKnop in delen.js). → true als het mag. */
export function weetZeker(d, naam, wat = true) { if (zeker(d, naam, wat)) return true; keepTop(); laatZien(`[data-uitleg="${naam}"]`); return false }
/** 'Tik nogmaals' hoort bij wat er stond. Is er iets gebeurd, of was je in een ander venster, dan begint de vraag opnieuw. */
export const vergeetVraag = d => { for (const k of Object.keys(d)) if (k.startsWith('zeker')) delete d[k] };
onShow(() => { if (hier()) vergeetVraag(topS()) });

// ---------- een knop die iets op de server doet ----------
/** Deze fouten zeggen dat het scherm achterloopt: dan halen we de week opnieuw op, zodat er staat wat er echt kan. */
const VEROUDERD = new Set(['te-laat', 'te-vroeg', 'te-weinig', 'geen-vragen', 'niet-gevonden', 'botst', 'niemand']);
/**
 * werk() → het antwoord van core/gedeeld/quizbeheer.js. naam komt in d.bezig, zodat de knop zelf 'Bezig…' kan zeggen, en bij een fout in d.foutBij, zodat
 * die bij de knop staat (foutVan in delen.js). Loopt er al iets, dan gebeurt er niets (twee keer snel tikken). gelukt: een melding, of een functie met het
 * antwoord; ook als dit venster intussen dicht is. mis: wat een melding dan zegt als het niet lukte. vooraf: zie verander in logic.js.
 * → het antwoord, of undefined als er niets gebeurde.
 */
export async function doe(d, naam, werk, gelukt, { mis = '', vooraf } = {}) {
  if (d.bezig) return undefined;
  Object.assign(d, { bezig: naam, fout: null }); teken(d);
  const r = await verander(werk, vooraf); d.bezig = null; if (r.fout === 'weg') return r;
  if (r.fout) {
    feedback('fout'); Object.assign(d, { fout: r.fout, foutBij: naam });
    if (topS() === d) { teken(d); laatZien('[data-fout]') } else toast(mis || foutTekst(r.fout));
    if (VEROUDERD.has(r.fout)) ververs(); return r;
  }
  vergeetVraag(d); feedback('gelukt'); if (typeof gelukt === 'function') gelukt(r); else if (gelukt) toast(gelukt);
  if (topS() === d) teken(d); else herteken();   // was je al terug, dan staat het nieuws in het scherm waar je nu bent
  wek(); return r;
}
