// De filmquiz (migratie 38 t/m 41, docs/ontwerp/quiz/techniek.md): via serverfuncties. Online-first: niets op het toestel bewaard. De server beslist
// alles: wie mee mag doen, wanneer een vraag te zien is, of een antwoord op tijd was en wie er won. Hier alleen: ophalen, opsturen en omzetten.
// Alle functies geven {ok: true, …} of {fout: '<soort>'}. Soorten van de server: VAN_SERVER. Verder: niet-beschikbaar, offline, server, onbekend.
import { of, veilig as veiligMet } from './rpc.js';

export const VAN_SERVER = new Set(['niet-gevonden', 'geschorst', 'beheerder', 'geen-profiel', 'dicht', 'te-weinig-films', 'geen-akkoord', 'oude-app', 'gewonnen', 'vol',
  'uitgesloten', 'te-veel-vandaag', 'afgezegd', 'ongeldig', 'te-vroeg', 'te-laat', 'al-ingevuld', 'dag']);
const veilig = (fn, bron) => veiligMet(fn, VAN_SERVER, bron);
export const getal = x => (x == null ? null : Number(x));
/** Een tijd van de server → ms, of null. */
export const tijd = x => (x == null ? null : Date.parse(x) || null);

/** De week zelf: wanneer wat gebeurt, en over welk genre. kaartjes: valt er iets te winnen? */
export const naarWeek = r => ({
  id: r.id, maandag: r.maandag, genre: r.genre, openOp: tijd(r.open_op), dichtOp: tijd(r.dicht_op), filmsOp: tijd(r.films_op),
  startOp: tijd(r.start_op), uitslagOp: tijd(r.uitslag_op), sluitOp: tijd(r.sluit_op), kaartjes: r.kaartjes !== false
});
const naarPlek = p => ({ plek: p.plek, gebruikersnaam: p.gebruikersnaam ?? null, weergavenaam: p.weergavenaam ?? null, punten: p.punten, goed: p.goed, jij: !!p.jij });

/** Het antwoord van quiz_stand → alles wat de schermen nodig hebben. */
export function naarStand(r) {
  const q = r.quiz, m = r.mij || {};
  return {
    nu: tijd(r.nu), aan: !!r.aan, max: getal(r.max), minimum: getal(r.minimum), filmsNodig: getal(r.films_nodig),
    mij: { profiel: !!m.profiel, geschorst: !!m.geschorst, beheerder: !!m.beheerder, gezien: getal(m.gezien), akkoord: !!m.akkoord, weerVanaf: tijd(m.weer_vanaf) },
    quiz: !q ? null : {
      ...naarWeek(q), bezet: getal(q.bezet) ?? 0, spelers: getal(q.spelers), afgezegd: q.afgezegd ?? null, meedoen: !!q.meedoen,
      uitgesloten: q.uitgesloten ?? null, gesprek: q.gesprek ?? null, films: q.films ? q.films.map(Number) : null, punten: q.punten ?? null,
      uitslag: !q.uitslag ? null : { top: (q.uitslag.top || []).map(naarPlek), plek: q.uitslag.plek ?? null, gewonnen: !!q.uitslag.gewonnen, van: q.uitslag.van ?? 0 }
    },
    volgende: (r.volgende || []).map(naarWeek),
    prijs: !r.prijs ? null : { id: r.prijs.id, gesprek: r.prijs.gesprek, stand: r.prijs.stand, plek: r.prijs.plek ?? 1, tot: tijd(r.prijs.tot) }
  };
}

const metStand = r => { if (!r?.nu) throw new Error('Geen antwoord van de quiz'); return { ok: true, stand: naarStand(r) } };   // zonder tijd leek de stand steeds oud, en bleven we ophalen
// bron: zie rpc.js; alleen de drukteproef geeft hem mee (tools/rooktest/quizdruk.mjs: 250 spelers met elk een eigen account).
/** Hoe het ervoor staat, voor jou. → {ok, stand} */
export const haalStand = bron => veilig(async c => metStand(of(await c.rpc('quiz_stand'))), bron);
/** akkoord: het vinkje bij de leeftijd en de spelregels; alleen de eerste keer nodig. versie: de spelregels die deze app kent; zijn er nieuwere, dan 'oude-app'. → {ok, stand} */
export const doeMee = (quiz, akkoord, versie, bron) => veilig(async c => metStand(of(await c.rpc('quiz_meedoen', { quiz, akkoord, versie }))), bron);
/** Vóór de start doe je dan niet meer mee; daarna ga je alleen uit de groepschat. → {ok, stand} */
export const meldAf = quiz => veilig(async c => metStand(of(await c.rpc('quiz_afmelden', { quiz }))));

const naarAntwoord = a => (a ? { keuze: a.keuze ?? null, weg: !!a.weg } : null);
/** Een vraag, alleen in zijn eigen tien seconden. antwoord: wat je al koos (op een ander toestel, of net voor het herladen). → {ok, nr, vraag, antwoorden, overMs, antwoord} */
export const haalVraag = (quiz, nr, bron) => veilig(async c => {
  const r = of(await c.rpc('quiz_vraag', { quiz, nr }));
  return { ok: true, nr: r.nr, vraag: r.vraag, antwoorden: r.antwoorden, overMs: r.over_ms, antwoord: naarAntwoord(r.antwoord) };
}, bron);
/** Je antwoord (plek op je scherm, 1 t/m 4), of weg: je ging uit de app. Het eerste wat binnenkomt telt. → {ok, keuze, weg}: wat er nu staat */
export const stuurAntwoord = (quiz, nr, { keuze = null, weg = false }, bron) => veilig(async c => ({ ok: true, ...naarAntwoord(of(await c.rpc('quiz_antwoord', { quiz, nr, keuze, weg }))) }), bron);
/** Wat goed was en wat je kreeg, zodra niemand meer kan antwoorden. filmId: over welke film het ging, of null. → {ok, nr, vraag, antwoorden, goed, keuze, weg,
 *  punten, geschrapt, totaal, aantalGoed, filmId} */
export const haalUitkomst = (quiz, nr, bron) => veilig(async c => {
  const r = of(await c.rpc('quiz_uitkomst', { quiz, nr }));
  return { ok: true, nr: r.nr, vraag: r.vraag, antwoorden: r.antwoorden, goed: r.goed, keuze: r.keuze ?? null, weg: !!r.weg, punten: r.punten, geschrapt: !!r.geschrapt, totaal: r.totaal, aantalGoed: r.aantal_goed, filmId: getal(r.film_id) };
}, bron);

/** De twee kaartjes van een winnaar. dag, eersteDag en laatsteDag zijn 'jjjj-mm-dd'; beelden zijn paden in de bak. */
export const naarPrijs = r => ({
  id: r.id, stand: r.stand, plek: r.plek, tot: tijd(r.tot), eersteDag: r.eerste_dag ?? null, laatsteDag: r.laatste_dag ?? null, filmId: getal(r.film_id), film2Id: getal(r.film2_id),
  bioscoop: r.bioscoop ?? '', dag: r.dag ?? null, dagdeel: r.dagdeel ?? null, ingevuldOp: tijd(r.ingevuld_op), gestuurdOp: tijd(r.gestuurd_op), beelden: r.beelden || [], genre: r.genre, maandag: r.maandag
});
/** gesprek: je gesprek met Fillem. → {ok, prijs} */
export const haalPrijs = gesprek => veilig(async c => ({ ok: true, prijs: naarPrijs(of(await c.rpc('quiz_prijs', { gesprek }))) }));
/** Het kaartje invullen; dat kan één keer. → {ok, prijs} */
export const vulIn = (prijs, { filmId, film2Id = null, bioscoop, dag, dagdeel }) => veilig(async c =>
  ({ ok: true, prijs: naarPrijs(of(await c.rpc('quiz_kaartje', { prijs, film: filmId, bioscoop, dag, dagdeel, film2: film2Id }))) }));

export const BAK = 'kaartjes';
/** Het plaatje van een kaartje. De bak is besloten: alleen de winnaar en de beheerder krijgen het. → {ok, blob} */
export const haalKaartje = pad => veilig(async c => {
  const { data, error } = await c.storage.from(BAK).download(pad);
  if (error) throw error;
  return { ok: true, blob: data };
});

/** Alles wat er over jou bij de quiz staat, voor 'Mijn gegevens downloaden' (zoals de server het geeft). → {ok, quiz} */
export const mijnQuiz = bron => veilig(async c => ({ ok: true, quiz: of(await c.rpc('mijn_quiz')) || null }), bron);
