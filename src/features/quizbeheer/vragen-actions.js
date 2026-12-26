// Films kiezen, vragen bewerken en vragen plakken. Alles bewaart vanzelf; wat er bij het typen verandert, komt in beeld zonder het veld te vervangen.
import { $, vergeetHtml } from '../../core/dom.js';
import { registerActions, registerAttrs, zeker } from '../../core/actions.js';
import { back, belowTop, keepTop, registerSheetRefresh, show, topS } from '../../core/sheets.js';
import { toast } from '../../core/toast.js';
import { feedback } from '../../core/feedback/index.js';
import { isVoorgrond } from '../../core/levensloop.js';
import { zodraLos } from '../../core/vinger.js';
import { svg } from '../../ui/icon.js';
import { opnieuw, zoekTitel, zorgVoor } from '../zoeken/titels.js';
import { VRAGEN } from '../quiz/klok.js';
import { genreNaam } from '../quiz/genres.js';
import { LETTERS } from './keuring.js';
import { opdracht } from './opdracht.js';
import { filmBij, leesVragen } from './plakken.js';
import { laad, opWeek, stand, weekVan } from './logic.js';
import { kanMee, nogHier, wekenHier } from './toestel.js';
import {
  alleenHier, alsnog, bewaar, haalWeg, houdDeze, keusNu, koppel, neemNieuwste, neemOver, opBewaard, opTeLaat, plaatsVoor, plekken, vraagOp, vragenAlsnog, vraagLijst,
  zelfdeVraag, zetVeld
} from './vragen.js';
import { filmsAlsnog, filmsHier, filmsNog, filmsVan, haalVoorstellen, metTitels, nogEens, voorstellen, wissel } from './films.js';
import { filmMis, zetFilms } from './films-screen.js';
import { zetMeldingen } from './vraag-screen.js';
import { proef, zetGelezen } from './vragen-screen.js';
import { herteken, hier, isTop, kopieer, teken, vergeetVraag, ververs } from './doen.js';
import { buitenBeeld, zetBovenaan } from './plek.js';
import { hertekenBlok } from './overzicht-screen.js';
import { openWeek } from './week-actions.js';
import { hierTekst, tk, uitTekst } from './woorden.js';

const paneel = $('#panel');

// ---------- wat nog niet op de server staat ----------
/** Zo vaak (ms) proberen we het opnieuw, zolang de app open is. */
const NOG_EENS = 60_000;
let wekker = 0;
/** Er is iets vanzelf bewaard, of dat lukte niet: laat dat zien waar je nu bent. Lukte het, en het overzicht ophalen eerder niet, dan nu ook dat. */
function bijgewerkt(gelukt = false) {
  if (isTop('qbVraag')) vraagBij(topS()); else if (isTop('qbFilms')) filmsKlaar(); else { herteken(); hertekenBlok() }
  straks(); if (gelukt && stand().fout) ververs();
}
/** Is de vraag in het venster nog de vraag die de app heeft? */
const klopt = d => zelfdeVraag(plekken(d.id)[d.i], d.plek);
/** Zo niet, dan kwam er een andere van de server. Die staat er meteen, ook als je in een veld staat: wat je typt hoort altijd bij wat je ziet. Altijd opnieuw
 *  tekenen: is hij weer zoals toen je hem opende, dan is de html gelijk, maar staat in de velden nog wat je zelf typte. */
function vraagBij(d) { if (klopt(d)) return zetMeldingen(d); vergeetVraag(d); zodraLos(() => { vergeetHtml(paneel); teken(d) }) }
const zegTeLaat = () => toast(tk('vragen.laat'));
opBewaard(bijgewerkt); opTeLaat(zegTeLaat); opWeek(() => { if (isTop('qbVraag')) vraagBij(topS()); else if (isTop('qbVragen')) herteken() });
/** Iets veranderen aan de vraag die er staat. Ligt je vinger nog op de vorige, dan telt het niet. → is het veranderd? */
function zet(d, veld, waarde) { const kan = klopt(d); if (kan) zetVeld(d.id, d.i, veld, waarde); return kan }
function straks() {
  clearTimeout(wekker); if (kanMee() && isVoorgrond() && stand().fout !== 'geen-toegang') wekker = setTimeout(() => allesAlsnog(false), NOG_EENS);
}
/** Net opgestart, terug in de app, weer internet of aan het uitloggen: wat nog niet op de server staat gaat vanzelf, ook als je ergens anders in de app bent.
 *  kijk = ook wat er de vorige keer niet heen kon: misschien kan het nu wel, en anders weten de schermen weer waarom niet. Elke minuut hoeft dat niet.
 *  Zocht je een film, of kwam de lijst met bekende films niet binnen, dan komt die nu alsnog. */
export async function allesAlsnog(kijk = true) {
  if (isTop('qbFilms')) {
    const d = topS(), q = weekVan(d.id);
    if (d.q?.trim()) { zorgVoor(d.q, filmsKlaar); filmsKlaar() } else if (q && voorstellen(q.genre).stand === 'fout') meerFilms(d);
  }
  const wacht = kijk ? nogHier() > 0 : kanMee();
  if (wacht && !stand().beheer) await laad();   // eerst de klok van de server: loopt die hier verkeerd, dan lijkt een quiz al voorbij
  if (stand().beheer) await Promise.all([vragenAlsnog(kijk), filmsAlsnog(naFilms)]); if (wacht) bijgewerkt();
}
/** Voor de waarschuwing bij uitloggen: wat Laurens eerst zelf moet doen voordat de rest naar de server kan, of ''. */
export const waaromHier = () => uitTekst([...wekenHier('vragen').map(alleenHier), ...wekenHier('films').map(filmsHier)].filter(Boolean));

// ---------- films ----------
const tekenFilms = () => { if (isTop('qbFilms')) zetFilms(topS()) };
/** Voor wat vanzelf binnenkomt: pas als je niets indrukt, anders telt de tik op het volgende kruisje niet. Wat je zelf aantikt tekent qbFilm meteen. */
const filmsKlaar = () => zodraLos(tekenFilms);
/** Na elke film die bewaard is: misschien hoort er nu een vraag bij die eerder geen film kon vinden. */
function naFilms(id) {
  return r => {
    if (!r) return filmsKlaar(); bijgewerkt(!!r.ok); if (r.vol && isTop('qbFilms') && topS().id === id) zegOok(filmMis(id));
    if (r.kwijt) zegTeLaat();
    if (r.ok && koppel(id, metTitels(filmsVan(id)))) bewaar(id);
  };
}
/** De regel onder de vakken zegt wat er is, maar tussen de films onderaan zie je die niet: dan komt het als melding. */
const zegOok = tekst => { if (tekst && buitenBeeld('#qb-filmstand')) toast(tekst) };
const meerFilms = d => { const q = weekVan(d.id); if (q) haalVoorstellen(q.genre, filmsKlaar) };
registerSheetRefresh('qbFilms', filmsKlaar); registerSheetRefresh('quizBeheer', herteken);   // daar staan ook titels: van films die er niet bij pasten

// ---------- vragen ----------
const teksten = id => metTitels(filmsVan(id));
/** Een andere vraag. Wat je net typte gaat meteen weg, en niet pas over twee tellen. */
function naarVraag(d, i) { if (i < 0 || i >= VRAGEN) return; alsnog(d.id); show({ k: 'qbVraag', id: d.id, i }, { replace: true }) }
/** Een van een paar knoppen aanzetten zonder ze te vervangen: het toetsenbord blijft open. */
const zetAan = (rij, waarde, attr) => rij.forEach(b => {
  const aan = b.dataset[attr] === String(waarde); b.classList.toggle('on', aan); b.setAttribute('aria-pressed', aan);
});

// ---------- plakken ----------
/** De gelezen vragen met de films van deze week erbij, voor zover we de titels al kennen. */
function lees(d) {
  const g = leesVragen(d.tekst), films = teksten(d.id); for (const v of g.vragen) v.filmId = filmBij(v.film, films);
  d.gelezen = d.tekst.trim() ? g : null; delete d.zekerPlak;
}
let klok = 0;
registerSheetRefresh('qbPlak', d => { if (d.gelezen) { const z = d.zekerPlak; lees(d); d.zekerPlak = z; zetGelezen(d) } });

registerActions({
  qbFilmsNog() { const d = topS(); if (isTop('qbFilms')) nogEens(d.id, naFilms(d.id)) },
  qbMeerFilms() { if (isTop('qbFilms')) meerFilms(topS()) },
  qbZoekNog() { const d = topS(); if (isTop('qbFilms')) opnieuw(d.q, filmsKlaar) },
  qbBewaar() { const d = topS(); if (isTop('qbVragen')) { bewaar(d.id); teken(d) } },
  qbHoud() {
    const d = topS(); if (!isTop('qbVragen')) return;
    // een vraag die je hier weghaalde gaat daar ook weg. Klopt er een niet, dan blijven er daar vijftien staan tot dat wel zo is
    if (zeker(d, 'zekerHoud', keusNu(d.id))) { delete d.zekerHoud; houdDeze(d.id); bewaar(d.id, !alleenHier(d.id)?.mis.length) } else delete d.zekerNieuw;
    keepTop();
  },
  qbNieuwste() {
    const d = topS(); if (!isTop('qbVragen')) return;
    if (zeker(d, 'zekerNieuw', keusNu(d.id))) { delete d.zekerNieuw; neemNieuwste(d.id) } else delete d.zekerHoud;
    keepTop();
  },
  qbVraagWeg() {
    const d = topS(); if (!isTop('qbVraag')) return;
    if (!zeker(d, 'zekerWeg')) return keepTop();
    haalWeg(d.id, d.i); feedback('lijst-gewijzigd'); back();
  },
  async qbOpdracht() {
    const d = topS(), q = isTop('qbPlak') && weekVan(d.id); if (!q) return; const tekst = opdracht(genreNaam(q.genre), vraagLijst(d.id));
    if (!await kopieer(tekst) && topS() === d) { d.opdracht = tekst; zetGelezen(d) }   // dan staat hij er om zelf te selecteren
  },
  qbTekst() { const d = topS(); if (isTop('qbPlak')) { d.dicht = false; keepTop() } },
  async qbNeemOver() {
    const d = topS(); if (!isTop('qbPlak') || d.bezig || !d.gelezen?.vragen.length) return;
    const { vervangt } = plaatsVoor(d.id, d.gelezen); if (vervangt.length && !zeker(d, 'zekerPlak', String(vervangt))) return zetGelezen(d);
    d.bezig = 'plak'; zetGelezen(d); const r = await neemOver(d.id, d.gelezen, teksten(d.id)); d.bezig = null; feedback(r.ok ? 'gelukt' : 'fout');
    // lukte het niet, dan zegt de lijst waarom. Ben je al terug, dan zeggen we het zo
    if (topS() !== d) { const mis = r.fout && hierTekst(alleenHier(d.id)); if (mis) toast(mis); return }
    if (belowTop()?.k === 'qbVragen') back(); else show({ k: 'qbVragen', id: d.id }, { replace: true });
  }
}, { account: 'profiel' });

registerAttrs({
  qbFilms(b, e, id) {
    openWeek('qbFilms', id).then(() => filmsNog(id, naFilms(id))); const q = weekVan(id); if (q && !voorstellen(q.genre).ids.length) meerFilms({ id });
  },
  qbFilm(b, e, film) {
    const d = topS(); if (!isTop('qbFilms')) return;
    const klaar = naFilms(d.id); d.vol = wissel(d.id, +film, r => { klaar(r); if (r?.fout && r.fout !== 'weg') zegOok(filmMis(d.id)) }) === 'vol';
    feedback(d.vol ? 'fout' : 'lijst-gewijzigd'); zetFilms(d); if (d.vol) zegOok(filmMis(d.id, true));
  },
  qbVragen: (b, e, id) => openWeek('qbVragen', id).then(() => alsnog(id)),
  qbPlak: (b, e, id) => openWeek('qbPlak', id, { tekst: '' }),
  qbVraag(b, e, waarde) { const [id, i] = waarde.split('/'); show({ k: 'qbVraag', id, i: +i }) },
  qbNaar(b, e, i) { const d = topS(); if (isTop('qbVraag') && b.getAttribute('aria-disabled') !== 'true') naarVraag(d, +i) },
  qbGoed(b, e, n) {
    const d = topS(); if (!isTop('qbVraag') || !zet(d, 'goed', +n)) return; const rij = [...paneel.querySelectorAll('.qbletter')];
    zetAan(rij, n, 'qbGoed'); rij.forEach((x, i) => { x.innerHTML = i === n - 1 ? svg('check', 3) : LETTERS[i] }); zetMeldingen(d);
  },
  qbNiveau(b, e, n) {
    const d = topS(); if (!isTop('qbVraag')) return; const wil = vraagOp(d.id, d.i).niveau === n ? null : n;   // nog eens tikken: toch geen
    if (zet(d, 'niveau', wil)) { zetAan([...paneel.querySelectorAll('[data-qb-niveau]')], wil, 'qbNiveau'); zetMeldingen(d) }
  },
  qbSpeel: (b, e, id) => proef(id)
}, { account: 'profiel' });

paneel.addEventListener('input', e => {
  const d = topS(), el = e.target;
  if (d?.k === 'qbFilms' && el.id === 'qb-zoek') { d.q = el.value; zoekTitel(d.q, filmsKlaar); zetFilms(d) }
  if (d?.k === 'qbVraag' && el.dataset.veld && zet(d, el.dataset.veld, el.value)) zetMeldingen(d);
  if (d?.k === 'qbPlak' && el.id === 'qb-tekst') {
    const erbij = el.value.length - (d.tekst || '').length; d.tekst = el.value; clearTimeout(klok);
    // geplakt: dan is het tekstvak klaar en gaat het om wat we ervan maakten. Typ je zelf, dan blijft het staan.
    klok = setTimeout(() => {
      if (topS() !== d) return; lees(d); if (erbij <= 200 || !(d.gelezen?.vragen.length > 2)) return zetGelezen(d);
      d.dicht = true; el.blur(); keepTop(); paneel.scrollTop = 0;
    }, 250);
  }
});
paneel.addEventListener('change', e => {
  const d = topS(), el = e.target;
  if (d?.k === 'qbVraag' && el.id === 'qb-film' && el.value !== 'anders' && zet(d, 'filmId', +el.value || null)) zetMeldingen(d);
});
// Op een telefoon komt het toetsenbord over de onderste helft, precies over wat je vindt: dan schuift het zoekveld tot onder de kop.
paneel.addEventListener('focusin', e => { if (e.target.id === 'qb-zoek' && matchMedia('(pointer: coarse)').matches) zetBovenaan(e.target.closest('.search')) });
// Enter gaat van de vraag naar de antwoorden en van het ene antwoord naar het andere: een vraag en een antwoord zijn altijd één regel. Op een iPhone doet het
// pijltje boven het toetsenbord dat ook, maar 'Volgende' op het toetsenbord zelf niet. Na het laatste veld, en na het zoeken, gaat het toetsenbord dicht.
const NA = { 'qb-vraag': 'qb-a0', 'qb-a0': 'qb-a1', 'qb-a1': 'qb-a2', 'qb-a2': 'qb-a3', 'qb-a3': null, 'qb-bron': null, 'qb-zoek': null };
paneel.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.isComposing || !(e.target.id in NA)) return; e.preventDefault();
  const naar = NA[e.target.id] && $('#' + NA[e.target.id]); if (!naar) return e.target.blur();
  naar.focus(); naar.setSelectionRange(naar.value.length, naar.value.length);
});
