// Verzonnen standen voor de filmquiz. De voorbeeldweek van de app (src/features/quiz/demo) loopt altijd goed af: er is plaats, en niemand wordt geschorst. Met
// deze standen staan ook een volle zaal, een afgezegde week of een naam van dertig tekens op de foto (breed-schermen.mjs) en in een proef (quiz-pagina.mjs).
// De app weet hier niets van: alleen in deze Chrome komt er een laagje om de voorbeeldbron, dat de stand aanpast voordat een scherm hem krijgt. Dezelfde standen
// gebruikt test/quiz-pagina-screen.test.js, zonder browser.
const BRON = '/src/features/quiz/demo/bron.js';

/** Dat laagje, op de plek van de voorbeeldbron: → javascript, of null als dit een ander bestand is. Het staat uit zolang er geen __quizNep is. bron = hoe dat
 *  laagje de echte voorbeeldbron vindt. __quizNep = {uur, stand(stand, nu), doeMee(echt, quiz, akkoord), meldAf(echt, quiz)}; de laatste twee hoeven er niet in. */
export const nepQuiz = (adres, bron = BRON) => (new RegExp(BRON.replaceAll('.', '\\.') + '(\\?t=|$)').test(adres) ? `import * as D from '${bron}?echt';export * from '${bron}?echt';
const nep=()=>globalThis.__quizNep;export const nu=()=>D.nu()+(nep()?.uur||0)*3600e3,stand=()=>nep()?nep().stand(D.stand(),nu()):D.stand(),
  doeMee=(...a)=>nep()?.doeMee?nep().doeMee(D.doeMee,...a):D.doeMee(...a),meldAf=(...a)=>nep()?.meldAf?nep().meldAf(D.meldAf,...a):D.meldAf(...a);` : null);

const LANG = 'filmliefhebber_uit_groningen_1', PUNTEN = { punten: 1486, goed: 12, van: 15 }, WINST = { punten: 1968, goed: 14, van: 15 };
const mens = (weergavenaam, punten, jij = false) => ({ gebruikersnaam: weergavenaam && weergavenaam.toLowerCase(), weergavenaam, punten, goed: 13, jij });
const uitslag = (plek, van, ...l) => ({ plek, van, gewonnen: plek === 1 && !!l.length, top: l.map((x, i) => ({ plek: i + 1, ...x })) });
const TOP = [mens('Zeynep', 1932), mens('Milan', 1905), mens('Roos', 1861), mens('Thijs', 1840), mens('Puck', 1822)], IK = p => mens('Jij', p, true);
const REDEN = 'Je hebt met twee accounts meegedaan, en dat mag niet volgens de spelregels. Je antwoorden van deze week tellen daarom niet mee. Denk je dat dit niet klopt? Stuur dan een bericht naar het adres in de spelregels, dan kijken we er nog een keer naar.';
const prijs = (stand, dagen = 7, plek = 1) => ({ id: 'nep', gesprek: 'quiz-fillem', stand, dagen, plek }), NUL = { punten: 0, goed: 0, van: 15 };

/** naam: [momenten, doe je mee, wat er anders is]. momenten = zoveel keer 'Volgende moment': 0 opgeven kan, 1 de films, 2 vlak voor de start, 3 je punten, 4 de
 *  uitslag, 5 dicht. Wat er anders is, komt over de stand van het voorbeeld heen: {quiz, mij, prijs, …}. uur = zoveel uur eerder of later. oud = zoveel uur geleden
 *  opgehaald: wat er daarna gebeurde, weet de app dan nog niet. films = zoveel zag je er, en met eigen nog een die je zelf toevoegde. */
const STANDEN = {
  open: [0, false], straks: [0, false, { uur: -24 }], weinig: [0, false, { quiz: { bezet: 3 } }], eerste: [0, false, { quiz: { bezet: 0 } }], vol: [0, false, { quiz: { bezet: 250 } }], proef: [0, false, { quiz: { kaartjes: false } }],
  'geen-naam': [0, false, { mij: { profiel: false } }], geschorst: [0, false, { mij: { geschorst: true } }], beheerder: [0, false, { mij: { beheerder: true } }], 'won-vorige': [0, false, { weer: 0 }], 'te-weinig': [0, false, { films: 31 }], 'te-weinig-straks': [1, false, { films: 31 }],
  'te-weinig-eigen': [0, false, { films: 48, eigen: true }], 'vol-te-weinig': [0, false, { films: 31, quiz: { bezet: 250 } }], 'vol-geen-naam': [0, false, { mij: { profiel: false }, quiz: { bezet: 250 } }],
  mee: [0, true], 'mee-alleen': [0, true, { quiz: { bezet: 1 } }], films: [1, true], acht: [1, true, { quiz: { films: [880000, 880003, 880005, 880006, 880007, 880011, 880013, 880015] } }], 'geen-films': [1, true, { quiz: { films: [] } }], niet: [1, false],
  zaal: [2, true], bezig: [2, true, { uur: .02 }], punten: [3, true, { quiz: { punten: PUNTEN } }], 'er-niet': [3, true],
  'net-klaar': [3, true, { oud: .05 }], 'net-klaar-offline': [3, true, { oud: .05, fout: 'offline' }], 'punten-nul': [3, true, { quiz: { punten: NUL } }], 'uitslag-komt': [4, true, { oud: 1, quiz: { punten: PUNTEN, uitslag: null } }],
  uitslag: [4, true, { quiz: { punten: PUNTEN, uitslag: uitslag(23, 143, ...TOP) } }], 'uitslag-top5': [4, true, { quiz: { punten: { ...PUNTEN, punten: 1861 }, uitslag: uitslag(3, 143, TOP[0], mens(LANG, 1905), IK(1861), TOP[3], TOP[4]) } }],
  'uitslag-lang': [4, true, { quiz: { punten: PUNTEN, uitslag: uitslag(113, 249, mens(LANG, 2150), mens('Annemarie van der Wolkenstein-Smit', 2149), mens(null, 2148), mens('Wolfeschlegelsteinhausenberger', 2147), mens('MMMMMMMMMMMMMMMMMMMMMMMMMMMMMM', 2146)) } }],
  'uitslag-drie': [4, true, { quiz: { punten: { punten: 940, goed: 8, van: 15 }, uitslag: uitslag(3, 3, TOP[0], TOP[1], IK(940)) } }], 'uitslag-niet': [4, true, { quiz: { punten: null, uitslag: uitslag(null, 131, ...TOP) } }],
  // de winnaar viel daarna weg: jij schuift op naar plek 1, maar won niet. En: je speelde wel, maar je account was geschorst toen de uitslag kwam
  'uitslag-eerste': [4, true, { quiz: { punten: { ...PUNTEN, punten: 1932 }, uitslag: { ...uitslag(1, 142, IK(1932), ...TOP.slice(1)), gewonnen: false } } }], 'uitslag-telt-niet': [4, true, { quiz: { punten: PUNTEN, uitslag: uitslag(null, 142, ...TOP) } }],
  'uitslag-nul': [4, true, { quiz: { punten: NUL, uitslag: uitslag(1, 3) } }], 'voorbij-nul': [5, true, { quiz: { punten: NUL, uitslag: uitslag(1, 3) } }],
  gewonnen: [4, true, { prijs: prijs('invullen'), quiz: { punten: WINST, uitslag: uitslag(1, 143, IK(1968), ...TOP.slice(0, 4)) } }], 'gewonnen-proef': [4, true, { quiz: { kaartjes: false, punten: WINST, uitslag: uitslag(1, 143, IK(1968), ...TOP.slice(0, 4)) } }],
  ingevuld: [4, true, { prijs: prijs('ingevuld'), quiz: { punten: WINST, uitslag: uitslag(1, 143, IK(1968), ...TOP.slice(0, 4)) } }],
  'gewonnen-later': [5, true, { prijs: prijs('invullen', 6), weer: 1, quiz: { punten: WINST, uitslag: uitslag(1, 143, IK(1968), ...TOP.slice(0, 4)) } }], gestuurd: [5, true, { prijs: prijs('gestuurd'), weer: 1, quiz: { punten: WINST, uitslag: uitslag(1, 143, IK(1968), ...TOP.slice(0, 4)) } }],
  'gestuurd-open': [0, false, { prijs: prijs('gestuurd') }], doorgekregen: [0, false, { prijs: prijs('invullen', 7, 2) }], 'zaal-prijs': [2, true, { prijs: prijs('invullen') }], 'uitslag-prijs': [4, true, { prijs: prijs('invullen'), quiz: { punten: PUNTEN, uitslag: uitslag(23, 143, ...TOP) } }],
  'gewonnen-proef-prijs': [4, true, { prijs: prijs('gestuurd'), quiz: { kaartjes: false, punten: WINST, uitslag: uitslag(1, 143, IK(1968), ...TOP.slice(0, 4)) } }],
  'gewonnen-verlopen': [5, true, { prijs: prijs('voorbij'), weer: 1, quiz: { punten: WINST, uitslag: uitslag(1, 143, IK(1968), ...TOP.slice(0, 4)) } }], 'prijs-geen-week': [5, false, { prijs: prijs('invullen'), volgende: [] }],
  voorbij: [5, true, { quiz: { punten: PUNTEN, uitslag: uitslag(23, 143, ...TOP) } }], 'voorbij-top5': [5, true, { quiz: { punten: { ...PUNTEN, punten: 1861 }, uitslag: uitslag(3, 143, TOP[0], mens(LANG, 1905), IK(1861), TOP[3], TOP[4]) } }],
  'niets-nieuws': [5, true, { volgende: [], quiz: { punten: PUNTEN, uitslag: uitslag(23, 143, ...TOP) } }],
  afgezegd: [1, true, { quiz: { afgezegd: 'geen-vragen', films: null } }], 'afgezegd-weinig': [1, true, { quiz: { afgezegd: 'te-weinig', films: null } }], 'afgezegd-ander': [1, false, { quiz: { afgezegd: 'te-weinig', films: null } }],
  ongeldig: [3, true, { quiz: { afgezegd: 'ongeldig' } }], 'ongeldig-ander': [3, false, { quiz: { afgezegd: 'ongeldig' } }],
  uitgesloten: [1, true, { quiz: { meedoen: false, uitgesloten: REDEN } }], 'uitgesloten-kort': [1, true, { quiz: { meedoen: false, uitgesloten: 'Je had twee accounts.' } }],
  laden: [0, false, { alleen: { stand: 'laden' } }], offline: [0, false, { alleen: { stand: 'fout', fout: 'offline' } }], mislukt: [0, false, { alleen: { stand: 'fout', fout: 'server' } }], geen: [0, false, { quiz: null, volgende: [] }]
};

/** In de pagina: de stand van het voorbeeld (s) met wat er anders is (p) eroverheen. */
const pasAan = (s, nu, p) => {
  if (p.alleen) return { ...s, ...p.alleen };
  const dag = 864e5, q = s.quiz, uit = { ...s, nu: nu - (p.oud || 0) * 3600e3, fout: p.fout || null, quiz: p.quiz === null ? null : q && { ...q, ...p.quiz }, volgende: p.volgende || s.volgende, mij: { ...s.mij, ...p.mij } };
  if (uit.quiz && nu < uit.quiz.openOp) { uit.volgende = [{ ...uit.quiz, bezet: undefined }, ...uit.volgende]; uit.quiz = null }   // van een week die nog open moet, weet de server alleen de tijden en het genre
  if (p.prijs) uit.prijs = { ...p.prijs, tot: nu + p.prijs.dagen * dag };
  if ('weer' in p) uit.mij.weerVanaf = s.volgende[p.weer]?.openOp ?? null;
  return uit;
};
/** Code voor in de pagina: de week op dit punt zetten. Zorgt ook dat het doek van de kaart een beeld heeft (Maanpost), en dat je zo veel films zag als erbij staat. */
export function zetQuiz(naam) {
  const [keer, mee, p = {}] = STANDEN[naam];
  return `{const D=await import('${BRON}'),{META}=await import('/src/core/tmdb/meta.js'),P=await import('/src/core/gedeeld/profiel.js'),F=__kb.store.films;globalThis.__quizNep=null;D.vergeet();META.set(62,{...META.get(62),b:'/b-maan.webp'});META.set(694,{...META.get(694),b:'/b-hotel.webp'});
    F.__alle??=F.all.bind(F);F.all=${p.films ? `()=>{const l=F.__alle().filter(d=>d.logs.length&&!d.custom).slice(0,${p.films});return ${p.eigen ? `[...l,{...l[0],id:'eigen',custom:true}]` : 'l'}}` : 'F.__alle'};${mee ? `await D.doeMee('demo-0',true);` : ''}for(let i=0;i<${keer};i++)D.volgendMoment();
    const p=${JSON.stringify(p)},pas=${pasAan};globalThis.__quizNep={uur:p.uur||0,stand:(s,nu)=>pas(s,nu,p)};(await import('/src/core/shell.js')).buildTab('sociaal')};`;
}
/** Hetzelfde zonder browser. D = de voorbeeldbron, met dat laagje erom. gezien = zoveel films zag je, als de stand daar niets over zegt. */
export async function zetStand(naam, D, gezien = 312) {
  const [keer, mee, p = {}] = STANDEN[naam]; globalThis.__quizNep = null; D.vergeet();
  if (mee) await D.doeMee('demo-0', true); for (let i = 0; i < keer; i++) D.volgendMoment();
  globalThis.__quizNep = { uur: p.uur || 0, stand: (s, nu) => pasAan(s, nu, { ...p, mij: { gezien: p.films || gezien, ...p.mij } }) };
}
export const QUIZSTANDEN = Object.keys(STANDEN);
