// Zoeken naar films, vrienden of makers (features/zoeken: waar.js, veld.js, vrienden-screen.js en makers-screen.js) in een echte Chrome, met een echte vinger, muis of
// toetsenbord: schuift het zoekveld omhoog en terug zonder dat er iets verspringt, blijft je zoekwoord staan als je van knop wisselt, en vind je mensen en studio's?
// node tools/rooktest/zoeken.mjs <url van een dev-server> [--alleen=<deel van de naam>] [--samen=<hoeveel tegelijk>]     duurt ongeveer een halve minuut. Exit 1 als een proef mislukt.
// Nagebootste Supabase en TMDB, met verzonnen films en mensen: er gaat niets naar buiten. 'Echt' = met de vlag vrienden aan (webkit/nepvrienden.js); de rest is het voorbeeld.
// 'Zonder account' kan alleen als de testserver een TMDB-sleutel heeft (een verzonnen mag ook).
import { readFileSync } from 'node:fs';
import { startChrome, sleep } from './tabbladen-chrome.mjs';
import { klaarzetten, zetMaat } from './breed-schermen.mjs';
import { gelijk } from './plek.mjs';

const args = process.argv.slice(2), url = args.find(a => !a.startsWith('--')), optie = (n, anders) => (args.find(a => a.startsWith(`--${n}=`)) || '').split('=')[1] || anders;
if (!url) { console.log('Gebruik: node tools/rooktest/zoeken.mjs http://localhost:5173/'); process.exit(1) }
const { opstelling, sluit } = await startChrome(url);
setTimeout(() => { console.log('\nTOTALE TIMEOUT (110 s), gestopt.'); sluit().then(() => process.exit(1)) }, 110e3).unref();

/** Wacht tot de code hetzelfde teruggeeft als verwacht (hooguit 5 s). */
async function tot(t, wat, code, moet) { let nu; for (let i = 0; i < 100; i++) { nu = await t.ev(code); if (JSON.stringify(nu) === JSON.stringify(moet)) return; await sleep(50) } gelijk(wat, nu, moet) }
const STIL = `for(let i=0,goed=0;i<60&&goed<3;i++){await w(30);goed=document.getAnimations().some(a=>a.playState==='running'&&a.effect?.getComputedTiming().endTime!==Infinity)?0:goed+1}`;
/** Eén tik met een vinger (of een klik met de muis) midden op een knop. Ligt er iets overheen, dan is dat een fout. Tekende de app intussen opnieuw, dan de nieuwe knop. */
async function tik(t, sel) {
  const [x, y, mis] = await t.ev(`let e=await tot(()=>$(${JSON.stringify(sel)}));${STIL}e=$(${JSON.stringify(sel)})||e;e.scrollIntoView({block:'nearest'});await w(40);e=$(${JSON.stringify(sel)})||e;const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,o=document.elementFromPoint(x,y);return [x,y,o===e||e.contains(o)?'':(o?.id||o?.className||'niets')+'']`);
  if (mis) throw new Error(`${sel} is niet aan te raken: daar ligt ${mis}`);
  if (t.vinger) await t.doe('Input.synthesizeTapGesture', { x: Math.round(x), y: Math.round(y) });
  else for (const type of ['mousePressed', 'mouseReleased']) await t.doe('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
}
/** Vegen met één vinger, in stapjes. */
async function veeg(t, [x, y], dy) {
  const punt = (type, b) => t.doe('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: b }] });
  await punt('touchStart', y); for (let i = 1; i <= 8; i++) { await sleep(16); await punt('touchMove', y + dy * i / 8) } await punt('touchEnd');
}
/** Typen op de plek waar je bent, zoals het toetsenbord dat doet. */
const typ = (t, tekst) => t.doe('Input.insertText', { text: tekst });
const naarTab = (t, id) => tik(t, `#tabs [data-tab="${id}"]`), knop = w => `.zwaar [data-zoek-in="${w}"]`;

/** Het veld: [wat er in staat als het leeg is, de knoppen eronder (* = gekozen), wat je typte, ben je aan het typen]. */
const VELD = `const q=$('#q'),r=$('.zwaar');return [q.placeholder,r.checkVisibility({visibilityProperty:true})?[...r.children].map(b=>b.textContent+(b.getAttribute('aria-selected')==='true'?'*':'')).join(' '):'',q.value,document.activeElement===q]`;
/** Wie er staan, onder welke kop, en met welke knop: ['Je vrienden: Milan', 'Andere mensen: Omar (Vraag)']. */
const MENSEN = `const uit=[];let kop='';for(const e of document.querySelectorAll('#res .skop,#res .nlijst li,#res .vverzoek')){if(e.matches('.skop')){kop=e.querySelector('h2').textContent;continue}const k=e.querySelector('.ndoe');uit.push((e.matches('.vverzoek')?'':kop+': ')+e.querySelector('b').textContent+(k?' ('+k.textContent+')':''))}return uit`;
/** Wat je op iemands profiel kunt doen. */
const PROFIEL = `return $('#panel .srelatie')?.innerText.replace(/\\s+/g,' ').trim()||''`;
/** Het internet valt weg, of is er weer (webkit/nepserver.js). */
const NET = aan => `__meet.offline=${!aan};window.dispatchEvent(new Event('${aan ? 'online' : 'offline'}'))`;
const FILMS = `return document.querySelectorAll('#res .zrij[data-open]').length>0`, OPEN = `return document.querySelectorAll('#res .kvak').length`;
const M = 'Regisseurs, acteurs of studios', LEEG = ['Film, vriend of maker', '', '', false], films = (q = '', aan = true) => ['Filmtitel', `Films* Vrienden ${M}`, q, aan], BEZIG = films(), wie = (q = '', aan = true) => ['Gebruikersnaam', `Films Vrienden* ${M}`, q, aan], wat = (q = '', aan = true) => ['Naam of studio', `Films Vrienden ${M}*`, q, aan];
/** Zoeken, met Vrienden gekozen. */
async function vrienden(t, q = '') { await naarTab(t, 'browse'); await tik(t, '#q'); await tik(t, knop('vrienden')); if (q) await typ(t, q); await tot(t, 'Vrienden gekozen', VELD, wie(q)) }

const proeven = [], proef = (naam, waar, fn, { taal = 'nl', echt = null, ...stand } = {}) => proeven.push({ naam, waar, fn, taal, echt, stand });

for (const waar of ['telefoon', 'laptop']) proef(`De knoppen komen bij je eerste tik, met Films aan, en gaan weg als je het veld leeg verlaat (${waar})`, waar, async ({ A }) => {
  await naarTab(A, 'browse'); await tot(A, 'voor je tikt', VELD, LEEG); gelijk('de knop met filters', await A.ev(`return $('.filterknop').checkVisibility()`), true);
  await tik(A, '#q'); await tot(A, 'getikt', VELD, BEZIG); const n = await A.ev(OPEN); gelijk('de open pagina blijft staan', n > 0, true);
  if (A.vinger) await veeg(A, [200, 500], -160); else await tik(A, '#res .skop h2');
  await tot(A, 'weer weg', VELD, LEEG); gelijk('en de pagina staat er nog', await A.ev(OPEN), n);
  await tik(A, '#q'); await typ(A, 'e'); await tot(A, 'met een zoekwoord', VELD, films('e')); await tot(A, 'films', FILMS, true);
  if (A.vinger) await veeg(A, [200, 500], -160); else await A.ev(`$('#q').blur()`); await sleep(500); gelijk('getypt: de knoppen blijven', await A.ev(VELD), films('e', false));
  await tik(A, '.zkop .clear'); await tot(A, 'gewist', VELD, BEZIG);
});

for (const waar of ['telefoon', 'laptop']) proef(`Het veld schuift omhoog en weer terug, en er verspringt niets, ook niet als je al gerold was (${waar})`, waar, async ({ A }) => {
  await naarTab(A, 'browse'); await tot(A, 'open pagina', VELD, LEEG); await A.ev(`$('#scroller').scrollTop=430;await w(200)`);
  // elk beeldje: waar houdt de kop op, waar staat de pagina eronder (zonder het rollen), en waar staat het veld? En wat loopt er dan? Transform en opacity tekent de grafische
  // chip zelf, als er geen wachttijd voor staat. Al het andere rekent de app per beeldje uit, en dat hapert op een iPhone zodra het toetsenbord komt
  const kijk = `const r=s=>$(s).getBoundingClientRect(),sc=$('#scroller');window.__p=[];window.__l={};(function kijk(){__p.push([Math.round(r('.zkop').bottom),Math.round(r('#res').top+sc.scrollTop),Math.round(r('.zveld').top),Math.round(r('.zeind').right)]);for(const a of document.getAnimations())if(a.transitionProperty&&a.transitionProperty!=='visibility'&&a.effect.target.closest('.zkop')){const t=a.effect.getTiming();__l[a.transitionProperty+(t.delay?' met wachttijd':'')+(t.duration>200?' te lang':'')]=1}if(__p.length<240)requestAnimationFrame(kijk)})()`;
  const LOOPT = `return Object.keys(__l).sort()`, SOEPEL = ['opacity', 'transform'], stil = p => [...new Set(p.map(x => x[0] + '/' + x[1]))].length, loopt = (p, i) => new Set(p.map(x => x[i])).size > 4;
  await A.ev(kijk); await tik(A, '#q'); await tot(A, 'getikt', VELD, BEZIG); await A.ev(STIL); let p = await A.ev(`return __p`); const [rust, op] = [p[0], p.at(-1)];
  gelijk('de kop en de pagina staan stil bij het openen', stil(p), 1); gelijk('en er loopt alleen wat soepel kan', await A.ev(LOOPT), SOEPEL); gelijk('het veld schuift omhoog en wordt smaller, in kleine stapjes', [op[2] < rust[2] - 30, op[3] < rust[3] - 50, loopt(p, 2), loopt(p, 3)], [true, true, true, true]);
  gelijk('de knoppen staan onder het veld, in de kop', await A.ev(`const v=$('.search').getBoundingClientRect(),k=$('.zkop').getBoundingClientRect();return [...document.querySelectorAll('.zwaar span')].every(e=>{const r=e.getBoundingClientRect();return r.top>v.bottom&&r.bottom<k.bottom})`), true);
  await A.ev(kijk); if (A.vinger) await veeg(A, [200, 600], -120); else await A.ev(`$('#q').blur()`); await tot(A, 'terug', VELD, LEEG); await A.ev(STIL); p = await A.ev(`return __p`);
  gelijk('en bij het sluiten', [stil(p), p.at(-1)[2], p.at(-1)[3]], [1, rust[2], rust[3]]); gelijk('ook dan alleen wat soepel kan', await A.ev(LOOPT), SOEPEL);
});

proef('Het veld schuift samen met het toetsenbord, en je ziet meteen dat je tik aankwam', 'telefoon', async ({ A }) => {
  // het veld wacht op het seintje dat het toetsenbord beweegt (visualViewport); komt dat niet, dan vertrekt het vanzelf (veld.js). In de app staat de blauwe rand er al voor het toetsenbord
  const orde = `const o=__o.splice(0);return o`, app = aan => A.ev(aan ? `window.Capacitor={isNativePlatform:()=>true}` : `delete window.Capacitor`);
  await naarTab(A, 'browse'); await tot(A, 'open pagina', VELD, LEEG);
  await A.ev(`window.__o=[];document.addEventListener('transitionstart',e=>{if(e.target.matches('.zveld')&&e.propertyName==='transform')__o.push('schuift'+(getComputedStyle(document.querySelector('.zvlak')).boxShadow==='none'?'':' met rand'))});for(const n of ['focusin','focusout'])document.addEventListener(n,e=>{if(e.target.id==='q')__o.push(n==='focusin'?'komt':'gaat')})`);
  await app(true); await tik(A, '#q'); await tot(A, 'in de app, zonder seintje: open', VELD, BEZIG); await A.ev(STIL); gelijk('eerst het toetsenbord vragen, dan schuiven', await A.ev(orde), ['komt', 'schuift met rand']); await typ(A, 'e'); await tot(A, 'je kunt typen', VELD, films('e')); await tik(A, '#q'); gelijk('nog een tik in het veld', await A.ev(VELD), films('e'));
  await tik(A, '.zstop'); await tot(A, 'in de app: dicht', VELD, LEEG); await A.ev(STIL); gelijk('ook bij het sluiten', await A.ev(orde), ['gaat', 'schuift']);
  const NU = `const q=$('#q'),k=$('.zkop'),nu=()=>[k.classList.contains('typt'),document.activeElement===q,k.classList.contains('open')],vlot=async open=>{visualViewport.dispatchEvent(new Event('resize'));let n=0;while(nu()[2]!==open&&n<30){n++;await new Promise(requestAnimationFrame)}return n<=3||n}`;
  gelijk('meteen de rand, dan het toetsenbord, en bij het seintje het veld', await A.ev(`${NU};q.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,cancelable:true}));const uit=[nu()];await tot(()=>nu()[1]);return [...uit,nu(),await vlot(true)]`), [[true, false, false], [true, true, false], true]); await A.ev(STIL);
  gelijk('sluiten: de rand meteen weg, en het veld bij het seintje', await A.ev(`${NU};$('.zstop').click();const uit=[nu()];await tot(()=>!nu()[1]);return [...uit,nu(),await vlot(false)]`), [[false, true, true], [false, false, true], true]); await A.ev(STIL); await A.ev(orde);
  await A.ev(`$('#q').dispatchEvent(new MouseEvent('mousedown',{bubbles:true,cancelable:true}));$('.zstop').click();await w(300)`);
  gelijk('tik en meteen Annuleren: het toetsenbord komt niet alsnog', [await A.ev(VELD), await A.ev(orde)], [LEEG, []]);
  await A.ev(`const q=$('#q'),neer=()=>q.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,cancelable:true}));neer();await tot(()=>document.activeElement===q);$('.zstop').click();neer();await w(500)`);
  gelijk('tik, Annuleren en meteen weer tik: het veld gaat toch open', await A.ev(VELD), BEZIG); await tik(A, '.zstop'); await tot(A, 'weer dicht', VELD, LEEG); await A.ev(STIL); await A.ev(orde);
  await app(false); await tik(A, '#q'); await tot(A, 'in een browser: open', VELD, BEZIG); await A.ev(STIL); gelijk('het toetsenbord meteen bij de tik', await A.ev(orde), ['komt', 'schuift met rand']);
});

proef("'Annuleren': alles terug naar hoe het was", 'telefoon', async ({ A }) => {
  const stop = () => tik(A, '.zstop'), rol = `return Math.round($('#scroller').scrollTop)`; await naarTab(A, 'browse'); await tot(A, 'open pagina', VELD, LEEG); await A.ev(`$('#scroller').scrollTop=300;await w(200)`);
  await tik(A, '#q'); await tot(A, 'open', VELD, BEZIG); await stop(); await tot(A, 'niets getypt', VELD, LEEG); gelijk('je blijft staan waar je was', await A.ev(rol), 300);
  await tik(A, '#q'); await typ(A, 'de'); await tot(A, 'films', FILMS, true); await stop(); await tot(A, 'getypt', VELD, LEEG); await tot(A, 'weer de open pagina', OPEN, 8); gelijk('bovenaan', await A.ev(rol), 0);
  await tik(A, '#q'); await tik(A, knop('makers')); await typ(A, 'yara'); await tot(A, 'makers', VELD, wat('yara')); await stop(); await tot(A, 'ook dan weer films', VELD, LEEG); await tot(A, 'de open pagina', OPEN, 8);
  await tik(A, '[data-qg="35"]'); await tot(A, 'een genre', `return $('.zchips .aan')?.textContent`, 'Komedie'); await tik(A, '#q'); await tot(A, 'de pijl maakt plaats', `return $('#tback').checkVisibility({visibilityProperty:true})`, false); await stop();
  await tot(A, 'je filter blijft staan, met de pijl', `return [$('.zchips .aan')?.textContent,$('#tback').checkVisibility({visibilityProperty:true})]`, ['Komedie', true]);
});

/** Wie en wat er gevonden is, onder welke kop: ['Mensen: Yara Winter (maakte Cactusfeest en …)', …]. */
const GEVONDEN = `let kop='';const uit=[];for(const e of document.querySelectorAll('#res .skop,#res .zrij')){if(e.matches('.skop')){kop=e.querySelector('h2').textContent+': ';continue}uit.push(kop+e.querySelector('b').textContent+' ('+e.querySelector('small').textContent+')')}return uit`;
for (const taal of ['nl', 'en']) proef(`Regisseurs, acteurs en studio's zoeken, en openen (${taal})`, 'telefoon', async ({ A }) => {
  const nl = taal === 'nl', YARA = [nl ? 'Mensen: Yara Winter (maakte Cactusfeest en Mevrouw Okapi)' : 'People: Yara Winter (made Cactusfeest and Mevrouw Okapi)', nl ? 'Studio’s: Yara & Zus (Studio, Denemarken)' : 'Studios: Yara & Zus (Studio, Denmark)'], woord = `return $('#q').value`;
  await naarTab(A, 'browse'); await tik(A, '#q'); await tik(A, knop('makers')); await tot(A, 'nog niets getypt: bekende studio’s', `return document.querySelectorAll('#res [data-studio]').length`, 16);
  await typ(A, 'yara'); await tot(A, 'mensen en studio’s', GEVONDEN, YARA); await tik(A, '#res [data-person]'); await tot(A, 'haar pagina', `return $('#panel .kopbalk')?.innerText.trim()`, 'Yara Winter'); await tik(A, '#panel .kopbalk [data-act="back"]'); await tot(A, 'terug', `return $('#sheet').hidden`, true); gelijk('alles staat er nog', await A.ev(GEVONDEN), YARA);
  await tik(A, '#res [data-studio]'); await tot(A, 'films van de studio', `return [$('.zchips .aan')?.textContent,document.querySelectorAll('#res .gcard').length>8,$('.zkop').matches('.open')]`, ['Yara & Zus', true, false]); await tik(A, '#tback'); await tot(A, 'de pijl brengt je terug bij wat je zocht', GEVONDEN, YARA); gelijk('je zoekwoord', await A.ev(woord), 'yara');
  await tik(A, '.zkop .clear'); await typ(A, 'pixar'); await tot(A, 'een bekende studio', GEVONDEN, [nl ? 'Studio’s: Pixar (Studio)' : 'Studios: Pixar (Studio)']); await tik(A, '.zkop .clear'); await typ(A, 'zzzz'); await tot(A, 'niets', `return $('#res').innerText.replace(/\\s+/g,' ').trim()`, nl ? 'Niets gevonden. Probeer minder letters.' : 'Nothing found. Try fewer letters.');
}, { taal });

proef('Makers: van knop wisselen, een andere tab en terug, en zonder internet', 'telefoon', async ({ A }) => {
  await naarTab(A, 'browse'); await tik(A, '#q'); await typ(A, 'winter'); await tik(A, knop('makers')); await tot(A, 'meteen de maker', GEVONDEN, ['Mensen: Yara Winter (maakte Cactusfeest en Mevrouw Okapi)', 'Studio’s: Winterlicht (Studio)']); gelijk('het veld', await A.ev(VELD), wat('winter'));
  await naarTab(A, 'profiel'); await naarTab(A, 'browse'); await tot(A, 'een naam blijft staan', VELD, wat('winter', false)); await tik(A, '.zkop .clear'); await tot(A, 'gewist', VELD, wat()); await naarTab(A, 'profiel'); await naarTab(A, 'browse'); await tot(A, 'zonder naam begin je weer bij films', VELD, LEEG);
  await A.ev(`Object.defineProperty(navigator,'onLine',{value:false,configurable:true});window.dispatchEvent(new Event('offline'))`); await tik(A, '#q'); await tik(A, knop('makers')); await typ(A, 'neon'); await tot(A, 'zonder internet', `return $('#res').innerText.replace(/\\s+/g,' ').trim()`, 'Studio’s Neon Studio Geen internet.');
  await A.ev(`Object.defineProperty(navigator,'onLine',{value:true,configurable:true});window.dispatchEvent(new Event('online'))`); await tot(A, 'weer internet: vanzelf verder', GEVONDEN, ['Studio’s: Neon (Studio)']); gelijk('zonder melding', await A.ev(`return $('#res').innerText.includes('Geen internet')`), false);
});

for (const waar of ['telefoon', 'laptop']) proef(`Je zoekwoord blijft staan als je van knop wisselt, en je typt gewoon verder (${waar})`, waar, async ({ A }) => {
  await naarTab(A, 'browse'); await tik(A, '#q'); await typ(A, 'mi'); await tot(A, 'films', VELD, films('mi'));
  await tik(A, knop('vrienden')); await tot(A, 'meteen vrienden', MENSEN, ['Je vrienden: Amir', 'Je vrienden: Milan']); gelijk('het veld', await A.ev(VELD), wie('mi')); gelijk('geen filters', await A.ev(`return $('.filterknop').checkVisibility()`), false);
  await typ(A, 'l'); await tot(A, 'verder getypt', MENSEN, ['Je vrienden: Milan']); await tik(A, '.zkop .clear'); await tot(A, 'gewist', VELD, wie()); await typ(A, 'e'); await tik(A, knop('films'));
  await tot(A, 'weer films', FILMS, true); gelijk('het veld', await A.ev(VELD), films('e'));
});

proef('Een andere tab en terug: weer films. Een profiel bekijken en terug: nog steeds vrienden', 'telefoon', async ({ A }) => {
  await vrienden(A, 'oma'); await tot(A, 'Omar', MENSEN, ['Andere mensen: Omar (Vraag)']); await tik(A, '#res [data-vriend]'); await tot(A, 'zijn profiel', PROFIEL, 'Vraag om vrienden te worden');
  await tik(A, '#panel .kopbalk [data-act="back"]'); await tot(A, 'terug', `return $('#sheet').hidden`, true); await tot(A, 'nog steeds vrienden', VELD, wie('oma', false)); gelijk('met Omar', await A.ev(MENSEN), ['Andere mensen: Omar (Vraag)']);
  await naarTab(A, 'profiel'); await naarTab(A, 'browse'); await tot(A, 'weer films', VELD, LEEG); await tot(A, 'de open pagina', `return !!$('#res .kvak')&&!$('#res .nlijst')`, true); gelijk('bovenaan', await A.ev(`return $('#scroller').scrollTop`), 0);
  await tik(A, '#q'); await typ(A, 'e'); await tot(A, 'films', FILMS, true); await naarTab(A, 'profiel'); await naarTab(A, 'browse'); await tot(A, 'films blijven staan zoals altijd', VELD, films('e', false));
});

for (const taal of ['nl', 'en']) proef(`Iemand vinden, vragen, je verzoek intrekken, en iemand accepteren (${taal})`, 'telefoon', async ({ A }) => {
  const [ANDER, VRIEND, STUUR, VRAAG, TREK, VERST] = taal === 'nl' ? ['Andere mensen', 'Je vrienden', 'Verstuurd', 'Vraag', 'Intrekken', 'Verzoek gestuurd aan Omar'] : ['Other people', 'Your friends', 'Sent', 'Ask', 'Withdraw', 'Request sent to Omar'];
  await naarTab(A, 'browse'); await tik(A, '#q'); await tik(A, knop('vrienden')); await tot(A, 'wie jou vroeg', MENSEN, ['Isa']); await typ(A, 'om'); await sleep(200); gelijk('twee letters is te kort', await A.ev(MENSEN), []);
  await typ(A, 'a'); await tot(A, 'drie letters', MENSEN, [`${ANDER}: Omar (${VRAAG})`]); await tik(A, '#res .ndoe'); await tot(A, 'gevraagd', MENSEN, [`${ANDER}: Omar (${TREK})`]); gelijk('de melding', await A.ev(`return $('#toast').textContent`), VERST);
  await tik(A, '.zkop .clear'); await tot(A, 'bij wie je vroeg', MENSEN, ['Isa', `${STUUR}: Omar (${TREK})`]); await tik(A, '#res .ndoe'); await tot(A, 'ingetrokken', MENSEN, ['Isa']);
  await tik(A, '#res [data-vr-ja]'); await tot(A, 'Isa geaccepteerd', MENSEN, []); await tik(A, '#q'); await typ(A, 'isa'); await tot(A, 'een vriend', MENSEN, [`${VRIEND}: Isa`]);
}, { taal });

proef("'Vriend toevoegen' brengt je naar Zoeken, met Vrienden aan en het toetsenbord open", 'telefoon', async ({ A }) => {
  await naarTab(A, 'sociaal'); await tik(A, '#v-sociaal [data-soc="chat"]'); await tik(A, '#v-sociaal .vpen'); await tik(A, '#n-zoek'); await typ(A, 'oma'); await tot(A, 'in Nieuw gesprek alleen je vrienden', `return [$('#n-zoek').placeholder,$('#n-lijst').innerText.trim()]`, ['Zoek in je vrienden', 'Niemand gevonden met die naam.']);
  await tik(A, '#panel [data-act="zoekVrienden"]'); await tot(A, 'de naam gaat mee', VELD, wie('oma')); await tot(A, 'Omar', MENSEN, ['Andere mensen: Omar (Vraag)']); gelijk('het venster is dicht', await A.ev(`return $('#sheet').classList.contains('open')`), false);
});
/** Wat je bij Vrienden kunt aantikken om iemand toe te voegen, als je nog niemand hebt of als er geen chat is. */
for (const [stand, sel] of [['geen-vrienden', '#v-sociaal .vdeel [data-act="zoekVrienden"]'], ['zonder-chat', '.naambalk [data-act="zoekVrienden"]']]) proef(`Echt: 'Vriend toevoegen' in de tab Vrienden brengt je naar Zoeken (${stand})`, 'telefoon', async ({ A }) => {
  await naarTab(A, 'sociaal'); await tik(A, sel); await tot(A, 'in Zoeken', VELD, wie()); gelijk('de tab', await A.ev(`return (await import('/src/core/shell.js')).S.tab`), 'browse'); await typ(A, 'ver'); await tot(A, 'Vera', MENSEN, ['Andere mensen: Vera (Vraag)']);
}, { echt: stand });

proef('Terug en vooruit in de browser', 'laptop', async ({ A }) => {
  const terug = n => A.ev(`history.go(${n});await w(500)`);
  await vrienden(A, 'oma'); await tot(A, 'Omar', MENSEN, ['Andere mensen: Omar (Vraag)']); await tik(A, '#res [data-vriend]'); await tot(A, 'zijn profiel', PROFIEL, 'Vraag om vrienden te worden');
  await terug(-1); await tot(A, 'terug van het profiel', `return $('#sheet').hidden`, true); gelijk('nog steeds vrienden', (await A.ev(VELD)).slice(0, 3), wie('oma').slice(0, 3)); gelijk('je zoekwoord staat niet in het adres', await A.ev(`return location.pathname+location.search+location.hash`), '/zoeken');
  await terug(-1); await tot(A, 'nog een keer: weer films', `const q=$('#q');return [q.value,!!$('#res .kvak'),document.querySelectorAll('#res .nlijst').length]`, ['', true, 0]);
  await terug(1); await tot(A, 'vooruit: weer vrienden', MENSEN, ['Andere mensen: Omar (Vraag)']);
});

proef('Alles past op de kleinste telefoon, ook met grote letters, en is goed te raken', 'telefoon-smal', async ({ A }) => {
  for (const taal of ['nl', 'en']) for (const letters of [100, 130, 200]) {
    await A.ev(`(await import('/src/core/settings.js')).setSetting('taal','${taal}')`); await A.herlaad(); await A.ev(`await tot(()=>!$('#intro'));document.documentElement.style.fontSize='${letters}%'`); const op = `${taal}, letters ${letters}%`;
    const past = `const q=$('#q'),c=document.createElement('canvas').getContext('2d'),s=getComputedStyle(q);c.font=s.font;return Math.round(c.measureText(q.placeholder).width-(q.offsetWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight)))`;
    await naarTab(A, 'browse'); const te = [await A.ev(past)]; await tik(A, '#q'); await A.ev(`await tot(()=>$('.zwaar').checkVisibility({visibilityProperty:true}));${STIL}`); te.push(await A.ev(past));
    // passen ze niet naast elkaar, dan rolt de rij. Rolt hij nog, dan telt een tik niet (core/tik.js): dus eerst rollen, en dan pas tikken
    for (const w of ['makers', 'vrienden']) {
      await A.ev(`$('${knop(w)}').scrollIntoView({block:'nearest',inline:'nearest'});await w(250)`); await tik(A, knop(w));
      await tot(A, `${op}: gekozen, en helemaal in beeld`, `const b=$('.zwaar [aria-selected="true"]'),r=b.firstElementChild.getBoundingClientRect();return [b.dataset.zoekIn,r.left>=0&&(r.right<=innerWidth||r.width>innerWidth-40)]`, [w, true]); te.push(await A.ev(past));
    }
    if (letters === 100) gelijk(`${op}: de vier teksten passen in het veld (punten te breed)`, te.map(x => Math.max(0, x)), [0, 0, 0, 0]); gelijk(`${op}: er is plek om te typen`, await A.ev(`const q=$('#q'),s=getComputedStyle(q);return q.offsetWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight)>=80`), true);
    const mis = await A.ev(`const k=$('.zkop').getBoundingClientRect();return [...document.querySelectorAll('.zwaar button,.zstop')].map(b=>{const r=b.getBoundingClientRect(),s=b.firstElementChild,v=s.getBoundingClientRect();return [r.height>=44,s.scrollWidth<=Math.ceil(v.width)+1,v.top>=k.top&&v.bottom<=k.bottom]})`); gelijk(`${op}: 44 hoog, de tekst past, en binnen de kop`, mis, Array(4).fill([true, true, true]));
    await typ(A, 'oma'); await tot(A, 'Omar', `return document.querySelectorAll('#res .ndoe').length`, 1); gelijk(`${op}: niets steekt uit`, await A.ev(`return [...document.querySelectorAll('#res .nrij,#res .ndoe,#res p')].filter(e=>e.getBoundingClientRect().right>innerWidth+1||e.scrollWidth>e.clientWidth+1).map(e=>e.textContent)`), []);
  }
});

proef("Met 'Verminder beweging' beweegt er niets", 'telefoon', async ({ A }) => {
  await A.doe('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }); await naarTab(A, 'browse'); await tik(A, '#q'); await tot(A, 'getikt', VELD, BEZIG); gelijk('er loopt niets', await A.ev(`return ['.ztitel','.zveld','.zvlak','.zveld .search','.zschuif','.zstop','.zwaar'].filter(s=>getComputedStyle($(s)).transitionDuration!=='0s')`), []);
});

proef('Alleen met het toetsenbord', 'laptop', async ({ A }) => {
  const toets = async (key, code) => { for (const type of ['rawKeyDown', 'char', 'keyUp']) if (type !== 'char' || key === 'Enter') await A.doe('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: code, ...(type === 'char' && { text: '\r' }) }); await sleep(80) };
  const waar = `const e=document.activeElement;return e.dataset.zoekIn||e.dataset.act||e.id||e.tagName`;
  await naarTab(A, 'browse'); await A.ev(`$('#q').focus()`); await tot(A, 'in het veld', VELD, BEZIG); await toets('Tab', 9); gelijk('de filters', await A.ev(waar), 'fcats'); await toets('Tab', 9); gelijk('Annuleren', await A.ev(waar), 'zoekStop'); await toets('Tab', 9); gelijk('Films', await A.ev(waar), 'films'); await toets('Tab', 9); gelijk('Vrienden', await A.ev(waar), 'vrienden');
  await sleep(400); gelijk('de knoppen blijven zolang je erop staat', (await A.ev(VELD))[1], BEZIG[1]); await toets('Enter', 13); await tot(A, 'gekozen', `return $('#q').placeholder`, 'Gebruikersnaam'); gelijk('je staat er nog op', await A.ev(waar), 'vrienden');
  await toets('Escape', 27); await tot(A, 'Escape: alles terug', VELD, LEEG); await A.ev(`$('#q').focus()`); await typ(A, 'e'); await tot(A, 'films', FILMS, true); await toets('Escape', 27); await tot(A, 'ook met een zoekwoord', VELD, LEEG); await tot(A, 'de open pagina', OPEN, 8);
});

proef('De vlag voor vrienden uit: je kiest uit films en makers, en mensen zoek je in Nieuw gesprek', 'telefoon', async ({ A }) => {
  await naarTab(A, 'browse'); await tot(A, 'in rust', VELD, ['Film of maker', '', '', false]); await tik(A, '#q'); await tot(A, 'het veld', VELD, ['Filmtitel', `Films* ${M}`, '', true]);
  await naarTab(A, 'sociaal'); await tik(A, '#v-sociaal [data-soc="chat"]'); await tik(A, '#v-sociaal .vpen'); await tik(A, '#n-zoek'); await typ(A, 'oma'); await tot(A, 'Omar', `return $('#n-lijst .nander b')?.textContent`, 'Omar'); await tik(A, '#n-lijst .ndoe'); await tot(A, 'gevraagd', `return $('#n-lijst .ndoe').textContent`, 'Intrekken');
}, { vlaggen: [{ naam: 'zoekVrienden', aan: false, waarde: null }] });

proef('De vlag voor makers uit: je kiest uit films en vrienden', 'telefoon', async ({ A }) => {
  await naarTab(A, 'browse'); await tot(A, 'in rust', VELD, ['Film of vriend', '', '', false]); await tik(A, '#q'); await tot(A, 'het veld', VELD, ['Filmtitel', 'Films* Vrienden', '', true]);
}, { vlaggen: [{ naam: 'zoekMakers', aan: false, waarde: null }] });

proef('Allebei de vlaggen uit: er valt niets te kiezen, dus het veld blijft staan waar het staat', 'telefoon', async ({ A }) => {
  const plek = `return Math.round($('#v-browse .search').getBoundingClientRect().top)`, rust = ['Zoek een film of maker', '', '', false];
  await naarTab(A, 'browse'); await tot(A, 'in rust', VELD, rust); const top = await A.ev(plek); await tik(A, '#q'); await sleep(600); gelijk('het veld', await A.ev(VELD), [...rust.slice(0, 3), true]); gelijk('de plek', await A.ev(plek), top);
  await typ(A, 'e'); await tot(A, 'films', FILMS, true); gelijk('nog steeds op zijn plek', await A.ev(plek), top);
}, { vlaggen: ['zoekVrienden', 'zoekMakers'].map(naam => ({ naam, aan: false, waarde: null })) });

proef('Zonder account: films zoeken mag, bij Vrienden komt de vraag om een account, en daarna sta je weer bij films', 'telefoon', async ({ A }) => {
  await naarTab(A, 'browse'); await tik(A, '#q'); await typ(A, 'e'); await tot(A, 'films', FILMS, true); await tik(A, knop('vrienden')); await tot(A, 'de vraag', `return $('#panel').innerText.includes('Voor je vrienden heb je een account nodig')`, true);
  await A.ev(`(await import('/src/core/sheets.js')).closeSheet();await tot(()=>$('#sheet').hidden)`); gelijk('nog steeds films, met je zoekwoord', (await A.ev(VELD)).slice(0, 3), films('e').slice(0, 3)); gelijk('de films staan er nog', await A.ev(FILMS), true);
}, { bezoeker: true, pad: 'zoeken' });

// ---- met echte vrienden (nagebootste server) ----
proef('Echt: iemand vinden terwijl je typt, zonder geknipper, en vragen', 'telefoon', async ({ A }) => {
  await naarTab(A, 'browse'); await tik(A, '#q'); await tik(A, knop('vrienden')); await tot(A, 'verzoeken', MENSEN, ['Isa', 'Verstuurd: Omar (Intrekken)']); gelijk('twee manieren met een code', await A.ev(`return [...document.querySelectorAll('#res .ndoen b')].map(b=>b.textContent)`), ['Vriend toevoegen met een code', 'Jouw code delen']);
  await typ(A, 'ver'); await tot(A, 'Vera', MENSEN, ['Andere mensen: Vera (Vraag)']); await A.ev(`window.__weg=0;new MutationObserver(()=>{if(!$('#res .nander'))__weg++}).observe($('#res'),{childList:true,subtree:true})`); await typ(A, 'a'); await sleep(900); gelijk('Vera bleef staan', [await A.ev(`return __weg`), await A.ev(MENSEN)], [0, ['Andere mensen: Vera (Vraag)']]);
  await tik(A, '#res .ndoe'); await tot(A, 'gevraagd', MENSEN, ['Andere mensen: Vera (Intrekken)']); await tik(A, '#res .nander .nrij'); await tot(A, 'haar profiel', PROFIEL, 'Verzoek verstuurd Intrekken');
}, { echt: '' });

proef('Echt: zonder internet staat er wat er mis is, en eenmaal terug zoekt hij vanzelf verder', 'telefoon', async ({ A }) => {
  await vrienden(A); await tot(A, 'je vrienden zijn er', MENSEN, ['Isa', 'Verstuurd: Omar (Intrekken)']); await A.ev(NET(false)); await typ(A, 'mil'); await tot(A, 'je eigen vrienden wel', `return [...document.querySelectorAll('#res .nlijst b')].map(b=>b.textContent)`, ['Milan']); await tot(A, 'de melding', `return !!$('#res [data-act="zoekopnieuw"]')`, true);
  await A.ev(NET(true)); await tot(A, 'melding weg', `return !!$('#res [data-act="zoekopnieuw"]')`, false); await tik(A, '.zkop .clear'); await typ(A, 'ver'); await tot(A, 'Vera', MENSEN, ['Andere mensen: Vera (Vraag)']);
}, { echt: '' });

proef('Echt: was er nog niets binnen en is er geen internet, dan staat dat er, met een knop. Eenmaal terug komt alles vanzelf', 'telefoon', async ({ A }) => {
  await A.ev(NET(false)); await vrienden(A, 'ver'); await tot(A, 'wat er mis is, en een knop', `return $('#res').innerText.replace(/\\s+/g,' ').trim()`, 'Geen internet. Probeer het zo nog eens. Opnieuw proberen');
  await A.ev(NET(true)); await tot(A, 'Vera', MENSEN, ['Andere mensen: Vera (Vraag)']);
}, { echt: '' });

proef('Echt: heb je nog geen profiel, dan maak je dat eerst', 'telefoon', async ({ A }) => {
  await vrienden(A); await tot(A, 'eerst een profiel', `return [!!$('#res [data-act="profielMaken"],#res .btn'),document.querySelectorAll('#res .nlijst').length]`, [true, 0]); await tik(A, knop('films')); await tot(A, 'films kan gewoon', OPEN, 8);
}, { echt: 'geen-profiel' });

// ---- draaien: een paar tegelijk ----
const lees = p => readFileSync(new URL(p, import.meta.url), 'utf8');
/** Ingelogd bij een nagebootste server met vrienden, zoals probeer.mjs --echt. */
async function maakEcht({ A }, stand) {
  const vlaggen = [...['accounts', 'vrienden', ...(stand === 'zonder-chat' ? [] : ['chat', 'groepen'])].map(naam => ({ naam, aan: true, waarde: null })), { naam: 'overzetten', aan: false, waarde: null }];
  await A.doe('Page.addScriptToEvaluateOnNewDocument', { source: `window.__nep=${JSON.stringify({ stand, vlaggen, demo: JSON.parse(lees('../../docs/ontwerp/demo.json')) })};localStorage.setItem('kb-vlaggen',JSON.stringify({at:Date.now(),rijen:window.__nep.vlaggen}));` });
  for (const p of ['./webkit/nepvrienden.js', './webkit/nepserver.js']) await A.doe('Page.addScriptToEvaluateOnNewDocument', { source: lees(p) });
  await A.herlaad();
}
const alleen = optie('alleen', '').toLowerCase(), rij = proeven.filter(p => p.naam.toLowerCase().includes(alleen)), t0 = Date.now(); let mis = 0;
async function doe(p) {
  let o = null; const begin = Date.now();
  try {
    o = await opstelling({ een: true, films: true, ...(p.stand.bezoeker ? {} : { account: true }), ...p.stand }); if (p.stand.bezoeker) { await zetMaat(o, p.waar); await o.A.ev(`(await import('/src/core/settings.js')).setSetting('taal','${p.taal}')`); await o.A.herlaad() } else await klaarzetten(o, p.waar, p.taal); if (p.echt !== null) await maakEcht(o, p.echt); o.A.vinger = p.waar.startsWith('telefoon'); await o.A.ev(`await tot(()=>!$('#intro'))`);
    await p.fn(o); const f = o.A.fouten.filter(x => !/Sync mislukt|offline|Failed to fetch|Load failed|AuthRetryable/i.test(x)); if (f.length) throw new Error('fouten in de console: ' + f.slice(0, 3).join(' | '));
    console.log(`goed    ${p.naam} (${((Date.now() - begin) / 1000).toFixed(1)} s)`);
  } catch (e) { mis++; console.log(`MIS     ${p.naam}\n        ${e.message}` + (o?.A.fouten.length ? `\n        console: ${o.A.fouten.slice(0, 3).join(' | ')}` : '')) }
  if (o) await o.weg();
}
await Promise.all(Array.from({ length: +optie('samen', 4) }, async () => { while (rij.length) await doe(rij.shift()) }));
console.log(`\n${mis ? mis + ' proef/proeven mis.' : 'alles goed'} (${Math.round((Date.now() - t0) / 1000)} s)`);
await sluit(); process.exit(mis ? 1 : 0);
