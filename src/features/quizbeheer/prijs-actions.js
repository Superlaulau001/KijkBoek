// De knoppen bij de prijs: overnemen wat de winnaar koos, de kaartjes sturen, het invulkaartje opnieuw openzetten en doorgeven. Praten: praten.js.
import { $ } from '../../core/dom.js';
import { registerActions, registerAttrs } from '../../core/actions.js';
import { keepTop, onSheetClose, stapel, topS } from '../../core/sheets.js';
import { toast } from '../../core/toast.js';
import { feedback } from '../../core/feedback/index.js';
import { sluitBeeld } from '../../core/beeld.js';
import { geefDoor, heropen, nieuwPad, stuur, stuurBeeld } from '../../core/gedeeld/quizbeheer.js';
import { heleWeek, heleWeken, nietsTerug, opWeek, vraagWeek } from './logic.js';
import { huidigePrijs, magSturen, openBerichten, winnaarEruit } from './taken.js';
import { maakKaartje, opPlaatje, plaatjesOpnieuw } from './kaartje.js';
import { MAX_BEELDEN, keuzeVan, stuurVraag } from './prijs-screen.js';
import { blijftWachten } from './praten.js';
import { tk } from './woorden.js';
import { doe, herteken, isTop, kopieer, teken, weetZeker } from './doen.js';
import { laatZien } from './plek.js';

const prijsVan = d => huidigePrijs(heleWeek(d.id)), prijsNu = d => (isTop('quizWeek') ? prijsVan(d) : null);
opPlaatje(herteken);

/** Iets wat niet terug te draaien is: de kaartjes sturen (STUUR), of ze aan de volgende geven (DOOR). Dan lees je bij de vraag wat de winnaar nog schreef. */
const STUUR = 'zekerStuur', DOOR = 'zekerDoor', gaat = d => d.bezig === STUUR;
/** De vraag bij die twee knoppen. Kwam er iets bij, of ging de prijs intussen naar iemand anders, dan begint de vraag opnieuw, en maakt de fout van de vorige
 *  keer plaats: anders lees je niet wat er nieuw is. weer: je tikte al twee keer, en toen kwam er net een bericht tussen. */
function magWeg(d, naam, p, weer = false) {
  const wat = stuurVraag(p); if (d[naam] !== wat) { d.weer = weer ? naam : null; if (d.foutBij === naam) d.fout = null } return weetZeker(d, naam, wat);
}
/** Schreef de winnaar iets wat we nog niet kenden? */
const schreefNet = (p, kent) => openBerichten(p).some(b => !kent.has(b.id));

// ---------- de kaartjes ----------
/** Weg uit het geheugen: de plaatjes die je koos. Ging je terug zonder te sturen, dan ruimen we ze op bij de volgende keer kiezen, of als alles dichtgaat. */
const ruimOp = d => { d?.beelden?.forEach(sluitBeeld); if (d) d.beelden = [] };
let laatst = null;   // het venster met een keuze die nog niet verstuurd is
/** Vanaf nu is dat dit venster (null: geen). Wat er in een ander stond, gaat weg. */
function kiesIn(d) { if (laatst !== d) ruimOp(laatst); laatst = d }
onSheetClose(() => kiesIn(null));
/** Bij uitloggen: ook wat nog onderweg was, of niet aankwam. */
export function vergeetKeuze() { kiesIn(null); for (const heel of heleWeken()) ruimOp(huidigePrijs(heel)?.zending) }

/** Wat je verstuurt hoort vanaf dan bij de prijs. p.zending is het venster waar het vandaan komt, met de plaatjes, of het nog bezig is, en wat er misging. Doe
 *  je de week dicht en weer open, dan krijg je dat venster terug (openWeek in week-actions.js). */
const isZending = d => prijsVan(d)?.zending === d;
/** Heeft de winnaar precies deze kaartjes? */
const heeftZe = (p, rij) => rij.length === p.beelden.length && rij.every(b => p.beelden.includes(b.pad));
/** Het lukte niet, en intussen is er iets veranderd: ze gingen vanaf een ander toestel, de winnaar doet niet meer mee, of die mag opnieuw kiezen. */
const hoeftNiet = (p, oud, heel) => p.gestuurdOp !== oud.gestuurdOp || winnaarEruit(heel) || (p.stand === 'invullen' && oud.stand !== 'invullen');
/** Kwamen er kaartjes van hier bij de winnaar aan? Dan is wat je bij de knop las beantwoord. Wat er daarna bij kwam blijft wachten, hoe lang het sturen ook
 *  duurde: daarom onthouden we ook van de kaartjes dat ze van dit toestel zijn (openBerichten in taken.js). */
function aangekomen(z, p) {
  const kent = b => z.kent.has(b.id), nieuw = p.berichten.filter(b => b.kaart === 'kaartjes' && !kent(b));
  if (!nieuw.length || !p.beelden.every(pad => z.paden.has(pad))) return false;
  const las = p.berichten.findLast(b => !b.vanFillem && kent(b)); [...nieuw, las].forEach(b => b && nietsTerug(b)); return true;
}
/** Er komt een week binnen. Wat je koos voor iemand die de kaartjes intussen kwijt is, gaat weg: de volgende kiest zelf een film. Gingen er al kaartjes, en
 *  zijn ze er (ook als alleen het antwoord van de server niet aankwam), of hoeven ze niet meer, dan gaan die plaatjes ook weg. Koos je na zo'n gemist
 *  antwoord iets anders, dan blijft dat staan zolang het venster open is: dat zijn dan andere kaartjes. */
opWeek((heel, was) => {
  const oud = huidigePrijs(was), z = oud?.zending, p = huidigePrijs(heel), zelfde = !!oud && p?.id === oud.id;
  if (oud && !zelfde && laatst?.id === heel.week.id) kiesIn(null); if (!z) return;
  const klaar = zelfde && !z.openen && heeftZe(p, z.beelden), anders = zelfde && aangekomen(z, p) && !klaar;
  if (anders) z.andere = p.id;
  if (zelfde && !klaar && (gaat(z) || !hoeftNiet(p, oud, heel))) { p.zending = z; return }
  if (anders && stapel().includes(z)) kiesIn(z); else ruimOp(z); if (z.foutBij === STUUR) z.fout = null;
});
/** Eerst de plaatjes in de bak, dan het bericht. Een plaatje houdt zijn pad: gaat er halverwege iets mis, dan begint 'nog eens' niet opnieuw. Doe je het
 *  venster intussen dicht, dan gaat het gewoon door, en zegt een melding hoe het afliep. Vlak voor het bericht kijken we of de winnaar net nog iets schreef. Zo
 *  ja, dan gaat er nog niets weg en lees je dat eerst. Is het venster al dicht, dan gaan ze wel, en blijft dat bericht wachten.
 *  d.kent: de berichten die er stonden toen je tikte. d.paden: alles wat er vanuit dit venster in de bak ging. */
async function stuurKaartjes(d, p) {
  const rij = d.beelden || []; if (!rij.length) return;
  d.kent = new Set(p.berichten.map(b => b.id)); d.paden ||= new Set(); p.zending = d; if (laatst === d) laatst = null;
  const inBak = async () => {
    for (const b of rij) {
      if (!b.pad) { b.pad = nieuwPad(p.id, b.blob.type); d.paden.add(b.pad) }
      if (b.er) continue; const uit = await stuurBeeld(b.pad, b.blob); if (uit.fout) return uit; b.er = true;
    }
    return null;
  }, bericht = () => stuur(p.id, '', rij.map(b => b.pad)), NIET = tk('prijs.nietVerstuurd');
  const r = await doe(d, STUUR, async () => {
    const er = await vraagWeek(d.id), hij = er.prijzen?.find(x => x.id === p.id); if (er.fout || (hij && heeftZe(hij, rij))) return er;
    // mag die ze intussen niet meer krijgen, dan zegt de server zo nee, en valt er niets meer te vragen
    const mag = hij && hij === huidigePrijs(er) && magSturen(er);
    if (mag && topS() === d && schreefNet(hij, d.kent)) return { ...er, fout: 'bericht' };
    const uit = await bericht(); if (uit.fout !== 'ongeldig') return uit;
    // dan liggen ze er niet meer: na een dag ruimt de server op wat bij geen prijs hoort. Opnieuw erin
    for (const b of rij) Object.assign(b, { pad: null, er: false }); return await inBak() || bericht();
  }, () => { d.andere = null; if (topS() !== d) toast(tk('stand.verstuurd')) }, { mis: NIET, vooraf: inBak });
  if (r?.fout === 'bericht') { const nu = prijsVan(d); delete nu.zending; kiesIn(d); magWeg(d, STUUR, nu, true) }
  else if (r?.fout && topS() !== d) herteken();   // ook in het overzicht staat nu dat het niet lukte
  // geweigerd: de winnaar doet niet meer mee, of ze zijn voor een ander. Zo staat er iets anders op het scherm, dus dit zegt een melding
  else if (['te-laat', 'niet-gevonden'].includes(r?.fout)) { d.fout = null; teken(d); toast(NIET) }
}
/** Een fout over de kaartjes geldt niet meer als je iets anders kiest. Kwam je berichtje niet aan, dan blijft dat staan. */
const geenFout = d => { if (['openen', STUUR].includes(d.foutBij)) d.fout = null };
const VERDER = '[data-act="qbStuurBeelden"], #qb-beeld';   // de eerste van deze twee die er staat
/** Een of meer gekozen schermafbeeldingen klaarmaken. Meer dan vier passen er niet. Koos je met het toetsenbord of VoiceOver, dan sta je daarna op 'Stuur'. */
async function kies(d, bestanden) {
  if (d.openen || gaat(d)) return; if (!isZending(d)) kiesIn(d); d.beelden ||= []; geenFout(d);
  const plek = MAX_BEELDEN - d.beelden.length, erop = document.activeElement?.id === 'qb-beeld'; d.openen = true; delete d.zekerStuur; teken(d);
  const daar = document.activeElement;
  for (const f of bestanden.slice(0, plek)) {
    try { const klaar = await maakKaartje(f); d.beelden.push(klaar) } catch (e) {
      console.warn('Kaartje openen mislukt:', e); feedback('fout');
      Object.assign(d, { fout: e.message === 'te-groot' ? 'te-groot' : 'geen-foto', foutBij: 'openen' });
    }
  }
  d.openen = false;
  if (laatst !== d && !isZending(d)) ruimOp(d);   // intussen is alles dichtgedaan, of ze hoeven niet meer
  else if (bestanden.length > plek) toast(tk('prijs.hooguit', { n: MAX_BEELDEN }));
  const nog = erop && document.activeElement === daar; teken(d); if (topS() !== d) return;
  // liep je intussen verder, dan halen we je niet terug
  if (nog) { paneel.querySelector(VERDER)?.focus({ preventScroll: true }); laatZien(VERDER) } if (d.fout) laatZien('[data-fout]');   // 'Dit plaatje gaat niet open'
}

// ---------- naar de volgende ----------
/** Ook hier kijken we vlak ervoor of de winnaar net nog iets schreef. Dan gaan ze nog niet weg, ook niet als het venster al dicht is: het overzicht zegt dan
 *  dat er een bericht is. Zijn ze al bij een ander, dan is het klaar: misschien kwam alleen het antwoord van de vorige keer niet aan. */
async function geefVerder(d, p) {
  const kent = new Set(p?.berichten.map(b => b.id)), gezien = d.gezien?.[p?.id];
  const r = await doe(d, DOOR, async () => {
    const er = await vraagWeek(d.id); if (er.fout) return er; const nu = huidigePrijs(er); if (nu?.id !== p?.id) return er;
    return nu && schreefNet(nu, kent) ? { ...er, fout: 'bericht' } : geefDoor(d.id);
  }, heel => { const eerder = heel.prijzen.find(x => x.id === p?.id); if (eerder) blijftWachten(eerder, gezien) }, { mis: tk('prijs.nietDoor') });
  if (r?.fout === 'bericht') { if (topS() === d) magWeg(d, DOOR, prijsVan(d), true); else { d.fout = null; herteken() } }
}

registerActions({
  qbKopieAlles() { const p = prijsNu(topS()); if (p) kopieer(keuzeVan(p).map(([, label, waarde]) => `${label}: ${waarde}`).join('\n')) },
  qbStuurBeelden() { const d = topS(), p = prijsNu(d); if (p && !d.bezig && !d.openen && magWeg(d, STUUR, p)) stuurKaartjes(d, p) },
  qbHeropen() { const d = topS(), p = prijsNu(d); if (p && !d.bezig && !d.openen && weetZeker(d, 'zekerOpen', p.id)) doe(d, 'zekerOpen', () => heropen(p.id)) },
  qbGeefDoor() { const d = topS(), p = prijsNu(d); if (isTop('quizWeek') && !d.bezig && !d.openen && magWeg(d, DOOR, p)) geefVerder(d, p) },
  qbAndere() { const d = topS(), p = prijsNu(d); if (p && !gaat(d)) { d.andere = d.andere === p.id ? null : p.id; keepTop() } },
  qbPlaatjes() { if (isTop('quizWeek')) { plaatjesOpnieuw(); keepTop() } }
}, { account: 'profiel' });
registerAttrs({
  qbKopie(b, e, veld) { const p = prijsNu(topS()), regel = p && keuzeVan(p).find(([k]) => k === veld); if (regel) kopieer(regel[2]) },
  qbBeeldWeg(b, e, i) {
    const d = topS(); if (!isTop('quizWeek') || gaat(d)) return; d.beelden.splice(+i, 1).forEach(sluitBeeld); delete d[STUUR];
    if (!d.beelden.length && isZending(d)) { delete prijsVan(d).zending; kiesIn(d); geenFout(d) }   // er is niets meer om opnieuw te sturen
    teken(d);
  }
}, { account: 'profiel' });

const paneel = $('#panel');
paneel.addEventListener('change', e => {
  const d = topS(), el = e.target; if (d?.k !== 'quizWeek' || el.id !== 'qb-beeld' || !el.files?.length) return;
  const gekozen = [...el.files]; el.value = ''; kies(d, gekozen);   // leeg, zodat je dezelfde nog eens kunt kiezen
});
