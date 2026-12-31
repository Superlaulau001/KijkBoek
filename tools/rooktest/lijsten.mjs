// Lijsten (features/lijsten) in een echte Chrome, met een echte vinger, muis of toetsenbord: een lijst maken, een film erin zetten, films verslepen en weghalen,
// 'Kies er een' en een lijst delen.
// node tools/rooktest/lijsten.mjs <url van een dev-server> [--alleen=<deel van de naam>] [--samen=<hoeveel tegelijk>]     duurt ongeveer een minuut. Exit 1 als een proef mislukt.
// Nagebootste Supabase en TMDB, met verzonnen films (nepfilms.mjs): er gaat niets naar buiten. Wat er precies bewaard wordt staat in test/lijsten*.test.js.
import { startChrome, sleep } from './tabbladen-chrome.mjs';
import { klaarzetten } from './breed-schermen.mjs';
import { maakEcht } from './echt.mjs';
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
  const [x, y, mis] = await t.ev(`await tot(()=>$(${JSON.stringify(sel)}));${STIL}let e;do{e=await tot(()=>$(${JSON.stringify(sel)}));e.scrollIntoView({block:'nearest'});await w(40)}while(!e.isConnected);const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,o=document.elementFromPoint(x,y);return [x,y,o===e||e.contains(o)?'':(o?.id||o?.className||'niets')+'']`);
  if (mis) throw new Error(`${sel} is niet aan te raken: daar ligt ${mis}`); return [x, y];
};
/** Neer, bewegen en los: met een vinger, of met de muis. */
const druk = (t, soort, x, y) => (t.vinger
  ? t.doe('Input.dispatchTouchEvent', { type: { neer: 'touchStart', gaat: 'touchMove', op: 'touchEnd', weg: 'touchCancel' }[soort], touchPoints: soort === 'op' || soort === 'weg' ? [] : [{ x, y }] })
  : t.doe('Input.dispatchMouseEvent', { type: { neer: 'mousePressed', gaat: 'mouseMoved', op: 'mouseReleased' }[soort], x, y, button: 'left', buttons: soort === 'op' ? 0 : 1, clickCount: 1 }));
/** Een mens ziet pas na een paar tienden dat er iets anders staat. Sneller op dezelfde plek tikken telt voor de app als een dubbeltik (core/actions.js, VERSCHOVEN). */
const MENS = 320;
async function tik(t, sel) { const [x, y] = await midden(t, sel); await sleep(Math.max(0, MENS - (Date.now() - (t.getikt || 0)))); await druk(t, 'neer', x, y); await druk(t, 'op', x, y); t.getikt = Date.now() }
const toets = async (t, key, code) => { for (const type of ['rawKeyDown', 'keyUp']) await t.doe('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: code }) };
const typ = (t, tekst) => t.doe('Input.insertText', { text: tekst });

/** De lijst met die naam: {volg en kleur zoals ze bewaard zijn, ids: de films zoals ze er staan} */
const bewaard = (t, naam) => t.ev(`const L=store.lists.all().find(l=>l.name===${JSON.stringify(naam)});const {filmsVan}=await import('/src/features/lijsten/logic.js');return L?{volg:L.volg??null,ids:filmsVan(L).map(i=>i.id),kleur:L.kleur??null}:null`);
/** De rijen op je scherm: ['1 De kaasdief', '- Weggehaald'] */
const RIJEN = `[...document.querySelectorAll('#panel .lrij')].map(r=>(r.querySelector('.lrnr').textContent||'-')+' '+r.querySelector('.lrtitel').textContent)`, rijen = t => t.ev(`return ${RIJEN}`);
const eerste = (t, n = 4) => t.ev(`return ${RIJEN}.slice(0,${n})`), naamloos = l => l.map(r => r.replace(/^\S+ /, ''));
const naarProfiel = t => t.ev(`await tot(()=>!$('#intro'));__kb.navigate('tab',{id:'profiel'});await w(200);click('.ptabs [data-cv="lijsten"]');await tot(()=>$('#v-profiel [data-list]'));${STIL}`);
async function naarLijst(t, naam) {
  await naarProfiel(t);
  const id = await t.ev(`const b=[...document.querySelectorAll('#v-profiel [data-list]')].find(x=>x.textContent.includes(${JSON.stringify(naam)}));if(!b)throw new Error('geen affiche van '+${JSON.stringify(naam)});return b.dataset.list`); await tik(t, `#v-profiel [data-list="${id}"]`); await waar(t, 'de lijst gaat open', `$('#panel #lnaam h1')?.textContent===${JSON.stringify(naam)}`);
}
const KNOP = `#panel #fknop button`, naarMenu = async t => { await tik(t, '#panel :is([data-act="lijstMenu"], [data-act="kijkMenu"])'); await waar(t, 'het menu', `$('#panel .lmenu')`) };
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
  await tik(A, '#panel .lrklaar'); await waar(A, 'terug op de lijst', `$('#panel #lnaam p')`); gelijk('de lijst telt mee', (await A.ev(`return $('#panel #lnaam p').textContent`)).split(' ')[0], String(voor.ids.length - 1));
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

proef('Een nieuwe lijst: de plus, de naam, films van je kijklijst en getypte films, en hij staat er in dezelfde volgorde', 'telefoon', async ({ A }) => {
  await naarProfiel(A); await tik(A, '#v-profiel [data-act="lmake"]'); await waar(A, 'de cursor in de naam', `document.activeElement?.id==='ln'`); await typ(A, 'Zomer aan zee');
  const rij = () => A.ev(`return [...document.querySelectorAll('#panel .lmrij')].map(r=>[+r.querySelector('.lrnr').textContent,+r.querySelector('[data-lmweg]').dataset.lmweg])`), vast = await A.ev(`return [...document.querySelectorAll('#panel [data-lerbij]')].slice(0,2).map(b=>+b.dataset.lerbij)`);
  for (const id of vast) await tik(A, `#panel [data-lerbij="${id}"]`); gelijk('twee van je kijklijst', await rij(), vast.map((id, i) => [i + 1, id]));
  await toets(A, 'Enter', 13); await A.ev(`$('#ln').focus()`); await toets(A, 'Enter', 13); gelijk('Enter in de naam: naar het veld voor een film', await A.ev(`return document.activeElement?.id`), 'lerbij'); await typ(A, 'ka'); await waar(A, 'treffers', `$('#panel .lvond i')&&!$('#panel .verouderd')`); await sleep(300);
  const id = await A.ev(`return +$('#panel .lvond').dataset.lerbij`); await tik(A, '#panel .lvond'); gelijk('de derde', [await rij(), await A.ev(`return [$('#lerbij').value,document.activeElement?.id,$('#lmnr').textContent,$('#lmaantal').textContent]`)], [[...vast, id].map((x, i) => [i + 1, x]), ['', 'lerbij', '4', '3 films']]);
  await tik(A, `#panel [data-lmweg="${vast[0]}"]`); gelijk('eentje weg, en de rest telt door', await rij(), [[1, vast[1]], [2, id]]);
  await tik(A, '#panel [data-act="back"]'); await waar(A, 'weg', `$('#sheet').hidden`); await tik(A, '#v-profiel [data-act="lmake"]'); await waar(A, 'half af', `$('#ln')?.value==='Zomer aan zee'`); gelijk('je films ook', (await rij()).length, 2);
  await tik(A, '#panel [data-act="lsave"]'); await waar(A, 'hij is er', `store.lists.all().some(l=>l.name==='Zomer aan zee')`); gelijk('bewaard', await bewaard(A, 'Zomer aan zee'), { volg: null, ids: [vast[1], id], kleur: null });
  await waar(A, 'terug bij je lijsten', `$('#sheet').hidden`); await naarLijst(A, 'Zomer aan zee'); gelijk('zo staat hij er', await A.ev(`return [...document.querySelectorAll('#panel #lfilms [data-open]')].map(b=>+b.dataset.open)`), [vast[1], id]);
});

proef('Een film in een lijst zetten vanaf zijn pagina, en er weer uit: de plek die erbij staat klopt', 'telefoon', async ({ A }) => {
  const id = idVan(184); await A.ev(`await tot(()=>!$('#intro'));await open(${id})`); await tik(A, KNOP); await waar(A, 'het menu', `$('#panel .fmenu')`); await tik(A, '#panel .fmenu [data-lpick], #panel .fmenu [data-act="lpick"]'); await waar(A, 'je lijsten', `$('#panel .lkies')`);
  const knop = await A.ev(`return $('#panel [data-ltog]').dataset.ltog`), rij = `#panel [data-ltog="${knop}"]`, stand = () => A.ev(`const {filmsVan}=await import('/src/features/lijsten/logic.js'),L=store.lists.get('${knop}'),b=$('${rij}');return [L.items.length,filmsVan(L).findIndex(x=>x.id===${id})+1,b.getAttribute('aria-pressed'),b.querySelector('span').textContent]`);
  const [n] = await stand(); gelijk('vooraf', await stand(), [n, 0, 'false', `Wordt nummer ${n + 1}`]); await tik(A, rij); gelijk('erin', await stand(), [n + 1, n + 1, 'true', `Op nummer ${n + 1}`]); await tik(A, rij); gelijk('eruit', await stand(), [n, 0, 'false', `Wordt nummer ${n + 1}`]);
  await A.ev(`const {wijzigLijst}=await import('/src/features/lijsten/logic.js');wijzigLijst(store.lists.get('${knop}'),{volg:'titel'});(await import('/src/core/sheets.js')).refreshSheet();await w(200)`); const wordt = (await stand())[3].replace('Wordt', 'Op'); await tik(A, rij); const na = await stand(); gelijk('op titel', na, [n + 1, na[1], 'true', wordt]); gelijk('en dat nummer klopt', wordt, `Op nummer ${na[1]}`);
});

proef('De plus naast de vraag: een nieuwe lijst met deze film er al in, en dan terug bij je lijsten', 'telefoon', async ({ A }) => {
  const id = idVan(184); await A.ev(`await tot(()=>!$('#intro'));await open(${id})`); await tik(A, KNOP); await waar(A, 'het menu', `$('#panel .fmenu')`); await tik(A, '#panel .fmenu [data-lpick], #panel .fmenu [data-act="lpick"]'); await waar(A, 'je lijsten', `$('#panel .lkies')`);
  await tik(A, '#panel [data-act="lnew"]'); await waar(A, 'het maken', `document.activeElement?.id==='ln'`); gelijk('de film staat er al', await A.ev(`return [...document.querySelectorAll('#panel [data-lmweg]')].map(b=>+b.dataset.lmweg)`), [id]); await typ(A, 'Voor later'); await tik(A, '#panel [data-act="lsave"]');
  await waar(A, 'terug bij je lijsten', `$('#panel .lkies')`); gelijk('de nieuwe staat bovenaan', await A.ev(`const b=$('#panel [data-ltog]');return [b.querySelector('b').textContent,b.getAttribute('aria-pressed'),b.querySelector('span').textContent]`), ['Voor later', 'true', 'Op nummer 1']);
  await tik(A, '#panel .fmklaar'); await waar(A, 'terug op de film', `$('#panel #ftitel')`);
});

proef('Onderin een film typen: hij komt achteraan, het veld is weer leeg, en wat er al op staat kun je niet nog eens kiezen', 'telefoon', async ({ A }) => {
  await naarLijst(A, DIEREN); const voor = await bewaard(A, DIEREN), plek = `(e=>{const p=$('#panel').getBoundingClientRect(),r=e.getBoundingClientRect();return r.top>=p.top&&r.bottom<=$('#panel .lvoet').getBoundingClientRect().top+1})`;
  gelijk('vier naast elkaar', await A.ev(`const r=[...document.querySelectorAll('#panel #lfilms .affk')].slice(0,5).map(e=>Math.round(e.getBoundingClientRect().top));return [r[0]===r[3],r[4]>r[0]]`), [true, true]);
  await naarMenu(A); await tik(A, '#panel [data-act="lijstTyp"]'); await waar(A, 'de cursor in het veld', `document.activeElement?.id==='lerbij'`); await typ(A, 'ka'); await A.ev(`const Z=await import('/src/features/zoeken/titels.js');await tot(()=>Z.titelStand('ka').klaar)`); await waar(A, 'treffers', `$('#panel .lvond')&&!$('#panel .verouderd')`); await sleep(300);
  const ids = await A.ev(`return [...document.querySelectorAll('#panel .lvond')].map(b=>+b.dataset.lerbij)`); gelijk('geen film die er al op staat, en geen dubbele', [ids.filter(i => voor.ids.includes(i)), new Set(ids).size], [[], ids.length]);
  await tik(A, '#panel .lvond'); await waar(A, 'erbij', `store.lists.all().find(l=>l.name===${JSON.stringify(DIEREN)}).items.length===${voor.ids.length + 1}`); gelijk('achteraan', (await bewaard(A, DIEREN)).ids, [...voor.ids, ids[0]]);
  gelijk('op je scherm achteraan en in beeld, en je typt zo verder', await A.ev(`await w(300);const e=[...document.querySelectorAll('#panel #lfilms .affk')].at(-1);return [+e.dataset.open,${plek}(e),$('#lerbij').value,!!$('#panel .lvond'),document.activeElement?.id]`), [ids[0], true, '', false, 'lerbij']);
  await typ(A, 'zzzz'); await waar(A, 'niets gevonden', `/Geen film/.test($('#panel .lvniets')?.textContent||'')`);
});

proef('Kies er een, een andere volgorde, een nieuwe naam, en de lijst verwijderen', 'telefoon', async ({ A }) => {
  await naarLijst(A, DIEREN); await naarMenu(A); await tik(A, '#panel [data-act="lijstKies"]'); await waar(A, 'gekozen', `$('#panel .affk.gekozen')`); const een = await A.ev(`return $('#panel .affk.gekozen').dataset.open`); await tik(A, '#panel .lpillen [data-act="lijstKies"]'); await waar(A, 'een andere', `$('#panel .affk.gekozen')?.dataset.open!=='${een}'`);
  await tik(A, '#panel .lpillen [data-act="lijstAlles"]'); gelijk('weer alles', await A.ev(`return !!$('#panel .gekozen')`), false);
  await naarMenu(A); await tik(A, '#panel [data-act="lijstVolg"]'); await tik(A, '#panel [data-lvolg="titel"]'); await waar(A, 'terug op de lijst', `!$('#panel .lmenu')`); gelijk('op titel', (await bewaard(A, DIEREN)).volg, 'titel');
  await naarMenu(A); await tik(A, '#panel [data-act="lren"]'); await waar(A, 'de naam', `document.activeElement?.id==='ln'`); await typ(A, ' en meer'); await tik(A, '#panel [data-act="lnaamKlaar"]'); await waar(A, 'de nieuwe naam', `$('#panel #lnaam h1')?.textContent==='Met dieren en meer'`);
  await naarMenu(A); await tik(A, '#panel [data-act="ldel"]'); gelijk('eerst nog eens vragen', !!await bewaard(A, 'Met dieren en meer'), true); await sleep(650); await tik(A, '#panel [data-act="ldel"]'); await waar(A, 'terug op Profiel', `$('#sheet').hidden`); gelijk('weg', await bewaard(A, 'Met dieren en meer'), null);
});

proef('Nieuwe gegevens die niets veranderen: elke lijstenpagina blijft staan, en een tik verandert alleen die ene lijst', 'telefoon', async ({ A }) => {
  const zelfde = (waar, vak) => A.ev(`await w(900);const e=[...document.querySelectorAll('${vak} *')];(await import('/src/core/shell.js')).render(true);(await import('/src/core/sheets.js')).refreshSheet();await w(200);return e.filter(x=>!x.isConnected).length`).then(n => gelijk(waar + ': vervangen', n, 0));
  await naarLijst(A, DIEREN); await zelfde('de lijst', '#panel'); await zelfde('je lijsten', '#v-profiel .pdeel'); await naarMenu(A); await zelfde('het menu', '#panel'); await tik(A, '#panel [data-act="lijstVolg"]'); await tik(A, '#panel [data-lvolg="eigen"]'); await waar(A, 'de rijen', `$('#panel .lrij')`); await zelfde('de rijen', '#panel');
  await A.ev(`const {createList}=await import('/src/features/lijsten/logic.js');for(const name of ['Vier','Vijf','Zes'])createList({name,items:[]});__kb.navigate('film',{id:${idVan(0)}});await w(700);await openMenu();$('#panel .fmenu [data-lpick], #panel .fmenu [data-act="lpick"]').click();await tot(()=>$('#panel .lkrij'))`); await zelfde('in welke lijst', '#panel');
  gelijk('een tik', await A.ev(`const r=$('#panel .lkrij').parentElement,k=[...r.children];k[4].click();await w(400);return [k.map(x=>x.isConnected),r.isConnected,r.children[4].getAttribute('aria-pressed')]`), [[true, true, true, true, false, true], true, 'true']);
});

proef('Je lijst delen: een plaatje van 1080 bij 1920, ook van je kijklijst', 'telefoon', async ({ A }) => {
  const VANG = `window.__deel=[];navigator.canShare=()=>true;navigator.share=async({files:[f]})=>{const b=await createImageBitmap(f);__deel.push([f.name,f.type,b.width,b.height,f.size>5e4])}`, melding = () => A.ev(`return $('#toast')?.textContent||''`);
  await A.ev(VANG); await naarLijst(A, DIEREN); await naarMenu(A); await tik(A, '#panel [data-act="lijstDeel"]'); await waar(A, 'gedeeld', `__deel.length===1`); gelijk('het bestand', await A.ev(`return __deel[0]`), ['fillem-met-dieren.png', 'image/png', 1080, 1920, true]); await sleep(150); gelijk('de melding', await melding(), 'Plaatje klaar');
  await A.ev(`navigator.share=async()=>{throw new DOMException('te laat','NotAllowedError')}`); await tik(A, '#panel [data-act="lijstDeel"]'); await waar(A, 'nog een keer tikken', `/nog een keer/.test($('#toast')?.textContent||'')`);
  await A.ev(`${VANG};(await import('/src/core/sheets.js')).closeSheet();await w(500)`); await tik(A, '#v-profiel [data-act="kijklijst"], #v-profiel [data-kijklijst]'); await waar(A, 'de kijklijst', `$('#panel #lnaam h1')`); await naarMenu(A); await tik(A, '#panel [data-act="lijstDeel"]'); await waar(A, 'gedeeld', `__deel.length===1`); gelijk('de kijklijst', (await A.ev(`return __deel[0]`)).slice(1), ['image/png', 1080, 1920, true]);
});

/* ---- de lijsten van je vrienden ---- */
const HUIS = 'Dieren die de baas zijn';
/** Kleur en beeld van een affiche: ['4', '/pad.jpg'] (zonder beeld ''). */
const UITERLIJK = `const uiterlijk=e=>[/--lijst-(\\d)/.exec(e.getAttribute('style'))?.[1],[...e.querySelectorAll('img')].map(i=>i.src.split('/').pop())[0]||''];`;
async function naarActiviteiten(t) { await t.ev(`await tot(()=>!$('#intro'));__kb.navigate('tab',{id:'sociaal'});await w(200);click('[data-soc="act"]')`); await waar(t, 'zijn affiche', `[...document.querySelectorAll('#v-sociaal .lafbreed')].some(e=>e.textContent.includes('${HUIS}'))`) }
const AFF = `[...document.querySelectorAll('#v-sociaal [data-vlijst]')].find(b=>b.textContent.includes('${HUIS}'))`;
/** Zijn affiche in beeld zetten, als het beeld er is. → waar het staat, op het nummer van de lijst: de pagina kan zich intussen opnieuw tekenen */
const zoek = async t => { await waar(t, 'zijn beeld', `${AFF}?.querySelector('img')`); return `#v-sociaal .valijst:has([data-vlijst="${await t.ev(`const b=${AFF};b.scrollIntoView({block:'center'});await w(100);return ${AFF}.dataset.vlijst`)}"])` };

proef('Een lijst van een vriend is overal hetzelfde affiche: in Activiteiten, geopend, bij zijn lijsten en in een groep', 'telefoon', async ({ A }) => {
  await naarActiviteiten(A); const vak = await zoek(A); const act = await A.ev(`${UITERLIJK}return uiterlijk($('${vak} .lafbreed'))`); if (!act[0] || !act[1]) throw new Error('geen kleur of beeld: ' + act);
  await tik(A, vak + ' [data-vlijst]'); await waar(A, 'de lijst', `$('#panel #ltekst h1')`);
  gelijk('geopend', await A.ev(`${UITERLIJK}return [$('#panel h1').textContent,$('#panel #ltekst p').textContent,uiterlijk($('#panel .lkop')),document.querySelectorAll('#panel #lfilms .g4').length,document.querySelectorAll('#panel .frond').length]`), [HUIS, 'Fenna, 4 films', act, 4, 0]);
  await tik(A, '#panel #lfilms [data-open]'); await waar(A, 'de film', `$('#panel #ftitel')`); await tik(A, '#panel [data-act="back"]'); await waar(A, 'terug op de lijst', `$('#panel #ltekst h1')`); await tik(A, '#panel [data-act="back"]'); await waar(A, 'terug in Activiteiten', `$('#sheet').hidden`);
  await A.ev(`(await import('/src/core/sheets.js')).show({k:'vriend',naam:'demo-fenna'})`); await tik(A, '#panel [data-alles^="lijsten|"]'); await waar(A, 'haar lijsten', `$('#panel .lafgrid [data-vlijst]')`); gelijk('bij haar lijsten', await A.ev(`${UITERLIJK}return uiterlijk($('#panel .lafgrid [data-vlijst] .laf'))`), act);
  await A.ev(`(await import('/src/core/sheets.js')).closeSheet();await w(400);click('[data-soc="groepen"]');await tot(()=>$('[data-groep="groep-huis"]'));click('[data-groep="groep-huis"]')`); await waar(A, 'de groep', `$('#panel .gaposter .laf.mini')`); gelijk('in de groep', await A.ev(`${UITERLIJK}return uiterlijk($('#panel .gaposter .laf.mini'))`), act);
});

proef('Op het affiche in Activiteiten: de knop rechtsonder opent het gesprek, de rest de lijst', 'telefoon', async ({ A }) => {
  await naarActiviteiten(A); const vak = await zoek(A); await tik(A, vak + ' [data-schrijf]'); await waar(A, 'het gesprek', `$('#panel textarea, #panel [contenteditable]')`); gelijk('met Fenna', await A.ev(`return [!!$('#panel #ltekst'),$('#panel .kopbalk').textContent.includes('Fenna')]`), [false, true]);
});

proef('Rol je door de lijst van een vriend, dan blijft de terugknop leesbaar; er komt onderin geen knop bij', 'telefoon', async ({ A }) => {
  await naarActiviteiten(A); const vak = await zoek(A); await tik(A, vak + ' [data-vlijst]'); await waar(A, 'de lijst', `$('#panel #ltekst h1')`); const nu = () => A.ev(`await w(450);return [getComputedStyle($('#panel .fbalk'),'::before').opacity,getComputedStyle($('#panel #fdok'),'::before').content,$('#panel').scrollWidth-$('#panel').clientWidth]`);
  gelijk('bovenaan', await nu(), ['0', 'none', 0]); await A.ev(`$('#panel #lfilms').style.minHeight='1600px';$('#panel').scrollTop=700`); gelijk('gerold', await nu(), ['1', 'none', 0]); await A.ev(`$('#panel').scrollTop=0`); gelijk('weer terug', await nu(), ['0', 'none', 0]);
});

proef('Echt: het affiche staat er meteen, en er verspringt niets als de films en cijfers binnenkomen', 'telefoon', async ({ A }) => {
  await naarActiviteiten(A); const vak = await zoek(A); const act = await A.ev(`${UITERLIJK}__nep.traag=1500;return uiterlijk($('${vak} .lafbreed'))`), plek = () => A.ev(`${UITERLIJK}const y=e=>Math.round(e.getBoundingClientRect().top*10);return [uiterlijk($('#panel .lkop')),$('#panel h1').textContent,$('#panel #ltekst p').textContent,[...document.querySelectorAll('#panel #lfilms .g4')].map(y)]`), wie = () => A.ev(`return [...document.querySelectorAll('#panel #lfilms .g4')].map(e=>(e.dataset.open||e.querySelector('[data-open]')?.dataset.open||'leeg'))`);
  await tik(A, vak + ' [data-vlijst]'); await waar(A, 'de lijst', `$('#panel #ltekst h1')`); await A.ev(STIL); const eerst = await plek(), kent = await wie(); gelijk('de vier nieuwste staan achteraan', kent.map(x => x === 'leeg'), [true, true, true, true, false, false, false, false]); gelijk('meteen', [...eerst.slice(0, 3), eerst[3].length], [act, HUIS, 'Fenna, 8 films', 8]); gelijk('nog zonder cijfers', await A.ev(`return document.querySelectorAll('#panel #lfilms .cijfer').length`), 0);
  await waar(A, 'haar cijfers', `$('#panel #lfilms .cijfer.ander')`); gelijk('niets versprongen', await plek(), eerst); const alle = await wie(); gelijk('en het zijn dezelfde films', alle.slice(4), kent.slice(4));
  // koos zij een andere volgorde, dan zie jij die ook
  await A.ev(`(await import('/src/core/sheets.js')).closeSheet();await w(400);__nep.traag=0;const was=__nep.rpc;__nep.rpc=(n,a)=>{const r=was(n,a);return n==='lijsten_van'?r.map(l=>({...l,volg:'eigen'})):r};(await import('/src/features/vrienden/profielvan-logic.js')).vergeetAlles()`);
  const weer = await zoek(A); await tik(A, weer + ' [data-vlijst]'); await waar(A, 'haar cijfers', `$('#panel #lfilms .cijfer.ander')`); gelijk('zoals zij hem sleepte', await wie(), [...alle].reverse());
}, { echt: '', pas: d => { const a = d.doen.find(x => x.films && x.wie === 'Fenna'); a.films = [...a.films, ...Object.keys(d.films).filter(k => !a.films.includes(k)).slice(0, 4)]; return d } });

proef('Echt: haar lijst komt niet binnen, dan staat er wat er mis is, met een knop; haalde ze hem weg, dan staat dat er', 'telefoon', async ({ A }) => {
  await naarActiviteiten(A); let vak = await zoek(A); await A.ev(`__nep.was=__nep.rpc;__nep.rpc=(n,a)=>n==='lijsten_van'?{__fout:{code:'P0001',message:'stuk'}}:__nep.was(n,a)`); await tik(A, vak + ' [data-vlijst]'); await waar(A, 'de knop', `$('#panel [data-act="samenOpnieuw"]')`);
  gelijk('de lijst staat er nog', await A.ev(`return [$('#panel h1').textContent,document.querySelectorAll('#panel #lfilms .g4').length]`), [HUIS, 4]); await A.ev(`__nep.rpc=__nep.was`); await tik(A, '#panel [data-act="samenOpnieuw"]'); await waar(A, 'haar cijfers', `$('#panel #lfilms .cijfer.ander')`); gelijk('de knop is weg', await A.ev(`return !!$('#panel [data-act="samenOpnieuw"]')`), false);
  await A.ev(`(await import('/src/core/sheets.js')).closeSheet();await w(400);__nep.rpc=(n,a)=>n==='lijsten_van'?[]:__nep.was(n,a);(await import('/src/features/vrienden/profielvan-logic.js')).vergeetAlles()`); vak = await zoek(A); await tik(A, vak + ' [data-vlijst]'); await waar(A, 'dat hij weg is', `/bestaat niet/.test($('#panel .vstand')?.textContent||'')`);
}, { echt: '' });

proef('De naam past altijd op het affiche, hoe lang hij ook is en hoe groot je letters ook staan, en er blijft beeld over', 'telefoon', async ({ A }) => {
  // twee naast elkaar: een met de naam, en een met een korte naam, die even hoog hoort te zijn. Een waaier van posters wordt kleiner als de naam veel plek nodig heeft
  gelijk('mis', await A.ev(`const {afficheKnop}=await import('/src/features/lijsten/affiche.js'),v=document.createElement('div'),uit=[],doos=e=>e.getBoundingClientRect();v.className='lafgrid';v.style.cssText='position:fixed;left:0;top:0;visibility:hidden';document.body.append(v);
    const beelden=[{},{laadt:true},{breed:{id:1,b:'/x.jpg'}},...[1,2,3].map(n=>({waaier:[1,2,3].slice(0,n).map(id=>({id,p:'/x.jpg'}))}))],knop=(naam,beeld)=>afficheKnop({naam,aantal:4,kleur:3,beeld},'');
    for(const letters of [100,130,150,200])for(const breed of [121,132,148,167,200,240])for(const naam of ['Koud','Dieren die de baas zijn','Films waarbij je het beste iets warms over je heen trekt','Samenzweringstheorieën'])for(const beeld of beelden){
      document.documentElement.style.fontSize=letters+'%';v.style.width=breed*2+16+'px';v.innerHTML=knop(naam,beeld)+knop('Koud',beeld);const [een,twee]=[...v.querySelectorAll('.laf')],a=doos(een),t=doos(een.querySelector('.aftekst')),g=document.createRange();g.selectNodeContents(een.querySelector('b'));
      const top=Math.min(...[...g.getClientRects()].map(r=>r.top)),po=[...een.querySelectorAll('.po')].map(doos),b=een.querySelector('.afbeeld'),wat=[letters,breed,naam.slice(0,12),JSON.stringify(beeld).slice(2,8)+po.length].join(' ');
      if(t.top<a.top-.5||t.bottom>a.bottom+.5)uit.push(wat+': de naam valt eraf');if(Math.abs(a.height-doos(twee).height)>1)uit.push(wat+': niet even hoog');if(a.height<a.width*1.49)uit.push(wat+': te laag');if(letters===100&&breed>=167&&a.height>a.width*1.51)uit.push(wat+': te hoog');
      if(b&&doos(b).height<breed*.38)uit.push(wat+': te weinig beeld');if(po.some(r=>r.top<a.top||r.bottom>top+1||r.height<breed*.28))uit.push(wat+': de waaier past niet')}
    document.documentElement.style.fontSize='';v.remove();return uit`), []);
});

proef('Een lijst maken past op elk scherm, ook met een lange naam, grote letters en het toetsenbord open', 'telefoon', async ({ A }) => {
  const NAMEN = ['Films waarbij je het beste iets warms over je heen trekt', 'Samenzweringstheorieën'];
  await naarProfiel(A); await tik(A, '#v-profiel [data-act="lmake"]'); await waar(A, 'het maken', `$('#panel #ln')`); await A.ev(`for(let i=0;i<4;i++){click('#panel [data-lerbij]');await w(80)}`);
  for (const [width, height, letters] of [[390, 844, 100], [320, 568, 130], [320, 568, 200], [390, 844, 200]]) for (const naam of NAMEN) {
    await A.doe('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true, screenWidth: width, screenHeight: height });
    gelijk(`${width} bij ${height}, letters ${letters}%, ${naam.slice(0, 5)}`, await A.ev(`document.documentElement.style.fontSize='${letters}%';const v=$('#ln'),p=$('#panel'),uit=[];v.value=${JSON.stringify(naam)};v.dispatchEvent(new Event('input',{bubbles:true}));await w(200);
      if(p.scrollWidth>p.clientWidth)uit.push('rolt opzij');if(v.scrollHeight>v.clientHeight+2)uit.push('de naam valt eraf: '+v.scrollHeight+' in '+v.clientHeight);const k=$('#panel [data-act="lsave"]').getBoundingClientRect();if(k.right>innerWidth||k.height<43.5||k.width<43.5)uit.push('Maken');
      for(const r of p.querySelectorAll('.lmrij')){if(r.querySelector('.lvt').offsetWidth<60)uit.push('titel te smal');const x=r.querySelector('.lrx').getBoundingClientRect();if(x.width<43.5||x.height<43.5||x.right>innerWidth+.5)uit.push('kruisje');const g=document.createRange();g.selectNodeContents(r.querySelector('.lrnr'));if(g.getBoundingClientRect().right>r.querySelector('.po').getBoundingClientRect().left)uit.push('nummer raakt de poster')}
      const q=$('#lerbij');q.focus();q.value='ka';q.dispatchEvent(new Event('input',{bubbles:true}));await tot(()=>$('#panel .lvond'));await w(300);const y=q.getBoundingClientRect(),e=$('#panel .lvond').getBoundingClientRect();if(y.top<$('#panel .kopbalk').getBoundingClientRect().bottom-1)uit.push('het veld ligt onder de kop');if(e.bottom>innerHeight)uit.push('de eerste treffer is niet te zien');
      q.value='';q.dispatchEvent(new Event('input',{bubbles:true}));p.scrollTop=0;return [...new Set(uit)]`), []);
  }
});

/** Lijsten met een lange naam, één heel lang woord, één kort woord, en een lege. */
const NAMEN = d => { const [een] = d.doen.filter(x => x.films), zet = (wie, uur, nl, films) => ({ ...een, wie, uur, nl, films }); return { ...d, doen: [zet('Milan', 1, 'Films waarbij je het beste iets warms over je heen trekt', een.films), zet('Fenna', 2, 'Samenzweringstheorieën', een.films), zet('Fenna', 3, 'Koud', een.films.slice(0, 1)), zet('Fenna', 4, 'Nog te vullen', []), ...d.doen] } };
proef('Affiches van vrienden passen op elk scherm, ook met grote letters', 'telefoon', async ({ A }) => {
  // de naam blijft binnen zijn affiche en onder het beeld, geen woord wordt zomaar doorgeknipt, en de knop voor een bericht ligt nergens overheen
  const MIS = `const uit=[],doos=e=>e.getBoundingClientRect(),letters=e=>{const g=document.createRange();g.selectNodeContents(e);return [...g.getClientRects()]};
    for(const [k,vak] of [['#scroller','.valijst'],['#panel','.lafgrid .lafk'],['#panel','.lkop']]){const b=$(k);if(b.offsetParent&&b.scrollWidth>b.clientWidth+1)uit.push(k+' rolt opzij');
     for(const e of b.querySelectorAll(vak)){const n=e.querySelector('b,h1'),r=doos(e),wat=n.textContent.slice(0,14),beeld=e.querySelector('.afbeeld,.afwaaier');for(const l of letters(n)){if(l.left<r.left||l.right>r.right+.5||l.bottom>r.bottom)uit.push(wat+': naam buiten het affiche');if(beeld&&l.top<doos(beeld).bottom-6)uit.push(wat+': naam op het beeld')}
      const s=e.querySelector('.vaknop button');if(s){const i=doos(s.firstElementChild),q=doos(s);if(q.width<43.5||q.height<43.5)uit.push('knop te klein');if([...letters(n),...letters(e.querySelector('small'))].some(l=>l.right>i.left&&l.bottom>i.top&&l.left<i.right&&l.top<i.bottom))uit.push(wat+': de knop ligt op de tekst')}
      if(getComputedStyle(n).hyphens!=='auto'){const t=n.firstChild,g=document.createRange();let y=null;for(let i=0;i<t.length;i++){g.setStart(t,i);g.setEnd(t,i+1);const h=g.getClientRects()[0]?.top;if(y!=null&&h-y>4&&/\\S/.test(t.data[i-1]))uit.push(wat+': doorgeknipt voor '+t.data.slice(i));y=h}}}}return [...new Set(uit)]`;
  for (const [width, height, letters] of [[390, 844, 100], [320, 568, 100], [375, 667, 130], [320, 568, 150], [390, 844, 200], [440, 956, 85]]) {
    const wat = `${width} bij ${height}, letters ${letters}%`; await A.doe('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true, screenWidth: width, screenHeight: height }); await A.ev(`document.documentElement.style.fontSize='${letters}%'`);
    await naarActiviteiten(A); gelijk(wat + ', Activiteiten', await A.ev(MIS), []); const { show, closeSheet } = { show: d => A.ev(`(await import('/src/core/sheets.js')).show(${JSON.stringify(d)});await tot(()=>$('#panel .lafgrid, #panel #ltekst h1'));${STIL}`), closeSheet: () => A.ev(`(await import('/src/core/sheets.js')).closeSheet();await w(420)`) };
    await show({ k: 'vanVriend', naam: 'fenna_kijkt', soort: 'lijsten' }); gelijk(wat + ', haar lijsten', await A.ev(MIS), []); await closeSheet();
    for (const naam of ['milan_kijkt', 'fenna_kijkt']) { const id = await A.ev(`const b=(await import('/src/features/vrienden/bron.js')).bron();b.laadSamen('${naam}');return (await tot(()=>b.samen('${naam}').lijsten))[0].id`); await show({ k: 'lijstVan', naam, id }); gelijk(`${wat}, de lijst van ${naam}`, await A.ev(MIS), []); await closeSheet() }
  }
}, { echt: '', pas: NAMEN });

for (const taal of ['nl', 'en']) proef(`Past op elk scherm, ook met grote letters (${taal})`, 'telefoon', async ({ A }) => {
  const NAAM = { nl: 'De wonderbaarlijke geschiedenis van meneer Zomerdijk', en: 'The wonderful story of mister Summerdyke' }[taal];
  await A.ev(`const L=store.lists.all().find(l=>l.name==='${DIEREN}');await store.lists.put({...L,name:'${NAAM}'})`);
  for (const [width, height, letters] of [[390, 844, 100], [320, 568, 100], [375, 667, 130], [320, 568, 150], [390, 844, 200]]) {
    const wat = `${width} bij ${height}, letters ${letters}%`; await A.doe('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: true, screenWidth: width, screenHeight: height }); await A.ev(`document.documentElement.style.fontSize='${letters}%'`); await naarRijen(A, NAAM);
    const mis = await A.ev(`const p=$('#panel'),uit=[];if(p.scrollWidth>p.clientWidth)uit.push('rolt opzij');const h=new Set();for(const r of p.querySelectorAll('.lrij')){h.add(r.offsetHeight);const v=r.querySelector('.lrvak').getBoundingClientRect(),n=r.querySelector('.lrnr'),g=document.createRange();g.selectNodeContents(n);if(g.getBoundingClientRect().right>v.left+5.5)uit.push('nummer '+n.textContent+' raakt de poster');
      const s=r.querySelector('.lrtitel').getBoundingClientRect();if(s.width<60)uit.push('titel te smal: '+Math.round(s.width));if(r.querySelector('.lrtitel').scrollHeight>r.offsetHeight)uit.push('titel te hoog');for(const b of r.querySelectorAll('button')){const q=b.getBoundingClientRect();if(q.width<43.5||q.height<43.5)uit.push('knop te klein');if(q.right>innerWidth+.5)uit.push('knop buiten beeld')}}
      if(h.size!==1)uit.push('niet even hoog: '+[...h]);const k=$('#panel .lrklaar').getBoundingClientRect();if(k.right>innerWidth||k.left<innerWidth/3)uit.push('Klaar staat verkeerd');return [...new Set(uit)]`); gelijk(wat, mis, []);
    await tik(A, '#panel .lrklaar'); await waar(A, 'terug', `$('#panel #lnaam h1')`); await naarMenu(A); gelijk(wat + ', menu', await A.ev(`const p=$('#panel'),q=p.getBoundingClientRect(),uit=[];if(p.scrollWidth>p.clientWidth)uit.push('rolt opzij');for(const e of p.querySelectorAll('button:not(.vsluit,.grab)')){const r=e.getBoundingClientRect();if(r.width&&(r.left<q.left-1||r.right>q.right+1||r.height<43.5))uit.push(e.textContent)}p.scrollTop=9999;await w(60);if($('#panel .fmklaar').getBoundingClientRect().bottom>q.bottom+1)uit.push('Klaar is niet te bereiken');p.scrollTop=0;return uit`), []);
    await A.ev(`(await import('/src/core/sheets.js')).closeSheet();await w(450);$('#sheet').hidden||(await import('/src/core/sheets.js')).closeSheet();await w(450)`);
  }
}, { taal });

const alleen = optie('alleen', '').toLowerCase(), rij = proeven.filter(p => p.naam.toLowerCase().includes(alleen)), t0 = Date.now(); let mis = 0;
async function doe(p) {
  let o = null; const begin = Date.now(), { taal = 'nl', echt, pas, ...stand } = p.stand;
  try {
    o = await opstelling({ een: true, films: true, account: true, ...stand }); o.A.vinger = p.waarop !== 'laptop'; await klaarzetten(o, p.waarop, taal); if (echt != null) await maakEcht(o, echt, pas); await p.fn(o);
    const f = o.A.fouten.filter(x => !/Sync mislukt|offline|Failed to fetch|AuthRetryable/i.test(x)); if (f.length) throw new Error('fouten in de console: ' + f.slice(0, 3).join(' | ')); console.log(`goed    ${p.naam} (${((Date.now() - begin) / 1000).toFixed(1)} s)`);
  } catch (e) { mis++; console.log(`MIS     ${p.naam}\n        ${e.message}` + (o?.A.fouten.length ? `\n        console: ${o.A.fouten.slice(0, 3).join(' | ')}` : '')) }
  if (o) await o.weg();
}
await Promise.all(Array.from({ length: +optie('samen', 4) }, async () => { while (rij.length) await doe(rij.shift()) }));
console.log(`\n${mis ? mis + ' proef/proeven mis.' : 'alles goed'} (${Math.round((Date.now() - t0) / 1000)} s)`);
await sluit(); process.exit(mis ? 1 : 0);
