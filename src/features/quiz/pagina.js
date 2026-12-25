// Wat er op de kaart bij Groepen en op de quizpagina staat, per moment van de week: teksten, knoppen en welke delen er zijn. Rekenwerk; tekenen doen
// kaart-screen.js en pagina-screen.js. b = beeldVan() (logic.js) met stand 'ok', nu = de klok van de bron.
import { fmtDatum, fmtGetal, fmtKlok, fmtPlek, t } from '../../core/i18n/index.js';
import { STAP, TIJD, VRAGEN, aantalVan, eindVan } from './klok.js';
import { genreOver, quizNaam } from './genres.js';
import { dagNr, dagTekst, hoofd, puntenTekst, totWanneer, wanneer } from './tijden.js';

const tk = (k, v) => t('quiz.pagina.' + k, v);
/** Een tijd in een zin. 'om 20.00' blijft bij elkaar, en 'at 8:00 PM' ook: daar breekt een regel niet. */
const heel = s => s.replace(/ (?=\d+[.:]\d\d|[AP]M$)/g, '\u00a0'), om = (ms, nu) => heel(wanneer(ms, nu)), tot = (ms, nu) => heel(totWanneer(ms, nu));
/** 'Woensdag om 20.00 is de quiz.' */
const opTijd = (k, ms, nu) => hoofd(tk(k, { w: om(ms, nu) }));
const dag = ms => fmtDatum(ms, { weekday: 'long', day: 'numeric', month: 'long' });
/** Op de kaart past het maar net. Is het een week of langer weg, dan staat er alleen de dag en de maand: '24 januari'. */
const kort = ms => fmtDatum(ms, { day: 'numeric', month: 'long' }), omKort = (ms, nu) => (dagNr(ms) - dagNr(nu) < 7 ? om(ms, nu) : kort(ms));
/** Een knop: {label, act}, met pri: de hoofdknop. */
const knop = (naam, act, pri = false) => ({ label: tk('knop.' + naam), act, pri });

/** De week waar het scherm over gaat: die waar je bij hoort, tot zijn groep sluit. Anders die waarvoor je je kunt opgeven, nu of straks. */
export const weekInBeeld = b => (b.q && b.erbij && b.fase !== 'voorbij' ? b.q : b.doel || b.q);

/** Wat er te winnen valt. Een week zonder kaartjes (q.kaartjes false) is een proefronde. */
const winst = (q, kort = '') => tk((q.kaartjes === false ? 'zonder' : 'win') + kort);
const stoelen = (b, q) => ({ bezet: q.bezet, max: b.max, tekst: tk('bezet', { n: fmtGetal(q.bezet), max: fmtGetal(b.max) }) });
/** Het doel, met wanneer het is: 'Haal woensdag om 20.00 de meeste punten in 15 vragen over komedies.' Zonder tijd als die er vlak onder al staat. */
const doel = (q, nu, metTijd) => tk(metTijd ? 'doelOm' : 'doel', { n: VRAGEN, over: genreOver(q.genre), w: om(q.startOp, nu) });
const nogNodig = (b, q, k = 'nogNodig') => (q.bezet < b.minimum ? [tk(k, { n: b.minimum - q.bezet })] : []);
/** Waarom de quiz niet doorgaat, als daar iets over te zeggen valt. 'ongeldig': er is wel gespeeld, maar daarna liet de beheerder hem vervallen. */
const waarom = q => (['te-weinig', 'geen-vragen', 'ongeldig'].includes(q.afgezegd) ? [tk('afgezegd.' + q.afgezegd)] : []);
const kopAf = q => tk(q.afgezegd === 'ongeldig' ? 'teltNietMee' : 'gaatNietDoor');

const weer = (b, nu, jong = '') => (b.volgende ? [opTijd('weer' + jong, b.volgende.openOp, nu)] : []);
const weerMee = b => tk('niet.vanaf', { d: dag(b.weerVanaf) });
/** Waarom opgeven niet kan (logic.js waaromNiet), en wat je eraan doet. */
const NIET = {
  geschorst: () => ({ regels: [tk('niet.geschorst')] }),
  beheerder: () => ({ regels: [tk('niet.beheerder')] }),
  gewonnen: b => ({ regels: [tk('niet.gewonnen'), weerMee(b)] }),
  vol: (b, nu) => ({ kop: tk('vol'), regels: weer(b, nu), herinner: true }),
  'geen-profiel': () => ({ regels: [tk('niet.profiel')], knoppen: [knop('naam', 'profielMaken', true)] }),
  'te-weinig-films': b => ({
    regels: [tk('niet.films', { n: b.gezien, meer: b.missen }), ...(b.eigen ? [tk('niet.eigen')] : [])], knoppen: [knop('snel', 'swipe', true), knop('importeer', 'lbStart')],
    teWeinig: { gezien: b.gezien, nodig: b.nodig }
  })
};
const KLAAR = ['geschorst', 'beheerder', 'gewonnen', 'vol'];   // meer valt er dan niet te zeggen

/** Je hoort er niet bij: de knop, of waarom het niet kan. → {kop, regels, knoppen, onder, stoelen, herinner, teWeinig}. onder: wat er onder de knop komt, zodat
 *  de knop niet opschuift als er iemand bij komt. herinner: hier heb je er het meest aan als we je waarschuwen. teWeinig: {gezien, nodig}. */
function opgeven(b, nu) {
  if (!b.doel) return { kop: '', regels: [tk('geenNieuwe')], knoppen: [], onder: [] };
  const q = b.doel, open = b.fase === 'open', uit = { kop: '', regels: [], knoppen: [], onder: [], stoelen: null, ...NIET[b.kan]?.(b, nu) };
  if (KLAAR.includes(b.kan)) return uit;
  const jong = uit.teWeinig ? '18' : '';   // eerst nog films raten: dan moet je vóór al dat werk weten dat het vanaf 18 is. De anderen lezen dat bij het vinkje
  if (!open) return { ...uit, regels: [...uit.regels, tk('kanVanaf' + jong, { w: om(q.openOp, nu) })], herinner: true };
  if (!b.vrij) {   // vol: dat moet je weten vóór je haast maakt met wat er nog moet, want dat is dan voor de volgende keer
    const straks = weer(b, nu, jong); return { ...uit, kop: tk('vol'), regels: uit.teWeinig ? [...uit.regels, ...straks] : [...straks, ...uit.regels], herinner: true };
  }
  const kanTot = tk('kanTot' + jong, { w: tot(q.dichtOp, nu) });
  if (uit.teWeinig) return { ...uit, regels: [...uit.regels, kanTot] };   // tot wanneer je nog kunt raten, dus vóór de knoppen
  return b.kan ? { ...uit, onder: [kanTot] } : { ...uit, stoelen: stoelen(b, q), knoppen: [knop('doeMee', 'quizDoeMee', true)], onder: [kanTot, ...nogNodig(b, q)] };
}

/** Je doet mee. → hetzelfde als opgeven(), met tot (een moment om naartoe af te tellen), punten ({punten, goed, van}), stil (een knop die niet opvalt), en kort:
 *  de laatste regel zoals hij op de kaart staat. Daar past hij op één regel, dus de kaart is altijd even hoog, en je groepen eronder blijven staan. */
function meedoen(b, nu) {
  const { q, fase } = b, uit = { kop: tk('jeDoetMee'), regels: [], knoppen: [], onder: [], stoelen: null };
  if (q.uitgesloten) return { ...uit, kop: tk('niet.uitgesloten'), regels: [q.uitgesloten], reden: true };   // reden: een mens schreef dit, dus geen vertaling
  if (fase === 'afgezegd') return { ...uit, kop: kopAf(q), regels: [...waarom(q), ...weer(b, nu)], herinner: true };
  if (b.zaal) return { ...uit, ...(nu < q.startOp ? { kop: tk('begintOver'), tot: q.startOp } : { kop: tk('bezig') }), knoppen: [knop('binnen', 'quizSpeel', true)] };
  if (fase === 'open') {
    const regels = [opTijd('zieFilms', q.filmsOp, nu), ...nogNodig(b, q)];
    return { ...uit, stoelen: stoelen(b, q), regels, kort: nogNodig(b, q, 'kaart.nodig')[0], stil: knop('afmelden', 'quizAfmelden') };
  }
  if (fase === 'wacht') {
    const er = nu >= q.filmsOp, regels = er ? [opTijd('isQuiz', q.startOp, nu), ...(q.films?.length ? [] : [tk('filmsKomen')])] : [opTijd('zieFilms', q.filmsOp, nu)];
    return { ...uit, regels, stil: { ...knop('afmelden', 'quizAfmelden'), uitleg: tk('afmelden.dicht') } };
  }
  // de quiz is voorbij. Tot de server zegt hoe het ging (b.komt), staat er dat het komt
  const p = q.punten, straks = nu < q.uitslagOp, knoppen = q.gesprek ? [knop('chat', 'quizChat', true)] : [];
  if (fase === 'uitslag' && q.uitslag) return { ...uit, kop: q.uitslag.top.length ? '' : tk('niemand'), regels: q.gesprek ? [tk('sluit', { w: om(q.sluitOp, nu) })] : [], knoppen };
  const zonder = b.fout === 'offline', zo = zin => (zonder ? tk('zonderNet') : zin), top5 = straks ? opTijd('top5', q.uitslagOp, nu) : zo(tk('top5Zo'));
  const na = { ...uit, knoppen, kort: straks ? opTijd('kaart.zieTop5', q.uitslagOp, nu) : zonder ? t('quiz.mee.fout.offline') : '' };
  // onder je stoel staat al wat er straks ook staat: komen je punten binnen, dan verandert alleen het doek, en blijft de knop waar hij is
  if (b.komt === 'punten') return { ...na, kop: tk('voorbij'), regels: straks ? [zo(t('quiz.spel.laatste')), top5] : [top5] };
  if (b.erNiet) return { ...na, kop: tk('erNiet'), regels: [top5] };
  return { ...na, kop: puntenTekst(p.punten), punten: p, regels: [t('quiz.spel.goedVan', { n: p.goed, van: p.van }), top5] };
}

/** De top 5 en je eigen plek, of null. Zonder naam: iemand met wie je een blokkade hebt. groot en rest zijn jouw plek in een zin, in stukken: '23e', en
 *  ['van de 143,', 'met 1.486 punten']. In de top staat alleen wie punten haalde, dus hij kan leeg zijn. won zegt de server: valt de winnaar later weg, dan
 *  schuif jij misschien op naar plek 1, maar de kaartjes had hij al. speelde: je was er wel, maar telt niet mee (je account was toen geschorst). */
export function uitslagVan(q) {
  const u = q?.uitslag; if (!u) return null;
  const n = q.punten?.punten ?? 0, punten = puntenTekst(n), naam = x => (x.jij ? tk('jij') : x.weergavenaam || x.gebruikersnaam || tk('verborgen'));
  const top = u.top.map(x => ({ plek: x.plek, id: x.gebruikersnaam, naam: naam(x), punten: fmtGetal(x.punten), jij: x.jij }));
  const mijn = u.plek ? { groot: fmtPlek(u.plek), rest: [tk('vanDe', { van: fmtGetal(u.van) }), tk('met', { p: punten })], punten } : { groot: '', rest: [], punten: '' };
  return { top, won: !!u.gewonnen && !!u.plek, plek: u.plek, van: u.van, speelde: !!q.punten, ...mijn };
}

/** De vier momenten van de week: {wat, dag, voluit, klok, geweest, nu}. Is er één een week of meer vooruit, dan krijgen ze alle vier een korte datum ('Wo 6 jan'):
 *  anders lijkt het alsof de quiz deze woensdag is. voluit is de dag zonder afkorting, voor wie luistert. */
export function weekLijst(q, nu) {
  const ver = [q.openOp, q.filmsOp, q.startOp, q.uitslagOp].some(ms => /\d/.test(dagTekst(ms, nu))), kort = ms => fmtDatum(ms, { weekday: 'short', day: 'numeric', month: 'short' });
  const rij = (wat, van, tot, toon = van) => {
    const voluit = hoofd(dagTekst(toon, nu)); return { wat, dag: ver ? hoofd(kort(toon)) : voluit, voluit, klok: fmtKlok(van), geweest: nu >= tot, nu: nu >= van && nu < tot };
  };
  // zolang je je kunt opgeven, staat er tot wanneer. Dat kan een andere dag zijn: in een ander land, of als de beheerder het langer openlaat
  const open = nu >= q.openOp && nu < q.dichtOp, sluitDag = Math.max(nu, new Date(q.dichtOp).setHours(0, 0, 0, 0));
  const eerst = rij(tk('week.opgeven'), q.openOp, q.dichtOp, open ? sluitDag : q.openOp); if (open) eerst.klok = tk('week.tot', { k: fmtKlok(q.dichtOp) });
  const minuten = Math.ceil(aantalVan(q) * STAP / 60_000);
  return [eerst, rij(tk('week.films'), q.filmsOp, q.filmsOp + 1), rij(tk('week.quiz', { n: minuten }), q.startOp, eindVan(q)), rij(tk('week.top5'), q.uitslagOp, q.sluitOp)];
}

/** Hoe het werkt, in losse zinnen. web: op de website kun je ook naar een ander tabblad gaan. sluit: tot wanneer je na de quiz kunt chatten, '' = niet te zeggen. */
export const uitleg = ({ web = false, sluit = '' } = {}) => [tk('uitleg.vragen', { n: VRAGEN, s: TIJD / 1000 }), tk('uitleg.punten'),
  `${tk('uitleg.eerste')} ${tk(web ? 'uitleg.wegWeb' : 'uitleg.weg')}`, sluit && tk('uitleg.chat', { w: sluit }), tk('uitleg.taal')].filter(Boolean);

/** Zolang het invulkaartje open staat. Wie de kaartjes doorgekregen heeft, won niet: de winnaar kon ze niet aannemen. */
const prijsKop = p => tk('prijs.invullen.' + (p.plek > 1 ? 'door' : 'kop'));
/** Voor de winnaar, bovenaan de pagina: wat er met de kaartjes is. → {kop, regel, knop} of null */
function prijs(p) {
  if (!['invullen', 'ingevuld', 'gestuurd'].includes(p?.stand)) return null;
  const k = 'prijs.' + p.stand, vul = p.stand === 'invullen';
  return { kop: vul ? prijsKop(p) : tk(k + '.kop'), regel: tk(k + '.regel', { d: p.tot ? dag(p.tot) : '' }), knop: knop(vul ? 'invullen' : 'kaartje', 'quizPrijs', vul) };
}

/** Je hoort er niet bij: wat er met de quiz van deze week is, in een zin. */
function ook(b, nu) {
  if (!b.q || b.erbij || b.fase === 'open') return '';
  return b.fase === 'afgezegd' ? [kopAf(b.q) + '.', ...waarom(b.q)].join(' ') : ['wacht', 'bezig'].includes(b.fase) ? tk('teLaat', { d: dagTekst(b.q.startOp, nu) }) : '';
}

/** Wat er bovenaan de pagina staat. 'licht' = het doek met de prijs, 'gordijn' = het hangt ervoor (hij begint zo, hij is bezig, of er is niets), 'zwart' = na de
 *  laatste vraag (of niemand haalde punten), 'lijst' = de top 5, 'winst' = jij hebt gewonnen. */
function doekVan(b, mee, u, loopt) {
  if (!mee) return loopt && b.kan === 'gewonnen' ? 'winst' : b.doel ? 'licht' : 'gordijn';
  if (b.q.uitgesloten || b.fase === 'afgezegd' || b.zaal) return 'gordijn';
  if (b.fase === 'uitslag' && u) return u.won ? 'winst' : u.top.length ? 'lijst' : 'zwart';
  return ['nakijken', 'uitslag'].includes(b.fase) ? 'zwart' : 'licht';
}
/** Wie er op de voorste rij zit: {ik, vol, buren}, of null als die rij er niet is. vol: iemand anders zit op de stoel die van jou had kunnen zijn. buren: hoeveel
 *  anderen er te zien zijn; op een telefoon passen er twee, op een breed scherm meer. */
function rijVan(b, q, mee, doek, teWeinig) {
  if (doek === 'lijst' || teWeinig || doek === 'gordijn' && !b.zaal) return null;
  const won = doek === 'winst', ik = won || mee && !b.erNiet, anderen = won ? (b.q?.uitslag?.van ?? 9) - 1 : (q.bezet || 0) - (mee ? 1 : 0);
  return { ik, vol: !mee && b.fase === 'open' && !b.vrij, buren: Math.min(8, Math.max(0, anderen)) };
}

/** Alles voor de quizpagina. doek en rij: zie hierboven. win en doel staan op een licht doek. prijs is er als jij won; opDoek: hij hoort bij de quiz waar het doek
 *  over gaat. Zo niet, dan is het er een van eerder, en staat hij er los boven. opt: zie uitleg(). */
export function paginaVan(b, nu, opt) {
  const q = weekInBeeld(b), mee = q === b.q && b.erbij && b.fase !== 'voorbij', uit = uitslagVan(b.q), loopt = prijs(b.prijs), doek = doekVan(b, mee, uit, loopt);
  const stand = mee ? meedoen(b, nu) : opgeven(b, nu), wacht = mee && b.fase === 'wacht' && !b.zaal && nu >= q.filmsOp;   // wacht: de films zijn er, de quiz nog niet
  const weg = mee && !!q.uitgesloten, licht = doek === 'licht', later = doek === 'winst' && !mee;
  const opDoek = !!loopt && (later || doek === 'winst' && q.kaartjes !== false);
  if (later) Object.assign(stand, { regels: [], onder: [weerMee(b)] });   // onder de knop: erboven leek het alsof je met het kaartje moest wachten
  const zonderWeek = weg || later || (mee ? b.fase === 'afgezegd' : !b.doel), sluit = zonderWeek ? '' : tot(q.sluitOp, nu);
  return {
    q, mee, naam: quizNaam(q.genre), doek, rij: rijVan(b, q, mee, doek, stand.teWeinig), win: licht ? winst(q) : '', doel: licht ? doel(q, nu, !wacht) : '',
    prijs: loopt, opDoek, stand, ook: ook(b, nu), uitslag: uit, films: wacht && !weg && q.films?.length ? q.films : null, week: zonderWeek ? null : weekLijst(q, nu),
    uitleg: uitleg({ ...opt, sluit }), oefenen: !b.zaal && !weg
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
  const q = weekInBeeld(b), mee = q === b.q && b.erbij && b.fase !== 'voorbij', invullen = b.prijs?.stand === 'invullen';
  if (!mee && !b.doel && !invullen) return null;
  const stoelen = b.erNiet && mee ? stoelenVan(q.bezet - 1, b.max, false) : stoelenVan(q.bezet || 0, b.max, mee);
  const uit = { naam: quizNaam(q.genre), genre: q.genre, kop: winst(q, 'Kort'), regel: '', tot: null, mee, meteen: false, stoelen, dicht: false };
  const laatste = uitslagVan(b.q), won = laatste?.won && b.q.kaartjes !== false && !(b.prijs?.plek > 1) ? b.q : null;   // de quiz waar je prijs bij hoort, als dat de laatste was
  // Een kaartje dat je nog moet invullen gaat voor, tot en met een week erna. Maar niet op wat er deze week speelt: dan leek het alsof je die quiz won
  const bezig = mee && (b.zaal || !!q.uitgesloten || !won && ['nakijken', 'uitslag'].includes(b.fase));
  if (invullen && !bezig) {
    const over = { naam: won ? quizNaam(won.genre) : t('quiz.naam'), genre: (won || q).genre };
    return { ...uit, ...over, kop: prijsKop(b.prijs), regel: tk('prijs.invullen.kort'), stoelen: stoelenVan(won?.bezet || 1, b.max, true) };
  }
  if (!mee) {
    const kan = b.fase !== 'open' ? tk('kanVanaf', { w: omKort(q.openOp, nu) }) : b.vrij ? tk('vrij', { n: b.vrij }) : tk('vol');
    return { ...uit, regel: b.kan === 'gewonnen' ? tk('kaart.weer', { d: kort(b.weerVanaf) }) : kan };
  }
  const s = meedoen(b, nu), u = b.fase === 'uitslag' && !q.uitgesloten ? laatste : null;
  if (u?.top.length) {
    const kop = u.won ? tk('kaart.gewonnen') : !u.plek ? tk('kaart.uitslag') : u.plek === 1 ? tk('opEen') : tk('kaart.plek', { plek: fmtPlek(u.plek) });
    return { ...uit, kop, regel: tk('kaart.top5') };
  }
  if (u) return { ...uit, kop: tk('kaart.uitslag'), regel: tk('niemand') };
  if (b.zaal) return { ...uit, kop: s.tot ? tk('kaart.zo') : s.kop, regel: tk('kaart.binnen'), tot: s.tot ?? null, meteen: true, dicht: true };
  const leeg = { stoelen: stoelenVan(0, b.max, false), dicht: true };
  if (s.reden) return { ...uit, ...leeg, kop: s.kop, regel: tk('kaart.waarom') };
  if (b.fase === 'afgezegd') return { ...uit, ...leeg, kop: s.kop, regel: b.volgende ? tk('kanVanaf', { w: omKort(b.volgende.openOp, nu) }) : s.regels.at(-1) || '' };
  return { ...uit, kop: s.kop, regel: s.kort || s.regels.at(-1) || '' };
}
