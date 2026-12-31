// Meer proeven van quizbeheer.mjs: sta je na elke tik en na alles wat vanzelf binnenkomt nog waar je was, en is wat er gezegd wordt ook te zien? Dat meet
// alleen een echte browser. Ze heten allemaal 'Plek: …', dus --alleen=plek draait precies deze.
import { quizWereld } from './quizbeheer-wereld.mjs';
import { KAART, kiesBeelden } from './quizbeheer-prijs.mjs';
import { act, even, midden, tel, tik, vul, weg, zie, zieAct } from './quizbeheer-proeven.mjs';

/** De boven- en onderkant van iets (px), of null. */
const plekVan = zoek => `(e=>{if(!e)return null;const r=e.getBoundingClientRect();return [Math.round(r.top),Math.round(r.bottom)]})($('${zoek}'))`;
/** Eén pixel telt niet als verspringen: van 409,3 naar 409,7 is niets te zien, maar het rondt wel anders af. Scheelt het meer, dan staat de echte plek in de fout. */
const opPlek = (nu, was) => (nu?.every((y, i) => Math.abs(y - was[i]) <= 1) ? was : nu);
/** Is dit in zijn geheel te zien: onder de kop die blijft staan, en boven de tabbalk of het toetsenbord? wat = waar het om gaat, als stukje code. */
const inBeeld = (zoek, wat = `$('${zoek}')`) => `(()=>{const e=${wat},p=$('#panel').getBoundingClientRect(),k=$('#panel .kopbalk');
  if(!e)return 'staat er niet';const r=e.getBoundingClientRect();
  const boven=p.top+(k?k.getBoundingClientRect().height:0),onder=Math.min(p.bottom,visualViewport.height);
  return r.top>=boven-1&&r.bottom<=onder+1?'te zien':JSON.stringify([r.top,r.bottom,boven,onder].map(Math.round))})()`;
const ONDERAAN = `$('#panel').scrollTop=99999;${even(200)}`, SCHUIF = `$('#panel').scrollTop`;
const VERVERS = `await (await import('/src/features/quizbeheer/doen.js')).ververs();${even(500)}`;
/** Een nagebootst toetsenbord van een iPhone, met de woorden erboven, zoals de website het meet (core/toetsenbord.js). Op de foto is het het grijze vlak. */
const metToetsenbord = (o, zoek) => o.A.ev(`const hoog=${o.maat === 'telefoon-klein' ? 260 : 336},d=document.createElement('div');$('${zoek}').focus();document.body.append(d);
  d.style.cssText='position:fixed;inset:auto 0 0;height:'+hoog+'px;background:#8a8f99;z-index:99999;pointer-events:none';
  Object.defineProperty(visualViewport,'height',{configurable:true,get:()=>innerHeight-hoog});visualViewport.dispatchEvent(new Event('resize'));${even(900)}`);
/** Een toets op het echte toetsenbord: → keydown en keyup in de pagina. */
async function toets(A, key, nr, meer = {}) {
  const doe = (type, extra) => A.doe('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: nr, ...extra });
  await doe('keyDown', meer); await doe('keyUp');
}
const enter = A => toets(A, 'Enter', 13, { text: '\r' }), escape = A => toets(A, 'Escape', 27), tab = A => toets(A, 'Tab', 9);
const STAPEL = `(await import('/src/core/sheets.js')).stapel().map(d=>d.k).join(' ')`;

/** → [{naam, fn, server}], zoals in quizbeheer-proeven.mjs. */
export function maakPlek({ kijk, gelijk, tot, taal }) {
  const proeven = [], proef = (naam, server, fn) => proeven.push({ naam: 'Plek: ' + naam, fn, server });
  /** Zoals Laurens er komt: Profiel, Instellingen, het beheer, de week. */
  async function week(o, q, wacht = '.kopbalk .konder') {
    await o.A.ev(`__kb.navigate('tab',{id:'profiel'});${even(400)}await sheet({k:'instelling',id:'beheer'});${zieAct('qbOpen')}${act('qbOpen')}${zie('.qbkop')}`);
    await o.A.ev(`(await import('/src/features/quizbeheer/week-actions.js')).openWeek('quizWeek','${q.id}');${zie(wacht)}${even(700)}`);
  }
  /** Zie je dit, en is het niet toevallig dat je het ziet: ook na een tik onderaan het scherm. */
  const zieJe = async (o, wat, zoek) => gelijk(wat, await o.A.ev(`return ${inBeeld(zoek)}`), 'te zien');

  proef('een klein venster wegvegen', () => quizWereld('2027-01-20', '21:15'), async o => {
    const { A } = o, q = o.wereld.makers.deze; await week(o, q, '[data-qb-nakijk]');
    for (const zoek of [`[data-qb-nakijk="${q.id}/7"]`, `[data-qb-speler]`, '[data-qb-tijd]']) {
      await A.ev(midden(zoek)); const y = await A.ev('return ' + SCHUIF);
      await A.ev(tik(zoek) + even(700)); gelijk('het venster is open', (await A.ev('return ' + STAPEL)).split(' ').length, 4);
      await A.ev(`$('.scrim').click();${even(700)}`);
      gelijk('na wegvegen: ' + zoek, await A.ev(`return [${STAPEL},${SCHUIF}]`), ['instelling quizBeheer quizWeek', y]);
    }
    await kijk(o, 'plek-weggeveegd');
  });
  for (const [naam, server] of [
    ['een week overslaan', () => quizWereld('2027-01-16', '10:00', { films: 3, vragen: 0 })],
    ['afzeggen', () => quizWereld('2027-01-17', '15:10', { vragen: 13, aantal: 9 })], ['ongeldig verklaren', () => quizWereld('2027-01-20', '21:15')]
  ]) proef(naam + ', en dan lukt het niet', server, async o => {
    const { A } = o, s = o.wereld.makers; await week(o, s.deze); await A.ev(ONDERAAN + act('qbAf') + even(700)); await zieJe(o, 'de uitleg', '[data-uitleg]');
    await zieJe(o, 'de knop', '[data-act="qbAf"]'); await kijk(o, 'plek-uitleg-' + naam.split(' ')[0]);
    s.stuk = () => 'voor'; await A.ev(act('qbAf') + zie('[data-fout]') + even(500)); await zieJe(o, 'de fout', '[data-fout]');
    await kijk(o, 'plek-fout-' + naam.split(' ')[0]);
  });
  proef('er komt een bericht binnen terwijl je leest of typt', () => quizWereld('2027-01-15', '10:00', { vorige: 'ingevuld' }), async o => {
    const { A } = o, s = o.wereld.makers; await week(o, s.vorige, '.ginvoer'); const lees = '.gb';
    await A.ev(midden(lees)); const y = await A.ev('return ' + plekVan(lees)); s.schrijf(s.vorige, 'Hoi! Mag het ook een dag later?');
    await A.ev(VERVERS); gelijk('wat je las', opPlek(await A.ev('return ' + plekVan(lees)), y), y); await kijk(o, 'plek-bericht');
    await A.ev(midden('.ginvoer') + vul('.ginvoer textarea', 'Ja hoor, za') + even(100)); const veld = await A.ev('return ' + plekVan('.ginvoer textarea'));
    s.schrijf(s.vorige, 'O wacht, zondag kan ook!'); await A.ev(VERVERS);
    const [nuVeld, ...typt] = await A.ev(`const v=$('.ginvoer textarea');return [${plekVan('.ginvoer textarea')},v.value,document.activeElement===v]`);
    gelijk('je typt door', [opPlek(nuVeld, veld), ...typt], [veld, 'Ja hoor, za', true]);
    // Enter verstuurt, en je staat nog in het veld
    await A.ev(vul('.ginvoer textarea', 'Ja hoor, zaterdag kan ook.')); await enter(A);
    await tot(A, 'verstuurd', `return document.querySelectorAll('.gb.jij').length`, 2); await A.ev(even(400));
    gelijk('nog in het veld', await A.ev(`const v=$('.ginvoer textarea');return [v.value,document.activeElement===v]`), ['', true]);
    await zieJe(o, 'het veld', '.ginvoer textarea');
    gelijk('op de server', s.huidige(s.vorige).berichten.at(-1).tekst, 'Ja hoor, zaterdag kan ook.'); await kijk(o, 'plek-verstuurd');
  });
  proef('de kaartjes komen binnen', () => quizWereld('2027-01-16', '10:00', { vorige: 'gestuurd' }), async o => {
    const { A } = o, s = o.wereld.makers; s.schrijf(s.vorige, 'Dank je wel! Moet ik de code nog uitprinten, of kan het gewoon met mijn telefoon?');
    s.plaat = { type: 'image/png', body: await A.ev(`const n=0;${KAART}return btoa([...new Uint8Array(await b.arrayBuffer())].map(x=>String.fromCharCode(x)).join(''))`) };
    // dat ene verzoek laten we wachten
    await A.ev(`const echt=window.fetch;window.fetch=(u,...r)=>/kaartjes/.test(String(u?.url||u))?new Promise(k=>{window.los=()=>k(echt(u,...r))}):echt(u,...r)`);
    await week(o, s.vorige, '.ginvoer'); await kijk(o, 'plek-kaartjes-laden'); await A.ev(midden('.gb:last-child'));
    const y = await A.ev('return ' + plekVan('.gb:last-child'));
    await A.ev(`window.los();${zie('.qbbeelden img')}${even(400)}`); gelijk('het bericht', opPlek(await A.ev('return ' + plekVan('.gb:last-child')), y), y);
    await kijk(o, 'plek-kaartjes-er');
  });

  const ingevuld = () => quizWereld('2027-01-15', '10:00', { vorige: 'ingevuld' });
  proef('een schermafbeelding die niet opengaat', ingevuld, async o => {
    const { A } = o; await week(o, o.wereld.makers.vorige, '#qb-beeld'); await A.ev(midden('label:has(#qb-beeld)'));
    await A.ev(kiesBeelden(1, `dt.items.add(new File(['x'],'kapot.png',{type:'image/png'}));`) + zie('[data-fout]') + even(500));
    await zieJe(o, 'waarom', '[data-fout]'); await kijk(o, 'plek-kapot-plaatje');
    gelijk('dat staat ook in de console', A.fouten.splice(0).filter(f => !f.includes('Kaartje openen mislukt')), []);
  });
  proef('kaartjes kiezen, weghalen en sturen met de toetsen', ingevuld, async o => {
    const { A } = o, s = o.wereld.makers, waar = wat => `const a=document.activeElement;return a.matches(${JSON.stringify(wat)})?${inBeeld('', 'a')}:a.outerHTML.slice(0,90)`;
    const op = (naam, wat) => tot(A, naam, waar(wat), 'te zien'), klik = async wat => { await A.ev(`$('${wat}').focus()`); await enter(A); await A.ev(even(500)) };
    const STUUR = '[data-act="qbStuurBeelden"]', WEG = n => `[data-qb-beeld-weg="${n}"]`;
    // vlak na het kiezen komt er iets binnen: het venster rolt dan net naar 'Stuur', en opnieuw tekenen zette dat stil
    const STOOR = `{const p=$('#panel'),rol=p.scrollTo,{refreshSheet}=await import('/src/core/sheets.js');p.scrollTo=function(o){delete p.scrollTo;rol.call(p,o);setTimeout(refreshSheet,120)}}`;
    await week(o, s.vorige, '#qb-beeld'); await A.ev(STOOR + midden('label:has(#qb-beeld)') + `$('#qb-beeld').focus();` + kiesBeelden(3)); await op('gekozen: op Stuur', STUUR);
    await klik(WEG(1)); await op('de tweede van drie weg', WEG(1)); await enter(A); await A.ev(even(500)); await op('en nog een weg', STUUR);
    await klik(WEG(0)); await op('niets meer over', '#qb-beeld'); await A.ev(kiesBeelden(1)); await op('opnieuw gekozen', STUUR);
    await enter(A); await A.ev(even(700)); await op('de vraag', STUUR); await enter(A); await A.ev(zieAct('qbAndere') + even(900)); await op('verstuurd', '#panel button');
    gelijk('één kaartje', s.huidige(s.vorige).beelden.length, 1); await kijk(o, 'plek-toetsen-kaartjes');
  });
  proef('na het versturen sta je nog in het veld, en de winnaar schrijft terug', () => quizWereld('2027-01-15', '10:00', { vorige: 'schreef' }), async o => {
    const { A } = o, s = o.wereld.makers, VELD = '.ginvoer textarea', TOP = 'Top! Doe dan maar half negen.'; await week(o, s.vorige, VELD);
    await A.ev(midden('.ginvoer') + `$('${VELD}').focus();` + vul(VELD, 'Ja hoor, zaterdag kan ook.')); await enter(A); await A.ev(tel('.gb.jij', '===2') + even(500));
    s.schrijf(s.vorige, TOP); await A.ev(VERVERS); gelijk('het staat er meteen', await A.ev(`return [...document.querySelectorAll('.gbub')].at(-1).textContent`), TOP);
    gelijk('en je kunt doortypen', await A.ev(`return document.activeElement===$('${VELD}')`), true); await zieJe(o, 'het veld', VELD); await kijk(o, 'plek-teruggeschreven');
  });

  // ---------- een vraag bewerken ----------
  proef('de laptop verandert de vraag die je open hebt', () => quizWereld('2027-01-18', '10:00'), async o => {
    const { A } = o, q = o.wereld.makers.deze, VELD = '#qb-a1', nieuw = { vraag: 'Van de laptop?', antwoorden: ['Anna', 'Bob', 'Carla', 'Dirk'], goed: 3 };
    await week(o, q); await A.ev(`(await import('/src/core/sheets.js')).show({k:'qbVraag',id:'${q.id}',i:3});${zie(VELD)}${even(700)}${midden(VELD)}
      const v=$('${VELD}');v.focus();v.setSelectionRange(99,99);${even(200)}`);
    const y = await A.ev('return ' + plekVan(VELD)), was = q.vragen[3]; q.vragen[3] = { ...was, ...nieuw }; await A.ev(VERVERS);
    gelijk('dan staat die er, en je staat nog in het veld', await A.ev(`return [$('#qb-vraag').value,$('${VELD}').value,document.activeElement.id]`), [nieuw.vraag, 'Bob', 'qb-a1']);
    gelijk('op dezelfde plek', opPlek(await A.ev('return ' + plekVan(VELD)), y), y); await A.doe('Input.insertText', { text: 'by' });
    await tot(A, 'bewaard', `return $('#qb-staat').textContent`, taal === 'en' ? 'Saved.' : 'Bewaard.'); await kijk(o, 'plek-van-de-laptop');
    const nu = q.vragen[3]; gelijk('geen mengsel van de twee', [nu.vraag, ...nu.antwoorden, nu.goed, nu.film_id], [nieuw.vraag, 'Anna', 'Bobby', 'Carla', 'Dirk', 3, was.film_id]);
    q.vragen[3] = { ...nu, antwoorden: [...nieuw.antwoorden] }; await A.ev(VERVERS);   // de html is dan weer gelijk aan die van het openen
    gelijk('zet de laptop jouw letters terug, dan staan ze ook niet meer in het veld', await A.ev(`return [$('${VELD}').value,document.activeElement.id]`), ['Bob', 'qb-a1']);
  });

  // ---------- films kiezen en uitsluiten ----------
  const films = async o => { await week(o, o.wereld.makers.deze); await o.A.ev(tik('[data-qb-films]') + zie('.qbfilms button') + even(700)) };
  const vinger = o => o.maat !== 'laptop', zaterdag = n => () => quizWereld('2027-01-16', '10:00', { films: n, vragen: 0 });
  proef('films zoeken met het toetsenbord open', zaterdag(3), async o => {
    const { A } = o, s = o.wereld.makers, VELD = '#qb-zoek', EERSTE = '.qbzoek button'; if (!vinger(o)) return; await films(o); await metToetsenbord(o, VELD);
    await zieJe(o, 'het zoekveld', VELD); const y = await A.ev('return ' + plekVan(VELD)); await kijk(o, 'plek-zoekveld');
    await A.ev(vul(VELD, 'perron') + zie(EERSTE) + even(400)); await zieJe(o, 'wat je vindt', EERSTE); await kijk(o, 'plek-gevonden');
    await A.ev(tik(EERSTE) + even(600)); gelijk('gekozen', [opPlek(await A.ev('return ' + plekVan(VELD)), y), s.deze.films.length], [y, 4]);
    await A.ev(vul(VELD, 'xqzw') + zie('#qb-keuze .nleeg') + even(400)); gelijk('ook als er niets is', opPlek(await A.ev('return ' + plekVan(VELD)), y), y);
    await enter(A); await A.ev(even(300)); gelijk('Zoek doet het toetsenbord dicht', await A.ev('return document.activeElement===document.body'), true);
  });
  proef('een negende film en een fout, onderaan de lijst', zaterdag(6), async o => {
    const { A } = o, s = o.wereld.makers, REGEL = `return ${inBeeld('#qb-filmstand')}`; await films(o);
    const zegt = (nl, en) => tot(A, 'de melding', `return $('#toast').matches('.show')&&$('#toast').textContent.startsWith('${taal === 'en' ? en : nl}')`, true);
    await A.ev(`for(const b of [...document.querySelectorAll('.qbfilms button:not(.on)')].slice(0,2)){b.click();${even(300)}}`);
    const kies = welke => A.ev(`$('.qbfilms button:nth-of-type(8)').scrollIntoView({block:'center'});${even(200)}${tik(`.qbfilms button${welke}:nth-of-type(n+5)`)}${even(400)}`);
    await kies(':not(.on)'); gelijk('de regel is uit beeld', await A.ev(REGEL) !== 'te zien', true);
    await zegt('Acht is het maximum.', 'Eight is the maximum.');
    gelijk('nog acht', s.deze.films.length, 8); await A.ev(even(3200)); s.stuk = () => 'voor'; await A.ev(`$('.qbfilms button.on').click();${even(300)}`);
    await zegt('De server reageert niet.', 'The server is not responding.');
  });
  proef('films weghalen met Enter', zaterdag(3), async o => {
    const { A } = o, waar = `return document.activeElement.closest('#qb-vakken')?document.activeElement.dataset.qbFilm:document.activeElement.tagName`;
    await films(o);
    const [, twee, drie] = o.wereld.makers.deze.films.map(String); await A.ev(`$('#qb-vakken button').focus()`); await enter(A); await A.ev(even(600));
    gelijk('op de volgende', await A.ev(waar), twee);
    await enter(A); await A.ev(even(600)); gelijk('en de laatste', await A.ev(waar), drie); await enter(A); await A.ev(even(600));
    gelijk('dan bij de bekende films', [await A.ev(`return !!document.activeElement.closest('#qb-keuze')`), o.wereld.makers.deze.films.length], [true, 0]);
  });
  proef('een speler uitsluiten met het toetsenbord open', () => quizWereld('2027-01-20', '21:15'), async o => {
    const { A } = o; if (!vinger(o)) return; await week(o, o.wereld.makers.deze, '[data-qb-speler]');
    await A.ev(tik('[data-qb-speler]') + even(700) + act('qbUitsluiten') + zie('#qb-reden'));
    await metToetsenbord(o, '#qb-reden'); await A.ev(act('qbUitsluiten') + zie('#panel .poort-fout') + even(300)); await kijk(o, 'plek-reden-leeg');
    await A.ev(vul('#qb-reden', 'Je speelde met twee accounts.') + weg('#panel .poort-fout') + even(300)); await kijk(o, 'plek-uitsluiten');
    for (const zoek of ['#panel h3', '#qb-reden', '#qb-reden + .small', '[data-act="qbUitsluiten"]']) await zieJe(o, zoek, zoek);
  });
  // Enter op een speler, uitsluiten, Escape: dan sta je bij wie er nu op die plek staat. Dus niet bij de speler zelf, want die staat onderaan of is uit de lijst
  const RIJEN = `[...document.querySelectorAll('#panel [data-qb-speler]')]`, spelers = A => A.ev(`return ${RIJEN}.map(e=>e.dataset.qbSpeler.split('/')[1])`);
  const HIER = `document.activeElement.dataset.qbSpeler?.split('/')[1]||document.activeElement.tagName`;
  async function metToetsen(o, wat, nr, uitsluiten = true) {
    const { A } = o, was = await spelers(A), plek = nr < 0 ? was.length + nr : nr;
    await A.ev(`${RIJEN}[${plek}].focus();${even(200)}`); await enter(A); await A.ev(zie('#panel h3') + even(700));
    if (uitsluiten) {
      await A.ev(`$('[data-act="qbUitsluiten"]').focus()`); await enter(A); await A.ev(zie('#qb-reden') + vul('#qb-reden', 'Je speelde met twee accounts.'));
      await tab(A); await enter(A); await A.ev(zieAct('qbTerugzetten') + even(300));
    }
    await escape(A); await A.ev(even(800)); const nu = await spelers(A), hier = () => A.ev('return ' + HIER);
    gelijk(wat + ': er staat een ander', nu[plek] !== was[plek], uitsluiten); gelijk(wat, await hier(), nu[plek]);
    gelijk(wat + ': te zien', await A.ev('return ' + inBeeld('', 'document.activeElement')), 'te zien');
    await tab(A); if (nu[plek + 1]) gelijk(wat + ': Tab gaat door', await hier(), nu[plek + 1]);
  }
  proef('een speler uitsluiten met de toetsen, terwijl je nakijkt', () => quizWereld('2027-01-20', '21:15'), async o => {
    await week(o, o.wereld.makers.deze, '[data-qb-speler]'); await metToetsen(o, 'alleen gekeken', 4, false);
    await metToetsen(o, 'de derde', 2); await metToetsen(o, 'de laatste die er staat', -1); await kijk(o, 'plek-toetsen');
    await o.A.ev(tik('[data-qb-spelers]') + tel('#panel [data-qb-speler]', '>10') + even(700));
    await metToetsen(o, 'in de lijst met iedereen', 11); await kijk(o, 'plek-toetsen-iedereen');
  });
  proef('de winnaar uitsluiten met de toetsen', () => quizWereld('2027-01-21', '12:20'), async o => {
    await week(o, o.wereld.makers.deze, '[data-qb-speler]'); await metToetsen(o, 'de winnaar', 0); await kijk(o, 'plek-toetsen-winnaar');
    await metToetsen(o, 'de vierde', 3);
  });
  return proeven;
}
