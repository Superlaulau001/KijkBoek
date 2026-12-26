// Elke stand van het spelscherm van de filmquiz, met verzonnen gegevens. Zo kun je hem bekijken of nameten zonder op de klok te wachten: de tijd staat stil.
// In Node: STANDEN (de namen, voor breed-schermen.mjs en quizscherm.mjs). In de pagina (dev-server): toon(naam) tekent er een, met de echte tekencode.
/** net: 70 tekens, de langste vraag die nog in de grote letter staat. lang en lange: het langste dat de quiz toelaat. */
const TEKST = {
  nl: { vraag: 'In welke film gaat een brief met een raket naar de maan?', antwoorden: ['Post voor de maan', 'De ring van Saturnus', 'Radio Nacht', 'Het laatste perron'],
    net: 'Wat vindt de postbode op de achterkant van de maan in de laatste film?', lang: 'In welke film kiest de postbode tussen een beloofde brief en de laatste raket die hem van de maan naar huis kan brengen?', lange: ['Het grote handboek voor een ruimtelifter', 'Ontmoetingen van de allerlaatste soorten', 'De eeuwige zonneschijn van ons geheugen', 'Post voor de maan'],
    reden: 'Je antwoordde drie keer binnen een halve seconde, en alle drie de keren goed. Dat kan niet zonder hulp. Klopt dit niet? Mail ons dan binnen een week, dan kijken we er samen nog een keer naar. Groeten.' },
  en: { vraag: 'In which film does a letter travel to the moon by rocket?', antwoorden: ['Mail for the Moon', 'The Ring of Saturn', 'Radio Night', 'The Last Platform'],
    net: 'Which captain picks up the letters that fell from the ship that night?', lang: 'In which film must a postman choose between a promised letter and the last rocket that can take him home from the moon?', lange: ['A Complete Handbook for Space Elevators!', 'Encounters of the Very Last Known Kinds', 'Everlasting Sunshine of Blank Memories', 'Mail for the Moon'],
    reden: "You answered three times within half a second, and all three were correct. That's not possible without help. Is this wrong? Send us an email within a week, and we'll take another look at it together." }
};
const plaat = (kleur, vorm) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><rect width="160" height="90" fill="${kleur}"/><circle cx="112" cy="40" r="26" fill="${vorm}"/></svg>`);
/** Verzonnen films, en de twee moeilijkste beelden: bijna wit en bijna zwart. */
const BEELD = { maan: '/docs/ontwerp/beeld/b-maan.webp', hotel: '/docs/ontwerp/beeld/b-hotel.webp', wit: plaat('white', 'whitesmoke'), zwart: plaat('black', 'rgb(16,16,18)') };

const vraag = (nog, s = {}, o = {}) => ({ over: nog * 1000, s: { deel: 'vraag', ...s }, o });
/** punten: 0 = fout. beeld: '' = geen beeld van de film. */
const uitkomst = (punten, beeld = 'maan', s = {}, o = {}) => ({ over: 0, rest: 2600, beeld, s: { deel: 'uitkomst', keuze: punten ? 1 : 3, totaal: punten ? 843 : 715, uitkomst: { goed: 1, punten, geschrapt: false, filmId: 1 }, ...s }, o });
const klaar = (punten, goed, van = 15, o = {}) => ({ s: { deel: 'na', aantal: van, totaal: punten, aantalGoed: goed }, week: { punten: { punten, goed, van } }, o });
/** Elke stand: s (zoals spel.js hem geeft), over en rest (ms tot de tijd om is, en tot de volgende vraag), en wat er verder bij hoort. */
export const STANDEN = {
  wachten: { rest: 14 * 60e3 + 59e3, s: { deel: 'voor' } }, 'wachten-kort': { rest: 161e3, s: { deel: 'voor' }, bezet: 1 }, 'wachten-oefen': { rest: 3000, s: { deel: 'voor' }, o: { oefenen: true }, bezet: 0 },
  ophalen: vraag(9.9, { vraag: null, antwoorden: null }), 'vraag-10': vraag(10), vraag: vraag(6), 'vraag-2': vraag(2), 'vraag-net': { ...vraag(6), net: true }, 'vraag-lang': { ...vraag(5), lang: true },
  gekozen: vraag(4, { keuze: 1 }), 'gekozen-lang': { ...vraag(3, { keuze: 2 }), lang: true }, 'tijd-om': { ...uitkomst(0), s: { deel: 'uitkomst', keuze: 1 } },
  goed: uitkomst(128), 'goed-lang': { ...uitkomst(104), lang: true }, 'goed-wit': uitkomst(150, 'wit'), 'goed-zwart': uitkomst(101, 'zwart'), 'goed-leeg': uitkomst(128, ''),
  fout: uitkomst(0), 'fout-lang': { ...uitkomst(0, 'hotel'), lang: true }, 'fout-wit': uitkomst(0, 'wit'), 'fout-leeg': uitkomst(0, ''), 'fout-leeg-lang': { ...uitkomst(0, ''), lang: true }, niets: uitkomst(0, 'maan', { keuze: null }),
  weg: vraag(5, { weg: true }), 'weg-uitkomst': uitkomst(0, 'maan', { keuze: null, weg: true }),
  mislukt: uitkomst(0, 'maan', { keuze: null, mislukt: 'offline' }), geschrapt: uitkomst(0, 'maan', { uitkomst: { goed: 1, punten: 0, geschrapt: true, filmId: 1 } }),
  hapert: vraag(7, { storing: true }), 'hapert-dicht': vraag(1, { storing: true, keuze: 2 }), 'hapert-uitkomst': uitkomst(0, '', { keuze: 1, uitkomst: null, storing: true }), elders: vraag(6, { vraag: null, antwoorden: null }, { elders: true }),
  kruisje: vraag(5, {}, { sluitVraag: true }), 'kruisje-lang': { ...vraag(5, {}, { sluitVraag: true }), lang: true }, laatste: uitkomst(128, 'maan', { nr: 15, totaal: 1486 }), 'laatste-oefen': uitkomst(128, 'maan', { nr: 3, aantal: 3, totaal: 263 }, { oefenen: true }),
  punten: klaar(1486, 12), 'punten-nul': klaar(0, 0), 'punten-een': klaar(117, 1), 'punten-oefen': { ...klaar(263, 2, 3, { oefenen: true }), bezet: 0 }, 'punten-straks': { ...klaar(1354, 11, 15, { komt: true }), week: {} },
  'stop-afgezegd': { s: { deel: 'voor', stop: 'afgezegd' } }, 'stop-ongeldig': { s: { deel: 'vraag', stop: 'ongeldig' } }, 'stop-uitgesloten': { s: { deel: 'vraag', stop: 'uitgesloten' }, uitgesloten: true }, 'stop-verzet': { s: { deel: 'voor', stop: 'verzet' } }, 'stop-weg': { s: { deel: 'voor', stop: 'niet-gevonden' } }
};

let lagen = null;
/** De laag weghalen die toon() neerzette. */
export const weg = () => { document.querySelector('.qspel')?.remove(); lagen?.bovenlaag(false, 'quiz') };
/** Een stand tekenen, in de pagina zelf. zelfde: in de laag die er al is, zoals tijdens het spelen (anders een verse). beweeg: het gordijn loopt er echt naartoe,
 *  om een overgang te bekijken (anders staat het er meteen). → de laag */
export async function toon(naam, { zelfde = false, beweeg = false } = {}) {
  const Q = '/src/features/quiz/', haal = b => import(/* @vite-ignore */ Q + b), [T, S, G, K, I, L] = await Promise.all([haal('spel-screen.js'), haal('spel-stand.js'), haal('gordijn.js'), haal('klok.js'),
    import(/* @vite-ignore */ '/src/core/i18n/index.js'), import(/* @vite-ignore */ '/src/core/sheets.js')]);   // deze twee voluit: anders laadt Vite ze een tweede keer, los van de app
  const st = STANDEN[naam], d = TEKST[I.lang()], nu = new Date(2026, 11, 23, 20, 3).getTime();
  const s = { nr: 7, aantal: 15, totaal: 715, aantalGoed: 6, stop: null, vraag: st.lang ? d.lang : st.net ? d.net : d.vraag, antwoorden: st.lang ? d.lange : d.antwoorden, keuze: null, weg: false, vast: false, mislukt: null, uitkomst: null, storing: false, ...st.s };
  const quiz = { startOp: nu + 864e5, uitslagOp: new Date(2026, 11, 24, 12).getTime(), aantal: s.aantal, bezet: st.bezet ?? 143 }, week = { ...quiz, punten: null, uitgesloten: st.uitgesloten ? d.reden : null, ...st.week };
  const beeld = s.uitkomst && st.beeld ? `<img class="fi ok" src="${BEELD[st.beeld]}" alt="">` : '', over = st.over ?? 0, rest = st.rest ?? over + 5000, sec = Math.ceil(over / 1000);
  const blijf = I.t(innerWidth < 700 ? 'quiz.spel.blijf' : 'quiz.spel.blijfWeb'); lagen = L;   // innerWidth eerst: anders tekent de browser de laag al voordat de stand erin staat
  if (!zelfde) { weg(); document.body.insertAdjacentHTML('beforeend', `<div class="qspel" role="dialog" aria-label="${I.t('quiz.naam')}" tabindex="-1">${T.schil()}</div>`); L.bovenlaag(true, 'quiz', weg) }
  const el = document.querySelector('.qspel'), doek = T.werkBij(el, s, { quiz, week: st.o?.oefenen ? null : week, nu, oefenen: false, sluitVraag: false, blijf, beeld, ...st.o });
  const g = G.gordijnNaar(S.gordijnBij(doek), over);
  T.zetTijd(el, { start: K.aftelTekst(rest), volgende: Math.ceil(rest / 1000), tijd: sec }); T.zetGordijn(el, beweeg ? g : { ...g, dicht: g.nu, duur: 0 }); T.zetPunten(el, s.totaal);
  await Promise.all([...el.querySelectorAll('img')].map(i => i.decode().catch(() => {}))); return el;
}
