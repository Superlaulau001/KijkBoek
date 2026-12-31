// De filmpagina en zijn menu (features/film) in een echte Chrome, met een echte vinger, muis of toetsenbord: brengt een tik op 'Gezien' de sterren in beeld,
// komt je cijfer op de ronde knop, en kom je overal weer terug waar je was?
// node tools/rooktest/film.mjs <url van een dev-server> [--alleen=<deel van de naam>] [--samen=<hoeveel tegelijk>]     duurt ongeveer een minuut. Exit 1 als een proef mislukt.
// Nagebootste Supabase en TMDB, met verzonnen films (nepfilms.mjs): er gaat niets naar buiten. 'Zonder account' kan alleen als de testserver een TMDB-sleutel heeft. Wat er precies bewaard wordt staat in test/film-menu.test.js.
import { startChrome, sleep } from './tabbladen-chrome.mjs';
import { klaarzetten, MATEN } from './breed-schermen.mjs';
import { gelijk, op, toets } from './plek.mjs';
import { idVan, nepBibliotheek } from './nepfilms.mjs';

const args = process.argv.slice(2), url = args.find(a => !a.startsWith('--')), optie = (n, anders) => (args.find(a => a.startsWith(`--${n}=`)) || '').split('=')[1] || anders;
if (!url) { console.log('Gebruik: node tools/rooktest/film.mjs http://localhost:5173/'); process.exit(1) }
const { opstelling, sluit } = await startChrome(url);
setTimeout(() => { console.log('\nTOTALE TIMEOUT (110 s), gestopt.'); sluit().then(() => process.exit(1)) }, 110e3).unref();

// nog niet gezien | één keer gezien, alleen een affiche | twee keer gezien, de laatste keer met een review
const NIEUW = idVan(184), EEN = idVan(23), TWEE = idVan(10), DAG = new Date().toLocaleDateString('sv-SE');
/** De dagen waarop je een film al zag, zoals de app ze schrijft: '5 september 2026', de laatste eerst. Ze hangen af van vandaag. */
const GEZIEN_OP = id => nepBibliotheek(DAG).films.find(f => f.id === id).logs.map(l => l.d).sort().reverse().map(d => new Date(d + 'T12:00:00Z').toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }));
/** Wacht tot de code hetzelfde teruggeeft als verwacht (hooguit 5 s). */
async function tot(t, wat, code, moet) { let nu; for (let i = 0; i < 100; i++) { nu = await t.ev(code); if (JSON.stringify(nu) === JSON.stringify(moet)) return; await sleep(50) } gelijk(wat, nu, moet) }
const STIL = `for(let i=0,goed=0;i<60&&goed<3;i++){await w(30);goed=document.getAnimations().some(a=>a.playState==='running'&&a.effect?.getComputedTiming().endTime!==Infinity)?0:goed+1}`;
/** Eén tik met een vinger (of een klik met de muis) midden op een knop, of op een ander punt ervan. Ligt er iets overheen, dan is dat een fout. */
async function tik(t, sel, fx = .5, fy = .5) {
  const [x, y, mis] = await t.ev(`const e=await tot(()=>$(${JSON.stringify(sel)}));${STIL}e.scrollIntoView({block:'nearest'});await w(40);const r=e.getBoundingClientRect(),x=r.left+r.width*${fx},y=r.top+r.height*${fy},o=document.elementFromPoint(x,y);return [x,y,o===e||e.contains(o)?'':(o?.id||o?.className||'niets')+'']`);
  if (mis) throw new Error(`${sel} is niet aan te raken: daar ligt ${mis}`);
  if (t.vinger) for (const type of ['touchStart', 'touchEnd']) await t.doe('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  else for (const type of ['mousePressed', 'mouseReleased']) await t.doe('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
}
const VAK = act => `#panel .fmvak[data-act="${act}"]`, GEZIEN = VAK('gezien');
/** Wat er in het menu staat: [zie je de sterren, het cijfer erboven, gezien, favoriet, kijklijst, de regel onder de sterren]. */
const MENU = `const m=$('#panel .fmenu');if(!m)return null;const s=$('#panel #srow'),r=s.getBoundingClientRect(),raak=x=>document.elementFromPoint(r.left+r.width*x,r.top+r.height/2)===s||s.contains(document.elementFromPoint(r.left+r.width*x,r.top+r.height/2));
  return [r.height>30&&[.1,.3,.5,.7,.9].every(raak),$('#panel #sval').textContent.replace('.',','),...['gezien','fav','watch'].map(a=>$('#panel .fmvak[data-act="'+a+'"]').getAttribute('aria-pressed')==='true'),m.classList.contains('gezien')?$('.fmster .fmzeg',m)?.textContent??m.querySelector('.fmster .fmzeg').textContent:'']`;
/** De ronde knop: [hoe het staat, het cijfer erop]. ACHTER = dezelfde knop terwijl het menu eroverheen ligt. */
const knopIn = vak => `const b=$('${vak} #fknop button');return b&&[b.className.replace('frond frond-',''),b.textContent.replace('.',',')]`, KNOP = knopIn('#panel'), ACHTER = knopIn('.achter');
const beurtenIn = vak => `return [...document.querySelectorAll('${vak} .ftijd li')].map(l=>[l.querySelector('.fdag').textContent,l.querySelector('.fster .vo')?.textContent.replace('.',',')||''])`, BEURTEN = beurtenIn('#panel'), ACHTERBEURTEN = beurtenIn('.achter');
const FILM = id => `return film(${id})`;
/** De pagina van een film, en het menu ervan. */
async function pagina(t, id) { await t.ev(`await tot(()=>!$('#intro'));await open(${id});await tot(()=>$('#panel #fknop button'))`); await sleep(250) }
async function menu(t, id) { if (id) await pagina(t, id); await tik(t, '#panel #fknop button'); await t.ev(`await tot(()=>$('#panel .fmenu'));${STIL}`) }
const klaar = async t => { await tik(t, '#panel .fmklaar'); await t.ev(`await tot(()=>!$('#panel .fmenu')&&$('#panel #fknop'));${STIL}`) };

const proeven = [], proef = (naam, waar, fn, { taal = 'nl', ...stand } = {}) => proeven.push({ naam, waar, fn, taal, stand });

for (const [waar, taal] of [['telefoon', 'nl'], ['telefoon', 'en'], ['telefoon-klein', 'nl'], ['laptop', 'nl']]) proef(`Gezien, dan de sterren, en je cijfer staat op de ronde knop (${waar}, ${taal})`, waar, async ({ A }) => {
  const nl = taal === 'nl', vandaag = nl ? 'Vandaag gezien, staat in je dagboek' : 'Watched today, it\'s in your diary';
  await pagina(A, NIEUW); gelijk('nog niets', await A.ev(KNOP), ['nieuw', '']); gelijk('geen kopje zonder kijkbeurten', await A.ev(`return $('#panel #fkb').innerHTML`), '');
  await menu(A); gelijk('het menu zonder sterren', (await A.ev(MENU)).slice(0, 5), [false, '', false, false, false]);
  const hoog = `return Math.round($('${GEZIEN}').getBoundingClientRect().top)`, was = await A.ev(hoog);
  await tik(A, GEZIEN); await A.ev(STIL); gelijk('de sterren zijn er', await A.ev(MENU), [true, '', true, false, false, vandaag]);
  gelijk('de knop bleef onder je vinger staan', Math.abs(await A.ev(hoog) - was) <= 1, true); gelijk('de ronde knop achter het menu doet meteen mee', await A.ev(ACHTER), ['gezien', '']); gelijk('in je dagboek', await A.ev(FILM(NIEUW)), { cijfer: null, kijklijst: false, fav: false, beurten: [[DAG, null, '']] });
  const melding = `const e=$('#toast');return e.classList.contains('show')?e.textContent:''`, mijlpaal = await A.ev(melding);   // deze film kan toevallig een mijlpaal zijn, zoals de 75e van het jaar
  await tik(A, '#panel #srow', .87); await tot(A, 'vier en een halve ster', FILM(NIEUW), { cijfer: 90, kijklijst: false, fav: false, beurten: [[DAG, 90, '']] });
  gelijk('groot boven de sterren', (await A.ev(MENU)).slice(0, 2), [true, '4,5']); gelijk('geen melding erbij', ['', mijlpaal].includes(await A.ev(melding)), true); await tot(A, 'en op de knop erachter', ACHTER, ['cijfer', '4,5']); await tot(A, 'en bij je kijkbeurten erachter', ACHTERBEURTEN, [[nl ? 'Vandaag' : 'Today', nl ? '4,5 sterren' : '4,5 stars']]);
  await klaar(A); gelijk('op de ronde knop', await A.ev(KNOP), ['cijfer', '4,5']); gelijk('bij je kijkbeurten', await A.ev(BEURTEN), [[nl ? 'Vandaag' : 'Today', nl ? '4,5 sterren' : '4,5 stars']]);
  await menu(A); gelijk('je cijfer staat er weer', await A.ev(MENU), [true, '4,5', true, false, false, vandaag]); await klaar(A); await op(A, '/film/' + NIEUW, 'film:' + NIEUW);
}, { taal });

/** Tellen hoe vaak de ronde knop van teken wisselt (ui/beweeg/teken.js): elk oud teken ligt er dan even als .bw-oud in. */
const TEL = `window.__oud=0;new MutationObserver(l=>l.forEach(m=>m.addedNodes.forEach(e=>{if(e.classList?.contains('bw-oud')&&e.closest('#fknop'))window.__oud++}))).observe($('#sheet'),{childList:true,subtree:true})`;
const GETELD = `await w(150);${STIL};const n=window.__oud;window.__oud=0;return [n,document.querySelectorAll('#fknop .bw-oud').length]`;
proef('De ronde knop wisselt meteen, en ligt het menu eroverheen dan zodra het weggaat', 'telefoon', async ({ A }) => {
  await menu(A, NIEUW); await A.ev(TEL); await tik(A, VAK('watch')); gelijk('op je kijklijst: meteen', await A.ev(GETELD), [1, 0]);
  await tik(A, GEZIEN); await A.ev(GETELD); await tik(A, '#panel #srow', .87); await tot(A, 'op de knop erachter', ACHTER, ['cijfer', '4,5']); gelijk('je cijfer: nog niets te zien', await A.ev(GETELD), [0, 0]);
  await tik(A, '#panel #srow', .5); await tot(A, 'toch een ander cijfer', `return film(${NIEUW}).cijfer!==90`, true); await A.ev(GETELD); await tik(A, '#panel .fmklaar'); gelijk('het menu gaat weg: één keer, van het vinkje naar je cijfer', await A.ev(GETELD), [1, 0]);
  await menu(A); await tik(A, '#panel #srow', .87); await A.ev(GETELD); await A.ev(`click('#tabs [data-tab="profiel"]');await tot(()=>$('#sheet').hidden)`); await pagina(A, idVan(185)); gelijk('intussen iets anders gaan doen: een andere film staat er gewoon', await A.ev(GETELD), [0, 0]);
});

proef('Vegen over de sterren geeft tienden, en omhoog vegen verandert niets', 'telefoon', async ({ A }) => {
  await menu(A, NIEUW); await tik(A, GEZIEN); await A.ev(STIL); const { left, top, width, height } = await A.ev(`return $('#panel #srow').getBoundingClientRect().toJSON()`), punt = (type, x, y) => A.doe('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const veeg = async (van, naar, dy = 0) => { await punt('touchStart', left + width * van, top + height / 2); for (let i = 1; i <= 8; i++) { await sleep(16); await punt('touchMove', left + width * (van + (naar - van) * i / 8), top + height / 2 + dy * i / 8) } await punt('touchEnd') };
  await veeg(.2, .62); await tot(A, 'drie komma een', `return film(${NIEUW}).cijfer`, 62); await veeg(.62, .62, 60); await sleep(500); gelijk('blijft staan', await A.ev(`return film(${NIEUW}).cijfer`), 62); gelijk('en het menu ook', await A.ev(`return !!$('#panel .fmenu')`), true);
});

proef('Nog een tik op Gezien haalt de kijkbeurt van net weg, en de film staat weer op je kijklijst', 'telefoon', async ({ A }) => {
  await menu(A, NIEUW); await tik(A, VAK('watch')); await tot(A, 'op je kijklijst', `return film(${NIEUW}).kijklijst`, true); await tik(A, GEZIEN); await A.ev(STIL);
  gelijk('van je kijklijst af', (await A.ev(MENU)).slice(0, 5), [true, '', true, false, false]); await sleep(700); await tik(A, GEZIEN); await A.ev(STIL);
  gelijk('weer zoals het was', (await A.ev(MENU)).slice(0, 5), [false, '', false, false, true]); gelijk('ook op de pagina erachter', await A.ev(`return $('.achter #fkb').innerHTML`), ''); await klaar(A); gelijk('op de ronde knop', await A.ev(KNOP), ['kijklijst', '']); gelijk('geen kijkbeurten', await A.ev(BEURTEN), []);
});

proef('Een film die al langer in je dagboek staat: eerst de vraag, en een cijfer geven is geen ja', 'telefoon', async ({ A }) => {
  await menu(A, EEN); gelijk('met je cijfer', await A.ev(MENU), [true, '2,5', true, false, false, `Gezien op ${GEZIEN_OP(EEN)[0]}`]); await tik(A, GEZIEN); await A.ev(STIL);
  const VRAAG = 'Tik nog een keer op Gezien om deze kijkbeurt te verwijderen'; gelijk('de vraag', (await A.ev(MENU))[5], VRAAG); gelijk('er is nog niets weg', (await A.ev(FILM(EEN))).beurten.length, 1);
  await tik(A, '#panel #srow', .75); await tot(A, 'een ander cijfer', `return film(${EEN}).cijfer`, 80); gelijk('de vraag is van de baan', (await A.ev(MENU))[5], `Gezien op ${GEZIEN_OP(EEN)[0]}`);
  await tik(A, GEZIEN); await sleep(800); await tik(A, GEZIEN); await A.ev(STIL); gelijk('nu wel weg', await A.ev(FILM(EEN)), null); gelijk('zonder sterren', (await A.ev(MENU)).slice(0, 3), [false, '4,0', false]);
  await klaar(A); gelijk('op de ronde knop', await A.ev(KNOP), ['nieuw', '']);
});

proef('Twee keer gezien: verwijderen doe je op de pagina. Vandaag weer gezien houdt je cijfer tot je opnieuw kiest', 'telefoon', async ({ A }) => {
  await menu(A, TWEE); await tik(A, GEZIEN); await A.ev(STIL); gelijk('uitleg', (await A.ev(MENU))[5], 'Je zag hem 2 keer. Verwijderen kan op de pagina, bij Jouw kijkbeurten.'); await sleep(800); await tik(A, GEZIEN); await sleep(300); gelijk('nog steeds twee', (await A.ev(FILM(TWEE))).beurten.length, 2);
  await tik(A, '#panel [data-act="weer"]'); await tot(A, 'drie', `return film(${TWEE}).beurten.length`, 3); await A.ev(STIL); gelijk('met je vorige cijfer', await A.ev(MENU), [true, '3,1', true, true, false, 'Vandaag gezien, staat in je dagboek']); gelijk('die rij is weg', await A.ev(`return !!$('#panel [data-act="weer"]')`), false);
  await tik(A, '#panel #srow', .97); await tot(A, 'vijf sterren', `return film(${TWEE}).cijfer`, 100); await klaar(A); gelijk('de oude kijkbeurten zijn nog hetzelfde', await A.ev(BEURTEN), [['Vandaag', '5,0 sterren'], [GEZIEN_OP(TWEE)[0], '3,1 sterren'], [GEZIEN_OP(TWEE)[1], '2,7 sterren']]);
});

for (const waar of ['telefoon', 'laptop']) proef(`Review: het menu gaat dicht en de invoer staat open in beeld (${waar})`, waar, async ({ A }) => {
  const TOP = `const p=$('#panel'),r=$('#panel .finvoer').getBoundingClientRect(),q=p.getBoundingClientRect();return [r.top>q.top+40&&r.top<q.top+q.height*.6,!!$('#panel .fmenu')]`;
  await menu(A, NIEUW); await tik(A, GEZIEN); await A.ev(STIL); await tik(A, '#panel #srow', .77); await tik(A, '#panel [data-act="menuReview"]'); await A.ev(`await tot(()=>$('#panel #rev'));await w(700)`); gelijk('in beeld', await A.ev(TOP), [true, false]);
  gelijk('met het cijfer van net', await A.ev(`return $('#panel #sval').textContent`), '4,0'); await tik(A, '#panel #rev'); await A.doe('Input.insertText', { text: 'Zo mooi' }); await tik(A, '#panel .fklaar .pri');
  await tot(A, 'bewaard, en maar één kijkbeurt', FILM(NIEUW), { cijfer: 80, kijklijst: false, fav: false, beurten: [[DAG, 80, 'Zo mooi']] });
  // nog niet gezien: een nieuwe kijkbeurt, die pas telt na Opslaan
  await menu(A, idVan(155)); await tik(A, '#panel [data-act="menuReview"]'); await A.ev(`await tot(()=>$('#panel #rev'));await w(700)`); gelijk('in beeld', await A.ev(TOP), [true, false]); gelijk('nog niets bewaard', await A.ev(FILM(idVan(155))), null); await tik(A, '#panel [data-act="save"]'); await tot(A, 'na Opslaan', `return film(${idVan(155)})?.beurten.length`, 1);
});

proef('Was je op de pagina een review aan het schrijven, dan blijft je tekst staan, wat je ook doet in het menu', 'telefoon', async ({ A }) => {
  const tekst = vak => `return $('${vak} #rev')?.value`; await menu(A, NIEUW); await tik(A, '#panel [data-act="menuReview"]'); await A.ev(`await tot(()=>$('#panel #rev'));await w(700)`); await tik(A, '#panel #rev'); await A.doe('Input.insertText', { text: 'Half af' });
  await menu(A); await tik(A, VAK('watch')); await tot(A, 'de knop erachter doet mee', ACHTER, ['kijklijst', '']); gelijk('je tekst staat er nog', await A.ev(tekst('.achter')), 'Half af');
  await tik(A, GEZIEN); await A.ev(STIL); gelijk('ook na Gezien', await A.ev(tekst('.achter')), 'Half af'); await klaar(A); gelijk('en als je terug bent', [await A.ev(tekst('#panel')), await A.ev(BEURTEN)], ['Half af', [['Vandaag', '']]]);
});

for (const waar of ['telefoon', 'laptop']) proef(`Een lijst of een vriend kiezen, en dan weer terug (${waar})`, waar, async ({ A }) => {
  const F = 'film:' + TWEE, M = F + ' filmMenu:' + TWEE, plek = '/film/' + TWEE; await menu(A, TWEE); await op(A, plek, M); gelijk('de pagina ligt eronder', await A.ev(`return !!$('.panel.achter #fbeeld img')`), true);
  await tik(A, '#panel [data-lpick]'); await op(A, plek, M + ' lpick:' + TWEE); await A.ev(`(await import('/src/core/sheets.js')).back()`); await op(A, plek, M); gelijk('het menu staat er weer', (await A.ev(MENU)).slice(0, 4), [true, '3,1', true, true]);
  await klaar(A); await op(A, plek, F); gelijk('de pagina is heel', await A.ev(`return [!!$('#panel #fbeeld img'),document.querySelectorAll('.panel').length]`), [true, 1]);
  await menu(A); await tik(A, '#panel [data-act="naarVriend"]'); await A.ev(`await tot(()=>$('#panel [data-act="chatDeelAnders"]'))`); await op(A, plek, F + ' chatKies'); await A.ev(`(await import('/src/core/sheets.js')).back()`); await op(A, plek, F); await sleep(400); gelijk('terug bij de film', [await A.ev(KNOP), await A.ev(`return [!!$('#panel .fmenu'),document.querySelectorAll('.panel').length]`)], [['cijfer', '3,1'], [false, 1]]);
});

proef('Delen gaat met je cijfer erin', 'telefoon', async ({ A }) => {
  await menu(A, TWEE); await A.ev(`window.__deel=[];Object.defineProperty(navigator,'share',{configurable:true,value:async o=>{__deel.push(o.text||(o.files||[]).map(f=>f.type).join())}});Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true})`);
  await tik(A, '#panel [data-act="share"]'); await tot(A, 'de tekst', 'return __deel', ['Ik gaf Baan vier (2025) 3,1 van de 5 sterren.']); await tik(A, '#panel [data-act="verhaal"]'); await A.ev(`await tot(()=>__deel.length===2,8000)`); gelijk('het plaatje', (await A.ev('return __deel[1]')).startsWith('image/'), true); gelijk('het menu blijft open', await A.ev(`return !!$('#panel .fmenu')`), true);
});

for (const waar of ['telefoon', 'laptop']) proef(`De kleine knop onderin komt als de grote uit beeld is, en opent hetzelfde menu (${waar})`, waar, async ({ A }) => {
  const DOK = `const k=$('#panel #fdok'),b=k.querySelector('button'),r=b.getBoundingClientRect(),q=$('#panel').getBoundingClientRect();return [k.classList.contains('aan'),getComputedStyle(b).visibility,Math.round(q.bottom-r.bottom)]`;
  await pagina(A, TWEE); gelijk('bovenaan niet', (await A.ev(DOK)).slice(0, 2), [false, 'hidden']); await A.ev(`$('#panel').scrollTop=520;await w(500)`); gelijk('16 van de rand', await A.ev(DOK), [true, 'visible', 16]);
  const was = await A.ev(`return $('#panel').scrollTop`); await tik(A, '#panel #fdok button'); await A.ev(`await tot(()=>$('#panel .fmenu'));${STIL}`); await tik(A, '#panel #srow', .55); await tot(A, 'cijfer', `return film(${TWEE}).cijfer`, 60); await klaar(A);
  gelijk('je bent nog op dezelfde plek', await A.ev(`return $('#panel').scrollTop`), was); gelijk('met je nieuwe cijfer', await A.ev(`return $('#panel #fdok').textContent`), '3,0'); gelijk('en hij is er nog', await A.ev(DOK), [true, 'visible', 16]);
  await A.ev(`$('#panel').scrollTop=0;await w(600)`); gelijk('boven gaat hij weg', (await A.ev(DOK)).slice(0, 2), [false, 'hidden']);
});

proef('Met het toetsenbord: menu open, Gezien, terug naar de sterren, en weer op de ronde knop', 'laptop', async ({ A }) => {
  const actief = `const a=document.activeElement;return a.id||a.dataset.act||a.tagName`, spatie = async () => { for (const type of ['keyDown', 'keyUp']) await A.doe('Input.dispatchKeyEvent', { type, key: ' ', code: 'Space', windowsVirtualKeyCode: 32, ...(type === 'keyDown' ? { text: ' ' } : {}) }) };
  await pagina(A, NIEUW); await toets(A, 'Tab'); await A.ev(`$('#panel #fknop button').focus()`); await spatie(); await A.ev(`await tot(()=>$('#panel .fmenu'));${STIL}`); await A.ev(`$('${GEZIEN}').focus()`); await spatie(); await A.ev(STIL); gelijk('de focus blijft op de knop', await A.ev(actief), 'gezien');
  gelijk('en je hoort wat er gebeurde', await A.ev(`return $('#panel #fmstem').textContent`), 'Vandaag gezien, staat in je dagboek. Hoeveel sterren?'); await A.doe('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, modifiers: 8 }); gelijk('ervoor staan de sterren', await A.ev(actief), 'srow');
  await toets(A, 'ArrowRight', 39); await tot(A, 'een halve ster', `return film(${NIEUW}).cijfer`, 10); gelijk('de vraag is beantwoord, ook voor VoiceOver', await A.ev(`return $('#panel #fmstem').textContent`), 'Vandaag gezien, staat in je dagboek'); await toets(A, 'Escape'); await A.ev(`await tot(()=>!$('#panel .fmenu'))`); gelijk('terug op de ronde knop', await A.ev(`return document.activeElement===$('#panel #fknop button')`), true);
});

proef('Zonder account: elke knop die iets van jou bewaart vraagt erom, en daarna staat het menu er weer', 'telefoon', async ({ A }) => {
  const plek = '/film/' + NIEUW; await A.ev(`await tot(()=>$('#poort [data-act="rondkijken"]'),12000);click('#poort [data-act="rondkijken"]');await tot(()=>$('#poort').hidden)`); await menu(A, NIEUW);
  gelijk('het staat er al bij', await A.ev(`return $('#panel .fmenu').textContent.includes('account')`), true); gelijk('geen vrienden', await A.ev(`return !!$('#panel [data-act="naarVriend"]')`), false);
  for (const sel of [GEZIEN, VAK('fav'), VAK('watch'), '#panel [data-act="menuReview"]', '#panel [data-lpick]']) { await tik(A, sel); await op(A, plek, `film:${NIEUW} filmMenu:${NIEUW} accountNodig`); await A.ev(`(await import('/src/core/sheets.js')).back()`); await op(A, plek, `film:${NIEUW} filmMenu:${NIEUW}`); await A.ev(STIL) }
  gelijk('niets bewaard', await A.ev(FILM(NIEUW)), null); await klaar(A); await op(A, plek, 'film:' + NIEUW);
}, { bezoeker: true });

proef('Een film die je zelf toevoegde: zonder foto of strook, en het menu doet het gewoon', 'telefoon', async ({ A }) => {
  const id = 1766000000001; await A.ev(`await store.films.put({key:'m${id}',id:${id},t:'Onze vakantie op Terschelling',custom:true,rating:null,watch:true,logs:[]})`); await pagina(A, id); gelijk('geen lege plekken', await A.ev(`return [$('#fbeeld').className,$('#fstrook').innerHTML,$('#fplot').innerHTML]`), ['zonder', '', '']);
  const [links, knop] = await A.ev(`const a=$('.fbalk .kn').getBoundingClientRect(),b=$('#fknop').getBoundingClientRect();return [a.right,b.left]`); if (knop < links + 20) throw new Error('de ronde knop raakt de terugknop'); await menu(A); gelijk('geen vriend', await A.ev(`return !!$('#panel [data-act="naarVriend"]')`), false); await klaar(A);
});

proef('Op een kleine telefoon en met grote letters past het menu, of je kunt het rollen', 'telefoon', async ({ A }) => {
  for (const [width, height, letters] of [[320, 568, 100], [375, 667, 100], [320, 568, 150], [390, 844, 200]]) {
    const wat = `${width} bij ${height}, letters ${letters}%`; await A.doe('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true, screenWidth: width, screenHeight: height }); await A.ev(`document.documentElement.style.fontSize='${letters}%'`);
    await menu(A, TWEE); const mis = await A.ev(`const p=$('#panel'),q=p.getBoundingClientRect(),uit=[];if(p.scrollWidth>p.clientWidth)uit.push('rolt opzij');for(const e of p.querySelectorAll('button:not(.vsluit)')){const r=e.getBoundingClientRect();if(!r.width)continue;if(r.left<q.left-1||r.right>q.right+1)uit.push('buiten beeld: '+e.textContent);if(e.scrollWidth>e.clientWidth+1)uit.push('past niet: '+e.textContent);if(r.height<43.5&&!e.matches('.grab'))uit.push('te laag: '+e.textContent+' '+r.height)}
      if(q.top<20)uit.push('te hoog');p.scrollTop=9999;await w(60);const k=$('#panel .fmklaar').getBoundingClientRect();if(k.bottom>q.bottom+1)uit.push('Klaar is niet te bereiken');p.scrollTop=0;return uit`); gelijk(wat, mis, []);
    if (width === 375 && await A.ev(`const p=$('#panel');return p.scrollHeight>p.clientHeight+1`)) throw new Error(wat + ': het menu past niet in één keer'); await klaar(A); gelijk(wat + ': de pagina rolt niet opzij', await A.ev(`const p=$('#panel');return Math.max(0,p.scrollWidth-p.clientWidth)`), 0); await A.ev(`(await import('/src/core/sheets.js')).closeSheet();await w(400)`);
  }
});

const alleen = optie('alleen', '').toLowerCase(), rij = proeven.filter(p => p.naam.toLowerCase().includes(alleen)), t0 = Date.now(); let mis = 0;
async function doe(p) {
  let o = null; const begin = Date.now();
  try {
    o = await opstelling({ een: true, films: true, ...(p.stand.bezoeker ? {} : { account: true }), ...p.stand }); o.A.vinger = MATEN[p.waar][2];
    if (p.stand.bezoeker) { await o.A.doe('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true, screenWidth: 390, screenHeight: 844 }); await o.A.doe('Emulation.setTouchEmulationEnabled', { enabled: true }) } else await klaarzetten(o, p.waar, p.taal);
    await p.fn(o); const f = o.A.fouten.filter(x => !/Sync mislukt|offline|Failed to fetch|AuthRetryable/i.test(x)); if (f.length) throw new Error('fouten in de console: ' + f.slice(0, 3).join(' | '));
    console.log(`goed    ${p.naam} (${((Date.now() - begin) / 1000).toFixed(1)} s)`);
  } catch (e) { mis++; console.log(`MIS     ${p.naam}\n        ${e.message}` + (o?.A.fouten.length ? `\n        console: ${o.A.fouten.slice(0, 3).join(' | ')}` : '')) }
  if (o) await o.weg();
}
await Promise.all(Array.from({ length: +optie('samen', 5) }, async () => { while (rij.length) await doe(rij.shift()) }));
console.log(`\n${mis ? mis + ' proef/proeven mis.' : 'alles goed'} (${Math.round((Date.now() - t0) / 1000)} s)`);
await sluit(); process.exit(mis ? 1 : 0);
