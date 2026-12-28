// Een nagebootste TMDB met verzonnen films en de getekende posters van docs/ontwerp/beeld. Zo kun je foto's van de echte app maken die in git
// mogen (deze repo is openbaar, en echte posters zijn niet van ons). Voor breed.mjs. Er gaat niets naar TMDB: elk antwoord komt hiervandaan.
import { readFileSync, existsSync } from 'node:fs';

const BEELD = new URL('../../docs/ontwerp/beeld/', import.meta.url), MAKERS = new URL('../../src/features/ontdek/demo/beeld/', import.meta.url);

/** [tekening, titel, jaar, minuten, maker, waar het over gaat]. De eerste tien zijn de Top 10. */
export const FILMS = [
  ['bus', 'Nachtbus 88', 2026, 101, 'Ravi Adan', 'De laatste bus van de nacht heeft altijd dezelfde vijf passagiers. Tot er op een dinsdag een zesde instapt, die de chauffeur bij zijn voornaam noemt.'],
  ['kaas', 'De kaasdief', 2026, 88, 'Fleur Brink', 'In een klein stadje verdwijnt elke vrijdag een kaas. De burgemeester zet er haar beste agent op, en die heeft honger.'],
  ['cactus', 'Cactusfeest', 2025, 94, 'Yara Winter', 'Twee zussen erven een woestijnhotel en besluiten het open te houden tot de laatste gast weg is.'],
  ['walvis', 'Walvis op zolder', 2026, 107, 'Kofi Sluis', 'Onder het dak van oma ligt iets groots te slapen. De kleinkinderen moeten het huis uit krijgen voordat het wakker wordt.'],
  ['duif', 'Duif negen', 2025, 92, 'Ayla Demir', 'Een postduif bezorgt veertig jaar te laat een brief. Een straat vol mensen zoekt uit voor wie hij was.'],
  ['kermis', 'Kermis in maart', 2024, 111, 'Teun Vos', 'De kermis komt een maand te vroeg en niemand weet wie haar heeft besteld.'],
  ['hotel', 'Hotel Halfweg', 2025, 118, 'Bo Hendriks', 'Halverwege twee steden staat een hotel waar iedereen een dag langer blijft dan gepland.'],
  ['perron', 'Perron 5a', 2026, 96, 'Ilse Vermeer', 'Er is geen perron 5a, maar elke avond staat er iemand te wachten.'],
  ['okapi', 'Mevrouw Okapi', 2024, 99, 'Yara Winter', 'De deftigste bewoner van de dierentuin schrijft haar memoires, en de oppassers komen er niet goed van af.'],
  ['tornado', 'Tante Tornado', 2026, 90, 'Fleur Brink', 'Als tante Tornado op bezoek komt, staat het hele dorp binnen op zijn kop.'],
  ['baan', 'Baan vier', 2025, 104, 'Ilse Vermeer', 'Een zwemster van zeventig traint elke ochtend om vijf uur. Niemand weet waarvoor.'],
  ['radio', 'Low Tide Radio', 2023, 113, 'Kofi Sluis', 'Vanuit een oude vuurtoren zendt iemand elke nacht verzoeknummers uit voor schepen die er niet meer zijn.'],
  ['zuid', 'Zuidwester', 2022, 121, 'Teun Vos', 'De laatste visser van het dorp neemt zijn kleindochter één keer mee naar zee.'],
  ['maan', 'Maanpost', 2025, 98, 'Ravi Adan', 'Op het postkantoor komt een brief binnen met een adres op de maan. Loes gaat hem zelf brengen.'],
  ['hond', 'Een hond genaamd Dinsdag', 2023, 87, 'Bo Hendriks', 'Zeven honden, zeven dagen. Alleen Dinsdag vindt steeds de weg terug naar huis.'],
  ['vos', 'Tot de vos komt', 2024, 109, 'Ayla Demir', 'Een winter lang houdt een meisje de wacht bij het kippenhok.'],
  ['thee', 'Theepauze', 2026, 84, 'Bo Hendriks', 'Vijftien minuten per dag vertelt de hele fabriek elkaar de waarheid.'],
  ['saturnus', 'Saturnus slaapt', 2021, 115, 'Ravi Adan', 'Een sterrenkundige die niet kan slapen, ontdekt een planeet die het wel doet.'],
  ['nonna', 'Nonna speelt vals', 2025, 102, 'Yara Winter', 'Ze wint al dertig jaar elke vrijdag met kaarten. Haar kleinzoon wil weten hoe.'],
  ['regen', 'Drie weken regen', 2022, 97, 'Kofi Sluis', 'Twee onbekenden delen een paraplu, en daarna een vakantiehuis.'],
  ['kamer', 'Kamer zonder nummer', 2024, 106, 'Teun Vos', 'De nieuwe nachtportier telt de kamers. Het is er steeds een meer dan gisteren.'],
  ['wol', 'Huis van wol', 2023, 91, 'Fleur Brink', 'Trek aan één draadje en de hele familie komt los.'],
  ['zes', 'Dubbel zes', 2026, 110, 'Ravi Adan', 'Wie dubbel zes gooit, mag één dag overdoen. Mees gooit al drie weken hetzelfde.'],
  ['meer', 'Het roze meer', 2021, 93, 'Ayla Demir', 'Een roeister ontdekt waarom het meer elke zomer van kleur verandert.'],
  ['lepels', 'Negen lepels', 2022, 89, 'Ilse Vermeer', 'Er liggen er tien in het doosje, zegt opa. Hij heeft altijd gelijk gehad.'],
  ['lange', 'De lange donderdag', 2024, 128, 'Bo Hendriks', 'Een man wil alleen even een pakje terugbrengen.'],
  ['kapper', 'De laatste kapper', 2023, 95, 'Kofi Sluis', 'In een straat vol telefoonwinkels weigert één zaak te sluiten.'],
  ['schaap', 'Schaap acht', 2025, 86, 'Fleur Brink', 'Niemand komt ooit verder dan schaap zeven. Schaap acht heeft daar genoeg van.'],
  ['goudvis', 'De goudvis zwijgt', 2026, 100, 'Teun Vos', 'Er was één getuige, en die woont in een kom.']
];
const N = FILMS.length, BASIS = 880000, NAMEN = [...new Set(FILMS.map(f => f[4]))], ROL = ['Loes', 'de buurman', 'opa', 'de agent', 'Mees', 'de portier', 'een passagier', 'tante Tornado'];
/** Verzonnen studio's: [id, naam, land]. */
const STUDIOS = [[995001, 'Vuurtoren Films', 'NL'], [995002, 'Studio Okapi', 'JP'], [995003, 'Yara & Zus', 'DK'], [995004, 'Winterlicht', '']];
const GENRES = [[35, 'Comedy'], [18, 'Drama'], [16, 'Animation'], [9648, 'Mystery'], [12, 'Adventure'], [10751, 'Family']];
const LANDEN = ['NL', 'DK', 'BE', 'FR', 'NO', 'JP', 'DE'];
const FOTO = { 'Ravi Adan': 'ravi', 'Fleur Brink': 'fleur', 'Yara Winter': 'yara', 'Kofi Sluis': 'kofi', 'Ayla Demir': 'ayla', 'Teun Vos': 'teun', 'Bo Hendriks': 'bo' };

/** De lijst van features/ontdek/bekend/lijst.js, maar dan met deze makers: in een proef staat nooit de naam van een echt mens bij een getekend gezicht. De app
 *  slaat er twee over: Fleur Brink heeft geen film met een breed beeld, en Ilse Vermeer heeft geen foto. */
export const BEKENDEN = NAMEN.map((naam, i) => [990000 + i, ...naam.split(' ')]);
/** Zet die lijst op de plek van de echte: → javascript, of null als dit een ander bestand is. */
export const nepLijst = adres => (/\/ontdek\/bekend\/lijst\.js/.test(adres) ? `export const BEKEND=${JSON.stringify(BEKENDEN)}` : null);

/** De eigen id's lopen vanaf 880000; elk ander id (de voorbeeldvrienden kennen echte id's) krijgt vast één van deze films. */
export const idVan = i => BASIS + i;
const nrVan = id => (id >= BASIS && id < BASIS + 1000 ? (id - BASIS) % N : (id * 7) % N);
const heeft = naam => existsSync(new URL(naam, BEELD));
const film = id => {
  const nr = nrVan(id), [k, t, j] = FILMS[nr];
  return { id, title: t, original_title: t, release_date: `${j}-0${1 + nr % 9}-1${nr % 9}`, poster_path: `/a-${k}.webp`, backdrop_path: heeft(`b-${k}.webp`) ? `/b-${k}.webp` : null, vote_count: 900 - nr, vote_average: 7.4, popularity: 100 - nr };
};
const persoon = naam => ({ id: 990000 + NAMEN.indexOf(naam), name: naam, profile_path: FOTO[naam] ? `/p-${FOTO[naam]}.webp` : null, known_for_department: 'Directing' });
const pagina = (ids, p = 1) => ({ page: p, total_pages: 8, total_results: 160, results: ids.map(film) });
/** Op het vel van Start: films die je nog niet zag. De tweede staat op je kijklijst, de vierde en achtste zag je vandaag (nepBibliotheek). */
const VEL = [20, 13, 24, 17, 26, 11, 22, 15, 28].map(i => idVan(N * 7 + i));
const rij = (n, vanaf) => Array.from({ length: n }, (_, i) => idVan((vanaf + i) % N));
function volledig(id) {
  const nr = nrVan(id), [k, , , min, maker, zin] = FILMS[nr], spelers = NAMEN.filter(x => x !== maker);
  return { ...film(id), runtime: min, overview: zin, origin_country: [LANDEN[nr % LANDEN.length]], genres: [0, 1].map(i => GENRES[(nr + i * 2) % 6]).map(([g, name]) => ({ id: g, name })),
    credits: { crew: [{ ...persoon(maker), job: 'Director' }], cast: spelers.slice(0, 6).map((naam, i) => ({ ...persoon(naam), character: ROL[(nr + i) % 8] })) },
    'watch/providers': { results: { NL: { link: 'https://voorbeeld.example/', flatrate: [{ provider_id: 991, provider_name: 'Thuisbios', logo_path: '/dienst-T.svg', display_priority: 1 }], rent: [{ provider_id: 992, provider_name: 'Filmkast', logo_path: '/dienst-F.svg', display_priority: 2 }] } } },
    videos: { results: k === 'baan' ? [{ site: 'YouTube', type: 'Trailer', official: true, key: 'voorbeeld' }] : [] }, recommendations: { results: rij(12, nr + 3).map(film) }, translations: { translations: [{ iso_639_1: 'nl', iso_3166_1: 'NL', data: { overview: zin } }] } };
}

/** Het antwoord op één vraag: → [status, data]. */
export function nepTmdb(pad, vraag = {}) {
  const p = +vraag.page || 1, deel = pad.split('/').filter(Boolean);
  if (pad === '/trending/movie/week') return [200, pagina(rij(20, 0))];
  if (deel[0] === 'movie' && /^\d+$/.test(deel[1]) && !deel[2]) return [200, volledig(+deel[1])];
  if (pad === '/movie/now_playing') return [200, { page: 1, total_pages: 1, total_results: 18, results: rij(18, 0).map(film) }];   // nu in de bioscoop
  if (pad === '/discover/movie' && vraag.without_companies) return [200, pagina(VEL, p)];   // Fillem favorites
  if (pad === '/discover/movie') return [200, pagina(rij(20, ((p - 1) * 20 + (vraag.with_genres ? +String(vraag.with_genres).split(/\D/)[0] % 13 : 11)) % N), p)];   // elke pagina en elk genre begint ergens anders
  if (pad === '/search/movie') {
    const q = String(vraag.query || '').toLowerCase(), raak = FILMS.map((f, i) => i).filter(i => FILMS[i][1].toLowerCase().includes(q));
    return [200, { page: 1, total_pages: 1, results: raak.map(i => film(idVan(i))) }];
  }
  if (pad === '/search/person') { const q = String(vraag.query || '').toLowerCase(), van = n => FILMS.map((f, i) => i).filter(i => FILMS[i][4] === n).slice(0, 3).map(i => film(idVan(i))); return [200, { page: 1, total_pages: 1, results: NAMEN.filter(n => n.toLowerCase().includes(q)).map(n => ({ ...persoon(n), known_for: van(n) })) }] }
  if (pad === '/search/company') { const q = String(vraag.query || '').toLowerCase(); return [200, { page: 1, total_pages: 1, results: STUDIOS.filter(([, n]) => n.toLowerCase().includes(q)).map(([id, name, origin_country]) => ({ id, name, origin_country, logo_path: null })) }] }
  if (deel[0] === 'person') {
    const naam = NAMEN[+deel[1] - 990000] || NAMEN[0], van = FILMS.map((f, i) => i).filter(i => FILMS[i][4] === naam), speelt = FILMS.map((f, i) => i).filter(i => FILMS[i][4] !== naam).slice(0, 9);
    const werk = { crew: van.map(i => ({ ...film(idVan(i)), job: 'Director' })), cast: speelt.map((i, n) => ({ ...film(idVan(i)), character: ROL[n % 8] })) };
    return [200, deel[2] ? werk : { ...persoon(naam), biography: `${naam} maakt films over gewone mensen in vreemde situaties.`, birthday: '1994-05-02', place_of_birth: 'Utrecht', movie_credits: werk, combined_credits: werk }];
  }
  if (deel[2] === 'reviews') return [200, { page: 1, total_pages: 1, results: [['Pim', 'Ik kwam voor de poster en bleef voor de laatste tien minuten.'], ['Noor', 'Klein verhaal, groot hart. De muziek zit nog in mijn hoofd.'], ['Jasmijn', 'Halverwege zakt hij even in, daarna niet meer.']].map(([author, content], i) => ({ id: 'r' + i, author, content, author_details: {}, created_at: '2026-11-0' + (i + 2) })) }];
  if (pad.startsWith('/watch/providers')) return [200, { results: [{ provider_id: 991, provider_name: 'Thuisbios', logo_path: '/dienst-T.svg', display_priority: 1 }, { provider_id: 992, provider_name: 'Filmkast', logo_path: '/dienst-F.svg', display_priority: 2 }] }];
  return [200, { page: 1, total_pages: 1, results: [], parts: [] }];
}

/** Het plaatje bij een pad als /a-bus.webp: → {type, body} of null. */
export function nepPlaat(naam) {
  const dienst = /^dienst-(\w)\.svg$/.exec(naam);
  if (dienst) return { type: 'image/svg+xml', body: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 92 92"><rect width="92" height="92" fill="${dienst[1] === 'T' ? '#7C1428' : '#1F5A4A'}"/><text x="46" y="65" font-family="Futura" font-size="54" text-anchor="middle" fill="#fff">${dienst[1]}</text></svg>`) };
  if (!/^[\w-]+\.webp$/.test(naam)) return null;
  for (const map of [BEELD, MAKERS]) { const f = new URL(naam, map); if (existsSync(f)) return { type: 'image/webp', body: readFileSync(f) } }
  return null;
}

/** Een bibliotheek om in te lezen (zelfde vorm als de backup van features/dev): `aantal` films gezien, twaalf op de kijklijst en drie lijsten. `dag` = vandaag. */
export function nepBibliotheek(dag, aantal = 72) {
  let zaad = 88; const rnd = () => { zaad = (zaad * 1664525 + 1013904223) >>> 0; return zaad / 2 ** 32 }, nu = Date.parse(dag + 'T12:00:00Z');
  const terug = n => new Date(nu - n * 864e5).toISOString().slice(0, 10), ZIN = ['Ik rook de hele film chloor.', 'In de bioscoop, met regen op het dak.', 'Twee keer gelachen, één keer gehuild. Precies goed.', 'Mooier dan ik had verwacht.', 'Het einde snap ik nog steeds niet, maar ik wil hem weer zien.', 'Met mama gekeken. Zij sliep, ik niet.'];
  // de volgorde begint bij de films met een breed beeld, zodat je profiel meteen iets te zien geeft
  const volgorde = [10, 3, 6, 5, 0, 13, 14, 12, 4, 8, 11, 7, 1, 2, 9, ...Array.from({ length: N - 15 }, (_, i) => i + 15)], id = i => idVan(volgorde[i % N] + N * Math.floor(i / N));
  const docs = Array.from({ length: aantal }, (_, i) => {
    const dagen = Math.round(4 + i * 4.6 + rnd() * 3), r = 50 + 2 * Math.floor(rnd() * 26), logs = [{ d: terug(dagen), r, rev: i < 6 || rnd() < .15 ? ZIN[i % 6] : '', at: nu - dagen * 864e5 }];
    if (i % 9 === 0) logs.unshift({ d: terug(dagen + 290), r: r - 8, rev: ZIN[(i + 1) % 6], at: nu - (dagen + 290) * 864e5 });
    return { key: 'm' + id(i), id: id(i), t: film(id(i)).title, custom: false, rating: r, watch: false, logs, upd: nu - dagen * 864e5, ...(i < 4 ? { fav: nu - i * 1000 } : {}) };
  });
  for (const [i, r] of [[3, 84], [7, 62]]) docs.push({ key: 'm' + VEL[i], id: VEL[i], t: film(VEL[i]).title, custom: false, rating: r, watch: false, logs: [{ d: dag, r, rev: '', at: Date.now() }], upd: nu });
  const lijst = Array.from({ length: 12 }, (_, i) => (i === 11 ? VEL[1] : idVan(N * 5 + (i * 5 + 15) % N))).map((x, i) => ({ key: 'm' + x, id: x, t: film(x).title, custom: false, rating: null, watch: true, watchAt: nu - i * 9e7, logs: [], upd: nu - i * 9e7 }));
  const items = (van, n) => docs.slice(van, van + n).map((d, i) => ({ id: d.id, t: d.t, at: nu - i * 1000 }));
  const lijsten = [['Voor op een regenachtige zondag', 2, 9], ['Met dieren', 12, 14], ['Nog eens kijken', 5, 6]].map(([name, van, n], i) => ({ id: `nep-lijst-${i}`, name, items: items(van, n), at: nu - i, upd: nu - i }));
  return { app: 'Fillem', versie: 2, gemaakt: new Date(nu).toISOString(), films: [...docs, ...lijst], lijsten, diensten: [991], mensen: [] };
}
