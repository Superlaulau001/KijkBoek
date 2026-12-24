// De knoppen bij de prijs: overnemen wat de winnaar koos, met hem praten, de kaartjes sturen, het invulkaartje opnieuw openzetten en doorgeven.
import { $ } from '../../core/dom.js';
import { registerActions, registerAttrs, zeker } from '../../core/actions.js';
import { keepTop, onSheetClose, topS } from '../../core/sheets.js';
import { toast } from '../../core/toast.js';
import { feedback } from '../../core/feedback/index.js';
import { sluitBeeld } from '../../core/beeld.js';
import { geefDoor, heropen, nieuwPad, stuur, stuurBeeld } from '../../core/gedeeld/quizbeheer.js';
import { heleWeek } from './logic.js';
import { huidigePrijs } from './taken.js';
import { maakKaartje, opPlaatje } from './kaartje.js';
import { MAX_BEELDEN, keuzeVan } from './prijs-screen.js';
import { foutTekst, tk } from './woorden.js';
import { doe, herteken, isTop, teken } from './doen.js';

const prijsNu = d => (isTop('quizWeek') ? huidigePrijs(heleWeek(d.id)) : null);
opPlaatje(herteken);

/** Op het klembord staan gewone spaties, ook waar het scherm een regel bij elkaar houdt ('30 januari'): die vindt elke website. */
async function kopieer(tekst) {
  try { await navigator.clipboard.writeText(tekst.replace(/\u00a0/g, ' ')); feedback('gelukt'); toast(tk('prijs.gekopieerd')) } catch {
    feedback('fout'); toast(foutTekst('geen-kopie'));
  }
}
/** Een knop met 'Tik nogmaals', die daarna iets met de prijs doet. */
const metZeker = (naam, werk) => () => {
  const d = topS(), p = prijsNu(d); if (!isTop('quizWeek') || d.bezig) return;
  if (!zeker(d, naam)) return keepTop();
  doe(d, naam, () => werk(d, p));
};

/** Weg uit het geheugen: de plaatjes die je koos. Ging je terug zonder te sturen, dan ruimen we ze op bij de volgende keer kiezen, of als alles dichtgaat. */
const ruimOp = d => { d?.beelden?.forEach(sluitBeeld); if (d) d.beelden = [] };
let laatst = null;
onSheetClose(() => { ruimOp(laatst); laatst = null });

/** Eerst de plaatjes in de bak, dan het bericht. Een plaatje houdt zijn pad: gaat er halverwege iets mis, dan begint 'nog eens' niet opnieuw. */
async function stuurKaartjes(d, p) {
  for (const b of d.beelden) {
    b.pad ||= nieuwPad(p.id, b.blob.type); if (b.er) continue;
    const r = await stuurBeeld(b.pad, b.blob); if (r.fout) return r; b.er = true;
  }
  const r = await stuur(p.id, '', d.beelden.map(b => b.pad)); if (r.ok) { ruimOp(d); d.andere = false }
  return r;
}

registerActions({
  qbKopieAlles() { const p = prijsNu(topS()); if (p) kopieer(keuzeVan(p).map(([, label, waarde]) => `${label}: ${waarde}`).join('\n')) },
  qbStuurBeelden: metZeker('zekerStuur', stuurKaartjes),
  qbHeropen: metZeker('zekerOpen', (d, p) => heropen(p.id)),
  qbGeefDoor: metZeker('zekerDoor', d => geefDoor(d.id)),
  qbAndere() { const d = topS(); if (isTop('quizWeek')) { d.andere = !d.andere; keepTop() } }
}, { account: 'profiel' });
registerAttrs({
  qbKopie(b, e, veld) { const p = prijsNu(topS()), regel = p && keuzeVan(p).find(([k]) => k === veld); if (regel) kopieer(regel[2]) },
  qbEerder(b, e, id) { const d = topS(); if (isTop('quizWeek')) { d.eerder = d.eerder === id ? null : id; keepTop() } },
  qbStuur(b, e, id) {
    const d = topS(), tekst = isTop('quizWeek') && d.tekst?.[id]?.trim(); if (!tekst) return;
    doe(d, 'praat-' + id, () => stuur(id, tekst), () => { if (d.tekst[id].trim() === tekst) d.tekst[id] = '' });   // typte je al verder, dan blijft dat staan
  },
  qbBeeldWeg(b, e, i) { const d = topS(); if (!isTop('quizWeek') || d.bezig) return; d.beelden.splice(+i, 1).forEach(sluitBeeld); delete d.zekerStuur; keepTop() }
}, { account: 'profiel' });

/** Een of meer gekozen schermafbeeldingen klaarmaken. Meer dan vier passen er niet. */
async function kies(d, bestanden) {
  if (d.openen || d.bezig) return;
  if (laatst !== d) ruimOp(laatst); laatst = d; d.beelden ||= [];
  const plek = MAX_BEELDEN - d.beelden.length; Object.assign(d, { openen: true, fout: null }); delete d.zekerStuur; keepTop();
  for (const f of bestanden.slice(0, plek)) {
    try { d.beelden.push(await maakKaartje(f)) } catch (e) {
      console.warn('Kaartje openen mislukt:', e); feedback('fout');
      Object.assign(d, { fout: e.message === 'te-groot' ? 'te-groot' : 'geen-foto', foutBij: 'openen' });
    }
  }
  d.openen = false; if (laatst !== d) return ruimOp(d);   // intussen is alles dichtgedaan
  if (bestanden.length > plek) toast(tk('prijs.hooguit', { n: MAX_BEELDEN })); teken(d);
}
const paneel = $('#panel');
paneel.addEventListener('change', e => {
  const d = topS(), el = e.target; if (d?.k !== 'quizWeek' || el.id !== 'qb-beeld' || !el.files?.length) return;
  const gekozen = [...el.files]; el.value = ''; kies(d, gekozen);   // leeg, zodat je dezelfde nog eens kunt kiezen
});
paneel.addEventListener('input', e => {
  const d = topS(), el = e.target, id = el.dataset?.qbAntwoord; if (d?.k !== 'quizWeek' || !id) return;
  (d.tekst ||= {})[id] = el.value; el.style.height = ''; el.style.height = el.scrollHeight + 'px';
  el.nextElementSibling?.setAttribute('aria-disabled', !el.value.trim());
});
