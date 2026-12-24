// Wat alle knoppen van het quizbeheer delen: iets op de server doen met 'Bezig…' en een fout op de plek zelf, en bijwerken wat er vanzelf binnenkomt zonder
// iemand te storen die typt of net op een knop drukt.
import { $ } from '../../core/dom.js';
import { keepTop, registerSheetRefresh, topS } from '../../core/sheets.js';
import { toast } from '../../core/toast.js';
import { feedback } from '../../core/feedback/index.js';
import { isVoorgrond } from '../../core/levensloop.js';
import { zodraLos } from '../../core/vinger.js';
import { laad, laadWeek, nu, verander, volgendMoment, weekVan } from './logic.js';
import { foutTekst } from './woorden.js';

const MIJN = ['quizBeheer', 'quizWeek', 'qbFilms', 'qbVragen', 'qbPlak', 'qbVraag', 'qbTijd', 'qbSpelers', 'qbSpeler', 'qbNakijk'];
export const isTop = (...soorten) => soorten.includes(topS()?.k);
export const hier = () => isTop(...MIJN);
/** Het bovenste scherm opnieuw, als dat nog dit scherm is. */
export const teken = d => { if (topS() === d) keepTop() };

// ---------- wat vanzelf binnenkomt ----------
const TYPT = '#panel :is(textarea, select, input:not([type="checkbox"], [type="file"]))';
const typt = () => !!document.activeElement?.matches?.(TYPT);
let straks = false;
/** Opnieuw tekenen na iets wat vanzelf binnenkwam. Zit iemand in een veld, dan pas als die daar klaar is. */
export function herteken() { if (typt()) { straks = true; return } straks = false; if (hier()) zodraLos(tekenNu) }
function tekenNu() { if (hier()) keepTop() }
$('#panel').addEventListener('focusout', () => { if (straks) setTimeout(() => { if (straks) herteken() }, 60) });
for (const k of ['quizWeek', 'qbVragen', 'qbVraag']) registerSheetRefresh(k, herteken);   // de titel van een film is binnen

/** Zo vaak (ms) kijken we of de winnaar iets terugschreef, zolang die week in beeld staat. */
const PRAAT = 60_000;
let klok = 0;
/** Zet de wekker voor het moment waarop er iets verandert (de groep gaat open, de uitslag is er). Mag na elke stap in de app. */
export function wek() {
  clearTimeout(klok); klok = 0; if (!hier() || !isVoorgrond()) return;
  const d = topS(), praat = d.k === 'quizWeek' && weekVan(d.id)?.prijs ? PRAAT : Infinity, over = Math.min(volgendMoment() - nu() + 1500, praat);
  if (over < Infinity) klok = setTimeout(ververs, Math.min(over, 2 ** 31 - 1));
}
/** Alles wat in beeld staat opnieuw ophalen. */
export async function ververs() {
  const id = topS()?.id; if (!hier()) return;
  await Promise.all([laad(), ...(id ? [laadWeek(id)] : [])]); herteken(); wek();
}

// ---------- een knop die iets op de server doet ----------
/** Deze fouten zeggen dat het scherm achterloopt: dan halen we de week opnieuw op, zodat er staat wat er echt kan. */
const VEROUDERD = new Set(['te-laat', 'te-vroeg', 'te-weinig', 'geen-vragen', 'niet-gevonden', 'botst', 'niemand']);
/**
 * werk() → het antwoord van core/gedeeld/quizbeheer.js. naam komt in d.bezig, zodat de knop zelf 'Bezig…' kan zeggen, en bij een fout in d.foutBij, zodat
 * die bij de knop staat (foutVan in delen.js). Loopt er al iets, dan gebeurt er niets (twee keer snel tikken). gelukt: een melding, of een functie met het
 * antwoord. → het antwoord, of undefined als er niets gebeurde.
 */
export async function doe(d, naam, werk, gelukt) {
  if (d.bezig) return undefined;
  Object.assign(d, { bezig: naam, fout: null }); teken(d);
  const r = await verander(werk); d.bezig = null; if (r.fout === 'weg') return r;
  if (r.fout) {
    feedback('fout'); if (topS() === d) { Object.assign(d, { fout: r.fout, foutBij: naam }); keepTop() } else toast(foutTekst(r.fout));
    if (VEROUDERD.has(r.fout)) ververs(); return r;
  }
  for (const k of Object.keys(d)) if (k.startsWith('zeker')) delete d[k];   // 'Tik nogmaals' hoort bij wat er stond
  feedback('gelukt'); if (typeof gelukt === 'function') gelukt(r); else if (gelukt) toast(gelukt);
  teken(d); wek(); return r;
}
