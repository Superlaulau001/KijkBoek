// Het spelen van de filmquiz, zonder scherm: welke vraag er staat, wat je koos en of het goed was. spel-screen.js tekent wat hier uitkomt.
// Alles volgt uit de klok van de server: elke tik kijkt waar we zijn en haalt op wat er dan hoort te staan. Zo klopt het ook als je later binnenkomt,
// als het internet even wegvalt, of als je telefoon de app stilzette. Werkt met elke bron met {nu, vraag, antwoord, uitkomst}: de echte server
// (echt.js), of een quiz op het toestel zelf (lokaal.js, voor de oefenvragen en het voorbeeld).
import { MARGE, TIJD, aantalVan, beginVan, eindVan, momentVan } from './klok.js';

/** Zo vaak kijken we, en zo lang wachten we na een mislukt verzoek (ms). */
export const TIK = 100, NOG_EENS = 500;
/** Bij slecht bereik komt een verzoek soms nooit aan, en soms heel laat. Is er na TRAAG ms nog niets terug, dan gaat hetzelfde verzoek er nog eens achteraan, en daarna
 *  om de ERNA ms nog een, tot er MEEST onderweg zijn. Het eerste goede antwoord telt, hoe lang het ook onderweg was. */
export const TRAAG = 1500, ERNA = 2500, MEEST = 4;
/** Lieten de laatste twee antwoorden allebei lang op zich wachten, dan heeft de server het druk of is de lijn traag, en maakt een extra verzoek het alleen drukker. Dan
 *  wacht het tweede anderhalf keer zo lang als de snelste van die twee, en hooguit GEDULD ms. Zo blijft een server die het net aankan overeind. */
const GEDULD = 6000;
/** Staat de vraag er na HAPERT ms nog niet, dan zeggen we dat het internet hapert. Duurt een vraag of een uitkomst nog maar EINDE ms, dan gaat er geen verzoek meer bij. */
const HAPERT = 4500, EINDE = 1000;
/** Zo lang (ms) mag het duren voordat iedereen de uitkomst ophaalt: niet allemaal op dezelfde tel. */
export const SPREIDING = 1000;
const NETWERK = new Set(['offline', 'server', 'onbekend']);   // nog eens proberen helpt
/** Zo lang (ms) telt een tik nog niet nadat een vraag verschijnt. Zo snel leest niemand: dan was het nog een tik van de vraag ervoor, en je eerste antwoord telt. */
export const TE_VROEG = 300;
/** Zegt de server zo vaak achter elkaar dat het niet de goede tijd is, dan is de quiz verzet: dan halen we de tijden op, en vragen we het steeds minder vaak. */
const ANDERS = 6, HOOGUIT = 5000;
const KLAAR = new Set(['uitgesloten', 'afgezegd', 'niet-gevonden']);   // je speelt niet (meer) mee

const wacht = ms => new Promise(r => setTimeout(r, ms));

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
  // bezig: welke haal() er loopt, of 0, en sinds wanneer. getoond: sinds dan staat de vraag er. mis: zo vaak was het 'niet de goede tijd'. ronde: +1 als de quiz verzet
  // is, en bij elk begin: wat er van ervoor nog onderweg is, telt dan niet meer. duurde: hoe lang (ms) de laatste twee antwoorden onderweg waren
  let klok = 0, loopt = false, beurt = 0, bezig = 0, sinds = 0, straks = 0, uitkomstOp = 0, getoond = 0, mis = 0, ronde = 0, duurde = [0, 0];

  const hapert = () => { if (!s.storing) { s.storing = true; bij(s) } };
  /** Een verzoek, met er steeds een achteraan zolang er niets terugkomt en het nog zin() heeft. → het eerste goede antwoord, of de fout als er niets meer onderweg is */
  const houVol = (fn, zin) => new Promise(klaar => {
    let onderweg = 0, wekker = 0, af = false;
    const nogEen = ms => { clearTimeout(wekker); wekker = setTimeout(() => { if (onderweg < MEEST && zin()) stuur() }, ms) };
    async function stuur() {
      const van = Date.now(); nogEen(onderweg++ ? ERNA : Math.min(GEDULD, Math.max(TRAAG, 1.5 * Math.min(...duurde))));
      const r = await fn(), netwerk = NETWERK.has(r.fout); onderweg--;
      if (!netwerk) duurde = [duurde[1], Date.now() - van];   // ook als dit antwoord te laat komt: zo weten we hoe druk het is
      if (af) return;
      if (r.ok || !onderweg || KLAAR.has(r.fout)) { af = true; clearTimeout(wekker); return klaar(r) }
      if (netwerk || r.fout === 'te-vroeg') nogEen(NOG_EENS); else clearTimeout(wekker);   // de server zei nee: alleen nog afwachten wat er al onderweg is
    }
    stuur();
  });

  /** soort: 'vraag' of 'uitkomst': het verzoek, het deel van de quiz en de plek in s. Lukt het niet, dan straks nog eens; de klok bepaalt wanneer het geen zin meer heeft. */
  async function haal(soort, nr, opnemen) {
    if (bezig) return;
    const dit = ronde, ik = bezig = ++beurt; sinds = bron.nu();
    const nodig = () => loopt && s.nr === nr && s.deel === soort && ronde === dit && !s[soort] && (soort !== 'vraag' || zichtbaar());
    const r = await houVol(() => bron[soort](nr), () => bezig === ik && nodig() && momentVan(quiz, bron.nu()).over > EINDE), nieuwste = bezig === ik;
    if (nieuwste) bezig = 0;
    if (!nodig()) return;   // te laat, een later verzoek was er eerder, of je ging intussen weg: dan komt de vraag als je terug bent
    if (r.ok) { s.storing = false; mis = 0; opnemen(r); return bij(s) }
    if (KLAAR.has(r.fout)) return klaarMet(r.fout);
    if (!nieuwste) return;   // er loopt alweer een nieuwe (kijk)
    if (NETWERK.has(r.fout)) { straks = bron.nu() + NOG_EENS; return hapert() }
    if (++mis === ANDERS) anders();
    straks = bron.nu() + (mis < ANDERS ? TIK : Math.min(HOOGUIT, TIK * 2 ** (mis - ANDERS + 2)));   // eerst snel: vaak liep de klok alleen iets voor
  }
  const neemVraag = r => {
    Object.assign(s, { vraag: r.vraag, antwoorden: r.antwoorden }); getoond = bron.nu();
    if (r.antwoord) Object.assign(s, r.antwoord, { vast: true });   // al beantwoord op een ander toestel, of net voor het herladen
  };
  const telling = r => Object.assign(s, { totaal: r.totaal, aantalGoed: r.aantalGoed });
  const neemUitkomst = r => {
    telling(r); if (s.keuze && !r.keuze && !r.weg) s.mislukt ??= 'te-laat';   // de server heeft niets, en nu komt het ook niet meer aan
    Object.assign(s, { vraag: r.vraag, antwoorden: r.antwoorden, keuze: r.keuze, weg: r.weg || (s.weg && !r.keuze), uitkomst: { goed: r.goed, punten: r.punten, geschrapt: r.geschrapt, filmId: r.filmId ?? null } });
  };

  function tik() {
    if (!loopt) return;
    const nu = bron.nu(), m = momentVan(quiz, nu);
    if (m.nr !== s.nr || m.deel !== s.deel) {
      if (m.nr !== s.nr) { Object.assign(s, LEEG); straks = 0 }
      if (m.deel === 'uitkomst') { uitkomstOp = beginVan(quiz, m.nr) + TIJD + MARGE + toeval() * SPREIDING; straks = 0 }
      s.deel = m.deel; s.nr = m.nr; bezig = 0; bij(s);
    }
    if (m.deel === 'na') { loopt = false; return }
    if (m.deel === 'vraag' && !s.vraag && bezig && nu - sinds > HAPERT) hapert();
    if (nu >= straks) {
      if (m.deel === 'vraag' && !s.vraag && zichtbaar()) haal('vraag', m.nr, neemVraag);
      else if (m.deel === 'uitkomst' && !s.uitkomst && nu >= uitkomstOp) haal('uitkomst', m.nr, neemUitkomst);
    }
    clearTimeout(klok); klok = setTimeout(tik, Math.min(TIK, m.over + 1));   // precies op het moment dat er iets verandert
  }

  /** Opsturen tot het lukt, of tot het geen zin meer heeft. Sluit je het spel intussen, dan gaat dat stil door: je koos op tijd, dus het telt. Wat de server teruggeeft
   *  telt: misschien was een ander toestel eerder. Ook als je er intussen even uit was (stop, en weer begin): dan heeft hij je antwoord al. */
  async function verstuur(nr, wat) {
    const { startOp } = quiz, tot = beginVan(quiz, nr) + TIJD + MARGE - TIK, dit = ronde, mag = () => dit === ronde && !s.stop;
    for (;;) {
      const r = await houVol(() => bron.antwoord(nr, wat), () => mag() && bron.nu() < tot), nogEens = NETWERK.has(r.fout) && bron.nu() + NOG_EENS < tot;
      if (r.ok ? quiz.startOp !== startOp : !mag()) return;
      if ((loopt || s.stop) && s.nr === nr) {
        if (r.ok) { if (!s.uitkomst) Object.assign(s, { keuze: r.keuze, weg: r.weg, vast: true, mislukt: null }); return bij(s) }
        if (KLAAR.has(r.fout)) return klaarMet(r.fout);
        if (!nogEens) { if (wat.keuze) s.mislukt = r.fout; return bij(s) }
      }
      if (!nogEens) return;
      await wacht(NOG_EENS); if (!mag()) return;
    }
  }
  const kanNog = () => { const m = momentVan(quiz, bron.nu()); return loopt && s.deel === 'vraag' && m.deel === 'vraag' && m.nr === s.nr && !!s.vraag && s.keuze == null && !s.weg };

  function stopOm(reden) { s.stop = reden; loopt = false; clearTimeout(klok); bij(s) }
  /** De server zegt dat je niet verder kunt. Zag je al een vraag, dan werd de quiz pas na het begin afgezegd: hij telt niet mee. */
  function klaarMet(fout) { stopOm(fout === 'afgezegd' && getoond ? 'ongeldig' : fout) }

  return {
    s,
    begin() {
      if (loopt || s.stop) return;
      loopt = true; ronde++; bezig = straks = 0; tik();
      // je mocht even niet meedoen, en nu weer, midden in dezelfde vraag: een keuze die de server niet kent mag over
      if (s.deel === 'vraag' && s.keuze && !s.vast) { Object.assign(s, { keuze: null, mislukt: null }); bij(s) }
      // later binnengekomen: wat je tot nu toe had
      const dit = ronde, nr = s.deel === 'voor' || s.deel === 'na' ? 0 : s.nr - 1;
      if (nr) bron.uitkomst(nr).then(r => { if (r.ok && loopt && dit === ronde && !s.uitkomst && !s.totaal) { telling(r); bij(s) } });
    },
    /** Je antwoord. false = dat telt niet (al gekozen, net te laat, of de vraag staat er pas net). */
    kies(keuze) { if (!kanNog() || bron.nu() - getoond < TE_VROEG) return false; s.keuze = keuze; bij(s); verstuur(s.nr, { keuze }); return true },
    /** Je ging uit de app. Alleen als de vraag in beeld stond en je nog niets koos. */
    verborgen() { if (!kanNog()) return false; s.weg = true; bij(s); verstuur(s.nr, { weg: true }); return true },
    /** Terug in de app, het internet is terug, of de stand is opnieuw opgehaald: meteen kijken waar we zijn. Wat nog onderweg was, komt misschien nooit aan: dan
     *  gaat er een nieuw verzoek achteraan. Is de quiz verzet, dan begint alles helemaal opnieuw. */
    kijk(nieuw) {
      if (nieuw && nieuw.startOp !== quiz.startOp) { ronde++; mis = getoond = 0; Object.assign(s, LEEG, { deel: 'voor', nr: 1, totaal: 0, aantalGoed: 0 }); if (loopt) bij(s) }
      if (nieuw) quiz = nieuw;
      if (loopt) { clearTimeout(klok); bezig = straks = 0; tik() }
    },
    /** ms tot de volgende vraag begint, of tot de start. */
    totVolgende: () => { const nu = bron.nu(); return nu < quiz.startOp ? quiz.startOp - nu : Math.max(0, Math.min(beginVan(quiz, s.nr + 1), eindVan(quiz)) - nu) },
    /** ms die je nog hebt om te antwoorden (0 t/m TIJD). */
    tijdOver: () => Math.min(TIJD, Math.max(0, beginVan(quiz, s.nr) + TIJD - bron.nu())),
    stopOm,
    stop() { loopt = false; clearTimeout(klok) }
  };
}
