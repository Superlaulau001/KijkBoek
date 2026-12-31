// Vriendschappen en blokkades (fase 2, blok S2): via de serverfuncties van migratie 9. Online-first: de laatst
// opgehaalde lijsten staan in het geheugen (per account). Je vrienden blijven ook op het toestel, voor als er geen verbinding is (bewaard.js). Anderen zijn er alleen als gebruikersnaam
// en weergavenaam; user_id's van anderen krijgt de app nooit.
// Alle functies geven {ok:true, ...} of {fout:'<soort>'}. Soorten van de server: geen-profiel, niet-gevonden, jezelf,
// geblokkeerd, te-veel-vandaag, te-veel-open, te-veel-gezocht (300 keer per dag), geen-verzoek, al-vrienden, naam-of-code, geschorst. Verder: lijst-oud (er viel niets te doen: onze lijst loopt achter),
// niet-beschikbaar, offline, server, onbekend.
import { onthoudenAccount } from '../auth/index.js';
import { bewaar, bewaard } from './bewaard.js';
import { normaliseerNaam, leesCode } from './naam.js';
import { of, veilig as veiligMet } from './rpc.js';

const VAN_SERVER = new Set(['geen-profiel', 'niet-gevonden', 'jezelf', 'geblokkeerd', 'te-veel-vandaag', 'te-veel-open', 'te-veel-gezocht', 'geen-verzoek', 'al-vrienden', 'naam-of-code', 'geschorst']);
const veilig = (fn, bron) => veiligMet(fn, VAN_SERVER, bron);

/** Een persoon in de lijst: status 'vrienden', 'binnen' (verzoek aan jou) of 'verstuurd' (verzoek van jou). */
const STATUSSEN = ['binnen', 'verstuurd', 'vrienden'];

const wie = () => onthoudenAccount()?.id || null;
let geheugen = { van: null, vrienden: undefined, op: 0, geblokkeerd: undefined };
const mijn = () => (geheugen.van && geheugen.van === wie() ? geheugen : (geheugen = { van: wie(), vrienden: bewaard('vrienden'), op: 0, geblokkeerd: undefined }));
const zet = (deel, waarde) => { const g = mijn(); g[deel] = waarde; if (deel === 'vrienden') { g.op = Date.now(); bewaar(deel, waarde) } return waarde };
const zonder = (lijst, naam) => (lijst || []).filter(p => p.gebruikersnaam !== naam);
const sorteer = lijst => lijst.slice().sort((a, b) => STATUSSEN.indexOf(a.status) - STATUSSEN.indexOf(b.status)
  || String(a.weergavenaam).localeCompare(String(b.weergavenaam)) || a.gebruikersnaam.localeCompare(b.gebruikersnaam));

/** De laatst bekende vriendenlijst van dít account (undefined = geen). Is vriendenOpgehaald() nog 0, dan is hij van een vorige keer. */
export const bekendeVrienden = () => mijn().vrienden;
/** Wanneer de lijst het laatst is opgehaald (ms), 0 = nooit. */
export const vriendenOpgehaald = () => mijn().op;
/** De laatst opgehaalde lijst met geblokkeerden (undefined = nog niet opgehaald). */
export const bekendeGeblokkeerden = () => mijn().geblokkeerd;

let versie = 0;   // gaat omhoog bij elke eigen actie (vragen, accepteren, blokkeren…)
/** Onze lijst klopt niet meer (live zei het, of een verzoek bleek al weg): de volgende keer opnieuw, en een ronde die al loopt vraagt het nog eens. */
export function vriendenOud() { versie++; mijn().op = 0 }
/** Een lijst van de server. Deed jij intussen iets, dan kan dit het antwoord van ervóór zijn: dan nog eens vragen. */
const haalLijst = (fn, deel, maak, bron) => veilig(async c => {
  const van = wie();
  for (;;) {
    const v = versie, lijst = maak(of(await c.rpc(fn)) || []);
    if (wie() !== van) return { ok: true, lijst: [] };   // intussen een ander account: niets onthouden
    if (v === versie) return { ok: true, lijst: zet(deel, lijst) };
  }
}, bron);
/** Iets doen met één persoon; bij(n) werkt daarna de lijsten in het geheugen bij. extra: wat de server verder moet weten. niets: de fout als hij zegt dat er niets
 *  veranderde. Dan deed je dit al op een ander toestel, of hij heet intussen anders: 'gelukt' zeggen klopt dan niet. → {ok} of {fout} */
const actie = (naam, fn, bij, extra, niets = 'lijst-oud') => veilig(async c => {
  const n = normaliseerNaam(naam), van = wie();
  if (of(await c.rpc(fn, { naam: n, ...extra })) === false) return { fout: niets };
  if (van === wie()) { versie++; bij(n) }
  return { ok: true };
});

const isVriend = (lijst, naam) => lijst.some(p => p.gebruikersnaam === naam && p.status === 'vrienden');
/** Je vrienden en open verzoeken ophalen. → {ok, lijst, anders: [namen van wie sinds de vorige lijst je vriend werd, of dat niet meer is]} of {fout} */
export async function laadVrienden(bron) {
  const van = wie(), voor = bekendeVrienden(), r = await haalLijst('vrienden', 'vrienden', sorteer, bron);
  if (!r.ok) return r;
  const namen = voor && wie() === van ? new Set([...voor, ...r.lijst].map(p => p.gebruikersnaam)) : [];
  return { ...r, anders: [...namen].filter(n => isVriend(voor, n) !== isVriend(r.lijst, n)) };
}
/** Wie je hebt geblokkeerd (nieuwste eerst). → {ok, lijst} of {fout} */
export const laadGeblokkeerden = bron => haalLijst('geblokkeerden', 'geblokkeerd', x => x, bron);

/** Mensen zoeken op gebruikersnaam (begint met…, minstens 2 tekens). → {ok, lijst: [{gebruikersnaam, weergavenaam}]} of {fout} */
export function zoekMensen(tekst) {
  const t = normaliseerNaam(tekst);
  if (!/^[a-z0-9_]{2,20}$/.test(t)) return Promise.resolve({ ok: true, lijst: [] });
  return veilig(async c => ({ ok: true, lijst: of(await c.rpc('zoek_profiel', { tekst: t })) || [] }));
}

/** Wat de lijst van iemand weet (of undefined). */
export const relatieMet = naam => bekendeVrienden()?.find(p => p.gebruikersnaam === normaliseerNaam(naam));

function werkBij(persoon) {
  const lijst = bekendeVrienden(); if (!lijst) return;
  zet('vrienden', sorteer([...zonder(lijst, persoon.gebruikersnaam), persoon]));
}
const uitDeLijst = n => { if (bekendeVrienden()) zet('vrienden', zonder(bekendeVrienden(), n)) };

/**
 * Een verzoek sturen, op gebruikersnaam ({naam}) of persoonlijke code ({code}). Had de ander jou al gevraagd, dan zijn
 * jullie meteen vrienden. → {ok, persoon: {gebruikersnaam, weergavenaam, status: 'verstuurd' | 'vrienden'}} of {fout}
 */
export function vraagVriend({ naam, code } = {}) {
  const args = code != null ? { code: leesCode(code) } : { naam: normaliseerNaam(naam) };
  return veilig(async c => {
    const van = wie(), rij = (of(await c.rpc('vraag_vriend', args)) || [])[0];
    if (!rij) return { fout: 'niet-gevonden' };
    const persoon = { ...rij, sinds: new Date().toISOString() };
    if (van === wie()) { versie++; werkBij(persoon) }
    return { ok: true, persoon };
  });
}

/** Een binnengekomen verzoek accepteren. → {ok} of {fout} */
export const accepteerVriend = naam => actie(naam, 'accepteer_vriend', n => { const p = relatieMet(n); if (p) werkBij({ ...p, status: 'vrienden', sinds: new Date().toISOString() }) });

/**
 * Ontvrienden: wat er ook is tussen jullie, het is weg. verwacht = een verzoek weigeren ('binnen') of intrekken ('verstuurd'): dan alleen als het dat nog is.
 * Zijn jullie intussen vrienden, dan blijft dat zo ('al-vrienden'). → {ok} of {fout}
 */
export const verwijderVriend = (naam, verwacht) => (verwacht ? actie(naam, 'verwijder_vriend', uitDeLijst, { verwacht }, 'geen-verzoek') : actie(naam, 'verwijder_vriend', uitDeLijst));

/** Blokkeren: ook de vriendschap of het verzoek tussen jullie verdwijnt. → {ok} of {fout} */
export const blokkeer = (naam, weergavenaam) => actie(naam, 'blokkeer', n => {
  uitDeLijst(n);
  const g = bekendeGeblokkeerden();
  if (g) zet('geblokkeerd', [{ gebruikersnaam: n, weergavenaam: weergavenaam || n, sinds: new Date().toISOString() }, ...zonder(g, n)]);
});

/** Blokkade opheffen (jullie zijn daarna geen vrienden; opnieuw vragen kan). → {ok} of {fout} */
export const deblokkeer = naam => actie(naam, 'deblokkeer', n => { if (bekendeGeblokkeerden()) zet('geblokkeerd', zonder(bekendeGeblokkeerden(), n)) });

/** Alleen voor tests en bij uitloggen: het geheugen leeg. */
export function vergeetVrienden() { geheugen = { van: null, vrienden: undefined, op: 0, geblokkeerd: undefined } }
