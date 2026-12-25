// De knoppen bij de prijs: overnemen wat de winnaar koos, met hem praten, de kaartjes sturen, het invulkaartje opnieuw openzetten en doorgeven.
import { $ } from '../../core/dom.js';
import { registerActions, registerAttrs } from '../../core/actions.js';
import { keepTop, onSheetClose, topS } from '../../core/sheets.js';
import { toast } from '../../core/toast.js';
import { feedback } from '../../core/feedback/index.js';
import { sluitBeeld } from '../../core/beeld.js';
import { geefDoor, heropen, nieuwPad, stuur, stuurBeeld } from '../../core/gedeeld/quizbeheer.js';
import { heleWeek, nietsTerug, stand } from './logic.js';
import { huidigePrijs, schreef } from './taken.js';
import { maakKaartje, opPlaatje, plaatjesOpnieuw } from './kaartje.js';
import { MAX_BEELDEN, keuzeVan } from './prijs-screen.js';
import { foutTekst, tk } from './woorden.js';
import { doe, herteken, isTop, teken, weetZeker } from './doen.js';
import { groei } from './plek.js';

const prijsNu = d => (isTop('quizWeek') ? huidigePrijs(heleWeek(d.id)) : null);
opPlaatje(herteken);

/** Op het klembord staan gewone spaties, ook waar het scherm een regel bij elkaar houdt ('30 januari'): die vindt elke website. */
async function kopieer(tekst) {
  try { await navigator.clipboard.writeText(tekst.replace(/\u00a0/g, ' ')); feedback('gelukt'); toast(tk('prijs.gekopieerd')) } catch {
    feedback('fout'); toast(foutTekst('geen-kopie'));
  }
}
/** Een knop met 'Tik nogmaals', die daarna iets met de prijs doet. Ging de prijs intussen naar iemand anders, dan vraagt hij het opnieuw. */
const metZeker = (naam, werk) => () => {
  const d = topS(), p = prijsNu(d); if (isTop('quizWeek') && !d.bezig && !d.openen && weetZeker(d, naam, p?.id ?? true)) werk(d, p);
};

// ---------- de kaartjes ----------
/** Weg uit het geheugen: de plaatjes die je koos. Ging je terug zonder te sturen, dan ruimen we ze op bij de volgende keer kiezen, of als alles dichtgaat. */
const ruimOp = d => { d?.beelden?.forEach(sluitBeeld); if (d) d.beelden = [] };
let laatst = null;
export function vergeetKeuze() { ruimOp(laatst); laatst = null }
onSheetClose(vergeetKeuze);

/** Eerst de plaatjes in de bak, dan het bericht. Een plaatje houdt zijn pad: gaat er halverwege iets mis, dan begint 'nog eens' niet opnieuw. Doe je het
 *  venster intussen dicht, dan gaat het gewoon door (rij houdt de plaatjes vast), en zegt een melding hoe het afliep. */
function stuurKaartjes(d, p) {
  const rij = [...d.beelden || []]; if (!rij.length) return;
  doe(d, 'zekerStuur', () => stuur(p.id, '', rij.map(b => b.pad)), () => {
    ruimOp(d); d.andere = false; if (topS() !== d) toast(tk('stand.verstuurd'));
  }, { mis: tk('prijs.nietVerstuurd'), vooraf: async () => {
    for (const b of rij) {
      b.pad ||= nieuwPad(p.id, b.blob.type); if (b.er) continue;
      const r = await stuurBeeld(b.pad, b.blob); if (r.fout) return r; b.er = true;
    }
    return null;
  } });
}
/** Een of meer gekozen schermafbeeldingen klaarmaken. Meer dan vier passen er niet. */
async function kies(d, bestanden) {
  if (d.openen || d.bezig) return;
  if (laatst !== d) ruimOp(laatst); laatst = d; d.beelden ||= [];
  const plek = MAX_BEELDEN - d.beelden.length; Object.assign(d, { openen: true, fout: null }); delete d.zekerStuur; keepTop();
  for (const f of bestanden.slice(0, plek)) {
    try { const klaar = await maakKaartje(f); d.beelden.push(klaar) } catch (e) {
      console.warn('Kaartje openen mislukt:', e); feedback('fout');
      Object.assign(d, { fout: e.message === 'te-groot' ? 'te-groot' : 'geen-foto', foutBij: 'openen' });
    }
  }
  d.openen = false; if (laatst !== d) return ruimOp(d);   // intussen is alles dichtgedaan
  if (bestanden.length > plek) toast(tk('prijs.hooguit', { n: MAX_BEELDEN })); teken(d);
}

// ---------- praten ----------
/** Een bericht aan een winnaar. Wat je typte blijft staan tot het aankomt, ook als je dit venster intussen dichtdoet. */
function praat(id) {
  const d = topS(), { tekst } = stand(), zin = isTop('quizWeek') && tekst[id]?.trim(); if (!zin) return;
  // typte je al verder, dan blijft dat staan
  doe(d, 'praat-' + id, () => stuur(id, zin), () => { if (tekst[id].trim() === zin) tekst[id] = '' }, { mis: tk('prijs.berichtNiet') });
}

registerActions({
  qbKopieAlles() { const p = prijsNu(topS()); if (p) kopieer(keuzeVan(p).map(([, label, waarde]) => `${label}: ${waarde}`).join('\n')) },
  qbStuurBeelden: metZeker('zekerStuur', stuurKaartjes),
  qbHeropen: metZeker('zekerOpen', (d, p) => doe(d, 'zekerOpen', () => heropen(p.id))),
  qbGeefDoor: metZeker('zekerDoor', d => doe(d, 'zekerDoor', () => geefDoor(d.id))),
  qbAndere() { const d = topS(); if (isTop('quizWeek')) { d.andere = !d.andere; keepTop() } },
  qbPlaatjes() { if (isTop('quizWeek')) { plaatjesOpnieuw(); keepTop() } },
  /** Op 'Dank je wel!' hoeft niets terug. */
  qbNiets() { const p = isTop('quizWeek') && schreef(heleWeek(topS().id)); if (p) { nietsTerug(p.berichten.at(-1)); feedback('gelukt'); teken(topS()) } }
}, { account: 'profiel' });
registerAttrs({
  qbKopie(b, e, veld) { const p = prijsNu(topS()), regel = p && keuzeVan(p).find(([k]) => k === veld); if (regel) kopieer(regel[2]) },
  qbEerder(b, e, id) { const d = topS(); if (isTop('quizWeek')) { d.eerder = d.eerder === id ? null : id; keepTop() } },
  qbHelemaal(b, e, id) { const d = topS(); if (isTop('quizWeek')) { d.helemaal = id; teken(d) } },
  qbStuur: (b, e, id) => praat(id),
  qbBeeldWeg(b, e, i) { const d = topS(); if (!isTop('quizWeek') || d.bezig) return; d.beelden.splice(+i, 1).forEach(sluitBeeld); delete d.zekerStuur; keepTop() }
}, { account: 'profiel' });

const paneel = $('#panel');
paneel.addEventListener('change', e => {
  const d = topS(), el = e.target; if (d?.k !== 'quizWeek' || el.id !== 'qb-beeld' || !el.files?.length) return;
  const gekozen = [...el.files]; el.value = ''; kies(d, gekozen);   // leeg, zodat je dezelfde nog eens kunt kiezen
});
paneel.addEventListener('input', e => {
  const d = topS(), el = e.target, id = el.dataset?.qbAntwoord; if (d?.k !== 'quizWeek' || !id) return;
  stand().tekst[id] = el.value; groei(el); el.nextElementSibling?.setAttribute('aria-disabled', !!d.bezig || !el.value.trim());
});
// Enter verstuurt en Shift+Enter geeft een nieuwe regel, net als in Chat.
paneel.addEventListener('keydown', e => {
  const id = e.target.dataset?.qbAntwoord; if (id && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); praat(id) }
});
