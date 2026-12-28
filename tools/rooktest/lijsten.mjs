// Lijsten (features/lijsten) in een echte Chrome, met een echte vinger, muis of toetsenbord: een lijst maken, een film erin zetten, films verslepen en weghalen,
// 'Kies er een' en je affiche delen.
// node tools/rooktest/lijsten.mjs <url van een dev-server> [--alleen=<deel van de naam>] [--samen=<hoeveel tegelijk>]     duurt ongeveer een minuut. Exit 1 als een proef mislukt.
// Nagebootste Supabase en TMDB, met verzonnen films (nepfilms.mjs): er gaat niets naar buiten. Wat er precies bewaard wordt staat in test/lijsten*.test.js.
import { startChrome, sleep } from './tabbladen-chrome.mjs';
import { klaarzetten } from './breed-schermen.mjs';
import { gelijk } from './plek.mjs';
import { idVan } from './nepfilms.mjs';

const args = process.argv.slice(2), url = args.find(a => !a.startsWith('--')), optie = (n, anders) => (args.find(a => a.startsWith(`--${n}=`)) || '').split('=')[1] || anders;
if (!url) { console.log('Gebruik: node tools/rooktest/lijsten.mjs http://localhost:5173/'); process.exit(1) }
const { opstelling, sluit } = await startChrome(url);
setTimeout(() => { console.log('\nTOTALE TIMEOUT (150 s), gestopt.'); sluit().then(() => process.exit(1)) }, 150e3).unref();

const STIL = `for(let i=0,goed=0;i<60&&goed<3;i++){await w(30);goed=document.getAnimations().some(a=>a.playState==='running'&&a.effect?.getComputedTiming().endTime!==Infinity)?0:goed+1}`;
const waar = async (t, wat, code) => { for (let i = 0; i < 120; i++) { if (await t.ev(`return !!(${code})`)) return; await sleep(50) } throw new Error('duurde te lang: ' + wat) };
/** Het midden van een knop. Ligt er iets overheen, of staat hij niet in beeld, dan is dat een fout. Na het stilstaan opnieuw opzoeken: de pagina kan zich intussen
 *  opnieuw getekend hebben (een echte vinger heeft daar geen last van, core/shell.js wacht tot hij los is). */
const midden = async (t, sel) => {
  const [x, y, mis] = await t.ev(`await tot(()=>$(${JSON.stringify(sel)}));${STIL}const e=await tot(()=>$(${JSON.stringify(sel)}));e.scrollIntoView({block:'nearest'});await w(40);const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,o=document.elementFromPoint(x,y);return [x,y,o===e||e.contains(o)?'':(o?.id||o?.className||'niets')+'']`);
  if (mis) throw new Error(`${sel} is niet aan te raken: daar ligt ${mis}`); return [x, y];
};
/** Neer, bewegen en los: met een vinger, of met de muis. */
const druk = (t, soort, x, y) => (t.vinger
  ? t.doe('Input.dispatchTouchEvent', { type: { neer: 'touchStart', gaat: 'touchMove', op: 'touchEnd', weg: 'touchCancel' }[soort], touchPoints: soort === 'op' || soort === 'weg' ? [] : [{ x, y }] })
  : t.doe('Input.dispatchMouseEvent', { type: { neer: 'mousePressed', gaat: 'mouseMoved', op: 'mouseReleased' }[soort], x, y, button: 'left', buttons: soort === 'op' ? 0 : 1, clickCount: 1 }));
async function tik(t, sel) { const [x, y] = await midden(t, sel); await druk(t, 'neer', x, y); await druk(t, 'op', x, y) }
const toets = async (t, key, code) => { for (const type of ['rawKeyDown', 'keyUp']) await t.doe('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: code }) };
const typ = (t, tekst) => t.doe('Input.insertText', { text: tekst });

/** De lijst met die naam, zoals hij bewaard is: {volg, films: [titels zonder dubbele spaties], aantal, kleur, beeld} */
const bewaard = (t, naam) => t.ev(`const L=store.lists.all().find(l=>l.name===${JSON.stringify(naam)});return L?{volg:L.volg??null,ids:L.items.map(i=>i.id),kleur:L.kleur??null}:null`);
/** De rijen op je scherm: ['1 De kaasdief', '- Weggehaald'] */
const RIJEN = `[...document.querySelectorAll('#panel .lrij')].map(r=>(r.querySelector('.lrnr').textContent||'-')+' '+r.querySelector('.lrtitel').textContent)`, rijen = t => t.ev(`return ${RIJEN}`);
const eerste = (t, n = 4) => t.ev(`return ${RIJEN}.slice(0,${n})`), naamloos = l => l.map(r => r.replace(/^\S+ /, ''));
async function naarLijst(t, naam) {
  await t.ev(`await tot(()=>!$('#intro'));__kb.navigate('tab',{id:'profiel'});await w(200);click('.ptabs [data-cv="lijsten"]');await tot(()=>$('#v-profiel [data-list]'));${STIL}`);
  const id = await t.ev(`const b=[...document.querySelectorAll('#v-profiel [data-list]')].find(x=>x.textContent.includes(${JSON.stringify(naam)}));if(!b)throw new Error('geen affiche van '+${JSON.stringify(naam)});return b.dataset.list`); await tik(t, `#v-profiel [data-list="${id}"]`); await waar(t, 'de lijst gaat open', `$('#panel #ltekst h1')?.textContent===${JSON.stringify(naam)}`);
}
const KNOP = `#panel #fknop button`, naarMenu = async t => { await t.ev(`$('#panel').scrollTop=0`); await tik(t, KNOP); await waar(t, 'het menu', `$('#panel .lmenu')`) };
async function naarRijen(t, naam) { await naarLijst(t, naam); await naarMenu(t); await tik(t, '#panel [data-act="lijstVolg"]'); await tik(t, '#panel [data-lvolg="eigen"]'); await waar(t, 'de rijen', `$('#panel .lrij')`); await t.ev(STIL) }
/** Pak rij `van` (bij de greep, of aan de titel na even vasthouden) en breng hem `ver` rijen verder. los = loslaten: 'op', 'weg' (afgebroken) of false (nog vast). */
async function versleep(t, van, ver, { aan = '.lrgreep', houd = 0, stappen = 10, los = 'op' } = {}) {
  const [x, y] = await midden(t, `#panel [data-lr="${van}"] ${aan}`), hoog = await t.ev(`return $('#panel .lrij').offsetHeight`); await druk(t, 'neer', x, y); if (houd) await sleep(houd);
  for (let i = 1; i <= stappen; i++) { await druk(t, 'gaat', x + Math.sin(i) * 3, y + ver * hoog * i / stappen); await sleep(16) }
  if (los) { await druk(t, los, x, y + ver * hoog); await sleep(260) } return [x, y + ver * hoog, hoog];
}

const proeven = [], proef = (naam, waarop, fn, stand = {}) => proeven.push({ naam, waarop, fn, stand }), DIEREN = 'Met dieren';

proef('Slepen met je vinger: de film verhuist, de nummers blijven staan, en de lijst onthoudt het', 'telefoon', async ({ A }) => {
  const voor = await (await naarLijst(A, DIEREN), bewaard(A, DIEREN)); await naarMenu(A); await tik(A, '#panel [data-act="lijstVolg"]'); await tik(A, '#panel [data-lvolg="eigen"]'); await waar(A, 'de rijen', `$('#panel .lrij')`); await A.ev(STIL);
  const begin = naamloos(await rijen(A)); gelijk('genummerd', (await rijen(A)).map(r => r.split(' ')[0]), begin.map((x, i) => String(i + 1))); gelijk('nog niets veranderd', await bewaard(A, DIEREN), voor);
  const [x, y] = await versleep(A, 0, 2, { los: false });
  gelijk('onderweg', await A.ev(`const k=$('#panel .zweeft');return [!!k,k.inert,$('#panel [data-lr="0"]').classList.contains('pakt'),[1,2,3].map(i=>$('#panel [data-lr="'+i+'"] .lrvak').style.transform)]`), [true, true, true, ['translateY(-64px)', 'translateY(-64px)', '']]);
  gelijk('zijn poster staat er meteen', await A.ev(`return [...document.querySelectorAll('#panel .zweeft img')].map(i=>i.loading+' '+i.decoding)`), ['eager sync']);
  gelijk('nog niet bewaard', await bewaard(A, DIEREN), voor); await druk(A, 'op', x, y); await sleep(260);
  const na = [begin[1], begin[2], begin[0], ...begin.slice(3)]; gelijk('nieuwe volgorde', await rijen(A), na.map((f, i) => `${i + 1} ${f}`)); gelijk('opgeruimd', await A.ev(`return [!!$('#panel .zweeft'),!!$('#panel .pakt'),!!$('#panel .sleept')]`), [false, false, false]);
  const nu = await bewaard(A, DIEREN); gelijk('bewaard', nu, { ...voor, volg: 'eigen', ids: [voor.ids[1], voor.ids[2], voor.ids[0], ...voor.ids.slice(3)] });
  await tik(A, '#panel .lrklaar'); await waar(A, 'terug op de lijst', `$('#panel #lfilms [data-open]')`); gelijk('de lijst zelf', await A.ev(`return [$('#panel').scrollTop,[...document.querySelectorAll('#panel #lfilms [data-open]')].slice(0,3).map(b=>+b.dataset.open)]`), [0, nu.ids.slice(0, 3)]);
  await naarMenu(A); gelijk('het menu zegt het', await A.ev(`return $('#panel [data-act="lijstVolg"] small').textContent`), 'Eigen volgorde');
  await A.herlaad(); gelijk('na opnieuw laden', await bewaard(A, DIEREN), nu);
});

proef('Vasthouden: dan sleep je ook aan de titel. Meteen vegen: dan rolt de pagina', 'telefoon', async ({ A }) => {
  await naarRijen(A, DIEREN); const begin = naamloos(await rijen(A)), top = () => A.ev(`return Math.round($('#panel').scrollTop)`);
  await versleep(A, 3, -2, { aan: '.lrtitel', houd: 340 }); gelijk('versleept', naamloos(await eerste(A)), [begin[0], begin[3], begin[1], begin[2]]); gelijk('niet gerold', await top(), 0);
  const nu = await bewaard(A, DIEREN); await versleep(A, 5, -3, { aan: '.lrtitel', stappen: 12 }); await sleep(500); if (await top() < 60) throw new Error('de pagina rolde niet: ' + await top()); gelijk('er is niets versleept', await bewaard(A, DIEREN), nu);
  gelijk('niets blijft hangen', await A.ev(`return !!$('#panel .zweeft')`), false); await A.ev(`$('#panel').scrollTop=0`); await versleep(A, 1, 0, { aan: '.lrtitel', houd: 340 }); gelijk('opgepakt en teruggelegd', await bewaard(A, DIEREN), nu);
});

proef('Tegen de rand rolt de pagina mee: in een lange lijst van helemaal boven naar helemaal onder, en terug', 'telefoon', async ({ A }) => {
  await A.ev(`const {createList}=await import('/src/features/lijsten/logic.js');createList({name:'Lang',items:Array.from({length:140},(_,i)=>({id:${idVan(0)}+i,t:'Film '+i,at:9e11-i}))})`);
  await naarRijen(A, 'Lang'); const voor = (await bewaard(A, 'Lang')).ids, n = voor.length, hoog = 844; gelijk('niet alles is getekend', await A.ev(`return document.querySelectorAll('#panel .lrij').length<${n}`), true);
  let [x] = await versleep(A, 0, 3, { los: false }); await druk(A, 'gaat', x, hoog - 12); await waar(A, 'onderaan', `(p=>p.scrollTop+p.clientHeight>=p.scrollHeight-1)($('#panel'))`); await sleep(120); await druk(A, 'op', x, hoog - 12); await sleep(260);
  gelijk('nu de laatste', (await bewaard(A, 'Lang')).ids, [...voor.slice(1), voor[0]]); gelijk('hij staat er ook', await A.ev(`const r=[...document.querySelectorAll('#panel .lrij')].at(-1);return [r.querySelector('.lrnr').textContent,r.getBoundingClientRect().bottom<=innerHeight+1]`), [String(n), true]);
  const [, y] = await A.ev(`const r=$('#panel [data-lr="${n - 1}"] .lrgreep').getBoundingClientRect();return [r.left+22,r.top+32]`); await druk(A, 'neer', x, y); for (const p of [.9, .6, .3, .1]) { await druk(A, 'gaat', x, y * p); await sleep(16) }
  await druk(A, 'gaat', x, 70); await waar(A, 'bovenaan', `$('#panel').scrollTop<=0`); await sleep(120); await druk(A, 'op', x, 70); await sleep(260); gelijk('weer de eerste', (await bewaard(A, 'Lang')).ids, voor);
});

proef('Slepen wordt afgebroken (je wordt gebeld), of de pagina gaat dicht: dan blijft de lijst zoals hij was', 'telefoon', async ({ A }) => {
  await naarRijen(A, DIEREN); const voor = await bewaard(A, DIEREN), begin = await rijen(A); await versleep(A, 0, 4, { los: 'weg' }); gelijk('afgebroken', [await bewaard(A, DIEREN), await rijen(A), await A.ev(`return !!$('#panel .zweeft')`)], [voor, begin, false]);
  const [x, y] = await versleep(A, 1, 3, { los: false }); await A.ev(`(await import('/src/core/sheets.js')).closeSheet()`); await druk(A, 'gaat', x, y + 20); await druk(A, 'op', x, y); await sleep(500); gelijk('dicht', await bewaard(A, DIEREN), voor);
  await naarRijen(A, DIEREN); await versleep(A, 0, 1); gelijk('daarna werkt het weer', (await bewaard(A, DIEREN)).ids.slice(0, 2), [voor.ids[1], voor.ids[0]]);
});

proef('Weghalen: meteen bewaard, en terug te zetten zolang je er bent', 'telefoon', async ({ A }) => {
  await naarLijst(A, DIEREN); await naarMenu(A); await tik(A, '#panel [data-act="lijstRijen"]'); await waar(A, 'de rijen', `$('#panel .lrij')`); const voor = await bewaard(A, DIEREN), f = naamloos(await rijen(A));
  await tik(A, '#panel [data-lr="1"] .lrx'); await tik(A, '#panel [data-lr="2"] .lrx'); gelijk('op het scherm', await eerste(A), [`1 ${f[0]}`, `- ${f[1]}`, `- ${f[2]}`, `2 ${f[3]}`]); gelijk('bewaard', (await bewaard(A, DIEREN)).ids, voor.ids.filter((x, i) => i !== 1 && i !== 2));
  await tik(A, '#panel [data-lr="1"] .lrterug'); gelijk('terug', [await eerste(A), (await bewaard(A, DIEREN)).ids], [[`1 ${f[0]}`, `2 ${f[1]}`, `- ${f[2]}`, `3 ${f[3]}`], voor.ids.filter((x, i) => i !== 2)]);
  await tik(A, '#panel .lrklaar'); await waar(A, 'terug op de lijst', `$('#panel #ltekst p')`); gelijk('de lijst telt mee', (await A.ev(`return $('#panel #ltekst p').textContent`)).split(' ')[0], String(voor.ids.length - 1));
  await naarMenu(A); await tik(A, '#panel [data-act="lijstRijen"]'); await waar(A, 'de rijen', `$('#panel .lrij')`); gelijk('nu is hij echt weg', naamloos(await eerste(A, 3)), [f[0], f[1], f[3]]);
});

proef('Met het toetsenbord: de pijltjes, Home en End, en de knop blijft bij dezelfde film', 'laptop', async ({ A }) => {
  await naarRijen(A, DIEREN); const { ids } = await bewaard(A, DIEREN), nu = () => A.ev(`const b=document.activeElement,r=b.getBoundingClientRect();return [b.dataset.lrgreep,b.getAttribute('aria-valuenow'),b.getAttribute('aria-valuetext'),r.top>=0&&r.bottom<=innerHeight]`), n = ids.length, wie = String(ids[0]);
  await A.ev(`$('#panel [data-lr="0"] .lrgreep').focus()`); await toets(A, 'ArrowDown', 40); await toets(A, 'ArrowDown', 40); gelijk('twee omlaag', [await nu(), (await bewaard(A, DIEREN)).ids.slice(0, 3)], [[wie, '3', `Plek 3 van ${n}`, true], [ids[1], ids[2], ids[0]]]);
  await toets(A, 'ArrowUp', 38); gelijk('een omhoog', await nu(), [wie, '2', `Plek 2 van ${n}`, true]); await toets(A, 'End', 35); gelijk('helemaal onder', await nu(), [wie, String(n), `Plek ${n} van ${n}`, true]); await toets(A, 'ArrowDown', 40); gelijk('verder kan niet', (await nu())[1], String(n));
  await toets(A, 'Home', 36); gelijk('en weer bovenaan', [await nu(), (await bewaard(A, DIEREN)).ids], [[wie, '1', `Plek 1 van ${n}`, true], ids]);
});

proef('Met de muis pak je een film overal, en het wieltje rolt mee', 'laptop', async ({ A }) => {
  await naarRijen(A, DIEREN); const { ids } = await bewaard(A, DIEREN); await versleep(A, 0, 1, { aan: '.lrtitel' }); gelijk('versleept', (await bewaard(A, DIEREN)).ids.slice(0, 3), [ids[1], ids[0], ids[2]]);
  await tik(A, '#panel [data-lr="0"] .lrtitel'); await sleep(300); gelijk('een klik doet niets', (await bewaard(A, DIEREN)).ids.slice(0, 3), [ids[1], ids[0], ids[2]]); await tik(A, '#panel [data-lr="0"] .lrx'); gelijk('het kruisje wel', (await bewaard(A, DIEREN)).ids.slice(0, 2), [ids[0], ids[2]]);
});

proef('Verminder beweging: slepen werkt, zonder na te glijden', 'telefoon', async ({ A }) => {
  await A.doe('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }); await naarRijen(A, DIEREN); const { ids } = await bewaard(A, DIEREN); const [x, y] = await versleep(A, 0, 1, { los: false }); await druk(A, 'op', x, y);
  gelijk('meteen klaar', await A.ev(`return !!$('#panel .zweeft')`), false); gelijk('versleept', (await bewaard(A, DIEREN)).ids.slice(0, 2), [ids[1], ids[0]]);
});

proef('Een nieuwe lijst: je typt de naam op het affiche, kiest een kleur en films, en hij staat vooraan', 'telefoon', async ({ A }) => {
  await naarLijst(A, DIEREN); await A.ev(`click('#panel [data-act="back"]');await tot(()=>$('#sheet').hidden)`); await tik(A, '#v-profiel [data-act="lmake"]'); await waar(A, 'het maken', `$('#panel #ln')`); await tik(A, '#panel .lmaf label'); gelijk('een tik op het affiche', await A.ev(`return document.activeElement?.id`), 'ln');
  await typ(A, 'Zomer aan zee'); gelijk('op het affiche', await A.ev(`return $('#panel #lmspiegel').textContent`), 'Zomer aan zee'); await A.ev(`document.activeElement.blur()`); await tik(A, '#panel [data-lmkleur="5"]');
  const kies = await A.ev(`return [...document.querySelectorAll('#panel [data-lmfilm]')].slice(0,2).map(b=>+b.dataset.lmfilm)`); for (const id of kies) await tik(A, `#panel [data-lmfilm="${id}"]`); gelijk('aangevinkt', await A.ev(`return [...document.querySelectorAll('#panel [data-lmfilm][aria-pressed="true"]')].map(b=>+b.dataset.lmfilm)`), kies);
  await tik(A, '#panel [data-act="lsave"]'); await waar(A, 'hij is er', `store.lists.all().some(l=>l.name==='Zomer aan zee')`); gelijk('bewaard', await bewaard(A, 'Zomer aan zee'), { volg: null, ids: [...kies].reverse(), kleur: 5 });
  await A.ev(`(await import('/src/core/sheets.js')).closeSheet();await w(500)`); gelijk('na de kijklijst', await A.ev(`return [...document.querySelectorAll('#v-profiel .lafk .afnaam, #v-profiel [data-list]')].map(e=>e.textContent).find(x=>/Zomer aan zee/.test(x))?.includes('Zomer aan zee')`), true);
});

proef('Een film in een lijst zetten vanaf zijn pagina, en er weer uit', 'telefoon', async ({ A }) => {
  const id = idVan(184); await A.ev(`await tot(()=>!$('#intro'));await open(${id})`); await tik(A, KNOP); await waar(A, 'het menu', `$('#panel .fmenu')`); await tik(A, '#panel .fmenu [data-lpick], #panel .fmenu [data-act="lpick"]'); await waar(A, 'je lijsten', `$('#panel .lkies')`);
  const knop = await A.ev(`return $('#panel [data-ltog]').dataset.ltog`), erin = () => A.ev(`return [store.lists.get('${knop}').items.some(i=>i.id===${id}),$('#panel [data-ltog="${knop}"]').getAttribute('aria-pressed'),!!$('#panel [data-ltog="${knop}"] .lplak')]`);
  await waar(A, 'zijn poster is er alvast', `document.querySelectorAll('#panel .lvoor img').length&&[...document.querySelectorAll('#panel .lvoor img')].every(i=>i.matches('.ok'))`);
  await tik(A, `#panel [data-ltog="${knop}"]`); gelijk('erin', await erin(), [true, 'true', true]); gelijk('er is geen leeg vak geplakt', await A.ev(`return $('#panel .lplak img')?.hasAttribute('loading')`), false); await tik(A, `#panel [data-ltog="${knop}"]`); gelijk('eruit', await erin(), [false, 'false', false]);
});

proef('Kies er een, een andere volgorde, een nieuwe naam, en de lijst verwijderen', 'telefoon', async ({ A }) => {
  await naarLijst(A, DIEREN); await naarMenu(A); await tik(A, '#panel [data-act="lijstKies"]'); await waar(A, 'gekozen', `$('#panel .affk.gekozen')`); const een = await A.ev(`return $('#panel .affk.gekozen').dataset.open`); await tik(A, '#panel .lpillen [data-act="lijstKies"]'); await waar(A, 'een andere', `$('#panel .affk.gekozen')?.dataset.open!=='${een}'`);
  await tik(A, '#panel .lpillen [data-act="lijstAlles"]'); gelijk('weer alles', await A.ev(`return !!$('#panel .gekozen')`), false);
  await naarMenu(A); await tik(A, '#panel [data-act="lijstVolg"]'); await tik(A, '#panel [data-lvolg="titel"]'); await waar(A, 'terug op de lijst', `!$('#panel .lmenu')`); gelijk('op titel', (await bewaard(A, DIEREN)).volg, 'titel');
  await naarMenu(A); await tik(A, '#panel [data-act="lren"]'); await waar(A, 'de naam', `document.activeElement?.id==='ln'`); await typ(A, ' en meer'); await A.ev(`document.activeElement.blur()`); await tik(A, '#panel [data-act="lsave"]'); await waar(A, 'de nieuwe naam', `$('#panel #ltekst h1')?.textContent==='Met dieren en meer'`);
  await naarMenu(A); await tik(A, '#panel [data-act="ldel"]'); gelijk('eerst nog eens vragen', !!await bewaard(A, 'Met dieren en meer'), true); await sleep(650); await tik(A, '#panel [data-act="ldel"]'); await waar(A, 'terug op Profiel', `$('#sheet').hidden`); gelijk('weg', await bewaard(A, 'Met dieren en meer'), null);
});

proef('Nieuwe gegevens die niets veranderen: elke lijstenpagina blijft staan, en een tik verandert alleen dat ene affiche', 'telefoon', async ({ A }) => {
  const zelfde = (waar, vak) => A.ev(`await w(900);const e=[...document.querySelectorAll('${vak} *')];(await import('/src/core/shell.js')).render(true);(await import('/src/core/sheets.js')).refreshSheet();await w(200);return e.filter(x=>!x.isConnected).length`).then(n => gelijk(waar + ': vervangen', n, 0));
  await naarLijst(A, DIEREN); await zelfde('de lijst', '#panel'); await zelfde('je lijsten', '#v-profiel .pdeel'); await naarMenu(A); await zelfde('het menu', '#panel'); await tik(A, '#panel [data-act="lijstVolg"]'); await tik(A, '#panel [data-lvolg="eigen"]'); await waar(A, 'de rijen', `$('#panel .lrij')`); await zelfde('de rijen', '#panel');
  await A.ev(`const {createList}=await import('/src/features/lijsten/logic.js');for(const name of ['Vier','Vijf','Zes'])createList({name,items:[]});__kb.navigate('film',{id:${idVan(0)}});await w(700);await openMenu();$('#panel .fmenu [data-lpick], #panel .fmenu [data-act="lpick"]').click();await tot(()=>$('#panel .lafrij .lafk'))`); await zelfde('in welke lijst', '#panel');
  gelijk('een tik', await A.ev(`const r=$('#panel .lafrij'),k=[...r.children];r.scrollLeft=420;await w(120);const van=r.scrollLeft;k[4].click();await w(400);return [k.map(x=>x.isConnected),r.isConnected&&r.scrollLeft===van,r.children[4].getAttribute('aria-pressed')]`), [[true, true, true, true, false, true], true, 'true']);
});

proef('Je affiche delen: een plaatje van 1080 bij 1920, ook van je kijklijst', 'telefoon', async ({ A }) => {
  const VANG = `window.__deel=[];navigator.canShare=()=>true;navigator.share=async({files:[f]})=>{const b=await createImageBitmap(f);__deel.push([f.name,f.type,b.width,b.height,f.size>5e4])}`, melding = () => A.ev(`return $('#toast')?.textContent||''`);
  await A.ev(VANG); await naarLijst(A, DIEREN); await naarMenu(A); await tik(A, '#panel [data-act="lijstDeel"]'); await waar(A, 'gedeeld', `__deel.length===1`); gelijk('het bestand', await A.ev(`return __deel[0]`), ['fillem-met-dieren.png', 'image/png', 1080, 1920, true]); await sleep(150); gelijk('de melding', await melding(), 'Affiche klaar');
  await A.ev(`navigator.share=async()=>{throw new DOMException('te laat','NotAllowedError')}`); await tik(A, '#panel [data-act="lijstDeel"]'); await waar(A, 'nog een keer tikken', `/nog een keer/.test($('#toast')?.textContent||'')`);
  await A.ev(`${VANG};(await import('/src/core/sheets.js')).closeSheet();await w(500)`); await tik(A, '#v-profiel [data-act="kijklijst"], #v-profiel [data-kijklijst]'); await waar(A, 'de kijklijst', `$('#panel #ltekst h1')`); await naarMenu(A); await tik(A, '#panel [data-act="lijstDeel"]'); await waar(A, 'gedeeld', `__deel.length===1`); gelijk('de kijklijst', (await A.ev(`return __deel[0]`)).slice(1), ['image/png', 1080, 1920, true]);
});

for (const taal of ['nl', 'en']) proef(`Past op elk scherm, ook met grote letters (${taal})`, 'telefoon', async ({ A }) => {
  const NAAM = { nl: 'De wonderbaarlijke geschiedenis van meneer Zomerdijk', en: 'The wonderful story of mister Summerdyke' }[taal];
  await A.ev(`const L=store.lists.all().find(l=>l.name==='${DIEREN}');await store.lists.put({...L,name:'${NAAM}'})`);
  for (const [width, height, letters] of [[390, 844, 100], [320, 568, 100], [375, 667, 130], [320, 568, 150], [390, 844, 200]]) {
    const wat = `${width} bij ${height}, letters ${letters}%`; await A.doe('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true, screenWidth: width, screenHeight: height }); await A.ev(`document.documentElement.style.fontSize='${letters}%'`); await naarRijen(A, NAAM);
    const mis = await A.ev(`const p=$('#panel'),uit=[];if(p.scrollWidth>p.clientWidth)uit.push('rolt opzij');const h=new Set();for(const r of p.querySelectorAll('.lrij')){h.add(r.offsetHeight);const v=r.querySelector('.lrvak').getBoundingClientRect(),n=r.querySelector('.lrnr'),g=document.createRange();g.selectNodeContents(n);if(g.getBoundingClientRect().right>v.left+5.5)uit.push('nummer '+n.textContent+' raakt de poster');
      const s=r.querySelector('.lrtitel').getBoundingClientRect();if(s.width<60)uit.push('titel te smal: '+Math.round(s.width));if(r.querySelector('.lrtitel').scrollHeight>r.offsetHeight)uit.push('titel te hoog');for(const b of r.querySelectorAll('button')){const q=b.getBoundingClientRect();if(q.width<43.5||q.height<43.5)uit.push('knop te klein');if(q.right>innerWidth+.5)uit.push('knop buiten beeld')}}
      if(h.size!==1)uit.push('niet even hoog: '+[...h]);const k=$('#panel .lrklaar').getBoundingClientRect();if(k.right>innerWidth||k.left<innerWidth/3)uit.push('Klaar staat verkeerd');return [...new Set(uit)]`); gelijk(wat, mis, []);
    await tik(A, '#panel .lrklaar'); await waar(A, 'terug', `$('#panel #fknop button')`); await naarMenu(A); gelijk(wat + ', menu', await A.ev(`const p=$('#panel'),q=p.getBoundingClientRect(),uit=[];if(p.scrollWidth>p.clientWidth)uit.push('rolt opzij');for(const e of p.querySelectorAll('button:not(.vsluit,.grab)')){const r=e.getBoundingClientRect();if(r.width&&(r.left<q.left-1||r.right>q.right+1||r.height<43.5))uit.push(e.textContent)}p.scrollTop=9999;await w(60);if($('#panel .fmklaar').getBoundingClientRect().bottom>q.bottom+1)uit.push('Klaar is niet te bereiken');p.scrollTop=0;return uit`), []);
    await A.ev(`(await import('/src/core/sheets.js')).closeSheet();await w(450);$('#sheet').hidden||(await import('/src/core/sheets.js')).closeSheet();await w(450)`);
  }
}, { taal });

const alleen = optie('alleen', '').toLowerCase(), rij = proeven.filter(p => p.naam.toLowerCase().includes(alleen)), t0 = Date.now(); let mis = 0;
async function doe(p) {
  let o = null; const begin = Date.now(), { taal = 'nl', ...stand } = p.stand;
  try {
    o = await opstelling({ een: true, films: true, account: true, ...stand }); o.A.vinger = p.waarop !== 'laptop'; await klaarzetten(o, p.waarop, taal); await p.fn(o);
    const f = o.A.fouten.filter(x => !/Sync mislukt|offline|Failed to fetch|AuthRetryable/i.test(x)); if (f.length) throw new Error('fouten in de console: ' + f.slice(0, 3).join(' | ')); console.log(`goed    ${p.naam} (${((Date.now() - begin) / 1000).toFixed(1)} s)`);
  } catch (e) { mis++; console.log(`MIS     ${p.naam}\n        ${e.message}` + (o?.A.fouten.length ? `\n        console: ${o.A.fouten.slice(0, 3).join(' | ')}` : '')) }
  if (o) await o.weg();
}
await Promise.all(Array.from({ length: +optie('samen', 4) }, async () => { while (rij.length) await doe(rij.shift()) }));
console.log(`\n${mis ? mis + ' proef/proeven mis.' : 'alles goed'} (${Math.round((Date.now() - t0) / 1000)} s)`);
await sluit(); process.exit(mis ? 1 : 0);
