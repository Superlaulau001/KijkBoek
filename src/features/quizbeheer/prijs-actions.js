// De knoppen bij de prijs: overnemen wat de winnaar koos, met hem praten, de kaartjes sturen, het invulkaartje opnieuw openzetten en doorgeven.
import { $ } from '../../core/dom.js';
import { registerActions, registerAttrs } from '../../core/actions.js';
import { keepTop, onSheetClose, topS } from '../../core/sheets.js';
import { toast } from '../../core/toast.js';
import { feedback } from '../../core/feedback/index.js';
import { sluitBeeld } from '../../core/beeld.js';
import { geefDoor, heropen, nieuwPad, stuur, stuurBeeld } from '../../core/gedeeld/quizbeheer.js';
import { heleWeek, heleWeken, nietsTerug, opWeek, stand, vraagWeek } from './logic.js';
import { huidigePrijs, openBerichten, winnaarEruit } from './taken.js';
import { maakKaartje, opPlaatje, plaatjesOpnieuw } from './kaartje.js';
import { MAX_BEELDEN, keuzeVan, stuurVraag } from './prijs-screen.js';
import { tk } from './woorden.js';
import { doe, herteken, isTop, kopieer, teken, weetZeker } from './doen.js';

const prijsVan = d => huidigePrijs(heleWeek(d.id)), prijsNu = d => (isTop('quizWeek') ? prijsVan(d) : null);
opPlaatje(herteken);

/** Een knop met 'Tik nogmaals', die daarna iets met de prijs doet. Ging de prijs intussen naar iemand anders, dan vraagt hij het opnieuw. */
const metZeker = (naam, werk) => () => {
  const d = topS(), p = prijsNu(d); if (isTop('quizWeek') && !d.bezig && !d.openen && weetZeker(d, naam, p?.id ?? true)) werk(d, p);
};

// ---------- de kaartjes ----------
/** Weg uit het geheugen: de plaatjes die je koos. Ging je terug zonder te sturen, dan ruimen we ze op bij de volgende keer kiezen, of als alles dichtgaat. */
const ruimOp = d => { d?.beelden?.forEach(sluitBeeld); if (d) d.beelden = [] };
let laatst = null;   // het venster met een keuze die nog niet verstuurd is
function losOp() { ruimOp(laatst); laatst = null }
onSheetClose(losOp);
/** Bij uitloggen: ook wat nog onderweg was, of niet aankwam. */
export function vergeetKeuze() { losOp(); for (const heel of heleWeken()) ruimOp(huidigePrijs(heel)?.zending) }

const STUUR = 'zekerStuur', gaat = d => d.bezig === STUUR;
/** Wat je verstuurt hoort vanaf dan bij de prijs. p.zending is het venster waar het vandaan komt, met de plaatjes, of het nog bezig is, en wat er misging. Doe
 *  je de week dicht en weer open, dan krijg je dat venster terug (openWeek in week-actions.js). */
const isZending = d => prijsVan(d)?.zending === d, zijnEr = (p, rij) => rij.length > 0 && rij.every(b => b.pad && p.beelden.includes(b.pad));
/** Hoeven deze kaartjes niet meer weg? Ze zijn er al (ook als alleen het antwoord van de server niet aankwam), of het lukte niet en intussen is er iets
 *  veranderd: ze gingen vanaf een ander toestel, ze zijn voor een ander, of de winnaar mag opnieuw kiezen. */
function hoeftNiet(z, p, oud, heel) {
  if (p?.id !== oud.id || zijnEr(p, z.beelden)) return true; if (gaat(z)) return false;
  return p.gestuurdOp !== oud.gestuurdOp || winnaarEruit(heel) || (p.stand === 'invullen' && oud.stand !== 'invullen');
}
opWeek((heel, was) => {
  const oud = huidigePrijs(was), z = oud?.zending, p = huidigePrijs(heel); if (!z) return;
  if (!hoeftNiet(z, p, oud, heel)) { p.zending = z; return } ruimOp(z); if (z.foutBij === STUUR) z.fout = null;
});
/** De vraag bij 'Stuur 2 kaartjes'. Begint die opnieuw, dan maakt de fout van de vorige keer plaats: anders lees je niet wat de winnaar nog schreef. */
function magWeg(d, p, weer = false) {
  const wat = stuurVraag(p); if (d[STUUR] !== wat) { d.weer = weer; if (d.foutBij === STUUR) d.fout = null } return weetZeker(d, STUUR, wat);
}
/** Eerst de plaatjes in de bak, dan het bericht. Een plaatje houdt zijn pad: gaat er halverwege iets mis, dan begint 'nog eens' niet opnieuw. Doe je het
 *  venster intussen dicht, dan gaat het gewoon door, en zegt een melding hoe het afliep. Vlak voor het bericht kijken we of de winnaar net nog iets schreef. Zo
 *  ja, dan gaat er nog niets weg en lees je dat eerst. Is het venster al dicht, dan gaan ze wel, en blijft dat bericht wachten (openBerichten in taken.js). */
async function stuurKaartjes(d, p) {
  const rij = d.beelden || [], kent = new Set(p.berichten.map(b => b.id)), gelezen = openBerichten(p).at(-1); if (!rij.length) return;
  p.zending = d; laatst = null;
  const r = await doe(d, STUUR, async () => {
    const er = await vraagWeek(d.id), hij = er.prijzen?.find(x => x.id === p.id); if (er.fout || (hij && zijnEr(hij, rij))) return er;
    if (hij && topS() === d && openBerichten(hij).some(b => !kent.has(b.id))) return { ...er, fout: 'bericht' };
    const uit = await stuur(p.id, '', rij.map(b => b.pad)); if (uit.ok && gelezen) nietsTerug(gelezen); return uit;
  }, () => { d.andere = false; if (topS() !== d) toast(tk('stand.verstuurd')) }, { mis: tk('prijs.nietVerstuurd'), vooraf: async () => {
    for (const b of rij) {
      b.pad ||= nieuwPad(p.id, b.blob.type); if (b.er) continue;
      const uit = await stuurBeeld(b.pad, b.blob); if (uit.fout) return uit; b.er = true;
    }
    return null;
  } });
  if (r?.fout === 'bericht') { const nu = prijsVan(d); delete nu.zending; laatst = d; magWeg(d, nu, true) }
  else if (r?.fout && topS() !== d) herteken();   // ook in het overzicht staat nu dat het niet lukte
}
/** Een of meer gekozen schermafbeeldingen klaarmaken. Meer dan vier passen er niet. */
async function kies(d, bestanden) {
  if (d.openen || gaat(d)) return;
  if (!isZending(d)) { if (laatst !== d) ruimOp(laatst); laatst = d } d.beelden ||= [];
  const plek = MAX_BEELDEN - d.beelden.length; Object.assign(d, { openen: true, fout: null }); delete d.zekerStuur; keepTop();
  for (const f of bestanden.slice(0, plek)) {
    try { const klaar = await maakKaartje(f); d.beelden.push(klaar) } catch (e) {
      console.warn('Kaartje openen mislukt:', e); feedback('fout');
      Object.assign(d, { fout: e.message === 'te-groot' ? 'te-groot' : 'geen-foto', foutBij: 'openen' });
    }
  }
  d.openen = false; if (laatst !== d && !isZending(d)) return ruimOp(d);   // intussen is alles dichtgedaan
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
  qbStuurBeelden() { const d = topS(), p = prijsNu(d); if (p && !d.bezig && !d.openen && magWeg(d, p)) stuurKaartjes(d, p) },
  qbHeropen: metZeker('zekerOpen', (d, p) => doe(d, 'zekerOpen', () => heropen(p.id))),
  qbGeefDoor: metZeker('zekerDoor', d => doe(d, 'zekerDoor', () => geefDoor(d.id))),
  qbAndere() { const d = topS(); if (isTop('quizWeek')) { d.andere = !d.andere; keepTop() } },
  qbPlaatjes() { if (isTop('quizWeek')) { plaatjesOpnieuw(); keepTop() } }
}, { account: 'profiel' });
registerAttrs({
  /** Op 'Dank je wel!' hoeft niets terug. id = het laatste bericht dat er stond toen je tikte. */
  qbNiets(b, e, id) {
    const x = isTop('quizWeek') && heleWeek(topS().id)?.prijzen.flatMap(p => p.berichten).find(y => y.id === id); if (!x) return;
    nietsTerug(x); feedback('gelukt'); teken(topS());
  },
  qbKopie(b, e, veld) { const p = prijsNu(topS()), regel = p && keuzeVan(p).find(([k]) => k === veld); if (regel) kopieer(regel[2]) },
  qbEerder(b, e, id) { const d = topS(); if (isTop('quizWeek')) { d.eerder = d.eerder === id ? null : id; keepTop() } },
  qbHelemaal(b, e, id) { const d = topS(); if (isTop('quizWeek')) { d.helemaal = id; teken(d) } },
  qbStuur: (b, e, id) => praat(id),
  qbBeeldWeg(b, e, i) {
    const d = topS(); if (!isTop('quizWeek') || gaat(d)) return; d.beelden.splice(+i, 1).forEach(sluitBeeld); delete d[STUUR];
    if (!d.beelden.length && isZending(d)) { delete prijsVan(d).zending; d.fout = null }   // er is niets meer om opnieuw te sturen
    keepTop();
  }
}, { account: 'profiel' });

const paneel = $('#panel');
paneel.addEventListener('change', e => {
  const d = topS(), el = e.target; if (d?.k !== 'quizWeek' || el.id !== 'qb-beeld' || !el.files?.length) return;
  const gekozen = [...el.files]; el.value = ''; kies(d, gekozen);   // leeg, zodat je dezelfde nog eens kunt kiezen
});
paneel.addEventListener('input', e => {
  const d = topS(), el = e.target, id = el.dataset?.qbAntwoord; if (d?.k !== 'quizWeek' || !id) return;
  stand().tekst[id] = el.value; el.nextElementSibling?.setAttribute('aria-disabled', !!d.bezig || !el.value.trim());
});
// Enter verstuurt en Shift+Enter geeft een nieuwe regel, net als in Chat.
paneel.addEventListener('keydown', e => {
  const id = e.target.dataset?.qbAntwoord; if (id && e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); praat(id) }
});
