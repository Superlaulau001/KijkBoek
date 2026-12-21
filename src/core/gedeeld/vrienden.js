// Vriendschappen en blokkades (fase 2, blok S2): via de serverfuncties van migratie 9. Online-first: niets op het toestel
// bewaard, alleen de laatst opgehaalde lijsten in het geheugen (per account). Anderen zijn er alleen als gebruikersnaam
// en weergavenaam; user_id's van anderen krijgt de app nooit.
// Alle functies geven {ok:true, ...} of {fout:'<soort>'}. Soorten van de server: geen-profiel, niet-gevonden, jezelf,
// geblokkeerd, te-veel-vandaag, te-veel-open, geen-verzoek, naam-of-code, geschorst. Verder: niet-beschikbaar, offline, server, onbekend.
import { onthoudenAccount } from '../auth/index.js';
import { normaliseerNaam, leesCode } from './naam.js';
import { of, veilig as veiligMet } from './rpc.js';

const VAN_SERVER = new Set(['geen-profiel', 'niet-gevonden', 'jezelf', 'geblokkeerd', 'te-veel-vandaag', 'te-veel-open', 'geen-verzoek', 'naam-of-code', 'geschorst']);
const veilig = (fn, bron) => veiligMet(fn, VAN_SERVER, bron);

/** Een persoon in de lijst: status 'vrienden', 'binnen' (verzoek aan jou) of 'verstuurd' (verzoek van jou). */
const STATUSSEN = ['binnen', 'verstuurd', 'vrienden'];

const wie = () => onthoudenAccount()?.id || null;
let geheugen = { van: null, vrienden: undefined, op: 0, geblokkeerd: undefined };
const mijn = () => (geheugen.van && geheugen.van === wie() ? geheugen : (geheugen = { van: wie(), vrienden: undefined, op: 0, geblokkeerd: undefined }));
const zet = (deel, waarde) => { const g = mijn(); g[deel] = waarde; if (deel === 'vrienden') g.op = Date.now(); return waarde };
const zonder = (lijst, naam) => (lijst || []).filter(p => p.gebruikersnaam !== naam);
const sorteer = lijst => lijst.slice().sort((a, b) => STATUSSEN.indexOf(a.status) - STATUSSEN.indexOf(b.status)
  || String(a.weergavenaam).localeCompare(String(b.weergavenaam)) || a.gebruikersnaam.localeCompare(b.gebruikersnaam));

/** De laatst opgehaalde vriendenlijst van dít account (undefined = nog niet opgehaald). */
export const bekendeVrienden = () => mijn().vrienden;
/** Wanneer de lijst het laatst is opgehaald (ms), 0 = nooit. */
export const vriendenOpgehaald = () => mijn().op;
/** De laatst opgehaalde lijst met geblokkeerden (undefined = nog niet opgehaald). */
export const bekendeGeblokkeerden = () => mijn().geblokkeerd;

/** Je vrienden en open verzoeken ophalen. → {ok, lijst} of {fout} */
export const laadVrienden = bron => veilig(async c =>
  ({ ok: true, lijst: zet('vrienden', sorteer(of(await c.rpc('vrienden')) || [])) }), bron);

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

/**
 * Een verzoek sturen, op gebruikersnaam ({naam}) of persoonlijke code ({code}). Had de ander jou al gevraagd, dan zijn
 * jullie meteen vrienden. → {ok, persoon: {gebruikersnaam, weergavenaam, status: 'verstuurd' | 'vrienden'}} of {fout}
 */
export function vraagVriend({ naam, code } = {}) {
  const args = code != null ? { code: leesCode(code) } : { naam: normaliseerNaam(naam) };
  return veilig(async c => {
    const rij = (of(await c.rpc('vraag_vriend', args)) || [])[0];
    if (!rij) return { fout: 'niet-gevonden' };
    const persoon = { ...rij, sinds: new Date().toISOString() };
    werkBij(persoon);
    return { ok: true, persoon };
  });
}

/** Een binnengekomen verzoek accepteren. → {ok} of {fout} */
export const accepteerVriend = naam => veilig(async c => {
  const n = normaliseerNaam(naam);
  of(await c.rpc('accepteer_vriend', { naam: n }));
  const p = relatieMet(n); if (p) werkBij({ ...p, status: 'vrienden', sinds: new Date().toISOString() });
  return { ok: true };
});

/** Weigeren, intrekken of ontvrienden: wat er ook is tussen jullie, het is weg. → {ok} of {fout} */
export const verwijderVriend = naam => veilig(async c => {
  const n = normaliseerNaam(naam);
  of(await c.rpc('verwijder_vriend', { naam: n }));
  if (bekendeVrienden()) zet('vrienden', zonder(bekendeVrienden(), n));
  return { ok: true };
});

/** Blokkeren: ook de vriendschap of het verzoek tussen jullie verdwijnt. → {ok} of {fout} */
export const blokkeer = (naam, weergavenaam) => veilig(async c => {
  const n = normaliseerNaam(naam);
  of(await c.rpc('blokkeer', { naam: n }));
  if (bekendeVrienden()) zet('vrienden', zonder(bekendeVrienden(), n));
  const g = bekendeGeblokkeerden();
  if (g) zet('geblokkeerd', [{ gebruikersnaam: n, weergavenaam: weergavenaam || n, sinds: new Date().toISOString() }, ...zonder(g, n)]);
  return { ok: true };
});

/** Blokkade opheffen (jullie zijn daarna geen vrienden; opnieuw vragen kan). → {ok} of {fout} */
export const deblokkeer = naam => veilig(async c => {
  const n = normaliseerNaam(naam);
  of(await c.rpc('deblokkeer', { naam: n }));
  if (bekendeGeblokkeerden()) zet('geblokkeerd', zonder(bekendeGeblokkeerden(), n));
  return { ok: true };
});

/** Wie je hebt geblokkeerd (nieuwste eerst). → {ok, lijst} of {fout} */
export const laadGeblokkeerden = bron => veilig(async c =>
  ({ ok: true, lijst: zet('geblokkeerd', of(await c.rpc('geblokkeerden')) || []) }), bron);

/** Alleen voor tests en bij uitloggen: het geheugen leeg. */
export function vergeetVrienden() { geheugen = { van: null, vrienden: undefined, op: 0, geblokkeerd: undefined } }
