// Welke schermen en welke maten breed.mjs op de foto zet.
import { FILMS, idVan, nepBibliotheek } from './nepfilms.mjs';
import { QUIZSTANDEN, zetQuiz } from './nepquiz.mjs';
import { STANDEN } from './quizstanden.mjs';

/** breed, hoog, vinger (telefoon of tablet). telefoon-smal: het kleinste scherm, een iPhone SE met 'Ingezoomd' aan */
export const MATEN = { telefoon: [390, 844, true], 'telefoon-smal': [320, 568, true], 'telefoon-klein': [375, 667, true], 'telefoon-groot': [430, 932, true], tablet: [820, 1180, true], liggend: [1180, 820, true], klein: [1024, 700, false], laptop: [1440, 900, false], groot: [1920, 1080, false], laag: [1100, 620, false] };

const tab = (id, ms = 700) => `__kb.navigate('tab',{id:'${id}'});$('#scroller').scrollTop=0;await w(${ms})`;
const soc = d => `${tab('sociaal', 300)};click('[data-soc="${d}"]');await w(600)`, deel = d => `${tab('profiel', 300)};click('.ptabs [data-cv="${d}"]');$('#scroller').scrollTop=0;await w(700)`;
export const dicht = `for(let i=0;i<5&&!$('#sheet').hidden;i++){(await import('/src/core/sheets.js')).closeSheet();await w(400)}`;
const baan = id => `if($('#baan-${id}').hidden)click('[data-baan="${id}"]');await w(700);$('#scroller').scrollTop+=$('[data-baan="${id}"]').getBoundingClientRect().top-60;await w(700)`;
/** De voorbeeldquiz tot vlak na de laatste vraag (de quizgroep is open), en dan nog `verder`: D.doeAlsofGewonnen() = de uitslag, en jij won. */
const quizTot = (verder = '') => `{const D=await import('/src/features/quiz/demo/bron.js');globalThis.__quizNep=null;D.vergeet();await D.doeMee('demo-0',true);for(let i=0;i<3;i++)D.volgendMoment();${verder}}`;
/** De leden van de Filmclub: daar ben jij beheerder. En het kleine venster van Sara. */
const LEDEN = `${soc('groepen')};click('[data-groep="groep-club"]');await w(700);click('[data-groep-menu]');await w(500);click('[data-act="groepLeden"]');await w(700)`, SARA = `${LEDEN};click('[data-groep-lid="demo-sara"]');await w(700)`;
const LIJST = `${deel('lijsten')};click('#v-profiel [data-list]');await w(900)`;
const FILM = idVan(10), NIEUW = idVan(184), toon = d => `(await import('/src/core/sheets.js')).show(${d});await w(900)`;
/** Een pagina van Instellingen, met het hoofdscherm eronder. */
const INSTEL = id => `${tab('profiel', 300)};click('#tset');await w(700);click('#panel [data-instel="${id}"]');await w(900)`;
/** De filmquiz in een stand van nepquiz.mjs: de kaart bij Groepen, of met naar ook de pagina. */
const quizOp = (stand, naar = toon(`{k:'quiz'}`)) => `${soc('groepen')};${zetQuiz(stand)};await w(300);${naar}`;
const KAARTEN = ['open', 'straks', 'eerste', 'weinig', 'vol', 'proef', 'mee', 'zaal', 'bezig', 'punten', 'uitslag', 'uitslag-eerste', 'gewonnen', 'doorgekregen', 'afgezegd', 'ongeldig', 'uitgesloten'];
/** Het kaartje van wie de voorbeeldquiz won, in het gesprek met Fillem (G). op: wat er al op staat (0 = niets, 1 = de film en de bioscoop, 2 = alles). stap: 1 = verstuurd,
 *  2 = de echte kaartjes zijn er. In de bioscoop draaien de verzonnen films. */
const BIOS = JSON.stringify(FILMS.map(([k, t, y], i) => ({ id: idVan(i), t, y: String(y), p: `/a-${k}.webp` })));
const won = (op, naar, stap = 0) => `{const D=await import('/src/features/quiz/demo/bron.js'),C=await import('/src/features/quizprijs/concept.js'),{appDay}=await import('/src/core/tijd.js'),G='quiz-fillem',films=${BIOS};
  localStorage.setItem('kb-t-bioscoop',JSON.stringify({at:Date.now(),dag:appDay(),r:'NL',ids:films.map(f=>f.id),films}));globalThis.__quizNep=null;D.vergeet();C.vergeetConcepten();await D.doeMee('demo-0',true);for(let i=0;i<3;i++)D.volgendMoment();D.doeAlsofGewonnen();
  const op=[{},{filmId:${idVan(13)},bioscoop:'Pathé Tuschinski, Amsterdam'},{filmId:${idVan(13)},film2Id:${idVan(0)},bioscoop:'Pathé Tuschinski, Amsterdam',dag:D.prijs(G).prijs.eersteDag,dagdeel:'avond'}][${op}];
  if(${stap})await D.vulIn(G,op);else C.zetIn(G,op);if(${stap}>1)D.volgendMoment();${toon(`{k:'gesprek',id:G}`)};${naar}}`, vullen = `click('[data-qp-vul]');await w(900)`;
/** [naam, code]. Elk scherm begint met een dicht venster. FILM zag je twee keer; NIEUW is dezelfde film met een ander nummer, en die zag je nog niet. */
export const SCHERMEN = [
  ['start', tab('zoek', 1500)],
  ['start-onder', `${tab('zoek', 500)};$('#scroller').scrollTop=9999;await w(900)`],
  ['ontdek', tab('ontdek', 1200)],
  ['ontdek-onder', `${tab('ontdek', 900)};$('#scroller').scrollTop=$('.huizen,.mkbanen').offsetTop-40;await w(900)`],
  ['ontdek-midden', `${tab('ontdek', 900)};$('#scroller').scrollTop+=$('[data-baan="noud"]').closest('.baan').getBoundingClientRect().top;await w(900)`],
  ['ontdek-open', `${tab('ontdek', 900)};${baan('bo')};click('#baan-bo [data-gezicht="opa"]');await w(600)`],
  ['ontdek-hoofden', `${tab('ontdek', 900)};${baan('selma')}`],
  ['maker', `${tab('ontdek', 600)};click('.foto');await w(1000)`],
  ['maker-crew', `${tab('ontdek', 600)};click('.foto');await w(900);$('#panel').scrollTop+=$('#panel .mkmee').getBoundingClientRect().top-90;click('#panel [data-gezicht="noud"]');await w(900)`],
  ['maker-onder', `${tab('ontdek', 600)};click('.foto');await w(900);$('#panel').scrollTop+=$('.mkhuis,.mkvragen').getBoundingClientRect().top-150;await w(900)`],
  ['zoeken', tab('browse', 1200)],
  ['zoeken-typen', `${tab('browse', 300)};const q=$('#q');q.value='e';q.dispatchEvent(new Event('input',{bubbles:true}));await w(1300)`],
  ['-zoekveld-leeg', `const q=$('#q');q.value='';q.dispatchEvent(new Event('input',{bubbles:true}));await w(300)`],
  ['zoeken-knoppen', `${tab('browse', 300)};$('#q').focus();await w(500)`],
  ['zoeken-vrienden', `${tab('browse', 300)};click('[data-zoek-in="vrienden"]');await w(600)`],
  ['zoeken-mensen', `${tab('browse', 300)};click('[data-zoek-in="vrienden"]');const q=$('#q');q.value='oma';q.dispatchEvent(new Event('input',{bubbles:true}));await w(700)`],
  ['zoeken-makers', `${tab('browse', 300)};click('[data-zoek-in="makers"]');const q=$('#q');q.value='yara';q.dispatchEvent(new Event('input',{bubbles:true}));await w(1100)`],
  ['-zoeken-films', `const q=$('#q');q.value='';q.dispatchEvent(new Event('input',{bubbles:true}));click('[data-zoek-in="films"]');q.blur();await w(400)`],
  ['zoeken-genre', `${tab('browse', 300)};click('[data-qg="35"]');await w(1300)`],
  ['filters', `click('[data-act="fcats"]');await w(700)`],
  ['-filters-weg', `${dicht};click('#tback');await w(300)`],
  ['film', `__kb.navigate('film',{id:${FILM}});await w(1400)`],
  ['film-onder', `__kb.navigate('film',{id:${FILM}});await w(1000);$('#panel').scrollTop=9999;await w(600)`],
  ['film-nieuw', `__kb.navigate('film',{id:${NIEUW}});await w(1200)`],
  ['film-midden', `__kb.navigate('film',{id:${FILM}});await w(1000);$('#panel').scrollTop=560;await w(700)`],
  ['film-menu', `__kb.navigate('film',{id:${NIEUW}});await w(900);click('#fknop button');await w(700)`],
  ['film-menu-gezien', `__kb.navigate('film',{id:${NIEUW}});await w(900);click('#fknop button');await w(700);click('#panel [data-act="gezien"]');await w(1000)`],
  ['-film-ongezien', `click('#panel [data-act="gezien"]');await w(600)`],
  ['film-menu-cijfer', `__kb.navigate('film',{id:${FILM}});await w(900);click('#fknop button');await w(700)`],
  ['film-invoer', `__kb.navigate('film',{id:${FILM}});await w(900);click('#fknop button');await w(600);click('#panel [data-act="menuReview"]');await w(1100)`],
  ['persoon', `__kb.navigate('film',{id:${FILM}});await w(800);click('#panel [data-person]');await w(1200)`],
  ['profiel', tab('profiel', 1300)],
  ['profiel-onder', `${tab('profiel', 300)};$('#scroller').scrollTop=820;await w(900)`],
  ['profiel-films', deel('films')], ['profiel-dagboek', deel('dagboek')], ['profiel-lijsten', deel('lijsten')], ['profiel-kijk', `${deel('lijsten')};click('#v-profiel [data-act="kijklijst"]');await w(900)`],
  ['-profiel-terug', deel('profiel')],
  ['lijst', LIJST], ['lijst-menu', `${LIJST};click('#panel [data-act="lijstMenu"]');await w(700)`], ['lijst-rijen', `${LIJST};click('#panel [data-act="lijstMenu"]');await w(600);click('#panel [data-act="lijstRijen"]');await w(900)`],
  ['lijst-nieuw', `${deel('lijsten')};click('#v-profiel [data-act="lmake"]');await w(900);for(let i=0;i<3;i++){click('#panel [data-lerbij]');await w(120)}await w(500)`], ['lijst-naam', `${LIJST};click('#panel [data-act="lijstMenu"]');await w(600);click('#panel [data-act="lren"]');await w(900)`],
  ['jaaroverzicht', `${deel('profiel')};click('#v-profiel [data-wrapped]');await w(900)`],
  ['instellingen', `${tab('profiel', 300)};click('#tset');await w(900)`], ['profiel-aanpassen', `${tab('profiel', 300)};click('.pnaam [data-act="mij"]');await w(900)`],
  ...['zichtbaar', 'meldingen', 'diensten', 'taal', 'code', 'films', 'account', 'over', 'beheer'].map(id => ['instel-' + id, INSTEL(id)]),
  // je filmpas: het formulier zolang je er geen hebt, de pas zelf, een film uitzoeken, en het laatste scherm van een nieuw account
  ['filmpas-maken', INSTEL('filmpas')], ['filmpas', INSTEL('filmpas')], ['filmpas-film', `${INSTEL('filmpas')};${toon(`{k:'pasFilm'}`)}`], ['filmpas-klaar', toon(`{k:'pasKlaar'}`)],
  // importeren: het begin zoals vanaf de quizpagina, en het eind met een gouden stoel (de zin over de stoel vooraf staat er met --vlaggen=goud)
  ['import-begin', toon(`{k:'lbStart',over:true}`)], ['import-klaar', toon(`{k:'lb',st:{res:{films:214,herkend:209,logs:231,from:'2019',to:'2026',revs:12,watch:48,own:5,goud:'gelukt'}}}`)],
  ['vrienden', `${soc('act')};await w(700)`], ['vrienden-chat', soc('chat')], ['vrienden-groepen', soc('groepen')],
  ['gesprek', `${soc('chat')};click('[data-gesprek="milan"]');await w(1200)`],
  ['chat-quiz', `${quizTot('D.doeAlsofGewonnen()')};${soc('chat')}`],
  ['quizgroep', `${quizTot()};${soc('chat')};click('[data-gesprek="quiz-groep"]');await w(1200)`],
  ['quizgroep-uitslag', `${quizTot('D.doeAlsofGewonnen()')};${soc('chat')};click('[data-gesprek="quiz-groep"]');await w(1200)`],
  ['quizgroep-dicht', `${quizTot('D.doeAlsofGewonnen()')};${soc('chat')};click('[data-gesprek="quiz-groep"]');await w(900);(await import('/src/features/quiz/demo/bron.js')).volgendMoment();await w(700)`],
  ['gesprek-fillem', `${quizTot('D.doeAlsofGewonnen()')};${soc('chat')};click('[data-gesprek="quiz-fillem"]');await w(1200)`],
  ['samen', `${soc('act')};click('[data-vriend="demo-milan"]');await w(1300)`],
  ['groep', `${soc('groepen')};click('[data-groep="groep-club"]');await w(1300)`],
  ['groep-menu', `${soc('groepen')};click('[data-groep="groep-club"]');await w(700);click('[data-groep-menu]');await w(700)`], ['groep-leden', LEDEN],
  ['groep-lid', SARA], ['groep-lid-weg', `${SARA};click('[data-act="lidWeg"]');await w(500)`], ['groep-lid-beheerder', `${SARA};click('[data-act="lidBeheerder"]');await w(500)`],
  ...KAARTEN.map(n => [n === 'open' ? 'quiz-kaart' : 'quiz-kaart-' + n, quizOp(n, '')]), ...QUIZSTANDEN.map(n => ['quiz-' + n, quizOp(n)]),
  ['quiz-vink', `${quizOp('open')};click('[data-act="quizDoeMee"]');await w(700)`], ['quiz-vink-eerst', `${quizOp('open')};click('[data-act="quizDoeMee"]');await w(700);click('[data-act="quizMeeJa"]');await w(500)`],
  ['quiz-vink-aan', `${quizOp('open')};click('[data-act="quizDoeMee"]');await w(700);click('#q-akkoord');await w(500)`], ['quiz-afmelden', `${quizOp('mee')};click('[data-act="quizAfmelden"]');await w(700)`], ['quiz-afmelden-dicht', `${quizOp('films')};click('[data-act="quizAfmelden"]');await w(700)`],
  // het kaartje van de winnaar, en de bioscoopkaartjes zelf (features/quizprijs)
  ['kaartje-leeg', won(0, '')], ['kaartje-half', won(1, '')], ['kaartje-verstuurd', won(2, '', 1)], ['kaartje-klaar', won(2, '', 2)],
  ['kaartje-invullen', won(0, vullen)], ['kaartje-mist', won(1, `${vullen};click('#qp-stuur');await w(700)`)], ['kaartje-vol', won(2, vullen)], ['kaartje-vol-onder', won(2, `${vullen};$('#panel').scrollTop=9999;await w(300)`)],
  ['kaartje-film', won(0, `${vullen};click('[data-qp-film="1"]');await w(1200)`)], ['kaartje-zoeken', won(1, `${vullen};click('[data-qp-film="2"]');await w(900);const q=$('#qp-zoek');q.value='de';q.dispatchEvent(new Event('input',{bubbles:true}));await w(1500)`)],
  ['kaartjes', won(2, `click('[data-qp-bekijk]');await w(1200)`, 2)], ['-kaartjes-dicht', `click('[data-act="qpSluit"]');await w(300)`],
  // vensters en kleinere schermen
  ['pen', `${soc('chat')};click('#v-sociaal .vpen');await w(700)`], ['nieuw-gesprek', `${soc('chat')};click('#v-sociaal .vpen');await w(300);click('.penvak [data-act="nieuwGesprek"]');await w(800)`],
  ['film-sturen', `${soc('chat')};click('[data-gesprek="milan"]');await w(700);click('[data-act="filmKiezen"]');await w(800)`],
  ['nieuwe-groep', `${soc('groepen')};click('[data-act="nieuweGroep"]');await w(800)`],
  ['persoon-menu', `${soc('act')};click('[data-vriend="demo-milan"]');await w(800);click('[data-persoon-menu]');await w(700)`],
  ['films-van-vriend', `${soc('act')};click('[data-vriend="demo-milan"]');await w(800);click('[data-alles]');await w(900)`],
  ['toevoegen', toon(`{k:'add'}`)], ['lijst-kiezen', toon(`{k:'lpick',id:${FILM}}`)], ['film-lijst', `__kb.navigate('film',{id:${FILM}});await w(900);(await import('/src/core/sheets.js')).show({k:'lpick',id:${FILM}});await w(700)`], ['kies-beeld', toon(`{k:'kopkeuze'}`)],
  ['poster-groot', `__kb.navigate('film',{id:${FILM}});await w(900);click('[data-act="posterGroot"]');await w(900)`],
  ['streaming', toon(`(await import('/src/features/instellingen/open.js')).dienstenScherm()`)],
  // het spelen van de filmquiz, elke stand met de klok stil (quizstanden.mjs). De laag ligt over alles heen, dus als laatste, en daarna weg. Niet 'ophalen': dat
  // is de tel waarin de vraag nog onderweg is, en geen scherm (quizscherm.mjs meet hem wel)
  ...Object.keys(STANDEN).filter(naam => naam !== 'ophalen').map(naam => ['spel-' + naam, `await (await import('/tools/rooktest/quizstanden.mjs')).toon('${naam}')`]), ['-spel-weg', `(await import('/tools/rooktest/quizstanden.mjs')).weg()`]
];

/** Deze schermen zijn er alleen met een profiel op de server (naam in klaarzetten), en 'Jouw code' ook alleen als Vrienden echt aan staat. Het formulier voor een pas is er juist zonder. */
export const MET_PROFIEL = ['instel-zichtbaar', 'instel-meldingen', 'filmpas', 'filmpas-film', 'filmpas-klaar'], MET_VRIENDEN = ['instel-code'], ZONDER_PROFIEL = ['filmpas-maken'];
/** Een tabblad in een maat zetten. o = uit opstelling() (tabbladen-chrome.mjs). */
export async function zetMaat({ A }, maat) {
  const [breed, hoog, vinger] = MATEN[maat];
  await A.doe('Emulation.setDeviceMetricsOverride', { width: breed, height: hoog, deviceScaleFactor: maat === 'groot' ? 1 : 2, mobile: vinger, screenWidth: breed, screenHeight: hoog });
  await A.doe('Emulation.setTouchEmulationEnabled', { enabled: vinger });
}
/** De telefoon kan meldingen klaarzetten, zoals in de iOS-app. */
const MELDINGEN = `Object.assign((await import('/src/core/wekker.js')).wekker,{kan:()=>true,stand:async()=>'aan',vraag:async()=>'aan',plan:async()=>true,stil(){}});await (await import('/src/features/quiz/herinner.js')).herinner.zetMeedoen(true)`;
/** Een tabblad in een maat zetten, met de verzonnen films erin. naam = zo heet je. */
export async function klaarzetten(o, maat, taal = 'nl', naam = '') {
  const { A } = o, dag = new Date().toLocaleDateString('sv-SE'); await zetMaat(o, maat);
  // eerst ophalen wat er op het account staat: zonder dat zet de app geen backup terug
  await A.ev(`(await import('/src/core/settings.js')).setSetting?.('taal','${taal}');for(let i=0;i<200&&store.status().gebruiker!=='lokaal'&&!store.isVers();i++)await w(100);const r=await (await import('/src/features/dev/logic.js')).importBackup(${JSON.stringify(JSON.stringify(nepBibliotheek(dag)))});if(!r.ok)throw new Error(r.reden)${naam ? `;await store.prefs.set('profielnaam',${JSON.stringify(naam)})` : ''}`);
  await A.herlaad(); await new Promise(r => setTimeout(r, 1800)); if (naam) await A.ev(MELDINGEN);
}
/** Eén scherm openen. → false als dit alleen een tussenstap was (naam begint met -) */
export async function naarScherm({ A }, [naam, code]) { await A.ev(`${naam === 'filters' || naam.startsWith('-') ? '' : dicht};${code};return 1`); return !naam.startsWith('-') }
/** Wachten tot alles stilstaat (hooguit 4 s): geen beweging meer die ooit ophoudt, en alle plaatjes in beeld zijn er. Anders hangt een foto af van hoe druk de computer is. */
const STIL = `for(let i=0,goed=0;i<80&&goed<3;i++){await w(50);const druk=document.getAnimations().some(a=>a.playState==='running'&&a.effect?.getComputedTiming().endTime!==Infinity),leeg=[...document.images].some(p=>{const r=p.getBoundingClientRect();return r.width&&r.bottom>0&&r.top<innerHeight&&(!p.complete||(p.matches('.fi')&&!p.matches('.ok')))});goed=druk||leeg?0:goed+1}`;
export const stil = ({ A }) => A.ev(STIL);
export async function foto({ A }, soort = 'webp') {
  await A.ev(STIL);
  const { data } = await A.doe('Page.captureScreenshot', soort === 'webp' ? { format: 'webp', quality: 72 } : { format: 'png' });
  return Buffer.from(data, 'base64');
}
