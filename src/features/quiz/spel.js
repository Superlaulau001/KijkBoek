// Het spelen van de filmquiz, zonder scherm: welke vraag er staat, wat je koos en of het goed was. spel-screen.js tekent wat hier uitkomt.
// Alles volgt uit de klok van de server: elke tik kijkt waar we zijn en haalt op wat er dan hoort te staan. Zo klopt het ook als je later binnenkomt,
// als het internet even wegvalt, of als je telefoon de app stilzette. Werkt met elke bron met {nu, vraag, antwoord, uitkomst}: de echte server
// (echt.js), of een quiz op het toestel zelf (lokaal.js, voor de oefenvragen en het voorbeeld).
import { MARGE, TIJD, aantalVan, beginVan, eindVan, momentVan } from './klok.js';

/** Zo vaak kijken we, en zo lang wachten we na een mislukt verzoek (ms). */
export const TIK = 100, NOG_EENS = 500;
/** Kwam er na zoveel ms nog niets terug, dan gaat hetzelfde verzoek er nog eens achteraan: bij slecht bereik komt het eerste soms nooit aan. Wat het eerst terug is, telt. */
export const TRAAG = 1500;
/** Zo lang (ms) mag het duren voordat iedereen de uitkomst ophaalt: niet allemaal op dezelfde tel. */
export const SPREIDING = 1000;
const NETWERK = new Set(['offline', 'server', 'onbekend']);   // nog eens proberen helpt
/** Zo lang (ms) telt een tik nog niet nadat een vraag verschijnt. Zo snel leest niemand: dan was het nog een tik van de vraag ervoor, en je eerste antwoord telt. */
export const TE_VROEG = 300;
/** Zegt de server zo vaak achter elkaar dat het niet de goede tijd is, dan is de quiz verzet: dan halen we de tijden op, en vragen we het steeds minder vaak. */
const ANDERS = 6, HOOGUIT = 5000;
const KLAAR = new Set(['uitgesloten', 'afgezegd', 'niet-gevonden']);   // je speelt niet (meer) mee

const wacht = ms => new Promise(r => setTimeout(r, ms));
async function dubbel(fn) {
  const een = fn(), snel = await Promise.race([een, wacht(TRAAG)]); if (snel) return snel;
  const twee = fn(), goed = p => p.then(r => (r.ok ? r : Promise.reject(r)));
  return Promise.any([goed(een), goed(twee)]).catch(() => twee);
}

const LEEG = { vraag: null, antwoorden: null, keuze: null, weg: false, vast: false, mislukt: null, uitkomst: null, storing: false };

/**
 * quiz: {startOp, aantal?}. bij(s): er veranderde iets, teken opnieuw. zichtbaar(): ziet iemand het scherm? Een verborgen scherm haalt nooit een vraag op.
 * anders(): de tijden kloppen niet met die van de server, haal ze opnieuw op en geef ze aan kijk().
 * s: deel en nr (klok.js), vraag en antwoorden (null zolang ze er niet zijn), keuze (1 t/m 4), weg (je ging uit de app: deze vraag telt niet),
 * vast (de server heeft je antwoord), mislukt (je antwoord kwam niet aan), uitkomst ({goed, punten, geschrapt, filmId}), storing (ophalen lukt even niet),
 * totaal en aantalGoed tot nu toe, en stop: waarom je niet verder kunt.
 */
export function maakSpel({ quiz, bron, bij = () => {}, anders = () => {}, zichtbaar = () => true, toeval = Math.random }) {
  const s = { deel: 'voor', nr: 1, aantal: aantalVan(quiz), totaal: 0, aantalGoed: 0, stop: null, ...LEEG };
  let klok = 0, loopt = false, bezig = '', straks = 0, uitkomstOp = 0, getoond = 0, mis = 0, ronde = 0;   // getoond: sinds dan staat de vraag er. mis: zo vaak was het 'niet de goede tijd'. ronde: +1 als de quiz verzet is

  const nogBij = (nr, deel, r) => loopt && s.nr === nr && s.deel === deel && ronde === r;

  /** soort: 'vraag' of 'uitkomst', ook de plek in s. Eén verzoek tegelijk per soort en vraag. Lukt het niet, dan straks nog eens; de klok bepaalt wanneer het geen zin meer heeft. */
  async function haal(soort, nr, deel, opnemen) {
    if (bezig === soort + nr) return;
    const dit = ronde; bezig = soort + nr;
    const r = await dubbel(() => bron[soort](nr));
    if (dit !== ronde) return;
    if (bezig === soort + nr) bezig = '';
    if (!nogBij(nr, deel, dit) || s[soort]) return;   // of een later verzoek was er eerder
    if (r.ok) { s.storing = false; mis = 0; opnemen(r); return bij(s) }
    if (KLAAR.has(r.fout)) return stopOm(r.fout);
    if (NETWERK.has(r.fout)) { straks = bron.nu() + NOG_EENS; if (!s.storing) { s.storing = true; bij(s) } return }
    if (++mis === ANDERS) anders();
    straks = bron.nu() + (mis < ANDERS ? TIK : Math.min(HOOGUIT, TIK * 2 ** (mis - ANDERS + 2)));   // eerst snel: vaak liep de klok alleen iets voor
  }
  const neemVraag = r => {
    Object.assign(s, { vraag: r.vraag, antwoorden: r.antwoorden }); getoond = bron.nu();
    if (r.antwoord) Object.assign(s, r.antwoord, { vast: true });   // al beantwoord op een ander toestel, of net voor het herladen
  };
  const telling = r => Object.assign(s, { totaal: r.totaal, aantalGoed: r.aantalGoed });
  const neemUitkomst = r => {
    telling(r);
    Object.assign(s, { vraag: r.vraag, antwoorden: r.antwoorden, keuze: r.keuze, weg: r.weg || (s.weg && !r.keuze), uitkomst: { goed: r.goed, punten: r.punten, geschrapt: r.geschrapt, filmId: r.filmId ?? null } });
  };

  function tik() {
    if (!loopt) return;
    const nu = bron.nu(), m = momentVan(quiz, nu);
    if (m.nr !== s.nr || m.deel !== s.deel) {
      if (m.nr !== s.nr) { Object.assign(s, LEEG); straks = 0 }
      if (m.deel === 'uitkomst') { uitkomstOp = beginVan(quiz, m.nr) + TIJD + MARGE + toeval() * SPREIDING; straks = 0 }
      s.deel = m.deel; s.nr = m.nr; bij(s);
    }
    if (m.deel === 'na') { loopt = false; return }
    if (nu >= straks) {
      if (m.deel === 'vraag' && !s.vraag && zichtbaar()) haal('vraag', m.nr, 'vraag', neemVraag);
      else if (m.deel === 'uitkomst' && !s.uitkomst && nu >= uitkomstOp) haal('uitkomst', m.nr, 'uitkomst', neemUitkomst);
    }
    clearTimeout(klok); klok = setTimeout(tik, Math.min(TIK, m.over + 1));   // precies op het moment dat er iets verandert
  }

  /** Opsturen tot het lukt, of tot het geen zin meer heeft. Wat de server teruggeeft telt: misschien was een ander toestel eerder. */
  async function verstuur(nr, wat) {
    const tot = beginVan(quiz, nr) + TIJD + MARGE - TIK, dit = ronde;
    for (;;) {
      const r = await dubbel(() => bron.antwoord(nr, wat));
      if (!loopt || s.nr !== nr || dit !== ronde) return;
      if (r.ok) { if (!s.uitkomst) Object.assign(s, { keuze: r.keuze, weg: r.weg, vast: true, mislukt: null }); return bij(s) }
      if (KLAAR.has(r.fout)) return stopOm(r.fout);
      if (!NETWERK.has(r.fout) || bron.nu() + NOG_EENS >= tot) { if (wat.keuze) s.mislukt = r.fout; return bij(s) }
      await wacht(NOG_EENS);
    }
  }
  const kanNog = () => { const m = momentVan(quiz, bron.nu()); return loopt && s.deel === 'vraag' && m.deel === 'vraag' && m.nr === s.nr && !!s.vraag && s.keuze == null && !s.weg };

  function stopOm(reden) { s.stop = reden; loopt = false; clearTimeout(klok); bij(s) }

  return {
    s,
    begin() {
      if (loopt || s.stop) return;
      loopt = true; tik();
      // later binnengekomen: wat je tot nu toe had
      const nr = s.deel === 'voor' || s.deel === 'na' ? 0 : s.nr - 1;
      if (nr) bron.uitkomst(nr).then(r => { if (r.ok && loopt && !s.uitkomst && !s.totaal) { telling(r); bij(s) } });
    },
    /** Je antwoord. false = dat telt niet (al gekozen, net te laat, of de vraag staat er pas net). */
    kies(keuze) { if (!kanNog() || bron.nu() - getoond < TE_VROEG) return false; s.keuze = keuze; bij(s); verstuur(s.nr, { keuze }); return true },
    /** Je ging uit de app. Alleen als de vraag in beeld stond en je nog niets koos. */
    verborgen() { if (!kanNog()) return false; s.weg = true; bij(s); verstuur(s.nr, { weg: true }); return true },
    /** Terug in de app, het internet is terug, of de stand is opnieuw opgehaald: meteen kijken waar we zijn. Wat nog onderweg was, komt misschien nooit aan: dan
     *  gaat er een nieuw verzoek achteraan. Is de quiz verzet, dan begint alles helemaal opnieuw. */
    kijk(nieuw) {
      if (nieuw && nieuw.startOp !== quiz.startOp) { ronde++; mis = 0; Object.assign(s, LEEG, { deel: 'voor', nr: 1, totaal: 0, aantalGoed: 0 }); if (loopt) bij(s) }
      if (nieuw) quiz = nieuw;
      if (loopt) { clearTimeout(klok); bezig = ''; straks = 0; tik() }
    },
    /** ms tot de volgende vraag begint, of tot de start. */
    totVolgende: () => { const nu = bron.nu(); return nu < quiz.startOp ? quiz.startOp - nu : Math.max(0, Math.min(beginVan(quiz, s.nr + 1), eindVan(quiz)) - nu) },
    /** ms die je nog hebt om te antwoorden (0 t/m TIJD). */
    tijdOver: () => Math.min(TIJD, Math.max(0, beginVan(quiz, s.nr) + TIJD - bron.nu())),
    stopOm,
    stop() { loopt = false; clearTimeout(klok) }
  };
}
