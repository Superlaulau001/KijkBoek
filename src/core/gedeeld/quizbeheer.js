// De filmquiz voor de beheerder (migratie 40 en 41, docs/ontwerp/quiz/techniek.md): weken en vragen klaarzetten, de uitslag nalopen en de kaartjes sturen.
// De server controleert bij elk verzoek zelf of je beheerder bent. Wat iets verandert, geeft de hele week weer terug.
// Alle functies geven {ok: true, …} of {fout: '<soort>'}. Soorten van de server: VAN_SERVER. Verder: niet-beschikbaar, offline, server, onbekend, en bij
// een plaatje te-groot.
import { of, veilig as veiligMet } from './rpc.js';
import { BAK, getal, naarPrijs, naarWeek, tijd } from './quiz.js';

export const VAN_SERVER = new Set([
  'geen-toegang', 'niet-gevonden', 'ongeldig', 'te-laat', 'te-vroeg', 'te-weinig', 'geen-vragen', 'botst', 'niemand', 'leeg', 'te-lang', 'tussendoor'
]);
/** Neemt de server dit niet aan, ook niet als we het straks precies zo nog eens sturen? Bij 'tussendoor' lukt dat dan meestal wel. */
export const echtNee = fout => fout !== 'tussendoor' && VAN_SERVER.has(fout);
const veilig = (fn, bron) => veiligMet(fn, VAN_SERVER, bron);

/** Een week in de lijst. versie: zie zetWeek; vragen = hoeveel er klaarstaan; geteld = is er al gekeken of er genoeg aanmeldingen zijn; prijs = {stand, wacht}
 *  of null (wacht: een winnaar van deze week schreef en wacht op antwoord). */
export const naarBeheerWeek = r => ({
  ...naarWeek(r), versie: getal(r.versie), films: (r.films || []).map(Number), vragen: getal(r.vragen) ?? 0, bezet: getal(r.bezet) ?? 0, spelers: getal(r.spelers),
  geteld: !!r.geteld, afgezegd: r.afgezegd ?? null, uitslag: !!r.uitslag, prijs: r.prijs ? { stand: r.prijs.stand, wacht: !!r.prijs.wacht } : null
});
const naarVraag = v => ({
  nr: v.nr, vraag: v.vraag, antwoorden: v.antwoorden, goed: v.goed, filmId: getal(v.film_id), bron: v.bron ?? '', niveau: v.niveau ?? null,
  gezien: !!v.gezien, geschrapt: !!v.geschrapt, gespeeld: getal(v.gespeeld) ?? 0, goedDoor: getal(v.goed_door) ?? 0
});
const naarSpeler = s => ({
  gebruikersnaam: s.gebruikersnaam, weergavenaam: s.weergavenaam ?? null, punten: s.punten, goed: s.goed, ms: s.ms, plek: s.plek ?? null,
  gespeeld: s.gespeeld, weg: s.weg, uitgesloten: s.uitgesloten ?? null, geschorst: !!s.geschorst
});
const naarBericht = b => ({
  id: b.id, vanFillem: !!b.van_fillem, tekst: b.tekst ?? '', kaart: b.kaart ?? null, filmId: getal(b.film_id), moment: tijd(b.created_at) || 0
});
const naarBeheerPrijs = p => ({
  ...naarPrijs(p), gebruikersnaam: p.gebruikersnaam ?? null, weergavenaam: p.weergavenaam ?? null, vervallen: !!p.vervallen, gesprek: p.gesprek ?? null,
  berichten: (p.berichten || []).map(naarBericht)
});

const alles = r => ({ ok: true, beheer: {
  nu: tijd(r.nu), aan: !!r.aan, minimum: getal(r.minimum), filmsNodig: getal(r.films_nodig), max: getal(r.max), genres: r.genres || [],
  weken: (r.weken || []).map(naarBeheerWeek)
} });
const eenWeek = r => ({
  ok: true, week: naarBeheerWeek(r.week), vragen: (r.vragen || []).map(naarVraag), spelers: (r.spelers || []).map(naarSpeler),
  prijzen: (r.prijzen || []).map(naarBeheerPrijs)
});
const doe = (functie, args) => veilig(async c => eenWeek(of(await c.rpc(functie, args))));

/** Alle weken: vijf vooruit en acht terug. → {ok, beheer} */
export const haalBeheer = () => veilig(async c => alles(of(await c.rpc('quiz_beheer'))));
/** De hele quiz aan of uit. Uit: geen nieuwe weken en niemand kan zich opgeven; wat loopt, loopt af. → {ok, beheer} */
export const zetAan = aan => veilig(async c => alles(of(await c.rpc('quiz_zet_aan', { aan }))));

// Vanaf hier geeft alles {ok, week, vragen, spelers, prijzen}.
export const haalWeek = quiz => doe('quiz_beheer_week', { quiz });
/** Wat je weglaat, blijft zoals het was. vragen vervangt alle vragen van die week: [{nr, vraag, antwoorden, goed, filmId, bron, niveau}], en zonder nr op
 *  volgorde. kaartjes: false = een week zonder prijs; dat ligt vast zodra de groep open is, net als het genre. versie = die van de week waar je net naar keek:
 *  bewaarde een ander toestel er daarna nog iets, dan is het {fout: 'tussendoor'} en verandert er niets. */
export const zetWeek = (quiz, { genre = null, films = null, vragen = null, kaartjes = null, versie = null }) => doe('quiz_zet', {
  quiz, genre, films, kaartjes, versie, vragen: vragen && vragen.map(v => ({
    nr: v.nr, vraag: v.vraag, antwoorden: v.antwoorden, goed: v.goed, film_id: v.filmId ?? null, bron: v.bron || null, niveau: v.niveau ?? null
  }))
});
/** Een foute vraag telt voor niemand mee (of toch weer wel). */
export const schrap = (quiz, nr, aan = true) => doe('quiz_schrap', { quiz, nr, aan });
/** Iemand uit de quiz halen. Diegene krijgt de reden te lezen. reden null = toch weer mee. */
export const sluitUit = (quiz, naam, reden = null) => doe('quiz_sluit_uit', { quiz, naam, reden });
const NAMEN = { openOp: 'open_op', dichtOp: 'dicht_op', filmsOp: 'films_op', startOp: 'start_op', uitslagOp: 'uitslag_op', sluitOp: 'sluit_op' };
/** tijden: alleen wat verandert, in ms: {startOp: …}. */
export const verzet = (quiz, tijden) => doe('quiz_verzet', {
  quiz, tijden: Object.fromEntries(Object.entries(tijden).map(([k, ms]) => [NAMEN[k], new Date(ms).toISOString()]))
});
/** Afzeggen, of (false) toch door laten gaan. */
export const zegAf = (quiz, af = true) => doe('quiz_zeg_af', { quiz, af });
/** De kaartjes gaan naar de volgende plek. */
export const geefDoor = quiz => doe('quiz_doorgeven', { quiz });
/** Een bericht van Fillem aan de winnaar. Met beelden (paden in de bak) zijn het de kaartjes. */
export const stuur = (prijs, tekst, beelden = null) => doe('quiz_stuur', { prijs, tekst: tekst || null, beelden });
/** De winnaar mag het kaartje opnieuw invullen. */
export const heropen = prijs => doe('quiz_heropen', { prijs });

const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
/** Wat er in de bak past. */
export const MAG = Object.keys(EXT), MAX_BYTES = 10 * 1024 * 1024;
export const nieuwPad = (prijs, type) => `${prijs}/${crypto.randomUUID()}.${EXT[type]}`;
/** Een kaartje in de bak zetten. Nog eens hetzelfde pad is goed: dan stond het er al. → {ok} */
export const stuurBeeld = (pad, blob) => veilig(async c => {
  if (blob.size > MAX_BYTES) return { fout: 'te-groot' };
  const { error } = await c.storage.from(BAK).upload(pad, blob, { contentType: blob.type, cacheControl: '3600' });
  if (error && String(error.statusCode) !== '409') { if (String(error.statusCode) === '413') return { fout: 'te-groot' }; throw error }
  return { ok: true };
});
