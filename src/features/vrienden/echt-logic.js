// Echte vrienden (fase 2, blok S2, flags.vrienden): wat de Vrienden-tab en de sheets nodig hebben, bovenop
// core/gedeeld/vrienden.js en core/gedeeld/profiel.js. Online-first: zonder internet de laatst opgehaalde lijst.
// Zolang flags.vrienden uit staat, komt alles uit het voorbeeld (demo/bron.js).
import { flags } from '../../flags.js';
import { onthoudenAccount } from '../../core/auth/index.js';
import { bekendProfiel, laadProfiel } from '../../core/gedeeld/profiel.js';
import { leesCode } from '../../core/gedeeld/naam.js';
import { wachtend } from '../../core/gedeeld/wachtend.js';
import { maakGeduld } from '../../core/geduld.js';
import { isVoorgrond } from '../../core/levensloop.js';
import { kijkt } from './kijkt.js';
import {
  bekendeVrienden, vriendenOpgehaald, vriendenOud, laadVrienden, zoekMensen, relatieMet, vraagVriend, accepteerVriend,
  verwijderVriend, blokkeer, deblokkeer, bekendeGeblokkeerden, laadGeblokkeerden
} from '../../core/gedeeld/vrienden.js';

/** Na zo lang (ms) haalt de tab de lijst opnieuw op als je hem opent. */
export const VERS_MS = 60_000;

/** Echte vrienden aan? (vlag, accounts en ingelogd) */
export const echtAan = () => !!(flags.vrienden && flags.accounts && onthoudenAccount());

let laadt = false, laadFout = null, standOp = 0;
const wacht = wachtend(), blokWacht = wachtend();
const geduld = maakGeduld(VERS_MS, 10 * VERS_MS); let straks = 0;
let bijAnders = () => {}, alsnog = () => {};
/** fn() als de app het na een misser vanzelf nog eens probeerde (echt-bron.js). */
export const opAlsnog = fn => { alsnog = fn };
/** Wat er moet gebeuren als de lijst vertelt dat iemand je vriend werd, of dat niet meer is (echt-bron.js). fn(namen) */
export const opAnders = fn => { bijAnders = fn };

/**
 * Wat de tab moet tonen. → {stand: 'laden' | 'fout' | 'geen-profiel' | 'ok', fout?, binnen?, verstuurd?, vrienden?}
 * Een fout met een lijst die al bekend is: gewoon de lijst (met fout erbij, voor een melding). Ook die van de vorige keer, van het toestel.
 */
export function tabStand() {
  const p = bekendProfiel(), lijst = bekendeVrienden();
  if (p === null) return { stand: 'geen-profiel' };
  if (lijst) return { stand: 'ok', fout: laadFout, ...groepen(lijst) };
  if (laadFout) return { stand: 'fout', fout: laadFout };
  return { stand: 'laden' };
}

/** De lijst in drie groepen: binnengekomen verzoeken, verstuurde verzoeken en vrienden. */
export const groepen = lijst => ({
  binnen: lijst.filter(p => p.status === 'binnen'),
  verstuurd: lijst.filter(p => p.status === 'verstuurd'),
  vrienden: lijst.filter(p => p.status === 'vrienden')
});

/**
 * Profiel en lijst ophalen als ze er nog niet zijn of ouder zijn dan VERS_MS (eerste: alleen als ze er nog niet zijn); klaar() als het antwoord er is.
 * Wordt er al geladen (voor een ander scherm), dan sluit je daarbij aan.
 * Na een fout pas weer na VERS_MS of bij 'Opnieuw proberen' (laadOpnieuw), zodat een tab zonder internet niet blijft vragen.
 */
export function laadAlsNodig(klaar, { opnieuw = false, eerste = false } = {}) {
  if (!echtAan()) return;
  if (laadt) { wacht.erbij(klaar); return }
  const p = bekendProfiel();
  const nodig = opnieuw || p === undefined || (p && !vriendenOpgehaald()) || (!eerste && Date.now() - Math.max(standOp, vriendenOpgehaald()) > VERS_MS);
  if (!nodig || (laadFout && !opnieuw && Date.now() - standOp < VERS_MS)) return;
  laadt = true; wacht.erbij(klaar);
  (async () => {
    const pr = !bekendProfiel() || opnieuw ? await laadProfiel() : { ok: true };   // ook zonder profiel: misschien maakte je het op een ander toestel
    const r = pr.fout ? pr : bekendProfiel() ? await laadVrienden() : { ok: true };
    laadt = false; laadFout = r.fout || null; standOp = Date.now(); nogEens(); if (r.anders?.length) bijAnders(r.anders); wacht.klaar();
  })();
}
/** Lukte het niet, dan proberen we het straks vanzelf nog eens, steeds iets minder vaak. Een scherm dat open blijft staan vraagt er zelf niet meer om, en bleef na een
 *  storing dus zo staan. Kijk je er niet naar, dan hoeft het niet: het volgende scherm vraagt er dan weer om. */
function nogEens() {
  clearTimeout(straks); if (!laadFout) return geduld.goed();
  straks = setTimeout(() => { if (laadFout && isVoorgrond() && kijkt()) laadAlsNodig(alsnog, { opnieuw: true }) }, geduld.mis()); straks?.unref?.();
}
export function laadOpnieuw(klaar) { laadFout = null; laadAlsNodig(klaar, { opnieuw: true }) }
/** Er veranderde iets tussen jou en iemand, of dat kan: de volgende keer de lijst opnieuw, ook als hij van net is of net niet lukte. */
export function lijstOud() { vriendenOud(); laadFout = null }

let zoekTimer = 0, zoekNr = 0, zoekUit = { tekst: '', stand: 'leeg' };
/** De laatste zoekopdracht en wat eruit kwam (de relatie volgt de lijst, ook na accepteren of blokkeren). */
export const zoekStand = () => (zoekUit.lijst
  ? { ...zoekUit, lijst: zoekUit.lijst.map(p => ({ ...p, status: relatieMet(p.gebruikersnaam)?.status || null })) }
  : zoekUit);

/**
 * Terwijl je typt: mensen zoeken. klaar(zoekStand()) met stand 'leeg' | 'kort' | 'bezig' | 'ok' | 'fout'.
 * Pas na een korte pauze naar de server, en alleen het laatste antwoord telt. De server zoekt op het begin van de gebruikersnaam. Dus wie al gevonden was
 * en nog past, blijft bij 'bezig' gewoon staan (lijst): dan knippert de lijst niet bij elke letter.
 */
export function zoek(tekst, klaar, { wacht = 300 } = {}) {
  clearTimeout(zoekTimer);
  const nr = ++zoekNr, t = String(tekst ?? '').trim().replace(/^@/, '');
  const zet = uit => { zoekUit = { tekst: String(tekst ?? ''), ...uit }; klaar(zoekStand()) };
  if (!t) return zet({ stand: 'leeg' });
  if (t.length < 2) return zet({ stand: 'kort' });
  const past = (zoekUit.lijst || []).filter(p => p.gebruikersnaam.startsWith(t.toLowerCase()));
  zet({ stand: 'bezig', ...(past.length && { lijst: past }) });
  zoekTimer = setTimeout(async () => {
    const r = await zoekMensen(t);
    if (nr !== zoekNr) return;
    zet(r.fout ? { stand: 'fout', fout: r.fout } : { stand: 'ok', lijst: r.lijst });
  }, wacht);
}
/** Zoekveld leeg (bijvoorbeeld als de tab opnieuw begint). */
export function wisZoek() { clearTimeout(zoekTimer); zoekNr++; zoekUit = { tekst: '', stand: 'leeg' } }

/** Een persoon zoals de sheet 'vriend' hem toont: uit de lijst, anders uit de zoekresultaten of de geblokkeerden. */
export function persoon(naam) {
  const p = relatieMet(naam); if (p) return p;
  const z = zoekUit.lijst?.find(x => x.gebruikersnaam === naam) || bekendeGeblokkeerden()?.find(x => x.gebruikersnaam === naam);
  return { gebruikersnaam: naam, weergavenaam: z?.weergavenaam || naam, status: null };
}

export const vraag = naam => vraagVriend({ naam });
/** Verzoek via iemands code (ABCD-EFGH, met of zonder streepje). Een code heeft 8 tekens. */
export function vraagMetCode(code) {
  if (leesCode(code).length !== 8) return Promise.resolve({ fout: 'code-vorm' });
  return vraagVriend({ code });
}
export const accepteer = naam => accepteerVriend(naam);
/** Een verzoek weigeren of intrekken: zijn jullie intussen vrienden, dan 'al-vrienden' en blijft dat zo. */
export const weiger = naam => verwijderVriend(naam, 'binnen');
export const trekIn = naam => verwijderVriend(naam, 'verstuurd');
export const ontvriend = naam => verwijderVriend(naam);
/** Blokkeren; wie je blokkeert, verdwijnt ook uit de zoekresultaten die nog in beeld staan (de server vindt hem niet meer). */
export async function blokkeerPersoon(naam, weergavenaam) {
  const r = await blokkeer(naam, weergavenaam);
  if (r.ok && zoekUit.lijst) zoekUit = { ...zoekUit, lijst: zoekUit.lijst.filter(p => p.gebruikersnaam !== naam) };
  return r;
}
export const deblokkeerPersoon = naam => deblokkeer(naam);

let blokLaadt = false, blokFout = null;
/** Voor de sheet 'geblokkeerden'. → {stand: 'laden' | 'fout' | 'ok', lijst?, fout?} */
export function blokStand() {
  const l = bekendeGeblokkeerden();
  if (l) return { stand: 'ok', lijst: l };
  return blokFout ? { stand: 'fout', fout: blokFout } : { stand: 'laden' };
}
/** De lijst met geblokkeerden ophalen (elke keer dat de sheet opent: hij is kort). */
export function laadBlok(klaar) {
  blokWacht.erbij(klaar); if (blokLaadt) return;
  blokLaadt = true; blokFout = null;
  laadGeblokkeerden().then(r => { blokLaadt = false; blokFout = r.fout || null; blokWacht.klaar() });
}

/** Bij uitloggen: zoekopdracht, foutmeldingen en wat er laadt vergeten (de lijsten zelf staan in core/gedeeld/vrienden). */
export function vergeetEcht() {
  laadt = false; laadFout = null; standOp = 0; wacht.leeg(); blokWacht.leeg(); clearTimeout(straks); geduld.goed();
  clearTimeout(zoekTimer); zoekNr += 1; zoekUit = { tekst: '', stand: 'leeg' };
  blokLaadt = false; blokFout = null;
}
