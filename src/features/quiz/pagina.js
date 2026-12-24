// Wat er op de kaart bij Groepen en op de quizpagina staat, per moment van de week: teksten, knoppen en welke delen er zijn. Rekenwerk; tekenen doen
// kaart-screen.js en pagina-screen.js. b = beeldVan() (logic.js) met stand 'ok', nu = de klok van de bron.
import { fmtDatum, fmtGetal, fmtKlok, fmtPlek, t } from '../../core/i18n/index.js';
import { STAP, TIJD, VRAGEN, aantalVan, eindVan } from './klok.js';
import { genreOver, quizNaam } from './genres.js';
import { dagTekst, hoofd, puntenTekst, totWanneer, wanneer } from './tijden.js';

const tk = (k, v) => t('quiz.pagina.' + k, v);
/** 'Woensdag om 20.00 is de quiz.' */
const opTijd = (k, ms, nu) => hoofd(tk(k, { w: wanneer(ms, nu) }));
const dag = ms => fmtDatum(ms, { weekday: 'long', day: 'numeric', month: 'long' });
/** Een knop: {label, act}, met pri: de hoofdknop. */
const knop = (naam, act, pri = false) => ({ label: tk('knop.' + naam), act, pri });

/** De week waar het scherm over gaat: die waar je bij hoort, tot zijn groep sluit. Anders die waarvoor je je kunt opgeven, nu of straks. */
export const weekInBeeld = b => (b.q && b.erbij && b.fase !== 'voorbij' ? b.q : b.doel || b.q);

/** Wat er te winnen valt. Een week zonder kaartjes (q.kaartjes false) is een proefronde. */
const winst = (q, kort = '') => tk((q.kaartjes === false ? 'zonder' : 'win') + kort);
const stoelen = (b, q) => ({ bezet: q.bezet, max: b.max, tekst: tk('bezet', { n: fmtGetal(q.bezet), max: fmtGetal(b.max) }) });
const nogNodig = (b, q) => (q.bezet < b.minimum ? [tk('nogNodig', { n: b.minimum - q.bezet })] : []);
/** Waarom de quiz niet doorgaat, als daar iets over te zeggen valt. */
const waarom = q => (['te-weinig', 'geen-vragen'].includes(q.afgezegd) ? [tk('afgezegd.' + q.afgezegd)] : []);

const weer = (b, nu) => (b.volgende ? [opTijd('weer', b.volgende.openOp, nu)] : []);
/** Waarom opgeven niet kan (logic.js waaromNiet), en wat je eraan doet. */
const NIET = {
  geschorst: () => ({ regels: [tk('niet.geschorst')] }),
  beheerder: () => ({ regels: [tk('niet.beheerder')] }),
  gewonnen: b => ({ regels: [tk('niet.gewonnen', { d: dag(b.weerVanaf) })] }),
  vol: (b, nu) => ({ kop: tk('vol'), regels: weer(b, nu), herinner: true }),
  'geen-profiel': () => ({ regels: [tk('niet.profiel')], knoppen: [knop('naam', 'profielMaken', true)] }),
  'te-weinig-films': b => ({ regels: [tk('niet.films', { n: b.gezien, meer: b.missen })], knoppen: [knop('snel', 'swipe'), knop('importeer', 'lbStart')], teWeinig: true })
};
const KLAAR = ['geschorst', 'beheerder', 'gewonnen', 'vol'];   // meer valt er dan niet te zeggen

/** Je hoort er niet bij: de knop, of waarom het niet kan. → {kop, regels, knoppen, stoelen, herinner, teWeinig} */
function opgeven(b, nu) {
  if (!b.doel) return { kop: '', regels: [tk('geenNieuwe')], knoppen: [] };
  const q = b.doel, open = b.fase === 'open', uit = { kop: '', regels: [], knoppen: [], ...NIET[b.kan]?.(b, nu), stoelen: open ? stoelen(b, q) : null };
  if (KLAAR.includes(b.kan)) return uit;
  if (!open) return { ...uit, regels: [...uit.regels, tk('kanVanaf', { w: wanneer(q.openOp, nu) })], herinner: true };
  if (!b.kan) uit.knoppen = [knop('doeMee', 'quizDoeMee', true)];
  return { ...uit, regels: [...uit.regels, tk('kanTot', { w: totWanneer(q.dichtOp, nu) }), ...(b.kan ? [] : nogNodig(b, q))] };
}

/** Je doet mee. → hetzelfde als opgeven(), met tot (een moment om naartoe af te tellen), punten, en stil (een knop die niet opvalt) */
function meedoen(b, nu) {
  const { q, fase } = b, uit = { kop: tk('jeDoetMee'), regels: [], knoppen: [], stoelen: null };
  if (q.uitgesloten) return { ...uit, kop: tk('niet.uitgesloten'), regels: [q.uitgesloten], reden: true };   // reden: een mens schreef dit, dus geen vertaling
  if (fase === 'afgezegd') return { ...uit, kop: tk('gaatNietDoor'), regels: [...waarom(q), ...weer(b, nu)], herinner: true };
  if (b.zaal) return { ...uit, ...(nu < q.startOp ? { kop: tk('begintOver'), tot: q.startOp } : { kop: tk('bezig') }), knoppen: [knop('binnen', 'quizSpeel', true)] };
  const chat = naam => (q.gesprek ? [knop(naam, 'quizChat', true)] : []);
  if (fase === 'open') return { ...uit, stoelen: stoelen(b, q), regels: [opTijd('zieFilms', q.filmsOp, nu), ...nogNodig(b, q)], stil: knop('afmelden', 'quizAfmelden') };
  if (fase === 'wacht') return { ...uit, regels: [nu < q.filmsOp ? opTijd('zieFilms', q.filmsOp, nu) : opTijd('isQuiz', q.startOp, nu)], stil: knop('afmelden', 'quizAfmelden') };
  if (fase === 'uitslag') return { ...uit, kop: '', regels: q.gesprek ? [tk('sluit', { w: wanneer(q.sluitOp, nu) })] : [], knoppen: chat('groepschat') };
  const p = q.punten, top5 = opTijd('top5', q.uitslagOp, nu);
  return p ? { ...uit, kop: puntenTekst(p.punten), punten: p.punten, regels: [t('quiz.spel.goedVan', { n: p.goed, van: p.van }), top5], knoppen: chat('chat') } : { ...uit, kop: tk('erNiet'), regels: [top5], knoppen: chat('chat') };
}

/** De top 5 en je eigen plek, of null. Zonder naam: iemand met wie je een blokkade hebt. */
export function uitslagVan(q) {
  const u = q?.uitslag; if (!u) return null;
  const p = puntenTekst(q.punten?.punten ?? 0);
  const mijn = !u.plek ? tk('erNiet') : u.plek === 1 ? tk('gewonnen', { p }) : tk('plek', { plek: fmtPlek(u.plek), van: fmtGetal(u.van), p });
  const top = u.top.map(x => ({ plek: x.plek, id: x.gebruikersnaam, naam: x.weergavenaam || x.gebruikersnaam || tk('verborgen'), punten: fmtGetal(x.punten), jij: x.jij, goud: x.goud }));
  return { top, mijn, plek: u.plek, van: u.van };
}

/** De vier momenten van de week: {wat, dag, klok, geweest, nu}. */
export function weekLijst(q, nu) {
  const rij = (wat, van, tot) => ({ wat, dag: hoofd(dagTekst(van, nu)), klok: fmtKlok(van), geweest: nu >= tot, nu: nu >= van && nu < tot });
  const eerst = rij(tk('week.opgeven'), q.openOp, q.dichtOp); if (eerst.nu) eerst.klok = tk('week.tot', { k: fmtKlok(q.dichtOp) });
  const minuten = Math.ceil(aantalVan(q) * STAP / 60_000);
  return [eerst, rij(tk('week.films'), q.filmsOp, q.filmsOp + 1), rij(tk('week.quiz', { n: minuten }), q.startOp, eindVan(q)), rij(tk('week.top5'), q.uitslagOp, q.sluitOp)];
}

/** Hoe het werkt, in losse zinnen. web: op de website kun je ook naar een ander tabblad gaan. */
export const uitleg = ({ web = false } = {}) =>
  [tk('uitleg.vragen', { n: VRAGEN, s: TIJD / 1000 }), tk('uitleg.punten'), tk('uitleg.eerste'), tk(web ? 'uitleg.wegWeb' : 'uitleg.weg'), tk('uitleg.taal')].filter(Boolean);

/** Voor de winnaar, bovenaan de pagina: wat er met de kaartjes is. → {kop, regel, knop} of null */
function prijs(p) {
  if (!['invullen', 'ingevuld', 'gestuurd'].includes(p?.stand)) return null;
  const k = 'prijs.' + p.stand, vul = p.stand === 'invullen';
  return { kop: tk(k + '.kop'), regel: tk(k + '.regel', { d: p.tot ? dag(p.tot) : '' }), knop: knop(vul ? 'invullen' : 'kaartje', 'quizPrijs', vul) };
}

/** Je hoort er niet bij: wat er met de quiz van deze week is, in een zin. */
function ook(b, nu) {
  if (!b.q || b.erbij || b.fase === 'open') return '';
  return b.fase === 'afgezegd' ? [tk('gaatNietDoor') + '.', ...waarom(b.q)].join(' ') : ['wacht', 'bezig'].includes(b.fase) ? tk('teLaat', { d: dagTekst(b.q.startOp, nu) }) : '';
}

/** Alles voor de quizpagina. win: wat je kunt winnen; '' als je al speelde of als hij niet doorgaat, want dan gaat de pagina daarover. opt: zie uitleg(). */
export function paginaVan(b, nu, opt) {
  const q = weekInBeeld(b), mee = q === b.q && b.erbij && b.fase !== 'voorbij', geweest = mee && ['nakijken', 'uitslag', 'afgezegd'].includes(b.fase);
  return {
    q, mee, naam: quizNaam(q.genre), win: geweest ? '' : winst(q), doel: tk('doel', { n: VRAGEN, over: genreOver(q.genre) }), prijs: prijs(b.prijs),
    stand: mee ? meedoen(b, nu) : opgeven(b, nu), ook: ook(b, nu), uitslag: uitslagVan(b.q), films: mee && b.fase === 'wacht' ? q.films : null,
    week: mee && b.fase === 'afgezegd' || !b.doel && !mee ? null : weekLijst(q, nu), uitleg: uitleg(opt), oefenen: !b.zaal
  };
}

const VOLGORDE = [2, 4, 1, 5, 0, 6];
/** De zeven stoelen op de kaart lopen vol naar verhouding: ['', 'ander', 'ik', …]. Is er iemand, dan zit er minstens één. Jij zit in het midden; die plek is vrij
 *  zolang je nog mee kunt doen, en zolang er plaats is, is er ook een lege stoel te zien. */
export function stoelenVan(bezet, max, mee) {
  const uit = Array(7).fill(''), vol = bezet >= max, anderen = bezet - (mee ? 1 : 0);
  if (mee) uit[3] = 'ik'; else if (vol) uit[3] = 'ander';
  const n = vol ? 6 : anderen > 0 ? Math.min(mee ? 5 : 6, Math.max(1, Math.round(bezet / max * 7) - (mee ? 1 : 0))) : 0;
  for (const i of VOLGORDE.slice(0, n)) uit[i] = 'ander';
  return uit;
}
/** De kaart bovenaan Vrienden, deel Groepen: {naam, genre, kop, regel, tot, mee, meteen, stoelen, dicht}, of null als er niets komt. tot: om naartoe af te
 *  tellen. meteen: een tik gaat rechtstreeks de zaal in, want elke seconde telt. dicht: het gordijn hangt voor het doek. */
export function kaartVan(b, nu) {
  const q = weekInBeeld(b), mee = q === b.q && b.erbij && b.fase !== 'voorbij';
  if (!mee && !b.doel) return null;
  const uit = { naam: quizNaam(q.genre), genre: q.genre, kop: winst(q, 'Kort'), regel: '', tot: null, mee, meteen: false, stoelen: stoelenVan(q.bezet || 0, b.max, mee), dicht: false };
  if (b.prijs?.stand === 'invullen') {   // tot en met een week erna: dan gaat de kaart nog over de quiz die je won, niet over de volgende
    const won = b.q?.uitslag?.plek === 1 ? b.q : null;
    return { ...uit, naam: won ? quizNaam(won.genre) : t('quiz.naam'), genre: (won || q).genre, kop: tk('prijs.invullen.kop'), regel: tk('prijs.invullen.kort'), stoelen: stoelenVan(won?.bezet || 1, b.max, true) };
  }
  if (!mee) return { ...uit, regel: b.fase !== 'open' ? tk('kanVanaf', { w: wanneer(q.openOp, nu) }) : b.vrij ? tk('vrij', { n: b.vrij }) : tk('vol') };
  const s = meedoen(b, nu), u = b.fase === 'uitslag' && !q.uitgesloten && uitslagVan(q);
  if (u) return { ...uit, kop: !u.plek ? tk('kaart.uitslag') : u.plek === 1 ? tk('kaart.gewonnen') : tk('kaart.plek', { plek: fmtPlek(u.plek) }), regel: tk('kaart.top5') };
  if (b.zaal) return { ...uit, kop: s.tot ? tk('kaart.zo') : s.kop, regel: tk('kaart.binnen'), tot: s.tot ?? null, meteen: true, dicht: true };
  if (s.reden || b.fase === 'afgezegd') return { ...uit, kop: s.kop, regel: s.reden ? tk('kaart.waarom') : s.regels.at(-1) || '', stoelen: stoelenVan(0, b.max, false), dicht: true };
  return { ...uit, kop: s.kop, regel: s.regels.at(-1) || '' };
}
