// Chat (fase 2, blok S7), ook in groepen (S8; de rest van een groep: groepen.js): via de serverfuncties van migratie 13. Online-first: niets op het toestel bewaard
// (alleen in het geheugen, in features/chat). De server beslist alles: alleen met vrienden, niet bij een blokkade,
// grenzen (2.000 tekens, 60 per minuut). Anderen zijn er alleen als gebruikersnaam + weergavenaam.
// Sinds migratie 39 zijn er twee soorten bij: 'quiz' (de groep van de filmquiz, open van na de quiz tot sluitOp) en 'fillem' (Fillem zelf, met wie won).
// Een bericht-id maakt de app (crypto.randomUUID(), via core/uuid.js): hetzelfde bericht nog een keer versturen (slecht
// bereik) geeft geen dubbel bericht. Tijd en volgorde (volgnr) bepaalt de server.
// Alle functies geven {ok:true, ...} of {fout:'<soort>'}. Soorten van de server: niet-gevonden, jezelf, geen-vriend,
// kan-niet-sturen, leeg, te-lang, te-snel, te-veel-vandaag, ongeldig. Verder: niet-beschikbaar, offline, server, onbekend.
import { of, veilig as veiligMet } from './rpc.js';

const VAN_SERVER = new Set(['niet-gevonden', 'jezelf', 'geen-vriend', 'kan-niet-sturen', 'leeg', 'te-lang', 'te-snel', 'te-veel-vandaag', 'ongeldig']);
const veilig = (fn, bron) => veiligMet(fn, VAN_SERVER, bron);
/** Zoveel berichten per pagina, en zoveel als er iets in te halen valt (meer geeft de server niet). */
export const PER_PAGINA = 50, MAX_PAGINA = 100;
/** Zo lang mag een bericht zijn (keuze 6; de server controleert het ook). */
export const MAX_TEKENS = 2000;

const getal = x => (x == null ? null : Number(x));
/** De soorten gesprekken die deze versie van de app kent. Komt er later een bij, dan laten we die weg: er een vriend of een groep van maken klopt niet. */
const SOORTEN = new Set(['twee', 'groep', 'quiz', 'fillem']);
/** Een chat met meer mensen: een gewone groep, of die van de filmquiz. */
export const isGroep = soort => soort === 'groep' || soort === 'quiz';

/** Een rij uit berichten() → een bericht voor de app. kaart: een bericht van Fillem waar de app zijn eigen tekst en knoppen bij zet (features/quizprijs). */
export const naarBericht = r => ({
  id: r.id, volgnr: getal(r.volgnr), vanMij: !!r.van_mij, gebruikersnaam: r.gebruikersnaam ?? null,
  weergavenaam: r.weergavenaam ?? null, tekst: r.tekst ?? '', filmId: getal(r.film_id),
  moment: Date.parse(r.created_at) || 0, verwijderd: !!r.verwijderd, verborgen: !!r.verborgen, kaart: r.kaart ?? null
});
/** De quiz waar een gesprek bij hoort. sluitOp: dan gaat de quizgroep dicht; bij het gesprek met Fillem zijn beide tijden leeg. */
const naarQuiz = q => (q ? { id: q.id, genre: q.genre, maandag: q.maandag, openOp: Date.parse(q.open_op) || null, sluitOp: Date.parse(q.sluit_op) || null } : null);

/** Een rij uit gesprekken() → een gesprek voor de app. gebruikersnaam null = de ander heeft zijn account verwijderd, of het is een
 *  groep (soort 'groep', migratie 24): die heeft een naam, en kan nog leeg zijn (laatste null). */
export const naarGesprek = r => ({
  id: r.id, soort: r.soort, gebruikersnaam: r.gebruikersnaam ?? null, weergavenaam: r.weergavenaam ?? null,
  kanSturen: !!r.kan_sturen, ongelezen: r.ongelezen ?? 0, gelezenTot: getal(r.gelezen_tot) ?? 0,
  anderGelezenTot: getal(r.ander_gelezen_tot) ?? 0, gedempt: !!r.gedempt, moment: Date.parse(r.laatste_moment) || 0,
  naam: r.naam ?? null, leden: r.leden ?? 0, gezichten: r.gezichten || [],   // alleen bij een groep; de quizgroep heeft geen naam: die maakt de app, in jouw taal
  quiz: naarQuiz(r.quiz),
  laatste: r.laatste_volgnr == null ? null : {
    volgnr: getal(r.laatste_volgnr), vanMij: !!r.laatste_van_mij, gebruikersnaam: r.laatste_van ?? null, weergavenaam: r.laatste_van_naam ?? null, tekst: r.laatste_tekst ?? '', filmId: getal(r.laatste_film_id),
    verwijderd: !!r.laatste_verwijderd, verborgen: !!r.laatste_verborgen, moment: Date.parse(r.laatste_moment) || 0, kaart: r.laatste_kaart ?? null
  }
});

/** Het gesprek met een vriend (maakt het als het er nog niet is). → {ok, id} of {fout} */
export const openGesprek = naam => veilig(async c => ({ ok: true, id: of(await c.rpc('open_gesprek', { naam })) }));

/** Je gesprekken met minstens één bericht en al je groepen, nieuwste eerst. → {ok, lijst} of {fout} */
export const haalGesprekken = () => veilig(async c => ({ ok: true, lijst: (of(await c.rpc('gesprekken')) || []).filter(r => SOORTEN.has(r.soort)).map(naarGesprek) }));

/**
 * Berichten van een gesprek, altijd van oud naar nieuw: de nieuwste (zonder voor/na), ouder dan voor (terugbladeren) of
 * nieuwer dan na (bijwerken). → {ok, berichten, meer} (meer: er kan nog meer zijn in die richting) of {fout}
 */
export const haalBerichten = (gesprek, { voor = null, na = null, aantal = PER_PAGINA } = {}) => veilig(async c => {
  const rijen = of(await c.rpc('berichten', { gesprek, voor_volgnr: voor, na_volgnr: na, aantal })) || [];
  return { ok: true, berichten: rijen.map(naarBericht), meer: rijen.length >= aantal };
});

/** Een bericht versturen (tekst en/of film). → {ok, volgnr, moment} of {fout} */
export const stuurBericht = ({ id, gesprek, tekst = null, filmId = null }) => veilig(async c => {
  const r = (of(await c.rpc('stuur', { id, gesprek, tekst: tekst || null, film_id: filmId ?? null })) || [])[0];
  if (!r) throw new Error('Geen antwoord op stuur');
  return { ok: true, volgnr: getal(r.volgnr), moment: Date.parse(r.created_at) || Date.now() };
});

/** Tot en met volgnr gelezen. → {ok} of {fout} */
export const zetGelezen = (gesprek, volgnr) => veilig(async c => { of(await c.rpc('gelezen', { gesprek, volgnr })); return { ok: true } });

/** Je eigen bericht verwijderen (wordt meteen leeggemaakt). → {ok, weg} of {fout} */
export const verwijderBericht = id => veilig(async c => ({ ok: true, weg: !!of(await c.rpc('verwijder_bericht', { id })) }));

/** Al je eigen berichten, voor 'Mijn gegevens downloaden' (per 1.000 tot het op is). → {ok, berichten} of {fout} */
export const mijnBerichten = bron => veilig(async c => {
  const alles = [];
  for (let na = null, i = 0; i < 1000; i++) {
    const rijen = of(await c.rpc('mijn_berichten', { na_volgnr: na, aantal: 1000 })) || [];
    for (const r of rijen) alles.push({ id: r.id, gesprek: r.gesprek_id, aan: r.aan ?? null, tekst: r.tekst ?? null,
      film_id: getal(r.film_id), moment: r.created_at, verwijderd: !!r.verwijderd });
    if (rijen.length < 1000) break;
    na = getal(rijen[rijen.length - 1].volgnr);
  }
  return { ok: true, berichten: alles };
}, bron);
